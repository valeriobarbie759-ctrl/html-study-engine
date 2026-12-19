<script id="v13-unified-core-js">
(function() {
    var CFG_KEY = 'study_v13_tricky_cfg_v2';
    var STATE_KEY = 'study_v13_unified_state_v2';

    var DEFAULT_CFG = {
        bufferThreshold: 6,     // 易错池剩几题时开启穿插 (0=关闭, 1..100)
        bufferPadCount: 3,      // 易错池中间插几道其他题 (1..100)
        interleaveEvery: 10,    // 待刷池每刷几题插1道易错 (1..100)
        cooldownSteps: 15,      // 同一道易错题至少隔几题再出现 (1..100)
        cooldownMinutes: 10,    // 同一道易错题至少隔几分钟再出现 (0=关闭, 1..100)
        bufferEnabled: true,    // 穿插巩固开关
        scrollMode: 'free',     // 长卷滚动模式: 'free' | 'step'
        sightSkin: 'bookmark',  // 长卷基线皮肤: 'bookmark' | 'ruler' | 'tape' | 'hidden'
        autoNextOnMastered: true,
        autoNextOnTricky: false
    };

    function makeRange(start, end) {
        var arr = [];
        for (var n = start; n <= end; n++) arr.push(n);
        return arr;
    }
    var WHEEL_OPTIONS = {
        bufferThreshold: makeRange(0, 100),
        bufferPadCount:  makeRange(1, 100),
        interleaveEvery: makeRange(1, 100),
        cooldownSteps:   makeRange(1, 100),
        cooldownMinutes: makeRange(0, 100)
    };

    var cfg = Object.assign({}, DEFAULT_CFG);
    try {
        var savedCfg = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
        Object.assign(cfg, savedCfg);
    } catch (e) {}

    var store = {
        globalStep: 0,
        padRemaining: 0,
        mastered: {},       // qid -> true
        tricky: {},         // qid -> { source: 'manual'|'auto', streak: 0, blanks: [] }
        lastSeenStep: {},   // qid -> number
        lastSeenAt: {},     // qid -> timestamp ms
        spotQueue: null     // 随机抽测 20 题队列
    };

    function saveCfg() {
        try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
    }
    function saveStore() {
        try {
            localStorage.setItem(STATE_KEY, JSON.stringify({
                globalStep: store.globalStep,
                mastered: store.mastered,
                tricky: store.tricky,
                lastSeenStep: store.lastSeenStep,
                lastSeenAt: store.lastSeenAt
            }));
        } catch (e) {}
    }
    try {
        var savedStore = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
        if (savedStore && typeof savedStore === 'object') {
            store.globalStep = savedStore.globalStep || 0;
            store.mastered = savedStore.mastered || {};
            store.tricky = savedStore.tricky || {};
            store.lastSeenStep = savedStore.lastSeenStep || {};
            store.lastSeenAt = savedStore.lastSeenAt || {};
        }
    } catch (e) {}

    function getAllBlocks() {
        return Array.from(document.querySelectorAll('.question-block, .tree-unit'));
    }

    function ensureQid(el, idx) {
        if (!el) return '';
        if (el.dataset && el.dataset.focusUid) return el.dataset.focusUid;
        var id = el.getAttribute('data-qid') || el.getAttribute('data-tree-id') || el.getAttribute('data-judge-id') || el.getAttribute('data-fill-id') || el.id;
        if (!id) {
            var pos = (typeof idx === 'number') ? idx : getAllBlocks().indexOf(el);
            id = 'q_auto_' + Math.max(0, pos);
            el.id = id;
        }
        if (el.dataset) el.dataset.focusUid = id;
        return id;
    }

    function getAllQuestionIds() {
        return getAllBlocks().map(function(el, i) { return ensureQid(el, i); });
    }

    function getBlockById(qid) {
        if (!qid) return null;
        return document.querySelector('[data-focus-uid="' + qid + '"]')
            || document.getElementById(qid)
            || document.querySelector('[data-qid="' + qid + '"]')
            || document.querySelector('[data-judge-id="' + qid + '"]')
            || document.querySelector('[data-tree-id="' + qid + '"]')
            || document.querySelector('[data-fill-id="' + qid + '"]');
    }

    function detectQType(el) {
        if (!el) return 'fill';
        if (el.classList.contains('tree-unit')) {
            return (el.closest('[id*="short"]') || (el.getAttribute('data-qid') || '').indexOf('short') >= 0) ? 'short' : 'cards';
        }
        if (el.querySelector('.multi-row')) return 'multi';
        if (el.querySelector('.single-row')) return 'single';
        if (el.querySelector('.part-tape-judge')) return 'judge';
        return 'fill';
    }

    // 易错标识按实际空间自适应：放得下大星星的高卡片用居中大 ★ 水印，矮卡片（填空/判断等）统一用中空星星胶带框
    function syncVisualTrickyMarker(qid, el) {
        el = el || getBlockById(qid);
        if (!el) return;
        var qtype = detectQType(el);
        el.setAttribute('data-v13-kind', qtype);
        var isT = !!store.tricky[qid];
        var rect = isT && el.getBoundingClientRect ? el.getBoundingClientRect() : { height: 0 };
        var isBig = (rect.height >= 165) ? true : (rect.height > 0 ? false : (qtype === 'single' || qtype === 'multi'));
        if (qtype === 'fill' || qtype === 'judge') isBig = false;
        el.classList.toggle('is-tricky-marked', isT);
        el.classList.toggle('is-tricky-watermark', isT && isBig);
        el.classList.toggle('is-tricky-hollow', isT);
    }

    // Persist the pending selection separately. A draft never affects filtering.
    var drafts = Object.create(null);
    try { Object.assign(drafts,JSON.parse(localStorage.getItem(STATE_KEY+'.pending')||'{}')); } catch(e){}
    function saveDrafts(){
        try{ localStorage.setItem(STATE_KEY+'.pending',JSON.stringify(drafts)); }catch(e){}
    }
    function discardDraft(id){
        if(id in drafts){delete drafts[id];saveDrafts();}
    }
    function blankRange(block,cover){
        var leaf=cover.closest('.leaf');
        if(!leaf) return {slot:Array.from(block.querySelectorAll('.fill-mode-inline .part-tape-cover')).indexOf(cover)};
        var tape=cover.closest('.short-prog-tape'), offset=0;
        if(!tape) return null;
        for(var n=leaf.firstChild;n && n!==tape;n=n.nextSibling){
            var c=n.querySelector && n.querySelector('.part-tape-cover');
            offset+=(c||n).textContent.length;
        }
        var text=cover.textContent;
        if((leaf.dataset.rawText||'').slice(offset,offset+text.length)!==text) return null;
        return {leaf:Array.from(block.querySelectorAll('.tree-container .leaf')).indexOf(leaf),at:offset,text:text};
    }
    function matches(a,b){
        return a && b && a.slot===b.slot && a.leaf===b.leaf && a.at===b.at && a.text===b.text;
    }
    function marksFor(id){return drafts[id] || (store.tricky[id]||{}).ranges || [];}
    function paintMarks(block){
        var id=ensureQid(block), marks=marksFor(id);
        block.querySelectorAll('.short-prog-tape .part-tape-cover,.fill-mode-inline .part-tape-cover').forEach(function(c){
            var key=marks.length && blankRange(block,c);
            c.classList.toggle('word-marked',!!key && marks.some(function(m){return matches(m,key);}));
        });
    }
    function editBlank(block,cover){
        var id=ensureQid(block), key=blankRange(block,cover);
        if(!key || key.slot===-1) return;
        var marks=marksFor(id).slice(), i=marks.findIndex(function(m){return matches(m,key);});
        if(i<0) marks.push(key); else marks.splice(i,1);
        if(!marks.length && !store.tricky[id]) delete drafts[id];
        else drafts[id]=marks;
        saveDrafts();paintMarks(block);
        return i<0;
    }
    function commitBlanks(id){
        var marks=drafts[id];
        if(!marks) return false;
        setTricky(id,!!marks.length,'words');
        if(marks.length){
            store.tricky[id].ranges=marks;
            store.tricky[id].blanks=marks.filter(function(m){return m.slot!=null;}).map(function(m){return m.slot;});
            saveStore();
        }
        discardDraft(id);
        return true;
    }
    function fixedWords(raw,marks,i){
        var chunks=marks.filter(function(m){return m.leaf===i && raw.slice(m.at,m.at+m.text.length)===m.text;})
            .sort(function(a,b){return a.at-b.at;});
        var html='', end=0;
        chunks.forEach(function(m){
            var from=Math.max(end,m.at),to=m.at+m.text.length;
            if(to<=from) return;
            html+=escapeShortHtml(raw.slice(end,from))+wrapShortTape(raw.slice(from,to),false);
            end=to;
        });
        return html+escapeShortHtml(raw.slice(end));
    }
    function restoreWords(block){
        var id=ensureQid(block), marks=(store.tricky[id]||{}).ranges;
        if(!marks || !marks.length) return;
        block.classList.remove('is-tricky-watermark');
        if(block.classList.contains('is-short-progressive')) renderShortProgressiveUnit(block);
        block.querySelectorAll('.fill-mode-inline .part-tape-cover').forEach(function(c,i){
            c.classList.toggle('revealed',!marks.some(function(m){return m.slot===i;}));
        });
        paintMarks(block);
    }
    function setTricky(qid, on, source) {
        if(source!=='words') discardDraft(qid);
        if (!qid) return;
        if (on) {
            // 严格互斥：标易错自动取消已掌握
            delete store.mastered[qid];
            if (!store.tricky[qid]) {
                store.tricky[qid] = { source: source || 'manual', streak: 0, blanks: [] };
            }
            if (store.lastSeenStep[qid] === undefined) {
                store.lastSeenStep[qid] = store.globalStep;
                store.lastSeenAt[qid] = Date.now();
            }
        } else {
            delete store.tricky[qid];
        }
        syncVisualTrickyMarker(qid);
        saveStore();
        if (window.TrickyEngine && typeof window.TrickyEngine.setManualTricky === 'function') {
            window.TrickyEngine.setManualTricky(qid, !!on, source==='words');
        }
        syncFilterUI();
        if (typeof refreshLongScrollBoxBar === 'function') refreshLongScrollBoxBar();
    }

    function setMastered(qid, on) {
        if(on) discardDraft(qid);
        if (!qid) return;
        if (on) {
            // 严格互斥：点已掌握自动移出易错池
            delete store.tricky[qid];
            store.mastered[qid] = true;
            if (store.lastSeenStep[qid] === undefined) {
                store.lastSeenStep[qid] = store.globalStep;
                store.lastSeenAt[qid] = Date.now();
            }
        } else {
            delete store.mastered[qid];
        }
        syncVisualTrickyMarker(qid);
        saveStore();
        syncFilterUI();
        if (typeof refreshLongScrollBoxBar === 'function') refreshLongScrollBoxBar();
    }

    function isTricky(qid) { return !!store.tricky[qid]; }
    function isMastered(qid) { return !!store.mastered[qid]; }

    // 展台一：单空精准标易错 + 父子回退遮盖
    function toggleBlankTricky(qid, blankIdx, forceState) {
        if (!qid) return false;
        var entry = store.tricky[qid];
        var currentlyOn = entry && entry.blanks.indexOf(blankIdx) >= 0;
        var nextOn = (typeof forceState === 'boolean') ? forceState : !currentlyOn;
        if (nextOn) {
            setTricky(qid, true, 'manual');
            entry = store.tricky[qid];
            if (entry.blanks.indexOf(blankIdx) < 0) entry.blanks.push(blankIdx);
        } else if (entry) {
            entry.blanks = entry.blanks.filter(function(i) { return i !== blankIdx; });
        }
        saveStore();
        return nextOn;
    }

    function applyReviewMask(blockEl, qid) {
        if (!blockEl) return;
        var tapes = Array.from(blockEl.querySelectorAll('.part-tape'));
        if (!tapes.length) return;
        var entry = store.tricky[qid];
        var markedBlanks = (entry && entry.blanks && entry.blanks.length > 0) ? entry.blanks : null;
        tapes.forEach(function(t, idx) {
            if (markedBlanks) {
                // 父子回退：标了单空 → 只遮那些空，其余展开
                var shouldMask = markedBlanks.indexOf(idx) >= 0;
                t.classList.toggle('is-masked', shouldMask);
                t.classList.toggle('revealed', !shouldMask);
            } else {
                // 未标具体单空 → 全空正常遮盖
                t.classList.add('is-masked');
                t.classList.remove('revealed');
            }
        });
    }

    // 双冷却判断（题数 AND 分钟）
    function isCooled(qid, nowMs) {
        var stepGap = store.globalStep - (store.lastSeenStep[qid] || 0);
        if (stepGap < cfg.cooldownSteps) return false;
        if (cfg.cooldownMinutes > 0) {
            var lastAt = store.lastSeenAt[qid] || 0;
            if (lastAt > 0 && (nowMs - lastAt) < cfg.cooldownMinutes * 60000) return false;
        }
        return true;
    }

    // 核心算法：老题区间随机抽样（Top-40% 最老窗口，至少 4 题内均匀随机，彻底打破 FIFO）
    function sampleOldestWindow(ids) {
        if (!ids || !ids.length) return null;
        var sorted = ids.slice().sort(function(a, b) {
            return (store.lastSeenStep[a] || 0) - (store.lastSeenStep[b] || 0);
        });
        var winSize = Math.min(sorted.length, Math.max(4, Math.ceil(sorted.length * 0.4)));
        var pickIdx = Math.floor(Math.random() * winSize);
        return sorted[pickIdx];
    }

    function getEmptyExitState() {
        var all = getAllQuestionIds();
        var unmastered = all.filter(function(id) { return !store.mastered[id]; });
        var trickyIds = Object.keys(store.tricky);
        if (trickyIds.length > 0) {
            return { mode: 'active', trickyCount: trickyIds.length, unmasteredCount: unmastered.length };
        }
        if (unmastered.length > 0) {
            return { mode: 'has_unmastered', trickyCount: 0, unmasteredCount: unmastered.length };
        }
        return { mode: 'all_cleared', trickyCount: 0, unmasteredCount: 0 };
    }

    function startRandomSpotCheck(count) {
        var n = count || 20;
        var all = getAllQuestionIds();
        var pool = all.filter(function(id) { return !!store.mastered[id]; });
        if (pool.length < n) pool = all.slice();
        // Fisher-Yates shuffle
        for (var i = pool.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
        }
        store.spotQueue = pool.slice(0, Math.min(n, pool.length));
        return store.spotQueue.slice();
    }

    // 易错专刷核心抽题器（含穿插巩固 + 双冷却 + 老题 Top-40% 随机）
    function drawNextInTrickyMode(nowOverride) {
        var nowMs = nowOverride || Date.now();
        var trickyIds = Object.keys(store.tricky);
        if (!trickyIds.length) {
            return { kind: 'empty', exitState: getEmptyExitState() };
        }

        var cooledTricky = trickyIds.filter(function(id) { return isCooled(id, nowMs); });
        var bufferActive = cfg.bufferEnabled && cfg.bufferThreshold > 0;
        var needBuffer = bufferActive && (store.padRemaining > 0 || (trickyIds.length < cfg.bufferThreshold && cooledTricky.length === 0) || cooledTricky.length === 0);

        if (needBuffer && store.padRemaining > 0) {
            var padPick = pickPadQuestion();
            if (padPick) {
                store.padRemaining = Math.max(0, store.padRemaining - 1);
                store.globalStep += 1;
                store.lastSeenStep[padPick.qid] = store.globalStep;
                store.lastSeenAt[padPick.qid] = nowMs;
                saveStore();
                return padPick;
            }
        }

        // 抽易错题（优先从已过双冷却的候选中按 Top-40% 老题窗口随机抽）
        var candidatePool = cooledTricky.length > 0 ? cooledTricky : trickyIds;
        var chosen = sampleOldestWindow(candidatePool);
        store.globalStep += 1;
        store.lastSeenStep[chosen] = store.globalStep;
        store.lastSeenAt[chosen] = nowMs;

        // 若易错池剩余小于穿插阈值且洗脑开关开启，则安排下一轮穿插 K 道其他题
        if (bufferActive && trickyIds.length < cfg.bufferThreshold) {
            store.padRemaining = cfg.bufferPadCount;
        } else {
            store.padRemaining = 0;
        }
        saveStore();
        return { kind: 'tricky', qid: chosen, cooled: cooledTricky.length > 0 };
    }

    function pickPadQuestion() {
        var all = getAllQuestionIds();
        // ① 优先从未掌握普通题（非易错）中抓
        var unmasteredNormal = all.filter(function(id) { return !store.mastered[id] && !store.tricky[id]; });
        if (unmasteredNormal.length > 0) {
            var pickU = sampleOldestWindow(unmasteredNormal);
            return { kind: 'pad', padSource: 'unmastered', qid: pickU, label: '穿插复习 · 来自待刷题' };
        }
        // ② 外部全掌握 → 从已掌握中按 Top-40% 老题区间随机抓
        var masteredIds = all.filter(function(id) { return !!store.mastered[id] && !store.tricky[id]; });
        if (masteredIds.length > 0) {
            var pickM = sampleOldestWindow(masteredIds);
            return { kind: 'pad', padSource: 'mastered', qid: pickM, label: '穿插复习 · 来自已掌握' };
        }
        return null;
    }

    function recordPadOutcome(qid, isCorrect) {
        store.globalStep += 1;
        store.lastSeenStep[qid] = store.globalStep;
        store.lastSeenAt[qid] = Date.now();
        if (!isCorrect) {
            // 老题遗忘 → 自动回流进易错池（互斥取消已掌握）
            setTricky(qid, true, 'auto');
        }
        saveStore();
    }

    // 长卷易错回炉卡防手滑停留判定（默认 >= 400ms 或已作答）
    function shouldVanishAmbushCard(meta) {
        if (!meta) return false;
        if (meta.answered) return true;
        return (meta.dwellMs || 0) >= 400 && !!meta.interacted;
    }

    // ===== UI 同步：六题型软色标、侧栏「仅未掌握 → ✓ 已掌握」、4 组滚轮、W/S 快捷键 =====
    function syncFilterUI() {
        var filters = document.getElementById('focus-sheet-filters');
        if (filters) {
            Array.from(filters.querySelectorAll('button')).forEach(function(btn) {
                if (btn.textContent.indexOf('仅未掌握') >= 0) {
                    btn.textContent = '✓ 已掌握 (' + Object.keys(store.mastered).length + ')';
                    btn.setAttribute('data-filter-role', 'mastered');
                }
            });
        }
        // 同步侧栏六题型软色标
        var typeMap = { '填空': 'fill', '填空题': 'fill', '单选': 'single', '单选题': 'single', '多选': 'multi', '多选题': 'multi', '判断': 'judge', '判断题': 'judge', '名解': 'cards', '名词解释': 'cards', '简答': 'short', '简答题': 'short', '问答': 'short', '问答题': 'short', '论述': 'short', '论述题': 'short' };
        document.querySelectorAll('#focus-sheet-body .focus-list-tag').forEach(function(el) {
            var t = typeMap[el.textContent.trim()];
            if (t) {
                el.classList.add('type-' + t);
                el.setAttribute('data-qtype', t);
            }
        });
    }

        // ===== 全局自定义快捷键注册表（StudyKeymap · 离线持久化 + 冲突自动互换） =====
    var KEYMAP_STORAGE_KEY = 'study_v13_keymap';
    var DEFAULT_KEYMAP = {
        prev: 'w',
        next: 's',
        stageDown: 'a',
        stageUp: 'd',
        reroll: 'c',
        reveal: ' ',
        tricky: 'f',
        master: 'm',
        explain: 'e'
    };
    var KEYMAP_META = [
        { id: 'prev',      label: '上一题',     desc: '长卷 / 专注向上切题' },
        { id: 'next',      label: '下一题',     desc: '长卷 / 专注向下切题' },
        { id: 'stageDown', label: '降档（轻挖）', desc: '简答/名解降低遮盖档位' },
        { id: 'stageUp',   label: '升档（深挖）', desc: '简答/名解提高遮盖档位' },
        { id: 'reroll',    label: '换一批词',   desc: '简答/名解互补换词' },
        { id: 'reveal',    label: '揭开 / 盖回', desc: '揭开或恢复当前题胶带' },
        { id: 'tricky',    label: '标记易错',   desc: '加入或移出 ★ 易错池' },
        { id: 'master',    label: '标记已掌握', desc: '勾选或取消 ✓ 已掌握' },
        { id: 'explain',   label: '开关解析',   desc: '展开或收起 💡 解析面板' }
    ];
    var _keymap = Object.assign({}, DEFAULT_KEYMAP);
    try {
        var _savedKm = JSON.parse(localStorage.getItem(KEYMAP_STORAGE_KEY) || '{}');
        Object.keys(DEFAULT_KEYMAP).forEach(function(k) {
            if (typeof _savedKm[k] === 'string' && _savedKm[k].length > 0) _keymap[k] = _savedKm[k];
        });
    } catch(e) {}
    function saveKeymap() {
        try { localStorage.setItem(KEYMAP_STORAGE_KEY, JSON.stringify(_keymap)); } catch(e) {}
    }
    function formatKeyLabel(k) {
        if (k === ' ') return 'Space';
        if (k === 'arrowup') return '↑';
        if (k === 'arrowdown') return '↓';
        if (k === 'arrowleft') return '←';
        if (k === 'arrowright') return '→';
        if (k === 'enter') return 'Enter';
        return k.length === 1 ? k.toUpperCase() : k;
    }
    function normalizeEventKey(e) {
        if (e.code === 'Space' || e.key === ' ') return ' ';
        return (e.key || '').toLowerCase();
    }
    window.StudyKeymap = {
        get: function(id) { return _keymap[id] || DEFAULT_KEYMAP[id]; },
        getAll: function() { return Object.assign({}, _keymap); },
        format: formatKeyLabel,
        match: function(e, id) {
            var target = _keymap[id] || DEFAULT_KEYMAP[id];
            if (target === ' ') return e.code === 'Space' || e.key === ' ';
            return (e.key || '').toLowerCase() === target;
        },
        set: function(id, newKey) {
            if (!DEFAULT_KEYMAP.hasOwnProperty(id) || !newKey) return false;
            var oldKey = _keymap[id];
            if (oldKey === newKey) return true;
            // 冲突自动互换
            Object.keys(_keymap).forEach(function(otherId) {
                if (otherId !== id && _keymap[otherId] === newKey) {
                    _keymap[otherId] = oldKey;
                }
            });
            _keymap[id] = newKey;
            saveKeymap();
            return true;
        },
        reset: function() {
            _keymap = Object.assign({}, DEFAULT_KEYMAP);
            saveKeymap();
        }
    };

    function buildWheelControlsInSettings() {
        var modal = document.querySelector('#settings-modal .modal');
        if (!modal || document.getElementById('v13-set-tabs')) return;

        modal.classList.add('v13-plan1-modal');

        // 0. 摘取原生容器，清除废弃的「题型显示模式」开关
        var origClose = modal.querySelector('.modal-close');
        var origTitle = modal.querySelector('.modal-title, h3');
        var origNote  = modal.querySelector('.modal-note');
        var themeWrap = document.getElementById('settings-theme-switcher');
        var dispModes = document.getElementById('settings-display-modes');
        var leftHand  = modal.querySelector('.left-hand-toggle-row');
        var clearBtn  = modal.querySelector('[data-action="clear-all-mastered"]');
        var clearBtnWrap = clearBtn ? clearBtn.parentElement : null;
        var hideBtn   = modal.querySelector('[data-action="toggle-hide-mastered"]');
        var hideBtnWrap = hideBtn ? hideBtn.parentElement : null;

        if (dispModes) { dispModes.innerHTML = ''; dispModes.style.display = 'none'; }
        if (origTitle) origTitle.style.display = 'none';
        if (origNote)  origNote.style.display = 'none';

        var TAB_META = [
            { id: 'pane-appearance', label: '外观', sub: '皮肤与胶带', title: '外观与胶带', desc: '实时舞台 → 全局皮肤 → 胶带三轴' },
            { id: 'pane-study',      label: '节奏', sub: '视图与回炉', title: '刷题与节奏', desc: '阅读视图 → 滚轮回炉 → 快捷行为' },
            { id: 'pane-keys',       label: '按键', sub: '快捷键定制', title: '快捷键定制', desc: '点击键帽直接按新键录制 · 冲突自动互换' },
            { id: 'pane-data',       label: '进度', sub: '同步与管理', title: '进度与同步', desc: '跨设备同步 · 共享进度池 · 数据管理' }
        ];

        // 1. 左侧插件风竖向呼吸导航轨（#v13-set-tabs，支持点击 / 滚轮 / 竖向拖拽）
        var tabsBar = document.createElement('nav');
        tabsBar.id = 'v13-set-tabs';
        tabsBar.className = 'v13-set-tabs v13-station-rail';
        tabsBar.setAttribute('aria-label', '设置分区导航');
        tabsBar.innerHTML =
            '<button type="button" class="v13-set-tab v13-station-btn active" data-pane="pane-appearance">' +
              '<span class="v13-st-icon"><svg viewBox="0 0 24 24"><circle cx="13.5" cy="6.5" r="1.2"/><circle cx="17.5" cy="10.5" r="1.2"/><circle cx="8.5" cy="7.5" r="1.2"/><circle cx="6.5" cy="12.5" r="1.2"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17c2.8 0 5-2.2 5-5 0-5-4.5-9-10-9z"/></svg></span>' +
              '<span class="v13-st-lbl">外观</span><span class="v13-st-sub">皮肤与胶带</span>' +
            '</button>' +
            '<button type="button" class="v13-set-tab v13-station-btn" data-pane="pane-study">' +
              '<span class="v13-st-icon"><svg viewBox="0 0 24 24"><path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M2 14h4"/><path d="M10 8h4"/><path d="M18 16h4"/></svg></span>' +
              '<span class="v13-st-lbl">节奏</span><span class="v13-st-sub">视图与回炉</span>' +
            '</button>' +
            '<button type="button" class="v13-set-tab v13-station-btn" data-pane="pane-keys">' +
              '<span class="v13-st-icon"><svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 15h10"/></svg></span>' +
              '<span class="v13-st-lbl">按键</span><span class="v13-st-sub">快捷键定制</span>' +
            '</button>' +
            '<button type="button" class="v13-set-tab v13-station-btn" data-pane="pane-data">' +
              '<span class="v13-st-icon"><svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M7 16v-4"/><path d="M12 16V8"/><path d="M17 16v-6"/></svg></span>' +
              '<span class="v13-st-lbl">进度</span><span class="v13-st-sub">掌握与清空</span>' +
            '</button>' +
            '<div class="v13-rail-foot" title="在左侧栏上滚动滚轮或上下轻拖即可切换分类">' +
              '<svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v4"/></svg>' +
              '<span>滚轮切栏</span>' +
            '</div>';

        // 2. 右侧方向 A 主内容区
        var rightCol = document.createElement('div');
        rightCol.className = 'v13-station-content';

        var header = document.createElement('div');
        header.className = 'v13-pane-header';
        header.innerHTML =
            '<div class="v13-pane-title-wrap">' +
              '<h3 class="v13-pane-title" id="v13-pane-title">外观与胶带</h3>' +
              '<span class="v13-pane-desc" id="v13-pane-desc">实时舞台 → 全局皮肤 → 胶带三轴</span>' +
            '</div>';
        if (origClose) header.appendChild(origClose);
        rightCol.appendChild(header);

        var bodyWrap = document.createElement('div');
        bodyWrap.className = 'v13-pane-body';
        rightCol.appendChild(bodyWrap);

        var paneApp = document.createElement('div');
        paneApp.id = 'pane-appearance';
        paneApp.className = 'v13-set-pane active';

        var paneStudy = document.createElement('div');
        paneStudy.id = 'pane-study';
        paneStudy.className = 'v13-set-pane';

        var paneKeys = document.createElement('div');
        paneKeys.id = 'pane-keys';
        paneKeys.className = 'v13-set-pane';

        var paneData = document.createElement('div');
        paneData.id = 'pane-data';
        paneData.className = 'v13-set-pane';

        bodyWrap.appendChild(paneApp);
        bodyWrap.appendChild(paneStudy);
        bodyWrap.appendChild(paneKeys);
        bodyWrap.appendChild(paneData);

        modal.insertBefore(tabsBar, modal.firstChild);
        modal.insertBefore(rightCol, tabsBar.nextSibling);

        // ===== Pane 1：外观与胶带（直接接入 04b_theme.js 真实引擎） =====
        if (themeWrap) paneApp.appendChild(themeWrap);

        // ===== Pane 2：刷题与节奏（① 阅读视图 → ② 速度感应滚轮回炉 → ③ 纯点击快捷行为） =====
        var focusRulesHost = document.createElement('div');
        focusRulesHost.id = 'v13-focus-rules-host';
        paneStudy.appendChild(focusRulesHost);

        var lsCtrl = document.createElement('div');
        lsCtrl.className = 'v13-rows-wrap';
        lsCtrl.id = 'v13-ls-ctrl-rows';
        lsCtrl.innerHTML =
            '<div class="v13-p-row" data-ls-only-row>' +
              '<div class="v13-p-lbl"><span class="v13-p-main">长卷聚焦线</span><span class="v13-p-sub" data-ls-only-sub="sight">悬停滚轮切换 4 样式</span></div>' +
              '<div class="v13-seg" data-ls-cfg="sightSkin" data-wheel-group="sightSkin">' +
                '<button type="button" data-val="bookmark"' + (cfg.sightSkin === 'bookmark' ? ' class="active"' : '') + '>书签</button>' +
                '<button type="button" data-val="ruler"' + (cfg.sightSkin === 'ruler' ? ' class="active"' : '') + '>标尺</button>' +
                '<button type="button" data-val="tape"' + (cfg.sightSkin === 'tape' ? ' class="active"' : '') + '>胶带</button>' +
                '<button type="button" data-val="hidden"' + (cfg.sightSkin === 'hidden' ? ' class="active"' : '') + '>隐藏</button>' +
              '</div>' +
            '</div>' +
            '<div class="v13-p-row" data-ls-only-row>' +
              '<div class="v13-p-lbl"><span class="v13-p-main">长卷滚动方式</span><span class="v13-p-sub" data-ls-only-sub="scroll">悬停滚轮切换</span></div>' +
              '<div class="v13-seg" data-ls-cfg="scrollMode" data-wheel-group="scrollMode">' +
                '<button type="button" data-val="free"' + (cfg.scrollMode !== 'step' ? ' class="active"' : '') + '>自由滚动</button>' +
                '<button type="button" data-val="step"' + (cfg.scrollMode === 'step' ? ' class="active"' : '') + '>逐题滚动</button>' +
              '</div>' +
            '</div>';
        lsCtrl.addEventListener('click', function(e) {
            var btn = e.target.closest('button[data-val]');
            if (!btn) return;
            var seg = btn.closest('.v13-seg');
            var key = seg.getAttribute('data-ls-cfg');
            cfg[key] = btn.getAttribute('data-val');
            saveCfg();
            seg.querySelectorAll('button').forEach(function(b) { b.classList.toggle('active', b === btn); });
            applySightlineSkin();
        });
        paneStudy.appendChild(lsCtrl);

        window._v13SyncModeDims = function() {
            var isFocus = document.body && document.body.classList.contains('layout-focus');
            lsCtrl.style.display = isFocus ? 'none' : 'flex';
            var focusRows = document.querySelector('#v13-focus-rules-host .v13-focus-rules-rows');
            if (focusRows) focusRows.style.display = isFocus ? 'flex' : 'none';
        };

        // ② 易错回炉与穿插巩固（完整保留 2 组池子 + 慢滑 ×1 / 快甩 ×3·×5·×8 速度感应加速度）
        var box = document.createElement('div');
        box.id = 'v13-tricky-wheels-box';
        box.className = 'tricky-wheels-box';
        box.innerHTML =
            '<div class="v13-sec-cap"><span>② 易错回炉与穿插巩固（慢滑 ×1 · 快甩 ×3/×5/×8）</span><span class="v13-wheel-tag">🖱️ 滚轮调数 1~100</span></div>' +
            '<div class="v13-wheel-groups-grid">' +
              '<div class="tricky-wheel-group">' +
                '<div class="tricky-wheel-group-hd"><span class="pool-pill tricky-pool">★ 易错池</span> 题少穿插防死背</div>' +
                '<div class="tricky-wheels-grid">' +
                  '<div class="tricky-wheel-cell"><span class="tricky-wheel-label">易错剩几题开启穿插</span><div class="tricky-wheel-wrap"><div class="tricky-wheel-list" data-cfg-key="bufferThreshold"></div></div></div>' +
                  '<div class="tricky-wheel-cell"><span class="tricky-wheel-label">中间插几道其他题</span><div class="tricky-wheel-wrap"><div class="tricky-wheel-list" data-cfg-key="bufferPadCount"></div></div></div>' +
                '</div>' +
              '</div>' +
              '<div class="tricky-wheel-group">' +
                '<div class="tricky-wheel-group-hd"><span class="pool-pill all-pool">待刷池</span> 回炉频率与冷却保护</div>' +
                '<div class="tricky-wheels-grid">' +
                  '<div class="tricky-wheel-cell"><span class="tricky-wheel-label">每刷几题插 1 道易错</span><div class="tricky-wheel-wrap"><div class="tricky-wheel-list" data-cfg-key="interleaveEvery"></div></div></div>' +
                  '<div class="tricky-wheel-cell"><span class="tricky-wheel-label">同题至少隔几分再出</span><div class="tricky-wheel-wrap"><div class="tricky-wheel-list" data-cfg-key="cooldownMinutes"></div></div></div>' +
                '</div>' +
              '</div>' +
            '</div>';
        paneStudy.appendChild(box);

        var wheelSyncFns = [];
        function syncAllWheelsScroll() { wheelSyncFns.forEach(function(fn) { fn(); }); }

        var units = { bufferThreshold: '题', bufferPadCount: '题', interleaveEvery: '题', cooldownSteps: '题', cooldownMinutes: '分' };
        box.querySelectorAll('.tricky-wheel-list').forEach(function(listEl) {
            var key = listEl.getAttribute('data-cfg-key');
            var opts = WHEEL_OPTIONS[key] || [];
            var curIdx = Math.max(0, opts.indexOf(cfg[key]));
            var wheelThrottle = false;
            var programmaticScroll = false;

            function applyIdx(idx) {
                curIdx = Math.max(0, Math.min(opts.length - 1, idx));
                var val = opts[curIdx];
                cfg[key] = val;
                saveCfg();
                listEl.querySelectorAll('.tricky-wheel-item').forEach(function(it) {
                    var on = String(it.getAttribute('data-val')) === String(val);
                    it.style.color = on ? 'var(--accent)' : 'var(--muted, #888)';
                    it.style.opacity = on ? '1' : '0.45';
                    it.style.fontWeight = on ? '800' : '600';
                });
                listEl.setAttribute('data-selected', String(val));
                programmaticScroll = true;
                listEl.scrollTop = curIdx * 22;
                setTimeout(function() { programmaticScroll = false; }, 40);
            }

            opts.forEach(function(v, idx) {
                var item = document.createElement('div');
                item.className = 'tricky-wheel-item';
                item.setAttribute('data-val', String(v));
                item.textContent = (v === 0) ? '关闭' : (v + ' ' + units[key]);
                item.addEventListener('click', function() { applyIdx(idx); });
                listEl.appendChild(item);
            });
            applyIdx(curIdx);
            wheelSyncFns.push(function() { applyIdx(Math.max(0, opts.indexOf(cfg[key]))); });

            // 速度感应滚轮：慢滑 1 格精准微调，快甩自动加速（×3 / ×5 / ×8）
            var lastWheelTs = 0;
            listEl.addEventListener('wheel', function(e) {
                e.preventDefault();
                e.stopPropagation();
                var absY = Math.abs(e.deltaY);
                if (wheelThrottle || absY < 4) return;
                var now = Date.now();
                var dt = now - lastWheelTs;
                lastWheelTs = now;
                var step = 1;
                if (dt <= 40 || absY >= 240) step = 8;
                else if (dt <= 75 || absY >= 160) step = 5;
                else if (dt <= 135 || absY >= 115) step = 3;
                wheelThrottle = true;
                applyIdx(curIdx + (e.deltaY > 0 ? step : -step));
                setTimeout(function() { wheelThrottle = false; }, 38);
            }, { passive: false });

            var scTimer = null;
            listEl.addEventListener('scroll', function() {
                if (programmaticScroll) return;
                clearTimeout(scTimer);
                scTimer = setTimeout(function() {
                    var idx = Math.max(0, Math.min(opts.length - 1, Math.round(listEl.scrollTop / 22)));
                    applyIdx(idx);
                }, 90);
            });
        });

        // ③ 快捷行为（纯点击开关，明确不绑滚轮）
        var quickSec = document.createElement('div');
        quickSec.className = 'v13-quick-actions-sec';
        quickSec.innerHTML = '<div class="v13-sec-cap"><span>③ 快捷行为</span><span class="v13-wheel-tag v13-click-only">仅点击 · 免疫滚轮</span></div>';
        var swBox = document.createElement('div');
        swBox.className = 'v13-rows-wrap v13-click-only-box';
        swBox.innerHTML =
            '<div class="v13-p-row">' +
              '<div class="v13-p-lbl"><span class="v13-p-main">标「✓ 已掌握」后</span></div>' +
              '<div class="v13-seg" data-sw="autoNextOnMastered">' +
                '<button type="button" data-val="true"' + (cfg.autoNextOnMastered !== false ? ' class="active"' : '') + '>标记并下一题</button>' +
                '<button type="button" data-val="false"' + (cfg.autoNextOnMastered === false ? ' class="active"' : '') + '>仅标记</button>' +
              '</div>' +
            '</div>' +
            '<div class="v13-p-row">' +
              '<div class="v13-p-lbl"><span class="v13-p-main">标「★ 易错」后</span></div>' +
              '<div class="v13-seg" data-sw="autoNextOnTricky">' +
                '<button type="button" data-val="true"' + (cfg.autoNextOnTricky ? ' class="active"' : '') + '>标记并下一题</button>' +
                '<button type="button" data-val="false"' + (!cfg.autoNextOnTricky ? ' class="active"' : '') + '>仅标记</button>' +
              '</div>' +
            '</div>';
        swBox.addEventListener('click', function(e) {
            var btn = e.target.closest('button[data-val]');
            if (!btn) return;
            var seg = btn.closest('.v13-seg');
            var key = seg.getAttribute('data-sw');
            cfg[key] = (btn.getAttribute('data-val') === 'true');
            saveCfg();
            seg.querySelectorAll('button').forEach(function(b) { b.classList.toggle('active', b === btn); });
        });
        quickSec.appendChild(swBox);
        if (leftHand) quickSec.appendChild(leftHand);
        paneStudy.appendChild(quickSec);
        // Reuse the live settings controls, including the original event bindings.
        var back=document.createElement('button');
        back.type='button';
        back.className='rhythm-back';
        paneStudy.insertBefore(back,focusRulesHost);
        var returnTo;
        function closeDetail(){
            if(!paneStudy.dataset.detail) return;
            delete paneStudy.dataset.detail;
            modal.classList.remove('rhythm-open');
            focusRulesHost.classList.remove('rules-visible');
            bodyWrap.scrollTop=0;
            if(returnTo) returnTo.focus({preventScroll:true});
        }
        back.onclick=closeDetail;
        ['易错题的加入与移出','易错回炉与穿插频率','标记后的动作'].forEach(function(label,i){
            var btn=document.createElement('button');
            btn.type='button';
            btn.className='rhythm-toggle'+(!i?' rules-toggle':'');
            btn.textContent=label;
            paneStudy.insertBefore(btn,box);
            btn.onclick=function(){
                returnTo=btn;
                back.textContent='‹　'+label;
                back.setAttribute('aria-label','返回节奏，当前为'+label);
                paneStudy.dataset.detail=['rules','review','actions'][i];
                modal.classList.add('rhythm-open');
                focusRulesHost.classList.toggle('rules-visible',i===0);
                bodyWrap.scrollTop=0;
                back.focus({preventScroll:true});
                if(i===1) requestAnimationFrame(syncAllWheelsScroll);
            };
        });
        box.classList.add('rhythm-section');
        quickSec.classList.add('rhythm-section');
        modal.addEventListener('keydown',function(e){
            if(e.key==='Escape' && paneStudy.dataset.detail){e.stopPropagation();closeDetail();}
        },true);

        // ===== Pane 3：快捷键定制（点击键帽录制 · 冲突自动互换 · 零滚动一屏全览） =====
        var recordingActionId = null;
        var keysGrid = document.createElement('div');
        keysGrid.className = 'v13-keys-grid';
        keysGrid.id = 'v13-keys-grid';

        function renderKeysPane() {
            var h = '';
            KEYMAP_META.forEach(function(m) {
                var isRec = (recordingActionId === m.id);
                var kLabel = isRec ? '请按键…' : formatKeyLabel(window.StudyKeymap.get(m.id));
                h += '<div class="v13-key-card' + (isRec ? ' recording' : '') + '">' +
                       '<div class="v13-key-info">' +
                         '<div class="v13-key-name">' + m.label + '</div>' +
                         '<div class="v13-key-desc">' + m.desc + '</div>' +
                       '</div>' +
                       '<button type="button" class="v13-keycap' + (isRec ? ' recording' : '') + '" data-remap-id="' + m.id + '">' + kLabel + '</button>' +
                     '</div>';
            });
            keysGrid.innerHTML = h;
        }
        keysGrid.addEventListener('click', function(e) {
            var btn = e.target.closest('[data-remap-id]');
            if (!btn) return;
            var id = btn.getAttribute('data-remap-id');
            recordingActionId = (recordingActionId === id) ? null : id;
            renderKeysPane();
        });
        document.addEventListener('keydown', function(e) {
            if (!recordingActionId) return;
            e.preventDefault();
            e.stopPropagation();
            if (e.key === 'Escape') {
                recordingActionId = null;
                renderKeysPane();
                return;
            }
            if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
            var nk = normalizeEventKey(e);
            if (!nk) return;
            window.StudyKeymap.set(recordingActionId, nk);
            recordingActionId = null;
            renderKeysPane();
        }, true);

        var keysFoot = document.createElement('div');
        keysFoot.className = 'v13-keys-foot';
        keysFoot.innerHTML =
            '<span class="v13-keys-tip">Esc 取消录制 · 新键位实时生效并自动离线保存</span>' +
            '<button type="button" class="btn v13-keys-reset-btn" id="btn-reset-keymap">↺ 恢复默认键位</button>';
        keysFoot.querySelector('#btn-reset-keymap').addEventListener('click', function() {
            recordingActionId = null;
            window.StudyKeymap.reset();
            renderKeysPane();
        });
        paneKeys.appendChild(keysGrid);
        paneKeys.appendChild(keysFoot);
        renderKeysPane();

        // ===== Pane 4：进度与数据（三色进度条 + 3 数字卡 + 全宽整齐数据管理行） =====
        var progCard = document.createElement('div');
        progCard.className = 'v13-prog-card';
        progCard.innerHTML =
            '<div class="v13-sec-cap" style="margin-bottom:0"><span>全库掌握分布</span><span id="v13-st-pct" style="color:var(--correct,#16a34a);font-weight:700;">已掌握 0%</span></div>' +
            '<div class="v13-prog-track"><div class="v13-prog-m" id="v13-prog-m" style="width:0%"></div><div class="v13-prog-t" id="v13-prog-t" style="width:0%"></div></div>';
        var statWrap = document.createElement('div');
        statWrap.className = 'v13-stat-cards';
        statWrap.id = 'v13-settings-stats';
        statWrap.innerHTML =
            '<div class="v13-stat-card"><div class="v13-stat-num" id="v13-st-todo">-</div><div class="v13-stat-lbl">待刷题目</div></div>' +
            '<div class="v13-stat-card"><div class="v13-stat-num" id="v13-st-tricky" style="color:#d97706">-</div><div class="v13-stat-lbl">★ 易错池</div></div>' +
            '<div class="v13-stat-card"><div class="v13-stat-num" id="v13-st-master" style="color:#16a34a">-</div><div class="v13-stat-lbl">✓ 已掌握</div></div>';
        progCard.appendChild(statWrap);
        paneData.appendChild(progCard);

        var dangerZone = document.createElement('div');
        dangerZone.className = 'v13-danger-zone';
        dangerZone.innerHTML = '<div class="v13-sec-cap" style="margin-bottom:2px"><span>数据管理</span><span class="v13-wheel-tag v13-click-only">仅点击 · 免疫滚轮</span></div>';

        var dangerList = document.createElement('div');
        dangerList.className = 'v13-danger-list';

        var rowTricky = document.createElement('div');
        rowTricky.className = 'v13-danger-item';
        rowTricky.innerHTML =
            '<div class="v13-danger-meta">' +
              '<div class="v13-danger-title">清空所有易错标记</div>' +
              '<div class="v13-danger-desc">仅移出 ★ 易错池，保留所有已掌握进度</div>' +
            '</div>';
        var clearTrickyBtn = document.createElement('button');
        clearTrickyBtn.type = 'button';
        clearTrickyBtn.className = 'btn v13-danger-btn warn';
        clearTrickyBtn.id = 'btn-clear-all-tricky';
        clearTrickyBtn.textContent = '🧹 清空易错标记';
        clearTrickyBtn.addEventListener('click', function() {
            if (window.TrickyEngine && window.TrickyEngine.clearAllTrickyPool) window.TrickyEngine.clearAllTrickyPool();
            Object.keys(store.tricky).forEach(function(k) { setTricky(k, false); });
            refreshSettingsStats();
        });
        rowTricky.appendChild(clearTrickyBtn);
        dangerList.appendChild(rowTricky);

        if (clearBtn) {
            var rowMaster = document.createElement('div');
            rowMaster.className = 'v13-danger-item';
            rowMaster.innerHTML =
                '<div class="v13-danger-meta">' +
                  '<div class="v13-danger-title">清除全部已掌握</div>' +
                  '<div class="v13-danger-desc">重置全库勾选状态，题目全部回到待刷池</div>' +
                '</div>';
            clearBtn.classList.add('v13-danger-btn', 'danger');
            clearBtn.style.width = '';
            clearBtn.textContent = '🗑️ 清除已掌握';
            clearBtn.addEventListener('click', function() {
                setTimeout(function() {
                    Object.keys(store.mastered).forEach(function(k) { delete store.mastered[k]; });
                    saveStore();
                    document.querySelectorAll('.mastered-checkbox.checked').forEach(function(cb) {
                        cb.classList.remove('checked');
                        if ('checked' in cb) cb.checked = false;
                    });
                    document.querySelectorAll('.question-block.mastered, .tree-unit.mastered, [data-mastered]').forEach(function(el) {
                        el.classList.remove('mastered');
                        el.removeAttribute('data-mastered');
                    });
                    if (typeof refreshLongScrollBoxBar === 'function') refreshLongScrollBoxBar();
                    refreshSettingsStats();
                }, 50);
            });
            rowMaster.appendChild(clearBtn);
            dangerList.appendChild(rowMaster);
            if (clearBtnWrap && !clearBtnWrap.children.length) clearBtnWrap.style.display = 'none';
        }
        dangerZone.appendChild(dangerList);
        paneData.appendChild(dangerZone);
        if (hideBtnWrap) { hideBtnWrap.style.display = 'none'; paneData.appendChild(hideBtnWrap); }

        function refreshSettingsStats() {
            var total = getAllBlocks().length;
            var mCnt = document.querySelectorAll('.mastered-checkbox.checked, .mastered-checkbox:checked').length;
            var tCnt = document.querySelectorAll('.is-tricky-marked').length;
            var el1 = document.getElementById('v13-st-todo');
            var el2 = document.getElementById('v13-st-tricky');
            var el3 = document.getElementById('v13-st-master');
            var elPct = document.getElementById('v13-st-pct');
            var elPm = document.getElementById('v13-prog-m');
            var elPt = document.getElementById('v13-prog-t');
            if (el1) el1.textContent = String(Math.max(0, total - mCnt));
            if (el2) el2.textContent = String(tCnt);
            if (el3) el3.textContent = String(mCnt);
            var pct = total > 0 ? Math.round((mCnt / total) * 100) : 0;
            if (elPct) elPct.textContent = '已掌握 ' + pct + '%（' + mCnt + '/' + total + '）';
            if (elPm) elPm.style.width = (total > 0 ? (mCnt / total * 100) : 0).toFixed(1) + '%';
            if (elPt) elPt.style.width = (total > 0 ? (tCnt / total * 100) : 0).toFixed(1) + '%';
        }
        window._v13RefreshSettingsStats = refreshSettingsStats;

        // ===== 左侧呼吸轨切换（点击 + 滚轮 + 竖向拖拽） =====
        function switchTab(targetId) {
            closeDetail();
            var meta = TAB_META.find(function(x) { return x.id === targetId; }) || TAB_META[0];
            tabsBar.querySelectorAll('.v13-set-tab').forEach(function(b) {
                b.classList.toggle('active', b.getAttribute('data-pane') === meta.id);
            });
            [paneApp, paneStudy, paneKeys, paneData].forEach(function(pn) {
                pn.classList.toggle('active', pn.id === meta.id);
            });
            var tEl = document.getElementById('v13-pane-title');
            var dEl = document.getElementById('v13-pane-desc');
            if (tEl) tEl.textContent = meta.title;
            if (dEl) dEl.textContent = meta.desc;
            if (meta.id === 'pane-data') refreshSettingsStats();
            if (meta.id === 'pane-study') setTimeout(syncAllWheelsScroll, 20);
        }

        tabsBar.addEventListener('click', function(e) {
            var t = e.target.closest('.v13-set-tab');
            if (!t) return;
            switchTab(t.getAttribute('data-pane'));
        });

        var railWheelTs = 0;
        tabsBar.addEventListener('wheel', function(e) {
            if (Math.abs(e.deltaY) < 3) return;
            e.preventDefault();
            e.stopPropagation();
            var now = Date.now();
            if (now - railWheelTs < 120) return;
            railWheelTs = now;
            var activeBtn = tabsBar.querySelector('.v13-set-tab.active');
            var ids = TAB_META.map(function(x) { return x.id; });
            var cur = ids.indexOf(activeBtn ? activeBtn.getAttribute('data-pane') : ids[0]);
            var next = Math.max(0, Math.min(ids.length - 1, cur + (e.deltaY > 0 ? 1 : -1)));
            if (next !== cur) switchTab(ids[next]);
        }, { passive: false });

        var railDragY = null;
        tabsBar.addEventListener('pointerdown', function(e) { railDragY = document.body.classList.contains('touch-mode') ? null : e.clientY; });
        tabsBar.addEventListener('pointermove', function(e) {
            if (railDragY === null) return;
            var dy = e.clientY - railDragY;
            if (Math.abs(dy) > 24) {
                var activeBtn = tabsBar.querySelector('.v13-set-tab.active');
                var ids = TAB_META.map(function(x) { return x.id; });
                var cur = ids.indexOf(activeBtn ? activeBtn.getAttribute('data-pane') : ids[0]);
                var next = Math.max(0, Math.min(ids.length - 1, cur + (dy > 0 ? 1 : -1)));
                if (next !== cur) switchTab(ids[next]);
                railDragY = e.clientY;
            }
        });
        window.addEventListener('pointerup', function() { railDragY = null; });

        // ===== 右侧全量滚轮切换委托（外观三轴 + 皮肤 + 阅读模式 + 聚焦线 + 滚动方式 + 入池/毕业线） =====
        var segWheelMap = new WeakMap();
        rightCol.addEventListener('wheel', function(e) {
            var grp = e.target.closest('[data-wheel-group]');
            if (!grp || Math.abs(e.deltaY) < 3) return;
            e.preventDefault();
            e.stopPropagation();
            var now = Date.now();
            var last = segWheelMap.get(grp) || 0;
            if (now - last < 110) return;
            segWheelMap.set(grp, now);

            var gName = grp.getAttribute('data-wheel-group');
            var dir = e.deltaY > 0 ? 1 : -1;
            function cycle(arr, cur) {
                var i = arr.indexOf(cur);
                if (i < 0) i = 0;
                return arr[(i + dir + arr.length) % arr.length];
            }

            var api = window._v13ThemeApi;
            if (gName === 'theme' && api) {
                api.applyTheme(cycle(api.getThemeOrder(), api.getCurrentThemeId()));
            } else if (gName === 'motif' && api) {
                api.setMotif(cycle(api.getMotifOrder(), api.getCurrentMotifId()));
            } else if (gName === 'layout' && api) {
                api.setLayout(cycle(api.getLayoutOrder(), api.getCurrentLayoutId()));
            } else if (gName === 'tint' && api) {
                api.setTint(cycle(api.getTintOrder(), api.getCurrentTintId()));
            } else if (gName === 'focusLayout') {
                var isFocus = document.body && document.body.classList.contains('layout-focus');
                if (typeof window.setFocusMode === 'function') window.setFocusMode(!isFocus);
                if (typeof window.renderThemeSwitcher === 'function') window.renderThemeSwitcher();
            } else if (gName === 'sightSkin') {
                var skins = ['bookmark', 'ruler', 'tape', 'hidden'];
                cfg.sightSkin = cycle(skins, cfg.sightSkin || 'bookmark');
                saveCfg();
                lsCtrl.querySelectorAll('[data-ls-cfg="sightSkin"] button').forEach(function(b) {
                    b.classList.toggle('active', b.getAttribute('data-val') === cfg.sightSkin);
                });
                applySightlineSkin();
            } else if (gName === 'scrollMode') {
                cfg.scrollMode = (cfg.scrollMode === 'step') ? 'free' : 'step';
                saveCfg();
                lsCtrl.querySelectorAll('[data-ls-cfg="scrollMode"] button').forEach(function(b) {
                    b.classList.toggle('active', b.getAttribute('data-val') === cfg.scrollMode);
                });
            } else if (gName === 'trickyTol' && window.TrickyEngine) {
                var curTol = window.TrickyEngine.getTolerance ? window.TrickyEngine.getTolerance() : 2;
                window.TrickyEngine.setTolerance(curTol === 1 ? 2 : 1);
                if (typeof window.renderThemeSwitcher === 'function') window.renderThemeSwitcher();
            } else if (gName === 'trickyGrad' && window.TrickyEngine) {
                var curGrad = window.TrickyEngine.getGraduation ? window.TrickyEngine.getGraduation() : 2;
                window.TrickyEngine.setGraduation(cycle([1, 2, 3], curGrad));
                if (typeof window.renderThemeSwitcher === 'function') window.renderThemeSwitcher();
            }
        }, { passive: false });

        // 初次渲染同步
        if (typeof window.renderThemeSwitcher === 'function') window.renderThemeSwitcher();
        if (typeof window._v13SyncModeDims === 'function') window._v13SyncModeDims();
        refreshSettingsStats();

        var settingsOverlay = document.getElementById('settings-modal');
        if (settingsOverlay && !settingsOverlay._v13Obs) {
            settingsOverlay._v13Obs = new MutationObserver(function() {
                if (settingsOverlay.classList.contains('show') || settingsOverlay.classList.contains('open')) {
                    if (typeof window.renderThemeSwitcher === 'function') window.renderThemeSwitcher();
                    refreshSettingsStats();
                    setTimeout(syncAllWheelsScroll, 30);
                }
            });
            settingsOverlay._v13Obs.observe(settingsOverlay, { attributes: true, attributeFilter: ['class'] });
        }
    }

function initLongScrollSightline() {
        if (document.getElementById('ls-sightline')) return;
        var bar = document.createElement('div');
        bar.id = 'ls-sightline';
        bar.className = 'ls-sightline enabled';
        bar.innerHTML =
            '<div class="ls-sight-inner">' +
                '<div class="ls-sight-wing left"><span class="ls-sight-badge">聚焦线</span><span class="ls-sight-dash"></span></div>' +
                '<div class="ls-sight-wing right"><span class="ls-sight-dash"></span><span class="ls-sight-badge">W/S 切题</span></div>' +
            '</div>';
        document.body.appendChild(bar);
    }

    // ===== 长卷模式：三盒共享切换栏（全部 / ★ 易错 / ✓ 已掌握）与专注模式 100% 同池 =====
    var lsActiveBox = 'all';
    function isBlockMasteredLive(el) {
        if (!el) return false;
        if (el.classList.contains('mastered')) return true;
        var cb = el.querySelector('.mastered-checkbox');
        return !!(cb && (cb.classList.contains('checked') || cb.checked));
    }

    function applySightlineSkin() {
        var bar = document.getElementById('ls-sightline');
        if (!bar) return;
        bar.classList.remove('skin-bookmark', 'skin-ruler', 'skin-tape', 'skin-hidden');
        bar.classList.add('skin-' + (cfg.sightSkin || 'bookmark'));
    }

    function syncSidebarCatalogCounts(secVisibleMap) {
        var sbBody = document.getElementById('sidebar-body');
        if (!sbBody) return;
        var anyChVisible = false;
        sbBody.querySelectorAll('.sidebar-chapter').forEach(function(chEl) {
            var chShown = 0;
            chEl.querySelectorAll('.sidebar-section').forEach(function(secEl) {
                var jump = secEl.querySelector('[data-jump-to]');
                var secId = jump ? jump.getAttribute('data-jump-to') : '';
                var cnt = secVisibleMap[secId] || 0;
                secEl.classList.toggle('v13-pool-empty', cnt === 0);
                var cntEl = secEl.querySelector('.sidebar-count');
                if (cntEl) cntEl.textContent = cnt + '题';
                if (cnt > 0) chShown++;
            });
            chEl.classList.toggle('v13-pool-empty', chShown === 0);
            if (chShown > 0) anyChVisible = true;
        });
        var sbEmpty = sbBody.querySelector('.ls-sidebar-empty');
        if (!sbEmpty) {
            sbEmpty = document.createElement('div');
            sbEmpty.className = 'ls-sidebar-empty';
            sbBody.appendChild(sbEmpty);
        }
        sbEmpty.classList.toggle('show', !anyChVisible);
        sbEmpty.textContent = lsActiveBox === 'tricky' ? '★ 易错池目前为空' :
            (lsActiveBox === 'mastered' ? '✓ 已掌握池目前为空' : '🎉 待刷池已全部清空');
    }

    function applyLongScrollBoxFilter() {
        var blocks = getAllBlocks();
        var shown = 0;
        blocks.forEach(function(el, i) {
            // 如果该题正在长卷伏击传送门里，保持可见
            if (lsActiveAmbush && lsActiveAmbush.origBlk === el) {
                el.style.display = '';
                return;
            }
            var qid = ensureQid(el, i);
            var m = isBlockMasteredLive(el);
            var t = isTricky(qid);
            var ok = true;
            // 严格三池互斥：待刷(!m && !t) / ★ 易错(t && !m) / ✓ 已掌握(m)
            if (lsActiveBox === 'all') ok = (!m && !t);
            else if (lsActiveBox === 'tricky') ok = (t && !m);
            else if (lsActiveBox === 'mastered') ok = m;
            el.style.display = ok ? '' : 'none';
            if (ok) shown++;
        });
        // 模块三：动态统计每个题型段（原生容器 + 已掌握容器合并统计），隐藏 0 题空题型与空章节（正文 + 目录树双联动）
        var secVisibleMap = {};
        document.querySelectorAll('.ch-section-container').forEach(function(sc) {
            var secId = (sc.id || '').replace(/-container$/, '');
            var mc = secId ? document.getElementById(secId + '-mastered-container') : null;
            var scCnt = 0, mcCnt = 0;
            sc.querySelectorAll('.question-block, .tree-unit').forEach(function(q) {
                if (q.style.display !== 'none') scCnt++;
            });
            if (mc) {
                mc.querySelectorAll('.question-block, .tree-unit').forEach(function(q) {
                    if (q.style.display !== 'none') mcCnt++;
                });
                if (lsActiveBox === 'mastered' && mcCnt > 0) {
                    mc.classList.remove('collapsed');
                    mc.style.display = 'block';
                } else {
                    mc.style.display = 'none';
                }
            }
            var totalVis = scCnt + (lsActiveBox === 'mastered' ? mcCnt : 0);
            secVisibleMap[secId] = totalVis;
            sc.classList.toggle('v13-pool-empty', scCnt === 0);
            if (mc) mc.classList.toggle('v13-pool-empty', !(lsActiveBox === 'mastered' && mcCnt > 0));
            var hdr = sc.previousElementSibling;
            if (hdr && hdr.classList && hdr.classList.contains('section-title-flat')) {
                hdr.classList.toggle('v13-pool-empty', totalVis === 0);
                if (totalVis > 0) {
                    hdr.innerHTML = hdr.innerHTML.replace(/[（(]\d+题[）)]/, '（' + totalVis + '题）');
                }
            }
        });
        document.querySelectorAll('.tree-block').forEach(function(tb) {
            var hasAny = false;
            tb.querySelectorAll('.ch-section-container').forEach(function(sc) {
                var secId = (sc.id || '').replace(/-container$/, '');
                if ((secVisibleMap[secId] || 0) > 0) hasAny = true;
            });
            tb.classList.toggle('v13-pool-empty', !hasAny);
        });
        syncSidebarCatalogCounts(secVisibleMap);

        document.body.classList.toggle('ls-pool-is-empty', shown === 0);
        var emptyTip = document.getElementById('ls-empty-tip');
        if (emptyTip) {
            emptyTip.classList.toggle('show', shown === 0);
            if (shown === 0) {
                var msg = lsActiveBox === 'tricky' ? '★ 易错池目前为空（刷题时按 F 可把任意题加入易错池）' :
                    (lsActiveBox === 'mastered' ? '✓ 还没有已掌握的题目（刷题时按 M 可标记已掌握）' : '🎉 待刷池已全部清空！');
                emptyTip.innerHTML = '<div>' + msg + '</div>' +
                    (lsActiveBox !== 'all' ? '<button type="button" class="ls-empty-back-btn" data-action="ls-go-todo">去「待刷」继续刷题</button>' : '');
            }
        }
    }

    function refreshLongScrollBoxBar() {
        var bar = document.getElementById('ls-catalog-tabs');
        if (!bar) return;
        var blocks = getAllBlocks();
        var todoCnt = 0, trickyCnt = 0, masterCnt = 0;
        blocks.forEach(function(el, i) {
            var qid = ensureQid(el, i);
            var m = isBlockMasteredLive(el);
            if (m) masterCnt++;
            else if (isTricky(qid)) trickyCnt++;
            else todoCnt++;
        });
        var bAll = bar.querySelector('[data-ls-box="all"]');
        var bTr = bar.querySelector('[data-ls-box="tricky"]');
        var bMa = bar.querySelector('[data-ls-box="mastered"]');
        if (bAll) { bAll.textContent = '待刷 (' + todoCnt + ')'; bAll.classList.toggle('active', lsActiveBox === 'all'); }
        if (bTr) { bTr.textContent = '★ 易错 (' + trickyCnt + ')'; bTr.classList.toggle('active', lsActiveBox === 'tricky'); }
        if (bMa) { bMa.textContent = '✓ 已掌握 (' + masterCnt + ')'; bMa.classList.toggle('active', lsActiveBox === 'mastered'); }
        if (!document.body.classList.contains('layout-focus')) {
            applyLongScrollBoxFilter();
            setTimeout(function() { if (typeof evaluateAmbushOnScroll === 'function') evaluateAmbushOnScroll(); }, 30);
        }
        if (typeof window._v13RefreshSettingsStats === 'function') window._v13RefreshSettingsStats();
    }

    function initLongScrollBoxBar() {
        if (document.getElementById('ls-catalog-tabs')) return;
        var sidebar = document.getElementById('sidebar');
        if (!sidebar) return;
        var bar = document.createElement('div');
        bar.id = 'ls-catalog-tabs';
        bar.innerHTML =
            '<button type="button" class="ls-box-btn active" data-ls-box="all">待刷</button>' +
            '<button type="button" class="ls-box-btn is-tricky" data-ls-box="tricky">★ 易错 (0)</button>' +
            '<button type="button" class="ls-box-btn is-mastered" data-ls-box="mastered">✓ 已掌握 (0)</button>';
        bar.addEventListener('click', function(e) {
            var btn = e.target.closest('[data-ls-box]');
            if (!btn) return;
            lsActiveBox = btn.getAttribute('data-ls-box');
            if (lsActiveBox === 'tricky') {
                Object.keys(store.tricky).forEach(function(qid) {
                    var b = getBlockById(qid);
                    if (b) resetQuestionBlockForReview(b);
                });
            }
            refreshLongScrollBoxBar();
        });
        document.addEventListener('click', function(e) {
            if (e.target.closest('[data-action="ls-go-todo"]')) {
                lsActiveBox = 'all';
                refreshLongScrollBoxBar();
            }
        });
        var sbBody = document.getElementById('sidebar-body');
        if (sbBody && sbBody.parentNode === sidebar) {
            sidebar.insertBefore(bar, sbBody);
        } else {
            sidebar.appendChild(bar);
        }

        if (!document.getElementById('ls-empty-tip')) {
            var tip = document.createElement('div');
            tip.id = 'ls-empty-tip';
            tip.className = 'ls-empty-tip';
            var container = document.querySelector('.container') || document.body;
            container.appendChild(tip);
        }
        refreshLongScrollBoxBar();
    }

    // ===== 长卷模式：易错回炉盲盒伏击卡（到达黄金基线前完全封印，到基线揭封，滑离自动静默消失） =====
    var lsStepsPassed = 0;
    var lsStepsSinceAmbush = 0;
    var lsLastCountedQid = '';
    var lsActiveAmbush = null; // { cardEl, qid, state: 'sealed'|'unsealed', unsealedAt, interacted, answered }

    function pickEligibleLongScrollTricky(excludeQid) {
        var now = Date.now();
        var eligible = Object.keys(store.tricky).filter(function(qid) {
            if (qid === excludeQid || store.mastered[qid]) return false;
            var blk = getBlockById(qid);
            if (!blk || isBlockMasteredLive(blk)) return false;
            var lastS = (store.lastSeenStep[qid] !== undefined) ? store.lastSeenStep[qid] : -9999;
            var lastT = store.lastSeenAt[qid] || 0;
            var stepOk = (store.globalStep - lastS) >= (cfg.interleaveEvery || 10);
            var timeOk = (cfg.cooldownMinutes > 0) && ((now - lastT) >= cfg.cooldownMinutes * 60 * 1000);
            return stepOk || timeOk;
        });
        if (!eligible.length) return null;
        eligible.sort(function(a, b) { return (store.lastSeenStep[a] || 0) - (store.lastSeenStep[b] || 0); });
        var winSize = Math.min(eligible.length, Math.max(4, Math.ceil(eligible.length * 0.4)));
        return eligible[Math.floor(Math.random() * winSize)];
    }

    function resetQuestionBlockForReview(blk) {
        if (!blk) return;
        if((store.tricky[ensureQid(blk)]||{}).ranges){restoreWords(blk);return;}
        var _qt = blk.getAttribute('data-qtype');
        var _qid = blk.getAttribute('data-qid');
        if (_qt === 'match' && _qid && typeof window.fullShuffle === 'function') {
            try { window.fullShuffle(_qid); } catch (e) {}
            return;
        }
        if (_qt === 'sort' && _qid && typeof window.shufflePositions === 'function') {
            try { window.shufflePositions(_qid); } catch (e) {}
            return;
        }
        // 1) 单选/多选：优先调用原生重置按钮/API（彻底清内部 submitted 状态 + 清红绿 + 真乱序）
        var resetBtn = blk.querySelector('.btn-reset-q, [data-action="resetMulti"], [data-action="resetSingle"]');
        if (resetBtn) {
            try { resetBtn.click(); } catch (e) {}
        }
        var nativeQid = blk.getAttribute('data-qid');
        if (nativeQid && blk.querySelector('.multi-row') && typeof window.resetMulti === 'function') {
            try { window.resetMulti(nativeQid, false, false); } catch (e) {}
        }
        // 兜底清理多选/单选状态类并恢复提交按钮
        blk.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong', 'answered');
        blk.querySelectorAll('.single-row, .multi-row').forEach(function(row) {
            row.classList.remove('selected', 'correct', 'wrong', 'missed', 'disabled');
        });
        var submitBtn = blk.querySelector('.part-submit-btn');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.style.display = '';
        }
        // 2) 填空/判断胶带重新盖上
        blk.querySelectorAll('.part-tape-cover.revealed').forEach(function(c) { c.classList.remove('revealed'); });
        // 3) 简答枝干胶带重新盖上
        blk.querySelectorAll('.part-branch-tape.revealed, .branch-tape.revealed').forEach(function(c) { c.classList.remove('revealed'); });
        // 4) 名词解释翻卡翻回正面
        blk.querySelectorAll('.flip-card.flipped, .compare-flip-card.flipped').forEach(function(c) { c.classList.remove('flipped'); });
        // 5) 收起已展开的解析面板
        blk.querySelectorAll('.explain-text.show, [data-part="explain-toggle-panel"].show').forEach(function(p) {
            p.classList.remove('show');
        });
    }

    function spawnLongScrollAmbush(anchorBlk, forceQid) {
        if (lsActiveAmbush || lsActiveBox !== 'all' || document.body.classList.contains('layout-focus')) return null;
        var qid = forceQid || pickEligibleLongScrollTricky(anchorBlk ? ensureQid(anchorBlk, 0) : '');
        if (!qid) return null;
        var srcBlk = getBlockById(qid);
        if (!srcBlk || !srcBlk.parentNode) return null;

        // 真实 DOM 传送门（零克隆！总题数稳稳 222，100% 复用原生交互逻辑）
        var placeholder = document.createElement('div');
        placeholder.className = 'ls-portal-placeholder';
        placeholder.style.display = 'none';
        srcBlk.parentNode.insertBefore(placeholder, srcBlk);

        var card = document.createElement('div');
        card.className = 'ls-ambush-card is-sealed';
        card.setAttribute('data-ambush-qid', qid);

        var seal = document.createElement('div');
        seal.className = 'ls-ambush-seal';
        seal.innerHTML = '<span>★ 易错回炉盲盒 · 滑到聚焦线自动揭封</span>';

        var body = document.createElement('div');
        body.className = 'ls-ambush-body';
        var hd = document.createElement('div');
        hd.className = 'ls-ambush-hd';
        hd.innerHTML = '<span>★ 易错回炉 · 滑离基线自动静默收起</span>';
        srcBlk.classList.remove('ls-focused', 'focus-active');
        srcBlk.style.display = '';
        resetQuestionBlockForReview(srcBlk);
        body.appendChild(hd);
        body.appendChild(srcBlk);

        card.appendChild(seal);
        card.appendChild(body);

        body.addEventListener('click', function(e) {
            if (!lsActiveAmbush) return;
            lsActiveAmbush.interacted = true;
            if (e.target.closest('.part-tape-cover, .single-row, .multi-row, .part-submit-btn')) {
                lsActiveAmbush.answered = true;
            }
        });
        seal.addEventListener('click', function() { unsealLongScrollAmbush(); });

        var visible = getVisibleLongScrollBlocks();
        var aIdx = visible.indexOf(anchorBlk);
        var insertAfter = visible[Math.min(visible.length - 1, Math.max(0, aIdx + 2))] || anchorBlk;
        if (insertAfter && insertAfter.parentNode) {
            insertAfter.parentNode.insertBefore(card, insertAfter.nextSibling);
        } else {
            document.body.appendChild(card);
        }

        lsStepsSinceAmbush = 0;
        lsActiveAmbush = {
            cardEl: card, origBlk: srcBlk, placeholder: placeholder,
            qid: qid, state: 'sealed', unsealedAt: 0, interacted: false, answered: false
        };
        return lsActiveAmbush;
    }

    function unsealLongScrollAmbush() {
        if (!lsActiveAmbush || lsActiveAmbush.state !== 'sealed') return false;
        lsActiveAmbush.state = 'unsealed';
        lsActiveAmbush.unsealedAt = Date.now();
        lsActiveAmbush.cardEl.classList.remove('is-sealed');
        lsActiveAmbush.cardEl.classList.add('is-unsealed');
        syncVisualTrickyMarker(lsActiveAmbush.qid);
        return true;
    }

    function restoreAmbushNode(amb, compensateScroll) {
        if (!amb) return;
        var card = amb.cardEl;
        var cardRect = card.getBoundingClientRect ? card.getBoundingClientRect() : { top: 0, height: 0 };
        var cardH = (cardRect.height || 0) + 14;
        var isAbove = cardRect.bottom < (window.innerHeight || 800) * 0.35;
        // 将真实题目节点无痕归位回原章节
        if (amb.placeholder && amb.placeholder.parentNode) {
            amb.origBlk.style.display = (lsActiveBox === 'all' && isTricky(amb.qid)) ? 'none' : '';
            amb.placeholder.parentNode.insertBefore(amb.origBlk, amb.placeholder);
            amb.placeholder.parentNode.removeChild(amb.placeholder);
        }
        if (card && card.parentNode) card.parentNode.removeChild(card);
        // 向下锚定防跳屏补偿：卡片在上方滑出消失时，同一帧扣除相同高度，让眼前正看的下一题纹丝不动！
        if (compensateScroll && isAbove && cardH > 0 && typeof window.scrollBy === 'function') {
            try { window.scrollBy(0, -cardH); } catch (e) {}
        }
    }

    function checkVanishLongScrollAmbush(overrideDwellMs) {
        if (!lsActiveAmbush || lsActiveAmbush.state !== 'unsealed') return false;
        var dwellMs = (typeof overrideDwellMs === 'number') ? overrideDwellMs : (Date.now() - lsActiveAmbush.unsealedAt);
        var ok = shouldVanishAmbushCard({
            answered: lsActiveAmbush.answered,
            interacted: lsActiveAmbush.interacted || dwellMs >= 400,
            dwellMs: dwellMs
        });
        if (!ok) return false;
        var amb = lsActiveAmbush;
        store.lastSeenStep[amb.qid] = store.globalStep;
        store.lastSeenAt[amb.qid] = Date.now();
        saveStore();
        lsActiveAmbush = null;
        restoreAmbushNode(amb, true);
        return true;
    }

    function evaluateAmbushOnScroll() {
        if (!lsActiveAmbush || document.body.classList.contains('layout-focus')) return;
        var r = lsActiveAmbush.cardEl.getBoundingClientRect();
        var sightY = (window.innerHeight || 800) * 0.32;
        // 精准对齐 32% 黄金基线：未碰到基线绝不提前揭封！
        var touchesSightline = (r.top <= sightY + 16) && (r.bottom >= 24);
        var leftSightBand = (r.bottom < sightY - 36) || (r.top > sightY + 160);
        if (lsActiveAmbush.state === 'sealed' && touchesSightline) {
            unsealLongScrollAmbush();
        } else if (lsActiveAmbush.state === 'unsealed' && leftSightBand) {
            checkVanishLongScrollAmbush();
        }
    }

    // ===== 长卷模式：黄金基线跟焦 + 统一快捷键（Space/W/S/F/M/E） =====
    var lsFocusedEl = null;
    var lsProgrammaticUntil = 0;

    function hasRealLayout() {
        try { return (document.body && document.body.getBoundingClientRect().height > 0); } catch (e) { return false; }
    }

    function getVisibleLongScrollBlocks() {
        var realLayout = hasRealLayout();
        return getAllBlocks().filter(function(el) {
            if (el.style.display === 'none' || el.classList.contains('v13-pool-empty')) return false;
            if (el.closest('.collapsed, .v13-pool-empty, .ls-ambush-card.is-sealed .ls-ambush-body')) return false;
            var parentHidden = el.parentElement && (el.parentElement.style.display === 'none');
            if (parentHidden) return false;
            if (realLayout) {
                var r = el.getBoundingClientRect();
                if (r.height <= 1) return false;
            }
            return true;
        });
    }

    // 统一停靠点列表：普通可见题 + 盲盒整体（无论封印或揭封，盲盒都只占 1 个停靠点，绝不量隐藏内卡坐标）
    function getVisibleLongScrollStops() {
        var realLayout = hasRealLayout();
        var stops = getVisibleLongScrollBlocks().filter(function(el) {
            return !el.closest('.ls-ambush-card');
        });
        if (lsActiveAmbush && lsActiveAmbush.cardEl && document.body.contains(lsActiveAmbush.cardEl)) {
            var card = lsActiveAmbush.cardEl;
            var ok = !realLayout || card.getBoundingClientRect().height > 1;
            if (ok) stops.push(card);
        }
        if (realLayout) {
            stops.sort(function(a, b) {
                return a.getBoundingClientRect().top - b.getBoundingClientRect().top;
            });
        }
        return stops;
    }

    function syncVanishAmbushForStep() {
        if (!lsActiveAmbush || lsActiveAmbush.state !== 'unsealed') return false;
        var amb = lsActiveAmbush;
        store.lastSeenStep[amb.qid] = store.globalStep;
        store.lastSeenAt[amb.qid] = Date.now();
        saveStore();
        lsActiveAmbush = null;
        // 逐题步进离开盲盒时：不叠加 scrollBy 补偿（避免与紧随其后的 setLongScrollFocus 双重偏移跳题），直接原地收走让紧挨着的下一题顺位补齐到聚焦线！
        restoreAmbushNode(amb, false);
        return true;
    }

    function stepScrollBy(dir) {
        var stops = getVisibleLongScrollStops();
        if (!stops.length) return;
        var realLayout = hasRealLayout();
        var vh = window.innerHeight || 800;
        var sightY = vh * 0.32;
        var targetOffset = Math.round(vh * 0.28);

        // 若正停在已揭封的盲盒上准备往下滑：先记录下一站，再同步收走盲盒并扣高度，避免平滑动画与 scrollBy 打架跳题
        if (dir > 0 && lsActiveAmbush && lsActiveAmbush.state === 'unsealed' && lsActiveAmbush.cardEl) {
            var card = lsActiveAmbush.cardEl;
            var cardIdx = stops.indexOf(card);
            var onAmbush = (lsFocusedEl === card || lsFocusedEl === lsActiveAmbush.origBlk ||
                (realLayout && card.getBoundingClientRect().top <= sightY + 48 && card.getBoundingClientRect().bottom >= sightY - 80));
            if (onAmbush && cardIdx >= 0) {
                var nextAfterAmbush = stops[cardIdx + 1] || null;
                syncVanishAmbushForStep();
                if (nextAfterAmbush && document.body.contains(nextAfterAmbush)) {
                    setLongScrollFocus(nextAfterAmbush, true, 0);
                    return;
                }
                stops = getVisibleLongScrollStops();
                if (!stops.length) return;
            }
        }

        var target = null;
        if (realLayout) {
            // 若视线内有尚未揭封的盲盒且尚未聚焦在它身上，优先停靠并揭封它，绝不跳过
            if (dir > 0 && lsActiveAmbush && lsActiveAmbush.state === 'sealed' && lsActiveAmbush.cardEl) {
                var cr = lsActiveAmbush.cardEl.getBoundingClientRect();
                if (cr.bottom > 0 && cr.top < vh && cr.top >= targetOffset - 120 && lsFocusedEl !== lsActiveAmbush.cardEl) {
                    target = lsActiveAmbush.cardEl;
                }
            }
            // 单向实时几何锚定：以当前聚焦线为准，往下绝不往回弹，往上绝不往下掉
            if (!target && dir > 0) {
                for (var i = 0; i < stops.length; i++) {
                    if (stops[i].getBoundingClientRect().top > targetOffset + 14) {
                        target = stops[i];
                        break;
                    }
                }
                if (!target) target = stops[stops.length - 1];
            } else if (!target) {
                for (var j = stops.length - 1; j >= 0; j--) {
                    if (stops[j].getBoundingClientRect().top < targetOffset - 14) {
                        target = stops[j];
                        break;
                    }
                }
                if (!target) target = stops[0];
            }
        } else {
            var curI = lsFocusedEl ? stops.indexOf(lsFocusedEl) : -1;
            var nextI = Math.max(0, Math.min(stops.length - 1, (curI < 0 ? 0 : curI) + (dir > 0 ? 1 : -1)));
            target = stops[nextI];
        }

        if (target) {
            setLongScrollFocus(target, true, dir);
        }
    }

    function setLongScrollFocus(el, scrollToLine, monotonicDir) {
        if (!el) return;
        if (lsFocusedEl) lsFocusedEl.classList.remove('ls-focused');
        if (lsActiveAmbush && lsActiveAmbush.cardEl) lsActiveAmbush.cardEl.classList.remove('ls-focused');
        var isAmbushCard = (el.classList.contains('ls-ambush-card'));
        el.classList.add('ls-focused');
        lsFocusedEl = el;
        var qid = isAmbushCard ? null : ensureQid(el, 0);
        if (qid && qid !== lsLastCountedQid) {
            lsLastCountedQid = qid;
            lsStepsPassed += 1;
            lsStepsSinceAmbush += 1;
            store.globalStep += 1;
            // 如果之前有一张封印盲盒被跳章甩到很远的地方，先静默回收再生成新的
            if (lsActiveAmbush && lsActiveAmbush.state === 'sealed' && lsActiveAmbush.cardEl) {
                var ar = lsActiveAmbush.cardEl.getBoundingClientRect();
                var vh = window.innerHeight || 800;
                if (ar.bottom < -vh * 1.5 || ar.top > vh * 2.5) {
                    var stale = lsActiveAmbush;
                    lsActiveAmbush = null;
                    restoreAmbushNode(stale, false);
                }
            }
            if (!lsActiveAmbush && lsActiveBox === 'all' && lsStepsSinceAmbush >= (cfg.interleaveEvery || 10)) {
                spawnLongScrollAmbush(el);
            }
        }
        if (scrollToLine) {
            lsProgrammaticUntil = Date.now() + 340;
            try {
                var curY = window.scrollY || window.pageYOffset || 0;
                var r = el.getBoundingClientRect();
                var targetTop = curY + r.top - Math.round((window.innerHeight || 800) * 0.28);
                if (monotonicDir > 0 && targetTop < curY) targetTop = curY;
                if (monotonicDir < 0 && targetTop > curY) targetTop = curY;
                window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
            } catch (e) {
                if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            if (isAmbushCard && lsActiveAmbush && lsActiveAmbush.state === 'sealed') {
                setTimeout(function() {
                    if (lsActiveAmbush && lsActiveAmbush.state === 'sealed') unsealLongScrollAmbush();
                }, 260);
            } else {
                setTimeout(evaluateAmbushOnScroll, 360);
            }
        }
    }

    function triggerPrimaryOnBlock(blk) {
        if (!blk) return;
        var covers = Array.from(blk.querySelectorAll('.part-tape-cover'));
        if (covers.length) {
            var hidden = covers.filter(function(c) { return !c.classList.contains('revealed'); });
            if (hidden.length) hidden[0].click();
            else covers.forEach(function(c) { if (c.classList.contains('revealed')) c.click(); });
            return;
        }
        var bTapes = Array.from(blk.querySelectorAll('.part-branch-tape, .branch-tape'));
        if (bTapes.length) {
            var nextB = bTapes.find(function(b) { return !b.classList.contains('revealed') && b.style.display !== 'none'; });
            if (nextB) nextB.click();
            else bTapes.forEach(function(b) { b.click(); });
            return;
        }
        var mSubmit = blk.querySelector('.part-submit-btn');
        if (mSubmit && !mSubmit.disabled) { mSubmit.click(); return; }
        var singleDone = blk.querySelector('.single-row.correct');
        if (singleDone) {
            var rBtn = blk.querySelector('.btn-reset-q');
            if (rBtn) { rBtn.click(); return; }
        }
        var sCorr = blk.querySelector('.single-row[data-correct="true"]');
        if (sCorr) { sCorr.click(); return; }
        var treeToggle = blk.querySelector('.flip-card, .compare-flip-card, [data-action="toggle-card"], .tree-stem, .card-front');
        if (treeToggle) { treeToggle.click(); }
    }

    document.addEventListener('click', function(e) {
        if (document.body.classList.contains('layout-focus')) return;
        var blk = e.target.closest('.question-block, .tree-unit');
        if (blk) setLongScrollFocus(blk, false);
    }, true);

    var lsScrollRaf = null;
    window.addEventListener('scroll', function() {
        if (document.body.classList.contains('layout-focus') || lsScrollRaf) return;
        lsScrollRaf = requestAnimationFrame(function() {
            lsScrollRaf = null;
            if (Date.now() < lsProgrammaticUntil) { evaluateAmbushOnScroll(); return; }
            var sightY = window.innerHeight * 0.32;
            // Only inspect the reading line. Headers and sealed cards are gaps.
            var hit = null;
            for (var y of [sightY, sightY + 10, sightY - 10]) {
                var node = document.elementFromPoint(window.innerWidth / 2, y);
                hit = node && node.closest('.question-block, .tree-unit');
                if (hit && !hit.closest('.collapsed,.v13-pool-empty,.ls-ambush-card.is-sealed')) break;
                hit = null;
            }
            if (hit && hit !== lsFocusedEl) {
                setLongScrollFocus(hit, false);
            } else if (!hit && lsFocusedEl) {
                lsFocusedEl.classList.remove('ls-focused');
                lsFocusedEl = null;
            }
            evaluateAmbushOnScroll();
        });
    }, { passive: true });

    // 统一左手快捷键（双模式共用：W/S 切题 + Space 揭开/提交 + F 易错 + M 已掌握 + E 解析）
    document.addEventListener('keydown', function(e) {
        var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
        var modalOpen = document.querySelector('#settings-modal.show, #settings-modal.open, .modal-overlay.show, .modal-overlay.open');
        if (modalOpen) return;
        var k = (e.key || '').toLowerCase();

        var km = window.StudyKeymap;
        if (document.body.classList.contains('layout-focus')) {
            if (km ? km.match(e, 'prev') : (k === 'w')) {
                var prevBtn = document.getElementById('focus-prev-btn');
                if (prevBtn && !prevBtn.disabled) { e.preventDefault(); prevBtn.click(); }
            } else if (km ? km.match(e, 'next') : (k === 's')) {
                var nextBtn = document.getElementById('focus-next-btn');
                if (nextBtn && !nextBtn.disabled) { e.preventDefault(); nextBtn.click(); }
            }
            return;
        }

        // 长卷全览模式快捷键（单次按键即刻生效，绝不需连按两次）
        var list = getVisibleLongScrollBlocks();
        if (!list.length) return;
        if (!lsFocusedEl || list.indexOf(lsFocusedEl) < 0) {
            // 自动吸附距 32% 黄金基线最近的可见题
            var sightY = (window.innerHeight || 800) * 0.32;
            var near = list[0], bestD = Infinity;
            list.forEach(function(b) {
                var r = b.getBoundingClientRect();
                var d = Math.abs((r.top + r.height * 0.35) - sightY);
                if (d < bestD) { bestD = d; near = b; }
            });
            setLongScrollFocus(near, false);
        }
        var idx = list.indexOf(lsFocusedEl);

        if ((km ? km.match(e, 'next') : k === 's') || e.key === 'ArrowDown') {
            e.preventDefault();
            stepScrollBy(1);
        } else if ((km ? km.match(e, 'prev') : k === 'w') || e.key === 'ArrowUp') {
            e.preventDefault();
            stepScrollBy(-1);
        } else if (km ? km.match(e, 'reveal') : (e.code === 'Space' || e.key === ' ')) {
            e.preventDefault();
            triggerPrimaryOnBlock(lsFocusedEl);
        } else if (km ? km.match(e, 'master') : (k === 'm')) {
            e.preventDefault();
            var curBlkM = lsFocusedEl;
            var nextBlkM = list[idx + 1] || list[idx - 1] || null;
            var cb = curBlkM.querySelector('.mastered-checkbox');
            if (cb) cb.click();
            var qidM = ensureQid(curBlkM, idx);
            setMastered(qidM, isBlockMasteredLive(curBlkM));
            if (cfg.autoNextOnMastered !== false && nextBlkM) {
                setLongScrollFocus(nextBlkM, true);
            }
        } else if (km ? km.match(e, 'tricky') : (k === 'f')) {
            e.preventDefault();
            var curBlkF = lsFocusedEl;
            var nextBlkF = list[idx + 1] || list[idx - 1] || null;
            var qidF = ensureQid(curBlkF, idx);
            setTricky(qidF, !isTricky(qidF), 'manual');
            if (cfg.autoNextOnTricky && nextBlkF) {
                setLongScrollFocus(nextBlkF, true);
            }
        } else if (km ? km.match(e, 'explain') : (k === 'e')) {
            var eb = lsFocusedEl.querySelector('[data-part="explain-toggle-btn"], .part-info-btn, [data-action="explain"]');
            var ep = lsFocusedEl.querySelector('[data-part="explain-toggle-panel"], .explain-text');
            if (ep && ep.classList.contains('show')) { e.preventDefault(); ep.click(); }
            else if (eb && eb.style.display !== 'none') { e.preventDefault(); eb.click(); }
        }
    });


    // ===== 简答题 & 名词解释 S0→S3 渐进式胶带引擎（互补避重换一批 + 档位条统一滚轮热区） =====
    var SHORT_STOPWORDS = {
        '的':1,'了':1,'和':1,'是':1,'在':1,'与':1,'及':1,'等':1,'为':1,'对':1,'将':1,'把':1,'被':1,'而':1,'且':1,'或':1,
        '中':1,'上':1,'下':1,'有':1,'于':1,'由':1,'可':1,'以':1,'也':1,'都':1,'并':1,'其':1,'之':1,'这':1,'那':1,'个':1,
        '种':1,'条':1,'层':1,'面':1,'点':1,'类':1,'级':1,'处':1,'项':1,'不是':1,'属于':1,'用来':1,'主要':1,'一般':1,'通常':1,
        '经常':1,'尽量':1,'因此':1,'所以':1,'包括':1,'具有':1,'一定':1,'可见':1,'形成':1,'发生':1,'影响':1,'两者':1,'二者':1,
        '没有':1,'之间':1,'之上':1,'之下':1,'以上':1,'以下':1,'往下':1,'来自':1,'区分':1,'判断':1,'相比':1,'一是':1,'二是':1,
        '三是':1,'四是':1,'首先':1,'其次':1,'再次':1,'最后':1,'总之':1,'一种':1,'一门':1,'称为':1,'叫做':1,'指':1
    };
    var SHORT_PUNCT_RE = /^[\s，。；：、（）()—《》“”‘’,.!?;:·\/\-①②③④⑤⑥⑦⑧⑨⑩0-9]+$/;
    var SHORT_ORDINAL_RE = /^(?:第[一二三四五六七八九十百千\d]+[个种条层点类]?|[一二三四五六七八九十]+是|①|②|③|④|⑤|⑥|⑦|⑧|⑨|⑩)$/;

    function escapeShortHtml(s) {
        return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function matchMathSpanAt(str, pos) {
        var rest = str.slice(pos);
        var m = rest.match(/^(?:\$\$[\s\S]+?\$\$|\$(?!\$)[^$\n]+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/);
        return m ? m[0] : '';
    }

    function segmentShortWords(text) {
        var rawTokens = [];
        function pushPlain(slice) {
            if (!slice) return;
            var pushed = false;
            try {
                if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
                    var seg = new Intl.Segmenter('zh-CN', { granularity: 'word' });
                    var it = seg.segment(slice);
                    for (var item of it) {
                        rawTokens.push({ text: item.segment, isWord: !!item.isWordLike });
                    }
                    pushed = true;
                }
            } catch (e) {}
            if (!pushed) {
                var re = /([\u4e00-\u9fa5]{2,4}|[A-Za-z0-9_]+|[^\u4e00-\u9fa5A-Za-z0-9_]+)/g;
                var m;
                while ((m = re.exec(slice)) !== null) {
                    var s = m[0];
                    rawTokens.push({ text: s, isWord: !SHORT_PUNCT_RE.test(s) });
                }
            }
        }
        var idx = 0;
        var last = 0;
        while (idx < text.length) {
            var ch = text[idx];
            if (ch === '$' || ch === '\\') {
                var span = matchMathSpanAt(text, idx);
                if (span) {
                    pushPlain(text.slice(last, idx));
                    rawTokens.push({ text: span, isWord: true });
                    idx += span.length;
                    last = idx;
                    continue;
                }
            }
            idx++;
        }
        pushPlain(text.slice(last));
        return rawTokens;
    }

    // AI 语义词块优先切分器：严格按上游 AI 标定的专业术语边界切分，绝不拦腰斩断术语或公式
    function segmentByAiTerms(body, aiTerms) {
        if (!Array.isArray(aiTerms) || !aiTerms.length) return null;
        var sorted = aiTerms
            .map(function(t) { return String(t || '').trim(); })
            .filter(function(t) { return t.length > 0; })
            .sort(function(a, b) { return b.length - a.length; });
        if (!sorted.length) return null;

        var tokens = [];
        var i = 0;
        var n = body.length;
        var matchedAny = false;
        while (i < n) {
            var mathSpan = (body[i] === '$' || body[i] === '\\') ? matchMathSpanAt(body, i) : '';
            var hit = '';
            for (var k = 0; k < sorted.length; k++) {
                var term = sorted[k];
                if (body.startsWith(term, i) && (!mathSpan || term.length >= mathSpan.length)) {
                    hit = term;
                    break;
                }
            }
            if (hit) {
                tokens.push({ text: hit, isWord: true, isAiTerm: true });
                matchedAny = true;
                i += hit.length;
            } else if (mathSpan) {
                tokens.push({ text: mathSpan, isWord: true, isAiTerm: false });
                i += mathSpan.length;
            } else {
                // 收集非 AI 词块的普通连接文本（按标点与文本拆开，便于 S2 保留标点）
                var ch = body[i];
                var isP = /[，。；：、（）()—《》“”‘’,.!?;:·\/\-\s]/.test(ch);
                if (tokens.length && !tokens[tokens.length - 1].isAiTerm && tokens[tokens.length - 1]._isP === isP) {
                    tokens[tokens.length - 1].text += ch;
                } else {
                    tokens.push({ text: ch, isWord: !isP, isAiTerm: false, _isP: isP });
                }
                i++;
            }
        }
        return matchedAny ? tokens : null;
    }

    // 32 位雪崩混合哈希（彻底解决旧版线性乘法哈希 seed+1 不洗牌的问题）
    function shortHash(str, seed) {
        var h = (seed | 0) ^ 0x9e3779b9;
        for (var i = 0; i < str.length; i++) {
            h = Math.imul(h ^ str.charCodeAt(i), 0x85ebca6b);
            h = (h ^ (h >>> 13)) | 0;
        }
        h = Math.imul(h ^ (h >>> 16), 0xc2b2ae35);
        h = (h ^ (h >>> 16)) >>> 0;
        return h / 4294967296;
    }

    function wrapShortTape(rawText, fullBlind) {
        var clean = escapeShortHtml(rawText);
        var isShort = !fullBlind && rawText.trim().length <= 10;
        return '<span class="part-tape part-tape-inline short-prog-tape' + (fullBlind ? ' is-full-blind' : '') + '">' +
            '<span class="part-tape-cover' + (isShort ? ' tape-short' : '') + '" role="button" tabindex="0">' + clean + '</span>' +
            '</span>';
    }

    function buildProgressiveTapeHTML(rawText, stage, seed, prevState, aiTerms) {
        var text = String(rawText || '').trim();
        if (!text) return { html: '', picked: [] };
        // S3 全盲：整条要点全部盖住
        if (stage >= 3) {
            return { html: wrapShortTape(text, true), picked: [] };
        }
        // 识别冒号前主题引导词（含 "第一，埋藏条件：" / "①内力地质作用：" / "注意事项："），在 S0/S1/S2 保留作记忆骨架锚点
        var prefix = '';
        var body = text;
        var colonM = text.match(/^((?:第[一二三四五六七八九十\d]+[，,、\s]*)?[①②③④⑤⑥⑦⑧⑨⑩\d\.、（）\(\)\s]*[^：:。；]{1,14}[：:])(.*)$/);
        if (colonM && colonM[2] && colonM[2].trim().length >= 4 && (colonM[1].split('$').length % 2 === 1)) {
            prefix = colonM[1];
            body = colonM[2];
        } else {
            var numM = text.match(/^((?:第[一二三四五六七八九十\d]+[，,、\s]*)|(?:[①②③④⑤⑥⑦⑧⑨⑩]\s*))(.*)$/);
            if (numM && numM[2] && numM[2].trim().length >= 4) {
                prefix = numM[1];
                body = numM[2];
            }
        }

        // 优先走 AI 语义词块，老题库无词表时才退回浏览器分词器
        var aiTokens = segmentByAiTerms(body, aiTerms);
        var useAi = !!aiTokens;
        var tokens = aiTokens || segmentShortWords(body);
        if (!tokens.length) return { html: wrapShortTape(text, true), picked: [] };

        var prevSet = {};
        if (prevState && prevState.stage === stage && Array.isArray(prevState.picked)) {
            prevState.picked.forEach(function(idx) { prevSet[idx] = true; });
        }

        var maskFlags = tokens.map(function() { return false; });
        var candidates = [];
        if (useAi) {
            tokens.forEach(function(tk, idx) {
                if (tk.isAiTerm) candidates.push({ idx: idx, text: tk.text, len: tk.text.length });
            });
        } else {
            tokens.forEach(function(tk, idx) {
                var t = tk.text.trim();
                if (!tk.isWord || SHORT_PUNCT_RE.test(t) || SHORT_ORDINAL_RE.test(t)) return;
                if ((stage === 0 || stage === 1) && (t.length < 2 || SHORT_STOPWORDS[t])) return;
                candidates.push({ idx: idx, text: t, len: t.length });
            });
            if (!candidates.length && (stage === 0 || stage === 1)) {
                tokens.forEach(function(tk, idx) {
                    var t = tk.text.trim();
                    if (!tk.isWord || SHORT_PUNCT_RE.test(t) || SHORT_ORDINAL_RE.test(t)) return;
                    if (t.length >= 2) candidates.push({ idx: idx, text: t, len: t.length });
                });
            }
        }

        var pickedIndices = [];
        if (stage === 0 || stage === 1) {
            var ratio = stage === 0 ? 0.35 : 0.65;
            var targetCnt = Math.max(1, Math.round(candidates.length * ratio));
            if (candidates.length >= 2 && targetCnt >= candidates.length) {
                targetCnt = candidates.length - 1;
            }
            // 互补避重排序：上一轮被遮过的词块罚分 -10，强制优先抽上一轮没遮过的词块
            candidates.forEach(function(c) {
                var h = shortHash(c.text + '#' + c.idx + '@' + stage, seed || 1);
                c.rank = (prevSet[c.idx] ? -10 : 0) + h;
            });
            candidates.sort(function(a, b) { return b.rank - a.rank; });
            for (var k = 0; k < Math.min(targetCnt, candidates.length); k++) {
                maskFlags[candidates[k].idx] = true;
                pickedIndices.push(candidates[k].idx);
            }
            // 顿号并列智能处理：若存在「词A、词B、词C」并列项，S1 中挖优先覆盖绝大部分并列项（保留顿号提示项数，换一批轮换留空）
            if (useAi && stage === 1) {
                var enumRuns = [];
                var curRun = [];
                for (var ei = 0; ei < tokens.length; ei++) {
                    if (tokens[ei].isAiTerm) {
                        if (!curRun.length) {
                            curRun.push(ei);
                        } else {
                            var prevIdx = curRun[curRun.length - 1];
                            var between = tokens.slice(prevIdx + 1, ei).map(function(x) { return x.text.trim(); }).join('');
                            if (between === '、') curRun.push(ei);
                            else {
                                if (curRun.length >= 3) enumRuns.push(curRun);
                                curRun = [ei];
                            }
                        }
                    }
                }
                if (curRun.length >= 3) enumRuns.push(curRun);
                enumRuns.forEach(function(run) {
                    // 每次在并列项里最多留 0~1 个作提示（根据 seed 轮换），其余并列项全部挖空
                    var skipPos = (seed % (run.length + 1)); // === run.length 时全挖！
                    run.forEach(function(tokIdx, pos) {
                        maskFlags[tokIdx] = (pos !== skipPos);
                    });
                });
            }
            // S1 合并相邻被遮词块（中间仅隔 1 字连词或空格时连成连续短语胶带，保留顿号/分号/逗号结构提示）
            if (stage === 1) {
                for (var i = 1; i < tokens.length - 1; i++) {
                    if (!maskFlags[i] && maskFlags[i - 1] && maskFlags[i + 1]) {
                        var mid = tokens[i].text.trim();
                        if (mid.length <= 1 && !/[，。；：、（）()]/.test(mid)) maskFlags[i] = true;
                    }
                }
            }
        } else if (stage === 2) {
            // S2 深挖：按分句大片遮盖，精确保留 1~2 个完整词块作骨架钩子（每次换一批必换钩子）
            var hookPool = [];
            tokens.forEach(function(tk, idx) {
                var t = tk.text.trim();
                if (!t) return;
                if (/[，。；：、（）()—《》]/.test(t) || SHORT_ORDINAL_RE.test(t)) return;
                maskFlags[idx] = true;
                if (useAi ? tk.isAiTerm : (tk.isWord && t.length >= 2 && !SHORT_STOPWORDS[t])) {
                    hookPool.push({ idx: idx, text: t });
                }
            });
            var keepCnt = hookPool.length >= 5 ? 2 : (hookPool.length >= 2 ? 1 : 0);
            hookPool.forEach(function(c) {
                var h = shortHash(c.text + '@hook@' + c.idx, seed || 1);
                c.rank = (prevSet[c.idx] ? -10 : 0) + h;
            });
            hookPool.sort(function(a, b) { return b.rank - a.rank; });
            for (var hk = 0; hk < keepCnt; hk++) {
                var hIdx = hookPool[hk].idx;
                maskFlags[hIdx] = false;
                pickedIndices.push(hIdx);
                if (!useAi && hIdx + 1 < tokens.length && maskFlags[hIdx + 1] && tokens[hIdx + 1].text.trim().length === 1 && /^[\u4e00-\u9fa5]$/.test(tokens[hIdx + 1].text.trim())) {
                    maskFlags[hIdx + 1] = false;
                }
            }
        }

        // 桥接两段胶带之间的纯空格
        for (var sp = 1; sp < tokens.length - 1; sp++) {
            if (!maskFlags[sp] && maskFlags[sp - 1] && maskFlags[sp + 1] && /^\s+$/.test(tokens[sp].text)) {
                maskFlags[sp] = true;
            }
        }

        var out = prefix ? '<span class="short-anchor-prefix">' + escapeShortHtml(prefix) + '</span>' : '';
        var buf = '';
        for (var p = 0; p < tokens.length; p++) {
            if (maskFlags[p]) {
                buf += tokens[p].text;
            } else {
                if (buf) {
                    out += wrapShortTape(buf, false);
                    buf = '';
                }
                out += escapeShortHtml(tokens[p].text);
            }
        }
        if (buf) out += wrapShortTape(buf, false);
        return { html: out, picked: pickedIndices };
    }

    function renderShortProgressiveUnit(unit) {
        if (!unit) return;
        var stage = parseInt(unit.getAttribute('data-short-stage') || '0', 10);
        if (isNaN(stage) || stage < 0) stage = 0;
        if (stage > 3) stage = 3;
        var seed = parseInt(unit.getAttribute('data-short-seed') || '1', 10) || 1;
        unit.setAttribute('data-short-stage', String(stage));

        var fixed=(store.tricky[ensureQid(unit)]||{}).ranges;
        unit.classList.toggle('fixed-review',!!fixed);
        var leaves = unit.querySelectorAll('.tree-container .leaf');
        leaves.forEach(function(leaf,i) {
            if (!leaf.hasAttribute('data-raw-text')) {
                var backNode = leaf.querySelector('.leaf-back');
                var rawInit = ((backNode ? backNode.textContent : leaf.textContent) || '').trim();
                leaf.setAttribute('data-raw-text', rawInit);
            }
            var aiTerms = null;
            var rawTerms = leaf.getAttribute('data-ai-terms');
            if (rawTerms) {
                try { aiTerms = JSON.parse(rawTerms); } catch (e) {}
            }
            var raw = leaf.getAttribute('data-raw-text') || '';
            var res = fixed ? {html:fixedWords(raw,fixed,i)} : buildProgressiveTapeHTML(raw, stage, seed, leaf._shortProgPrev || null, aiTerms);
            leaf.innerHTML = res.html;
            leaf._shortProgPrev = { stage: stage, picked: res.picked || [] };
        });

        paintMarks(unit);
        if (typeof window.v13RenderMath === 'function') {
            window.v13RenderMath(unit);
        }
        var bar = unit.querySelector('.short-stage-bar');
        if (bar) {
            bar.setAttribute('data-stage', String(stage));
            bar.querySelectorAll('.short-stage-btn').forEach(function(b) {
                b.classList.toggle('active', parseInt(b.getAttribute('data-stage'), 10) === stage);
            });
            var rerollBtn = bar.querySelector('[data-short-act="reroll"]');
            if (rerollBtn) {
                rerollBtn.disabled = stage >= 3;
                rerollBtn.title = stage >= 3 ? '全盲档已 100% 遮盖，无需换空' : '避开上一批词，重新抽取新空位';
            }
        }
    }

    function stepShortStage(unit, delta) {
        if (!unit || !unit.classList.contains('is-short-progressive')) return false;
        var cur = parseInt(unit.getAttribute('data-short-stage') || '0', 10) || 0;
        var next = Math.max(0, Math.min(3, cur + delta));
        if (next === cur) return false;
        unit.setAttribute('data-short-stage', String(next));
        renderShortProgressiveUnit(unit);
        return true;
    }

    // 把名词解释翻卡（.part-flip-card）也统一接入简答题 S0→S3 渐进胶带结构
    function convertCardUnitToProgressive(unit) {
        var flipCard = unit.querySelector('.part-flip-card, .flip-card');
        if (!flipCard) return false;
        var back = flipCard.querySelector('.part-flip-back, .flip-back');
        if (!back) return false;
        var rawHtml = back.innerHTML || '';
        var parts = rawHtml.split(/<br\s*\/?>\s*原文解析[：:]/i);
        var tmp = document.createElement('div');
        tmp.innerHTML = parts[0] || '';
        var defText = (tmp.textContent || '').trim();
        if (!defText) return false;

        var tc = document.createElement('div');
        tc.className = 'tree-container';
        var tr = document.createElement('div');
        tr.className = 'tree-root';
        var lf = document.createElement('div');
        lf.className = 'leaf';
        lf.setAttribute('data-raw-text', defText);
        var aiT = back.getAttribute('data-ai-terms');
        if (aiT) lf.setAttribute('data-ai-terms', aiT);
        lf.textContent = defText;
        tr.appendChild(lf);
        tc.appendChild(tr);

        flipCard.parentNode.replaceChild(tc, flipCard);

        if (parts.length > 1) {
            var tmpExp = document.createElement('div');
            tmpExp.innerHTML = parts.slice(1).join('<br>');
            var expText = (tmpExp.textContent || '').trim();
            if (expText && typeof getPart === 'function' && getPart('explain-toggle')) {
                var expWrap = document.createElement('div');
                expWrap.className = 'tree-explain-wrap';
                var expCtrl = getPart('explain-toggle').render({ html: escapeShortHtml(expText), label: '\uD83D\uDCA1 \u89E3\u6790' });
                expWrap.appendChild(expCtrl.button);
                expWrap.appendChild(expCtrl.panel);
                unit.appendChild(expWrap);
            }
        }
        return true;
    }

    function initShortProgressiveUnits() {
        document.querySelectorAll('.tree-unit').forEach(function(unit) {
            if (unit.classList.contains('is-short-progressive')) return;
            var leaves = unit.querySelectorAll('.tree-container .leaf');
            if (!leaves.length) {
                if (!convertCardUnitToProgressive(unit)) return;
                leaves = unit.querySelectorAll('.tree-container .leaf');
                if (!leaves.length) return;
            }
            unit.classList.add('is-short-progressive');
            unit.setAttribute('data-short-stage', '0');
            unit.setAttribute('data-short-seed', '1');

            var bar = document.createElement('div');
            bar.className = 'short-stage-bar';
            bar.setAttribute('data-stage', '0');
            bar.title = '鼠标移到此处滚轮可切换难度档位（S0→S3）';
            bar.innerHTML =
                '<div class="short-stage-pills" role="tablist" aria-label="渐进遮盖档位">' +
                '<button type="button" class="short-stage-btn active" data-stage="0">S0 轻挖</button>' +
                '<button type="button" class="short-stage-btn" data-stage="1">S1 中挖</button>' +
                '<button type="button" class="short-stage-btn" data-stage="2">S2 深挖</button>' +
                '<button type="button" class="short-stage-btn" data-stage="3">S3 全盲</button>' +
                '</div>' +
                '<button type="button" class="short-stage-act" data-short-act="reroll" title="避开上一批词，重新抽取新空位">🎲 换一批</button>' +
                '<button type="button" class="short-stage-act" data-short-act="cover" title="盖回本题所有已揭开胶带">🔄 盖回</button>' +
                '<span class="short-stage-hint">滚轮 / A·D 换挡 · C 换一批</span>';

            var stem = unit.querySelector('.stem');
            if (stem && stem.parentNode === unit) {
                stem.insertAdjacentElement('afterend', bar);
            } else {
                unit.insertBefore(bar, unit.firstChild);
            }

            renderShortProgressiveUnit(unit);
        });

        // 统一事件委托：点击切档 / 换一批 / 盖回 / 点胶带揭开
        // 专注模式底部快捷键栏动态同步（仅渐进胶带题型显示 A/D 换挡 · C 换一批）
        if (!window._v13ProgKbdObs) {
            window._v13ProgKbdObs = true;
            var syncProgKbd = function() {
                var progKbd = document.getElementById('focus-kbd-prog');
                if (!progKbd) return;
                var act = document.querySelector('.focus-active');
                progKbd.style.display = (act && act.classList.contains('is-short-progressive')) ? '' : 'none';
            };
            var containerEl = document.querySelector('.container');
            if (containerEl) {
                new MutationObserver(syncProgKbd).observe(containerEl, { attributes: true, subtree: true, attributeFilter: ['class'] });
            }
            setTimeout(syncProgKbd, 60);
        }
        if (!window._v13ShortProgBound) {
            window._v13ShortProgBound = true;
            document.addEventListener('click', function(e) {
                var btn = e.target.closest('.short-stage-btn');
                if (btn) {
                    e.stopPropagation();
                    var u = btn.closest('.tree-unit.is-short-progressive');
                    if (u) {
                        u.setAttribute('data-short-stage', btn.getAttribute('data-stage') || '0');
                        renderShortProgressiveUnit(u);
                    }
                    return;
                }
                var actBtn = e.target.closest('.short-stage-act');
                if (actBtn && !actBtn.disabled) {
                    e.stopPropagation();
                    var u2 = actBtn.closest('.tree-unit.is-short-progressive');
                    if (u2) {
                        var act = actBtn.getAttribute('data-short-act');
                        if (act === 'reroll') {
                            var s = (parseInt(u2.getAttribute('data-short-seed') || '1', 10) || 1) + 1;
                            u2.setAttribute('data-short-seed', String(s));
                            renderShortProgressiveUnit(u2);
                        } else if (act === 'cover') {
                            u2.querySelectorAll('.part-tape-cover.revealed').forEach(function(c) { c.classList.remove('revealed'); });
                        }
                    }
                    return;
                }
                var cover = e.target.closest('.tree-unit.is-short-progressive .part-tape-cover');
                if (cover) {
                    e.stopPropagation();
                    cover.classList.toggle('revealed');
                }
            }, true);

            // 双模式统一滚轮热区：仅当鼠标悬停在「难度档位条（.short-stage-bar）」上滚轮才换挡，卡片正文与页面空白处永不抢滚动
            var lastWheelStageAt = 0;
            document.addEventListener('wheel', function(e) {
                var bar = e.target.closest('.short-stage-bar');
                if (!bar) return;
                var unit = bar.closest('.tree-unit.is-short-progressive');
                if (!unit) return;
                if (Math.abs(e.deltaY) < 4) return;
                e.preventDefault();
                e.stopPropagation();
                var now = Date.now();
                if (now - lastWheelStageAt < 180) return;
                lastWheelStageAt = now;
                stepShortStage(unit, e.deltaY > 0 ? 1 : -1);
            }, { passive: false, capture: true });

            // 键盘 A / D 降档升档（双模式通用）
            document.addEventListener('keydown', function(e) {
                if (e.metaKey || e.ctrlKey || e.altKey) return;
                var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
                if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
                var modalOpen = document.querySelector('#settings-modal.show, #settings-modal.open, .modal-overlay.show, .modal-overlay.open');
                if (modalOpen) return;
                var km3 = window.StudyKeymap;
                var isDown = km3 ? km3.match(e, 'stageDown') : ((e.key || '').toLowerCase() === 'a');
                var isUp = km3 ? km3.match(e, 'stageUp') : ((e.key || '').toLowerCase() === 'd');
                var isReroll = km3 ? km3.match(e, 'reroll') : ((e.key || '').toLowerCase() === 'c');
                if (!isDown && !isUp && !isReroll) return;
                var activeShort = document.body.classList.contains('layout-focus')
                    ? document.querySelector('.tree-unit.focus-active.is-short-progressive')
                    : (lsFocusedEl && lsFocusedEl.classList && lsFocusedEl.classList.contains('is-short-progressive') ? lsFocusedEl : null);
                if (!activeShort) return;
                e.preventDefault();
                if (isReroll) {
                    var curStage = parseInt(activeShort.getAttribute('data-short-stage') || '0', 10) || 0;
                    if (curStage >= 3) return;
                    var s = (parseInt(activeShort.getAttribute('data-short-seed') || '1', 10) || 1) + 1;
                    activeShort.setAttribute('data-short-seed', String(s));
                    renderShortProgressiveUnit(activeShort);
                } else {
                    stepShortStage(activeShort, isUp ? 1 : -1);
                }
            });
        }
    }

    var coreInitialized = false;
    function initUnifiedCore() {
        if (coreInitialized) return;
        coreInitialized = true;
        getAllBlocks().forEach(function(el, i) {
            var qid = ensureQid(el, i);
            if (isBlockMasteredLive(el)) store.mastered[qid] = true;
            syncVisualTrickyMarker(qid, el);
        });
        syncFilterUI();
        buildWheelControlsInSettings();
        initLongScrollSightline();
        applySightlineSkin();
        initLongScrollBoxBar();
        initShortProgressiveUnits();
        // 电脑宽屏默认常驻长卷目录（可点目录按钮/关闭键自由切换）
        if (window.innerWidth >= 1200 && !document.body.classList.contains('layout-focus')) {
            document.body.classList.add('ls-sidebar-pinned');
            if (typeof window.updateSidebar === 'function') window.updateSidebar();
            refreshLongScrollBoxBar();
        }
        if (!document._v13DesktopSidebarBound) {
            document._v13DesktopSidebarBound = true;
            document.addEventListener('click', function(e) {
                if (window.innerWidth < 1200 || document.body.classList.contains('layout-focus')) return;
                if (e.target.closest('#btn-dir, [data-action="openSidebar"], [data-action="open-sidebar"]')) {
                    e.preventDefault(); e.stopPropagation();
                    document.body.classList.toggle('ls-sidebar-pinned');
                    var sb = document.getElementById('sidebar');
                    if (sb) sb.classList.remove('open');
                    if (typeof window.updateSidebar === 'function') window.updateSidebar();
                    refreshLongScrollBoxBar();
                } else if (e.target.closest('.sidebar-close, [data-action="close-sidebar"]')) {
                    e.preventDefault(); e.stopPropagation();
                    document.body.classList.remove('ls-sidebar-pinned');
                    var sb2 = document.getElementById('sidebar');
                    if (sb2) sb2.classList.remove('open');
                }
            }, true);
            // 逐题滚动模式监听（仅在设置选「逐题滚动」时生效）
            var lsStepWheelLock = false;
            window.addEventListener('wheel', function(e) {
                if (document.body.classList.contains('layout-focus') || cfg.scrollMode !== 'step') return;
                if (e.target && e.target.closest('#sidebar, #settings-modal, .tricky-wheel-list')) return;
                if (Math.abs(e.deltaY) < 15) return;
                e.preventDefault();
                if (lsStepWheelLock) return;
                lsStepWheelLock = true;
                stepScrollBy(e.deltaY > 0 ? 1 : -1);
                setTimeout(function() { lsStepWheelLock = false; }, 180);
            }, { passive: false });
        }

        // 快选面板内注入目录树「展开 / 收起」（严格只操控左侧目录树，绝不动右边长卷正文）
        function injectQuickSheetTreeFoldButtons() {
            var sheet = document.getElementById('sidebar-quick-sheet');
            if (!sheet) return;
            var titleRow = sheet.querySelector('.sidebar-type-bar-title');
            if (!titleRow || titleRow.querySelector('.sidebar-tree-fold-switch')) return;
            var modeSwitch = titleRow.querySelector('.sidebar-type-mode-switch');
            var foldWrap = document.createElement('span');
            foldWrap.className = 'sidebar-tree-fold-switch';
            foldWrap.style.cssText = 'display:inline-flex;gap:4px;margin-left:auto;margin-right:6px;';
            foldWrap.innerHTML =
                '<button type="button" class="sidebar-type-mode-btn" data-action="sidebar-expand-all" title="展开全部目录章">展开</button>' +
                '<button type="button" class="sidebar-type-mode-btn" data-action="sidebar-collapse-all" title="收起全部目录章">收起</button>';
            if (modeSwitch) {
                titleRow.insertBefore(foldWrap, modeSwitch);
            } else {
                titleRow.appendChild(foldWrap);
            }
        }
        function setSidebarTreeFoldAll(expand) {
            var body = document.getElementById('sidebar-body');
            if (!body) return;
            var foldState = {};
            body.querySelectorAll('[data-side-fold]').forEach(function(a) {
                var id = a.getAttribute('data-side-fold');
                var cd = document.getElementById('side-children-' + id);
                if (cd) cd.style.display = expand ? '' : 'none';
                a.textContent = expand ? '▼' : '▶';
                foldState[id] = !!expand;
            });
            try { localStorage.setItem('sidebarFold', JSON.stringify(foldState)); } catch (e) {}
        }
        if (typeof window.renderSidebarQuickSheet === 'function' && !window.renderSidebarQuickSheet._v13TreeFoldWrapped) {
            var _origQuick = window.renderSidebarQuickSheet;
            window.renderSidebarQuickSheet = function() {
                var r = _origQuick.apply(this, arguments);
                injectQuickSheetTreeFoldButtons();
                return r;
            };
            window.renderSidebarQuickSheet._v13TreeFoldWrapped = true;
        }
        injectQuickSheetTreeFoldButtons();
        if (!document._v13TreeFoldBound) {
            document._v13TreeFoldBound = true;
            document.addEventListener('click', function(e) {
                if (e.target.closest('[data-action="sidebar-expand-all"]')) {
                    e.preventDefault(); e.stopPropagation();
                    setSidebarTreeFoldAll(true);
                } else if (e.target.closest('[data-action="sidebar-collapse-all"]')) {
                    e.preventDefault(); e.stopPropagation();
                    setSidebarTreeFoldAll(false);
                }
            }, true);
        }

        var sbBodyObsTarget = document.getElementById('sidebar-body');
        if (sbBodyObsTarget && !sbBodyObsTarget._v13SbObs) {
            sbBodyObsTarget._v13SbObs = new MutationObserver(function() {
                if (!document.body.classList.contains('layout-focus')) {
                    setTimeout(refreshLongScrollBoxBar, 10);
                }
            });
            sbBodyObsTarget._v13SbObs.observe(sbBodyObsTarget, { childList: true });
        }
        if (!document._v13MasterSyncBound) {
            document._v13MasterSyncBound = true;
            document.addEventListener('click', function(e) {
                var cb = e.target.closest('.mastered-checkbox');
                if (!cb) return;
                var blk = cb.closest('.question-block, .tree-unit');
                if (!blk) return;
                setTimeout(function() {
                    var qid = ensureQid(blk, 0);
                    setMastered(qid, isBlockMasteredLive(blk));
                }, 30);
            });
            if (window.Signal && typeof window.Signal.on === 'function') {
                window.Signal.on('stats-updated', function() {
                    if (!document.body.classList.contains('layout-focus')) {
                        setTimeout(refreshLongScrollBoxBar, 20);
                    }
                });
            }
        }
        var sheetBody = document.getElementById('focus-sheet-body');
        if (sheetBody && !sheetBody._v13TypeObs) {
            sheetBody._v13TypeObs = new MutationObserver(function() { syncFilterUI(); });
            sheetBody._v13TypeObs.observe(sheetBody, { childList: true, subtree: true });
        }
    }

    document.addEventListener('DOMContentLoaded', function() { setTimeout(initUnifiedCore, 30); });
    window.addEventListener('load', initUnifiedCore);
    if (document.readyState !== 'loading') { setTimeout(initUnifiedCore, 30); }

    // 暴露标准化的统一内核 API（供两壳与自动化验收脚本调用）
    window.FocusTrickyEngine = {
        editBlank:editBlank,commitBlanks:commitBlanks,paintMarks:paintMarks,restoreWords:restoreWords,
        pendingWords:function(id){return !!drafts[id];},
        getConfig: function() { return Object.assign({}, cfg); },
        setConfig: function(patch) {
            if (patch && typeof patch === 'object') {
                Object.assign(cfg, patch);
                saveCfg();
            }
            return Object.assign({}, cfg);
        },
        getAllQuestionIds: getAllQuestionIds,
        getAllTrickyIds: function() { return Object.keys(store.tricky); },
        resetQuestionBlock: resetQuestionBlockForReview,
        syncAllVisuals: function() {
            getAllBlocks().forEach(function(el, i) {
                var qid = ensureQid(el, i);
                if (isBlockMasteredLive(el)) store.mastered[qid] = true;
                else delete store.mastered[qid];
                syncVisualTrickyMarker(qid, el);
            });
            refreshLongScrollBoxBar();
        },
        longScrollAmbush: {
            leaveLongMode: function() {
                if (lsScrollRaf) cancelAnimationFrame(lsScrollRaf);
                lsScrollRaf = null;
                if (lsFocusedEl) lsFocusedEl.classList.remove('ls-focused');
                lsFocusedEl = null;
                // The inserted review owns the original question node. Return it
                // before the focus shell hides all long-mode review wrappers.
                var amb = lsActiveAmbush;
                lsActiveAmbush = null;
                if (amb) restoreAmbushNode(amb,false);
            },
            spawn: spawnLongScrollAmbush,
            unseal: unsealLongScrollAmbush,
            checkVanish: checkVanishLongScrollAmbush,
            evaluateOnScroll: evaluateAmbushOnScroll,
            getActive: function() { return lsActiveAmbush; },
            setBox: function(box) { lsActiveBox = box; refreshLongScrollBoxBar(); }
        },
        // Snapshot only this question; unrelated progress must survive an undo.
        captureReviewUndo: function(id) {
            var before = JSON.stringify(store.tricky[id] || null);
            var mastered = !!store.mastered[id];
            return function() {
                setMastered(id, mastered);
                var entry = JSON.parse(before);
                setTricky(id, !!entry);
                if (entry) {
                    store.tricky[id] = entry;
                    syncVisualTrickyMarker(id);
                    saveStore();
                }
            };
        },
        isTricky: isTricky,
        isMastered: isMastered,
        setTricky: setTricky,
        setMastered: setMastered,
        toggleBlankTricky: toggleBlankTricky,
        applyReviewMask: applyReviewMask,
        getEmptyExitState: getEmptyExitState,
        startRandomSpotCheck: startRandomSpotCheck,
        drawNextInTrickyMode: drawNextInTrickyMode,
        recordPadOutcome: recordPadOutcome,
        shouldVanishAmbushCard: shouldVanishAmbushCard,
        // 测试辅助方法
        setLastSeenForTest: function(qid, step, tsMs) {
            store.lastSeenStep[qid] = step;
            store.lastSeenAt[qid] = (tsMs !== undefined) ? tsMs : 0;
        },
        setGlobalStepForTest: function(step) { store.globalStep = step; },
        markAllMasteredForTest: function(on) {
            getAllQuestionIds().forEach(function(id) { setMastered(id, !!on); });
        },
        resetAllForTest: function() {
            store.globalStep = 0;
            store.padRemaining = 0;
            store.mastered = {};
            store.tricky = {};
            store.lastSeenStep = {};
            store.lastSeenAt = {};
            store.spotQueue = null;
            Object.assign(cfg, DEFAULT_CFG);
            getAllBlocks().forEach(function(el, i) { syncVisualTrickyMarker(ensureQid(el, i), el); });
            syncFilterUI();
        }
    };
})();
</script>


