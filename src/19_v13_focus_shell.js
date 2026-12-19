<script id="focus-mode-v13-js">
/* ==================== 单题专注流 + 每题独立冷却计数器双池易错引擎（打样） ==================== */
(function() {
    var FOCUS_STORAGE_KEY = 'study_focus_mode_v13';
    var SIDEBAR_COLLAPSED_KEY = 'study_focus_sidebar_collapsed_v13';
    var LAST_QID_KEY = 'study_focus_last_qid_v13';
    var TRICKY_STORE_KEY = 'study_tricky_engine_v13';

    var COOLDOWN_MIN_STEPS = 15;
    var COOLDOWN_MAX_STEPS = 15;
    var COOLDOWN_MS = 10 * 60 * 1000; // 10 分钟时间冷却兜底
    var stepsSinceLastInject = 0;

    function getLiveTrickyCfg() {
        var c = (window.FocusTrickyEngine && typeof window.FocusTrickyEngine.getConfig === 'function')
            ? window.FocusTrickyEngine.getConfig() : {};
        return {
            interleaveEnabled: (typeof c.interleaveEnabled === 'boolean') ? c.interleaveEnabled : true,
            interleaveEvery: (typeof c.interleaveEvery === 'number' && c.interleaveEvery >= 1) ? c.interleaveEvery : 10,
            cooldownSteps: (typeof c.cooldownSteps === 'number' && c.cooldownSteps >= 1) ? c.cooldownSteps : 15,
            cooldownMinutes: (typeof c.cooldownMinutes === 'number' && c.cooldownMinutes >= 0) ? c.cooldownMinutes : 10,
            bufferPadCount: (typeof c.bufferPadCount === 'number' && c.bufferPadCount >= 1) ? c.bufferPadCount : 3
        };
    }

    var focusActive = false;
    var sidebarCollapsed = false;
    var unmasteredOnly = false;
    var activeTypeFilter = 'all';
    var currentIdx = 0;
    var activeInjectedQid = null;
    var activeInjectedSource = null; // 'manual' | 'auto'
    var stickyTrickyUid = null;      // 「仅标记」模式下原地停留的当前题，切走即归入易错池
    var wheelLock = false;
    var lastAutoPickTick = 0;

    // ─── 1. 持久化易错状态机（每道题独立冷却计数器 + 父子空级映射） ───
    var state = {
        sessionStep: 0,
        tolerance: 2,     // 自动入池容忍度：错 2 次进池（防手滑）
        graduation: 2,    // 自动毕业线：连对 2 次出池
        manual: {},       // qid -> { blanks: [], lastSeenStep, lastSeenAt, cooldownTarget }
        auto: {},         // qid -> { wrongCount, streak, active, lastSeenStep, lastSeenAt, cooldownTarget }
    };
    function loadState() {
        try {
            var raw = localStorage.getItem(TRICKY_STORE_KEY);
            if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    state.sessionStep = parsed.sessionStep || 0;
                    state.tolerance = parsed.tolerance || 2;
                    state.graduation = parsed.graduation || 2;
                    state.manual = parsed.manual || {};
                    state.auto = parsed.auto || {};
                }
            }
            sidebarCollapsed = (localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1');
        } catch(e) {}
    }
    function saveState() {
        try { localStorage.setItem(TRICKY_STORE_KEY, JSON.stringify(state)); } catch(e) {}
    }
    loadState();

    function randCooldown() {
        return getLiveTrickyCfg().cooldownSteps;
    }

    var questionNodes;
    function getAllNativeBlocks() {
        if (document.readyState !== 'loading') {
            if (!questionNodes || !questionNodes.length) questionNodes = Array.from(document.querySelectorAll('.question-block, .tree-unit'));
            return questionNodes;
        }
        return Array.prototype.slice.call(document.querySelectorAll('.question-block, .tree-unit'));
    }

    function getBlockId(block, fallbackIdx) {
        if (!block) return '';
        if (block.dataset.focusUid) return block.dataset.focusUid;
        var uid = block.getAttribute('data-qid') || block.getAttribute('data-tree-id') || block.dataset.judgeId || block.dataset.fillId || block.id;
        if (!uid) {
            var idx = (typeof fallbackIdx === 'number') ? fallbackIdx : getAllNativeBlocks().indexOf(block);
            uid = 'q-' + idx;
        }
        block.dataset.focusUid = uid;
        return uid;
    }

    function findBlockByUid(uid) {
        var all = getAllNativeBlocks();
        for (var i = 0; i < all.length; i++) {
            if (getBlockId(all[i], i) === uid) return all[i];
        }
        return null;
    }

    function isManualTricky(uid) { return !!state.manual[uid]; }
    function isAutoTricky(uid) { return !!(state.auto[uid] && state.auto[uid].active); }
    function isAnyTricky(uid) { return isManualTricky(uid) || isAutoTricky(uid); }

    function getTrickyCount() {
        var seen = {};
        var n = 0;
        Object.keys(state.manual).forEach(function(k) { seen[k] = 1; n++; });
        Object.keys(state.auto).forEach(function(k) { if (state.auto[k].active && !seen[k]) { seen[k] = 1; n++; } });
        return n;
    }

    function markManualTricky(uid, blankIdx) {
        if (!uid) return;
        var rec = state.manual[uid];
        if (!rec) {
            rec = { blanks: [], lastSeenStep: state.sessionStep, lastSeenAt: Date.now(), cooldownTarget: randCooldown() };
            state.manual[uid] = rec;
        } else {
            rec.lastSeenStep = state.sessionStep;
            rec.lastSeenAt = Date.now();
            rec.cooldownTarget = randCooldown();
        }
        if (typeof blankIdx === 'number' && rec.blanks.indexOf(blankIdx) < 0) {
            rec.blanks.push(blankIdx);
            rec.blanks.sort(function(a, b) { return a - b; });
        }
        saveState();
    }

    function unmarkManualTricky(uid, blankIdx) {
        if (!uid || !state.manual[uid]) return;
        if (typeof blankIdx === 'number') {
            var arr = state.manual[uid].blanks || [];
            var pos = arr.indexOf(blankIdx);
            if (pos >= 0) arr.splice(pos, 1);
            if (arr.length === 0) delete state.manual[uid];
        } else {
            delete state.manual[uid];
        }
        saveState();
    }

    function clearAllTrickyFor(uid) {
        delete state.manual[uid];
        if (state.auto[uid]) {
            state.auto[uid].active = false;
            state.auto[uid].streak = 0;
        }
        saveState();
    }

    function recordObjectiveWrong(uid) {
        if (!uid) return;
        var rec = state.auto[uid] || { wrongCount: 0, streak: 0, active: false, lastSeenStep: state.sessionStep, lastSeenAt: Date.now(), cooldownTarget: randCooldown() };
        rec.wrongCount += 1;
        rec.streak = 0;
        rec.lastSeenStep = state.sessionStep;
        rec.lastSeenAt = Date.now();
        rec.cooldownTarget = randCooldown();
        if (rec.wrongCount >= state.tolerance) {
            rec.active = true;
            if (window.FocusTrickyEngine) window.FocusTrickyEngine.setTricky(uid, true, 'auto');
        }
        state.auto[uid] = rec;
        saveState();
    }

    function recordObjectiveRight(uid) {
        if (!uid || !state.auto[uid] || !state.auto[uid].active) return;
        var rec = state.auto[uid];
        rec.streak = (rec.streak || 0) + 1;
        rec.lastSeenStep = state.sessionStep;
        rec.lastSeenAt = Date.now();
        rec.cooldownTarget = randCooldown();
        if (rec.streak >= state.graduation) {
            rec.active = false;
            rec.wrongCount = 0;
            rec.streak = 0;
            if (!state.manual[uid] && window.FocusTrickyEngine) window.FocusTrickyEngine.setTricky(uid, false);
        }
        saveState();
    }

    function isCooldownReady(rec) {
        if (!rec) return false;
        var cfg = getLiveTrickyCfg();
        if (!cfg.interleaveEnabled) return false;
        var stepsPassed = state.sessionStep - (rec.lastSeenStep || 0);
        // 用统一的 interleaveEvery 控制穿插步距（避免与第二个题数冷却互相打架产生悖论）
        if (stepsPassed >= cfg.interleaveEvery) return true;
        if (cfg.cooldownMinutes > 0) {
            var timePassed = Date.now() - (rec.lastSeenAt || 0);
            if (timePassed >= cfg.cooldownMinutes * 60 * 1000) return true;
        }
        return false;
    }

    // 严格按「每题独立冷却到期 + 最老优先（lastSeenStep 升序）+ 手动池优先 70%」抽取复测题
    function pickEligibleOldestTricky(excludeUid) {
        var manualReady = [];
        var autoReady = [];
        Object.keys(state.manual).forEach(function(uid) {
            if (uid === excludeUid) return;
            var blk = findBlockByUid(uid);
            if (!blk || isBlockMastered(blk)) return;
            var rec = state.manual[uid];
            if (isCooldownReady(rec)) manualReady.push({ uid: uid, rec: rec, source: 'manual' });
        });
        Object.keys(state.auto).forEach(function(uid) {
            if (uid === excludeUid || state.manual[uid]) return;
            var rec = state.auto[uid];
            if (!rec.active) return;
            var blk = findBlockByUid(uid);
            if (!blk || isBlockMastered(blk)) return;
            if (isCooldownReady(rec)) autoReady.push({ uid: uid, rec: rec, source: 'auto' });
        });

        manualReady.sort(function(a, b) { return (a.rec.lastSeenStep || 0) - (b.rec.lastSeenStep || 0); });
        autoReady.sort(function(a, b) { return (a.rec.lastSeenStep || 0) - (b.rec.lastSeenStep || 0); });

        if (manualReady.length === 0 && autoReady.length === 0) return null;
        if (manualReady.length > 0 && autoReady.length === 0) return manualReady[0];
        if (autoReady.length > 0 && manualReady.length === 0) return autoReady[0];
        // 双池都有到期老题：每 3 次穿插 2 次手动、1 次自动（约 70% / 30%）
        lastAutoPickTick++;
        return (lastAutoPickTick % 3 === 0) ? autoReady[0] : manualReady[0];
    }

    function countCoolingTricky() {
        var n = 0;
        var seen = {};
        Object.keys(state.manual).forEach(function(uid) {
            var blk = findBlockByUid(uid);
            if (blk && !isBlockMastered(blk) && !isCooldownReady(state.manual[uid])) { seen[uid] = 1; n++; }
        });
        Object.keys(state.auto).forEach(function(uid) {
            if (seen[uid]) return;
            var rec = state.auto[uid];
            var blk = findBlockByUid(uid);
            if (rec.active && blk && !isBlockMastered(blk) && !isCooldownReady(rec)) n++;
        });
        return n;
    }

    // ─── 2. 题型识别 & 严格白名单零剧透题干摘要 ───
    function getBlockType(block) {
        if (!block) return 'other';
        if (block.dataset.studyType) return block.dataset.studyType;
        var secWrap = block.closest && block.closest('[id$="-container"]');
        if (secWrap && secWrap.id) {
            var mType = secWrap.id.match(/-(fill|single|multi|judge|cards|short|essay|sort|match)-container$/);
            if (mType) return mType[1];
        }
        var kind = (block.dataset.focusUid || block.dataset.qid || block.id || '').split('_')[0];
        if (['short','essay','cards','match','sort','judge','single','multi','fill'].includes(kind)) return kind;
        if (block.classList.contains('tree-unit')) {
            if (block.querySelector('.branch-tape, .part-branch-tape, .tree-branch')) return 'short';
            return 'cards';
        }
        if (block.classList.contains('fill-mode-inline') || block.classList.contains('fill-mode-sheet') || block.querySelector('.part-tape-inline')) return 'fill';
        if (block.querySelector('.part-tape-judge')) return 'judge';
        if (block.querySelector('.single-row')) return 'single';
        if (block.querySelector('.multi-row')) return 'multi';
        return 'other';
    }

    function getTypeLabel(t) {
        var map = { all: '全部', tricky: '★ 易错', fill: '填空', single: '单选', multi: '多选', judge: '判断', cards: '名词解释', short: '简答', essay:'论述', sort:'排序', match:'配伍', other: '其他' };
        return map[t] || t;
    }

    function isBlockMastered(block) {
        if (!block) return false;
        if (block.classList.contains('mastered')) return true;
        var cb = block.querySelector('.mastered-checkbox');
        return !!(cb && (cb.classList.contains('checked') || cb.checked));
    }

    var chapterTitles = new WeakMap();
    function getChapterTitleForBlock(block) {
        if (block && block.dataset.topic) return block.dataset.topic;
        var chWrap = block ? block.closest('.tree-block, .chapter-block') : null;
        if (chWrap && chapterTitles.has(chWrap)) return chapterTitles.get(chWrap);
        var chTitle = chWrap ? chWrap.querySelector('.chapter-title') : null;
        var title = chTitle ? chTitle.textContent.replace(/[▸▾]/g, '').trim() : '';
        if (chWrap && title) chapterTitles.set(chWrap,title);
        return title;
    }

    // 严格白名单提取纯题干：绝不读取选项、反馈（✓ 正确答案）、解析或翻转卡背面！
    function getBlockSnippet(block) {
        if (!block) return '未命名题目';
        var t = getBlockType(block);
        var target = null;
        if (t === 'single' || t === 'multi') {
            target = block.querySelector('.q-title');
        } else if (t === 'cards' || t === 'short' || t === 'essay') {
            target = block.querySelector('.stem-text, .tree-title, .card-q, .q-title');
        } else if (t === 'fill' || t === 'judge') {
            target = block.querySelector('.q-title, .fill-line, .judge-title, .part-fill-text, .stem-text') || block;
        }
        if (!target) target = block.querySelector('.q-title, .stem-text');
        if (!target && (t === 'sort' || t === 'match')) target = block.querySelector('.question-text, .question-stem') || block;
        if (!target) return '第 ' + (getAllNativeBlocks().indexOf(block) + 1) + ' 题';

        var clone = target.cloneNode(true);
        // 彻底剔除非题干子元素
        clone.querySelectorAll('button, .blank-tricky-pin, .part-tape-judge, .choice-feedback, .part-feedback-row, .explain-text, [data-part="explain-toggle-panel"], .options-list, .single-row, .multi-row, .mastered-checkbox, .flip-card, .compare-flip-card, .stem-btns').forEach(function(n) { n.remove(); });
        // 填空题：把整个 .part-tape（含隐藏答案 span）整体替换为 ____
        clone.querySelectorAll('.part-tape').forEach(function(tp) { tp.textContent = '____'; });
        clone.querySelectorAll('.katex').forEach(function(el) {
            el.textContent = '〔公式〕';
        });
        clone.querySelectorAll('.topic-head,.topic-details,.v13-media-strip').forEach(n=>n.remove());
        var txt = (clone.textContent || '').replace(/\$\$?[^$]+\$\$?|\\\(.*?\\\)|\\\[.*?\\\]/g,'〔公式〕').replace(/(?:____\s*){2,}/g,'____').replace(/\s+/g, ' ').replace(/^\d+[\.\、\s]+/, '').trim();
        if (!txt) txt = '第 ' + (getAllNativeBlocks().indexOf(block) + 1) + ' 题';
        return txt.length > 22 ? (txt.slice(0, 22) + '…') : txt;
    }

    // ─── 3. 单空精准 ★ 悬停徽章注入 & 父子兜底复测状态准备 ───
    function syncBlankPinsForBlock(block) {
        if(document.body.classList.contains('touch-mode')){
            if(block && window.FocusTrickyEngine) window.FocusTrickyEngine.paintMarks(block);
            return;
        }
        if (!block) return;
        var uid = getBlockId(block);
        var rec = state.manual[uid];
        var marked = rec ? (rec.blanks || []) : [];
        var tapes = block.querySelectorAll('.part-tape.part-tape-inline');
        tapes.forEach(function(wrap, idx) {
            var cover = wrap.querySelector('.part-tape-cover');
            var revealed = !!(cover && cover.classList.contains('revealed'));
            wrap.classList.toggle('is-blank-revealed', revealed);
            wrap.classList.toggle('is-blank-tricky', marked.indexOf(idx) >= 0);

            var isMarked = marked.indexOf(idx) >= 0;
            var pinWrap = wrap.querySelector('.blank-tricky-pin-wrap');
            if (!pinWrap) {
                pinWrap = document.createElement('span');
                pinWrap.className = 'blank-tricky-pin-wrap';
                var pin = document.createElement('button');
                pin.type = 'button';
                pin.className = 'blank-tricky-pin';
                pin.addEventListener('click', function(ev) {
                    ev.stopPropagation();
                    ev.preventDefault();
                    toggleBlankTricky(block, idx);
                });
                pinWrap.appendChild(pin);
                wrap.appendChild(pinWrap);
                var dot = document.createElement('span');
                dot.className = 'blank-tricky-dot';
                dot.textContent = '★';
                wrap.appendChild(dot);
            }
            var pinBtn = pinWrap.querySelector('.blank-tricky-pin');
            if (pinBtn) pinBtn.textContent = isMarked ? '★ 已标易错（点击取消）' : '★ 标此空易错（或右键）';
            if (!wrap.dataset.ctxBound) {
                wrap.dataset.ctxBound = '1';
                wrap.addEventListener('contextmenu', function(ev) {
                    if (!focusActive) return;
                    var cv = wrap.querySelector('.part-tape-cover');
                    if (cv && cv.classList.contains('revealed')) {
                        ev.preventDefault();
                        toggleBlankTricky(block, idx);
                    }
                });
            }
        });
    }

    function toggleBlankTricky(block, blankIdx) {
        var uid = getBlockId(block);
        var rec = state.manual[uid];
        var has = !!(rec && rec.blanks && rec.blanks.indexOf(blankIdx) >= 0);
        if (has) unmarkManualTricky(uid, blankIdx);
        else markManualTricky(uid, blankIdx);
        syncBlankPinsForBlock(block);
        updateDockTrickyState(block);
        if (focusActive && !sidebarCollapsed && window.innerWidth >= 1024) renderSheet();
    }

    // 父子兜底复测：有单空标星 -> 只盖标星空，其余全展开；无单空标星 -> 整题全盖/重置！
    function prepareBlockForReview(block) {
        if (!block) return;
        var uid = getBlockId(block);
        var t = getBlockType(block);
        var rec = state.manual[uid];
        var markedBlanks = (rec && rec.blanks && rec.blanks.length > 0) ? rec.blanks : [];

        if (t === 'fill') {
            var tapes = block.querySelectorAll('.part-tape.part-tape-inline');
            tapes.forEach(function(wrap, idx) {
                var cover = wrap.querySelector('.part-tape-cover');
                if (!cover) return;
                var shouldHide = (markedBlanks.length === 0) || (markedBlanks.indexOf(idx) >= 0);
                if (shouldHide && cover.classList.contains('revealed')) {
                    cover.classList.remove('revealed');
                } else if (!shouldHide && !cover.classList.contains('revealed')) {
                    cover.classList.add('revealed');
                }
            });
            syncBlankPinsForBlock(block);
        } else if (t === 'judge') {
            var jt = block.querySelector('.part-tape-cover');
            if (jt && jt.classList.contains('revealed')) jt.classList.remove('revealed');
        } else if (t === 'single' || t === 'multi') {
            var rBtn = block.querySelector('.btn-reset-q, [data-action="resetSingle"], [data-action="resetMulti"]');
            if (rBtn) rBtn.click();
        }
    }

    // ─── 4. 筛选队列与 DOM 壳组装 ───

    function getFilteredBlocks() {
        var masteredCount = 0;
        var queue = getAllNativeBlocks().filter(function(b, i) {
            var uid = getBlockId(b, i);
            var mastered = isBlockMastered(b);
            if (mastered) masteredCount++;
            if (activeTypeFilter === 'mastered') {
                return mastered;
            }
            if (mastered) return false;
            if (activeTypeFilter === 'tricky') {
                return isAnyTricky(uid);
            }
            if (activeTypeFilter === 'all') {
                // 严格互斥：待刷池只装普通待刷题，易错题仅靠冷却到期穿插出现
                return !isAnyTricky(uid) || (uid === stickyTrickyUid);
            }
            if (getBlockType(b) !== activeTypeFilter) {
                return false;
            }
            return true;
        });
        queue.masteredCount = masteredCount;
        return queue;
    }

    function applySidebarState() {
        document.body.classList.toggle('focus-sidebar-collapsed', sidebarCollapsed);
        var btn = document.getElementById('focus-sidebar-toggle');
        if (btn) btn.classList.toggle('active', !sidebarCollapsed && window.innerWidth >= 1024);
        if (focusActive && !sidebarCollapsed && window.innerWidth >= 1024) renderSheet();
    }

    function ensureFocusChrome() {
        if (document.getElementById('focus-dock')) return;
        var container = document.querySelector('.container');
        if (!container) return;

        var zenBar = document.createElement('div');
        zenBar.className = 'focus-zen-bar';
        zenBar.id = 'focus-zen-bar';
        zenBar.innerHTML = '<div class="focus-zen-left">'
            + '<button type="button" class="focus-chip-btn" id="focus-sidebar-toggle" title="展开/收起侧栏 (G)">◧ 侧栏</button>'
            + '<span class="focus-pos-badge" id="focus-pos-badge">1 / 222</span>'
            + '<span class="focus-review-pill" id="focus-review-pill">↻ 易错复测</span>'
            + '<span class="focus-context-label" id="focus-context-label">单题专注</span>'
            + '</div>'
            + '<div class="focus-zen-right">'
            + '<button type="button" class="focus-chip-btn" data-action="openSettings">⚙️ 设置</button>'
            + '</div>'
            + '<div class="focus-zen-progress"><div class="focus-zen-progress-fill" id="focus-zen-progress-fill"></div></div>';

        var workspace = document.createElement('div');
        workspace.className = 'focus-workspace';
        workspace.id = 'focus-workspace';

        var ov = document.createElement('div');
        ov.className = 'focus-sheet-overlay';
        ov.id = 'focus-sheet-overlay';
        var dr = document.createElement('div');
        dr.className = 'focus-sheet-drawer';
        dr.id = 'focus-sheet-drawer';
        dr.innerHTML = '<div class="focus-sheet-head">'
            + '<span class="focus-sheet-title" id="focus-sheet-title">本轮题目</span>'
            + '<span class="focus-sheet-stat" id="focus-sheet-stat">0 / 222</span>'
            + '<button type="button" class="focus-chip-btn" id="focus-sheet-close">✕</button>'
            + '</div>'
            + '<div class="focus-sheet-filters" id="focus-sheet-filters"></div>'
            + '<div class="focus-sheet-body" id="focus-sheet-body"></div>';

        var stageWrap = document.createElement('div');
        stageWrap.className = 'focus-stage-wrap';
        stageWrap.id = 'focus-stage-wrap';

        var globalBar = container.querySelector('.global-bar');
        var sidebarOverlay = document.getElementById('sidebar-overlay');
        var cur = globalBar ? globalBar.nextSibling : container.firstChild;
        var toMove = [];
        while (cur && cur !== sidebarOverlay) {
            toMove.push(cur);
            cur = cur.nextSibling;
        }
        if (globalBar) {
            globalBar.parentNode.insertBefore(zenBar, globalBar.nextSibling);
            globalBar.parentNode.insertBefore(workspace, zenBar.nextSibling);
        } else {
            container.insertBefore(zenBar, container.firstChild);
            container.insertBefore(workspace, zenBar.nextSibling);
        }
        workspace.appendChild(ov);
        workspace.appendChild(dr);
        workspace.appendChild(stageWrap);
        toMove.forEach(function(node) { stageWrap.appendChild(node); });

        // 小池子防临时缓存冷却提示卡
        var banner = document.createElement('div');
        banner.className = 'focus-cooldown-banner';
        banner.id = 'focus-cooldown-banner';
        banner.innerHTML = '<div class="focus-cooldown-title" id="focus-cooldown-title">本轮队列已刷完</div>'
            + '<div class="focus-cooldown-desc" id="focus-cooldown-desc"></div>'
            + '<button type="button" class="focus-chip-btn active" id="focus-force-review-btn">立即强行复测易错题</button>';
        stageWrap.appendChild(banner);

        // 操作条紧跟题目下方
        var dock = document.createElement('div');
        dock.className = 'focus-dock';
        dock.id = 'focus-dock';
        dock.innerHTML = '<div class="focus-dock-row">'
            + '<button type="button" class="focus-nav-btn" id="focus-prev-btn">← 上一题</button>'
            + '<div class="focus-dock-center">'
            + '<button type="button" class="focus-tricky-btn" id="focus-tricky-btn">☆ 易错 (F)</button>'
            + '<button type="button" class="focus-master-btn" id="focus-master-btn">○ 已掌握 (M)</button>'
            + '</div>'
            + '<button type="button" class="focus-nav-btn" id="focus-next-btn">下一题 →</button>'
            + '</div>'
            + '<div class="focus-kbd-bar">'
            + '<span><kbd>滚轮</kbd>/<kbd>W</kbd><kbd>S</kbd> 切题</span>'
            + '<span><kbd>Space</kbd> 揭开/提交/全盖</span>'
            + '<span><kbd>F</kbd> 标易错（悬停/右键可标单空）</span>'
            + '<span><kbd>M</kbd> 已掌握并下一题</span>'
            + '<span><kbd>E</kbd> 解析</span>'
            + '<span><kbd>G</kbd> 侧栏</span>'
            + '<span class="focus-kbd-prog" id="focus-kbd-prog" style="display:none"><kbd>A</kbd><kbd>D</kbd> 换挡 · <kbd>C</kbd> 换一批</span>'
            + '</div>';
        stageWrap.appendChild(dock);

        document.getElementById('focus-prev-btn').addEventListener('click', function() { stepFocus(-1); });
        document.getElementById('focus-next-btn').addEventListener('click', function() { stepFocus(1); });
        document.getElementById('focus-tricky-btn').addEventListener('click', toggleCurrentTricky);
        document.getElementById('focus-master-btn').addEventListener('click', toggleCurrentMastered);
        document.getElementById('focus-sidebar-toggle').addEventListener('click', toggleSidebarOrDrawer);
        document.getElementById('focus-sheet-close').addEventListener('click', closeDrawer);
        ov.addEventListener('click', closeDrawer);
        document.getElementById('focus-force-review-btn').addEventListener('click', function() {
            if (this.dataset.mode === 'mastered') { activeTypeFilter = 'mastered'; currentIdx = 0; renderFocusView(); renderSheet(); return; }
            if (this.dataset.mode === 'all') {
                activeTypeFilter = 'all';
                unmasteredOnly = false;
            } else {
                activeTypeFilter = 'tricky';
            }
            activeInjectedQid = null;
            currentIdx = 0;
            renderFocusView();
            renderSheet();
        });
        window.addEventListener('resize', applySidebarState);
    }

    var chapterOpen = new Map();
    function openDrawer() {
        if (_syncTimer) {
            clearTimeout(_syncTimer);
            _syncTimer = null;
            renderFocusView();
        }
        renderSheet(true);
        document.getElementById('focus-sheet-overlay').classList.add('open');
        document.getElementById('focus-sheet-drawer').classList.add('open');
        var anchor = document.querySelector('#focus-sheet-body .chapter-questions:not([hidden]) .is-current') || document.querySelector('#focus-sheet-body .chapter-toggle.current');
        if (anchor) anchor.scrollIntoView({block:'nearest'});
    }
    function closeDrawer() {
        var ov = document.getElementById('focus-sheet-overlay');
        var dr = document.getElementById('focus-sheet-drawer');
        if (ov) ov.classList.remove('open');
        if (dr) dr.classList.remove('open');
    }
    function toggleSidebarOrDrawer() {
        if (window.innerWidth >= 1024) {
            sidebarCollapsed = !sidebarCollapsed;
            try { localStorage.setItem(SIDEBAR_COLLAPSED_KEY, sidebarCollapsed ? '1' : '0'); } catch(e) {}
            applySidebarState();
        } else {
            var dr = document.getElementById('focus-sheet-drawer');
            if (dr && dr.classList.contains('open')) closeDrawer();
            else openDrawer();
        }
    }

    function renderSheet(opening) {
        if (!opening && innerWidth < 1024 && !document.querySelector('#focus-sheet-drawer.open')) return;
        var filt = document.getElementById('focus-sheet-filters');
        var body = document.getElementById('focus-sheet-body');
        if (!filt || !body) return;
        var allBlks = getAllNativeBlocks();
        var mCount = 0, tCount = 0, todoCount = 0;
        // A desktop navigation step changes only the selected row. Rebuild if
        // the queue, item flags, markup pass, or mobile/desktop layout changed.
        var flat = innerWidth >= 1024;
        var prev = flat && body.desktopSheet;
        var flags = flat ? [] : null;
        allBlks.forEach(function(blk, idx) {
            var uid = getBlockId(blk, idx);
            var done = isBlockMastered(blk);
            if (flags) flags.push((done ? 2 : 0) + (isAnyTricky(uid) ? 1 : 0));
            if (done) mCount++;
            else if (isAnyTricky(uid)) tCount++;
            else todoCount++;
        });
        var list = getFilteredBlocks();
        var curBlk = getCurrentBlock(list);
        var tagged = document.querySelector('.topic-head') !== null;
        if (prev && prev.ul.parentNode === body && prev.tagged === tagged &&
            activeTypeFilter === prev.filter && list.length === prev.list.length &&
            flags.length === prev.flags.length && flags.every((v,i)=>v===prev.flags[i]) &&
            list.every((block,i)=>block===prev.list[i])) {
            if (prev.current !== curBlk) {
                prev.rows.get(prev.current)?.classList.remove('is-current');
                prev.rows.get(curBlk)?.classList.add('is-current');
                prev.current = curBlk;
            }
            return;
        }
        var flatRows = flat ? new Map() : null;
        body.desktopSheet = null;
        // Keep the scrollable strip mounted while filters change.
        var oldBoxes = filt.querySelector('.focus-box-row');
        var typeRow = filt.querySelector('.focus-type-row');
        var boxRow = document.createElement('div');
        boxRow.className = 'focus-box-row';
        boxRow.style.cssText = 'display:flex;gap:6px;width:100%;padding-bottom:6px;margin-bottom:4px;border-bottom:1px dashed var(--border);';
        [
            { key: 'all',      label: '待刷 (' + todoCount + ')',   cls: 'box-all' },
            { key: 'tricky',   label: '★ 易错 (' + tCount + ')',    cls: 'box-tricky' },
            { key: 'mastered', label: '✓ 已掌握 (' + mCount + ')',  cls: 'box-mastered' }
        ].forEach(function(box) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'focus-chip-btn ' + box.cls + (activeTypeFilter === box.key ? ' active' : '');
            b.setAttribute('data-box', box.key);
            b.textContent = box.label;
            b.addEventListener('click', function() {
                activeTypeFilter = box.key;
                activeInjectedQid = null;
                stickyTrickyUid = null;
                currentIdx = 0;
                renderFocusView();
                renderSheet();
            });
            boxRow.appendChild(b);
        });
        if (oldBoxes) oldBoxes.replaceWith(boxRow);
        else filt.appendChild(boxRow);
        var types = Array.from(new Set(allBlks.map(getBlockType)));
        if (typeRow && typeRow.dataset.types === JSON.stringify(types)) {
            Array.from(typeRow.children).forEach(function(btn, i) {
                btn.classList.toggle('active', activeTypeFilter === types[i]);
                btn.setAttribute('aria-pressed', String(activeTypeFilter === types[i]));
            });
        } else {
            if (typeRow) typeRow.remove();
            typeRow = document.createElement('div');
            typeRow.dataset.types = JSON.stringify(types);
            typeRow.className = 'focus-type-row';
            typeRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;width:100%;';
            types.forEach(function(t) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'focus-chip-btn' + (activeTypeFilter === t ? ' active' : '');
                b.textContent = getTypeLabel(t);
                b.setAttribute('aria-pressed', String(activeTypeFilter === t));
                b.addEventListener('click', function() {
                    activeTypeFilter = t;
                    activeInjectedQid = null;
                    currentIdx = 0;
                    renderFocusView();
                    renderSheet();
                });
                typeRow.appendChild(b);
            });
            filt.appendChild(typeRow);
        }

        body.innerHTML = '';
        var ul = document.createElement('div');
        ul.className = 'focus-list';
        var lastCh = '', rows = ul, count, total;
        var mobile = document.body.classList.contains('touch-mode') && innerWidth < 1024;
        // Keep the current row available for scroll anchoring. Other batches
        // occupy their final space until they approach the viewport.
        if (body.rowObserver) body.rowObserver.disconnect();
        var batch, observer;
        if (mobile && list.length > 60 && 'IntersectionObserver' in window) {
            observer = new IntersectionObserver(function(entries) {
                entries.forEach(function(e) {
                    if (e.isIntersecting) fillBatch(e.target);
                });
            }, {root:body,rootMargin:'480px 0px'});
            body.rowObserver = observer;
        }
        function fillBatch(el) {
            observer.unobserve(el);
            el.style.removeProperty('height');
            el.pending.splice(0).forEach(function(make){make();});
        }
        var currentChapter = getChapterTitleForBlock(curBlk);
        var filter = activeTypeFilter;
        list.forEach(function(blk, i) {
            var ch = getChapterTitleForBlock(blk);
            if (ch !== lastCh) {
                lastCh = ch;
                rows = ul;
                if (ch && mobile) {
                    var key = JSON.stringify([filter, ch]);
                    var current = currentChapter === ch;
                    var head = document.createElement('button');
                    head.type = 'button';
                    head.className = 'chapter-toggle' + (current ? ' current' : '');
                    var label = document.createElement('span');
                    label.textContent = ch.replace(/^[▶▼►▸▾▷▽\s]+/, '');
                    count = document.createElement('small');
                    total = 0;
                    head.append(label, count);
                    var group = document.createElement('div');
                    group.pendingRows = [];
                    group.id = 'focus-chapter-' + i;
                    group.className = 'chapter-questions';
                    head.setAttribute('aria-controls', group.id);
                    function expand(on) {
                        head.setAttribute('aria-expanded', String(on));
                        group.hidden = !on;
                        if (on) group.pendingRows.splice(0).forEach(function(makeRow){ makeRow(); });
                    }
                    expand(chapterOpen.has(key) ? chapterOpen.get(key) : current);
                    head.addEventListener('click', function() {
                        chapterOpen.set(key, group.hidden);
                        expand(group.hidden);
                    });
                    ul.append(head, group);
                    rows = group;
                } else if (ch) {
                    var sep = document.createElement('div');
                    sep.className = 'focus-chapter-sep';
                    sep.textContent = ch;
                    ul.appendChild(sep);
                }
            }
            if (rows !== ul) count.textContent = ++total + ' 题';
            var parent = rows;
            if (observer && parent !== ul) {
                if (!batch || batch.parentNode !== rows || batch.pending.length === 16) {
                    batch = document.createElement('div');
                    batch.className = 'directory-batch';
                    batch.pending = [];
                    rows.appendChild(batch);
                }
                parent = batch;
                batch.pending.push(makeRow);
                if (blk === curBlk) batch.current = true;
            } else if (parent.hidden) parent.pendingRows.push(makeRow);
            else makeRow();
            function makeRow() {
                var uid = getBlockId(blk);
                var done = isBlockMastered(blk);
                var tricky = isAnyTricky(uid);
                var row = document.createElement('button');
                row.type = 'button';
                if (flatRows) flatRows.set(blk,row);
                row.className = 'focus-list-item' + (blk === curBlk ? ' is-current' : '');
                var numStr = (i + 1) < 10 ? ('0' + (i + 1)) : String(i + 1);
                row.innerHTML = '<span class="focus-list-num">' + numStr + '</span>'
                    + '<span class="focus-list-snippet"></span>'
                    + '<span class="focus-list-tag type-' + getBlockType(blk) + '">' + getTypeLabel(getBlockType(blk)) + '</span>'
                    + '<span class="focus-list-marks">'
                    + (tricky ? '<span class="focus-mark-star" title="易错题">★</span>' : '')
                    + (done ? '<span class="focus-mark-done" title="已掌握">✓</span>' : '')
                    + '</span>';
                row.querySelector('.focus-list-snippet').textContent = (blk.dataset.roleLabel ? blk.dataset.roleLabel+' · ' : '') + getBlockSnippet(blk);
                row.addEventListener('click', function() {
                    activeInjectedQid = null;
                    currentIdx = i;
                    closeDrawer();
                    renderFocusView();
                });
                parent.appendChild(row);
            }
        });
        if (observer) {
            ul.querySelectorAll('.directory-batch').forEach(function(el) {
                if (el.current && !el.parentNode.hidden) fillBatch(el);
                else {
                    el.style.height = (50 * el.pending.length - 2) + 'px';
                    observer.observe(el);
                }
            });
        }
        body.appendChild(ul);
        if(flat) body.desktopSheet = {ul, tagged, list, flags, rows:flatRows, current:curBlk, filter:activeTypeFilter};
    }

    function getCurrentBlock(list) {
        if (activeInjectedQid) {
            var inj = findBlockByUid(activeInjectedQid);
            if (inj) return inj;
            activeInjectedQid = null;
        }
        list = list || getFilteredBlocks();
        if (list.length === 0) return null;
        if (currentIdx < 0) currentIdx = 0;
        if (currentIdx >= list.length) currentIdx = list.length - 1;
        return list[currentIdx];
    }

    function updateDockTrickyState(cur) {
        var tBtn = document.getElementById('focus-tricky-btn');
        if (!tBtn || !cur) return;
        var uid = getBlockId(cur);
        var isTr = isAnyTricky(uid);
        var rec = state.manual[uid];
        var bCount = (rec && rec.blanks) ? rec.blanks.length : 0;
        tBtn.classList.toggle('is-tricky', isTr);
        if (bCount > 0) tBtn.textContent = '★ 易错·' + bCount + '空 (F)';
        else if (isTr) tBtn.textContent = '★ 已标易错 (F)';
        else tBtn.textContent = '☆ 易错 (F)';
    }

    function renderFocusView(queue) {
        if (!focusActive) return;
        var old = document.querySelector('.focus-active');
        var list = Array.isArray(queue) ? queue : getFilteredBlocks();
        var dest = getCurrentBlock(list);
        if(old && old!==dest && window.FocusTrickyEngine && window.FocusTrickyEngine.commitBlanks(getBlockId(old))){
            list = getFilteredBlocks();
            if(dest && !activeInjectedQid) currentIdx=Math.max(0,list.indexOf(dest));
        }
        if(old && old!==dest) old.classList.remove('focus-active');
        var all = getAllNativeBlocks();
        var masteredCount = list.masteredCount;
        var pFill = document.getElementById('focus-zen-progress-fill');
        if (pFill && all.length > 0) pFill.style.width = ((masteredCount / all.length) * 100).toFixed(1) + '%';
        var statEl = document.getElementById('focus-sheet-stat');
        if (statEl) statEl.textContent = '已掌握 ' + masteredCount + ' / ' + all.length;

        var badge = document.getElementById('focus-pos-badge');
        var revPill = document.getElementById('focus-review-pill');
        var ctxLabel = document.getElementById('focus-context-label');
        var prevBtn = document.getElementById('focus-prev-btn');
        var nextBtn = document.getElementById('focus-next-btn');
        var mBtn = document.getElementById('focus-master-btn');
        var tBtn = document.getElementById('focus-tricky-btn');
        var banner = document.getElementById('focus-cooldown-banner');

        var dockEl = document.getElementById('focus-dock');
        var cur = getCurrentBlock(list);
        if (!cur) {
            if (badge) badge.textContent = '0 / 0';
            if (revPill) revPill.classList.remove('show');
            if (ctxLabel) ctxLabel.textContent = activeTypeFilter === 'tricky' ? '易错池已清空 🎉' : '当前队列已全部掌握 🎉';
            if (dockEl) dockEl.style.display = 'none';
            if (banner) {
                var cooling = countCoolingTricky();
                var fBtn = document.getElementById('focus-force-review-btn');
                var remUnmastered = getAllNativeBlocks().filter(function(blk) { return !isBlockMastered(blk); }).length;
                if (activeTypeFilter === 'tricky') {
                    if (remUnmastered > 0) {
                        document.getElementById('focus-cooldown-title').textContent = '易错池已全部清空 🎉';
                        document.getElementById('focus-cooldown-desc').textContent = '外面「全部」里还有 ' + remUnmastered + ' 道待刷题，点下方按钮继续刷；已掌握的题都安稳收在「✓ 已掌握」盒子里。';
                        if (fBtn) { fBtn.textContent = '继续刷剩余题目 (剩 ' + remUnmastered + ' 题)'; fBtn.dataset.mode = 'all'; }
                    } else {
                        document.getElementById('focus-cooldown-title').textContent = '🎉 全库已通关！';
                        document.getElementById('focus-cooldown-desc').textContent = '所有题目均已收入「✓ 已掌握」盒子。你可以随时进「✓ 已掌握」回看，或在设置中开启新一轮二刷。';
                        if (fBtn) { fBtn.textContent = '去「✓ 已掌握」自由回看'; fBtn.dataset.mode = 'mastered'; }
                    }
                } else if (activeTypeFilter === 'mastered') {
                    document.getElementById('focus-cooldown-title').textContent = '「✓ 已掌握」盒子还是空的';
                    document.getElementById('focus-cooldown-desc').textContent = '刷题时按 M 或点「✓ 已掌握」，拿下的题会自动收纳到这里。';
                    if (fBtn) { fBtn.textContent = '去「全部」继续刷题 (剩 ' + remUnmastered + ' 题)'; fBtn.dataset.mode = 'all'; }
                } else if (remUnmastered === 0) {
                    document.getElementById('focus-cooldown-title').textContent = '🎉 全库已通关！';
                    document.getElementById('focus-cooldown-desc').textContent = '全部题目都已掌握！可以进「✓ 已掌握」回看，或在设置中重置进度开启新一轮。';
                    if (fBtn) { fBtn.textContent = '去「✓ 已掌握」回看'; fBtn.dataset.mode = 'mastered'; }
                } else {
                    document.getElementById('focus-cooldown-title').textContent = '当前题型已全部掌握 🎉';
                    document.getElementById('focus-cooldown-desc').textContent = '其他题型还有 ' + remUnmastered + ' 道待刷题。';
                    if (fBtn) { fBtn.textContent = '继续刷剩余题目 (剩 ' + remUnmastered + ' 题)'; fBtn.dataset.mode = 'all'; }
                }
                banner.classList.add('show');
            }
            if (!sidebarCollapsed && window.innerWidth >= 1024) renderSheet();
            return;
        }
        if (dockEl) dockEl.style.display = '';
        if (banner) banner.classList.remove('show');
        cur.classList.add('focus-active');
        var _pk = document.getElementById('focus-kbd-prog');
        if (_pk) _pk.style.display = cur.classList.contains('is-short-progressive') ? '' : 'none';
        syncBlankPinsForBlock(cur);

        var curUid = getBlockId(cur);
        if(cur.classList.contains('fixed-review') && !window.FocusTrickyEngine.isTricky(curUid)){
            cur.classList.remove('fixed-review');
            var stage=cur.querySelector('.short-stage-btn.active');
            if(stage) stage.click();
        }
        if (window._v13LastFocusRenderedUid !== curUid) {
            window._v13LastFocusRenderedUid = curUid;
            if (window.FocusTrickyEngine && typeof window.FocusTrickyEngine.resetQuestionBlock === 'function' &&
                (activeInjectedQid || window.FocusTrickyEngine.isTricky(curUid))) {
                window.FocusTrickyEngine.resetQuestionBlock(cur);
            }
        }
        try { localStorage.setItem(LAST_QID_KEY, curUid); } catch(e) {}

        if (activeInjectedQid) {
            if (badge) badge.textContent = (currentIdx + 1) + ' / ' + list.length;
            if (revPill) {
                revPill.textContent = activeInjectedSource === 'manual' ? '↻ 手动易错复测' : '↻ 自动易错复测';
                revPill.classList.add('show');
            }
        } else {
            if (badge) badge.textContent = (currentIdx + 1) + ' / ' + list.length;
            if (revPill) revPill.classList.remove('show');
        }
        var chText = getChapterTitleForBlock(cur);
        if (ctxLabel) ctxLabel.textContent = getTypeLabel(getBlockType(cur)) + (chText ? (' · ' + chText) : '');

        if (prevBtn) prevBtn.disabled = (!activeInjectedQid && currentIdx <= 0);
        if (nextBtn) nextBtn.disabled = (!activeInjectedQid && currentIdx >= list.length - 1 && !pickEligibleOldestTricky(curUid));
        if (mBtn) {
            mBtn.disabled = false;
            var done = isBlockMastered(cur);
            mBtn.classList.toggle('is-done', done);
            mBtn.textContent = done ? '✓ 已掌握 (M)' : '○ 已掌握 (M)';
        }
        if (tBtn) {
            tBtn.disabled = false;
            updateDockTrickyState(cur);
        }

        if (!sidebarCollapsed && window.innerWidth >= 1024) {
            renderSheet();
            var activeRow = document.querySelector('#focus-sheet-body .focus-list-item.is-current');
            var sheetBody = document.getElementById('focus-sheet-body');
            if (activeRow && sheetBody) {
                var targetTop = activeRow.offsetTop - Math.round(sheetBody.clientHeight * 0.35);
                if (typeof sheetBody.scrollTo === 'function') {
                    sheetBody.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
                } else {
                    sheetBody.scrollTop = Math.max(0, targetTop);
                }
            }
        }
        var stage = document.getElementById('focus-stage-wrap');
        if (stage) {
            stage.scrollTop = 0;
            if (old !== cur) stage.dispatchEvent(new Event('focus-card-changed', {bubbles:true}));
        }
    }

    function stepFocus(delta) {
        if (stickyTrickyUid) {
            // 离开刚在「仅标记」模式下标易错的题：清掉原地停留，让它正式归入易错池
            stickyTrickyUid = null;
            var rem = getFilteredBlocks();
            if (rem.length === 0) { renderFocusView(); return; }
            if (delta > 0) {
                if (currentIdx >= rem.length) currentIdx = rem.length - 1;
                renderFocusView();
                return;
            }
        }
        var list = getFilteredBlocks();
        if (list.length === 0) return;

        // 向前推进时：推进全局刷题步数计数器，并检查是否有冷却到期的「最老易错题」可以穿插复测
        if (delta > 0) {
            state.sessionStep += 1;
            saveState();

            if (activeInjectedQid) {
                // 刚结束一道穿插复测题，无缝回到主队列下一题
                activeInjectedQid = null;
                activeInjectedSource = null;
                if (currentIdx < list.length - 1) currentIdx += 1;
                renderFocusView();
                return;
            }

            if (activeTypeFilter !== 'tricky' && activeTypeFilter !== 'mastered') {
                var liveCfg = getLiveTrickyCfg();
                stepsSinceLastInject += 1;
                var curBlkNow = getCurrentBlock(list);
                var nextNormalBlk = (currentIdx + 1 < list.length) ? list[currentIdx + 1] : null;
                var curIsTricky = curBlkNow ? isAnyTricky(getBlockId(curBlkNow)) : false;
                var nextIsTricky = nextNormalBlk ? isAnyTricky(getBlockId(nextNormalBlk)) : false;
                if (liveCfg.interleaveEnabled && stepsSinceLastInject >= liveCfg.interleaveEvery && !curIsTricky && !nextIsTricky) {
                    var curBlk = curBlkNow;
                    var eligible = pickEligibleOldestTricky(curBlk ? getBlockId(curBlk) : '');
                    if (eligible) {
                        // 盖戳刷新冷却计数器并重置穿插间隔，保证至少间隔 bufferPadCount 道正常题
                        eligible.rec.lastSeenStep = state.sessionStep;
                        eligible.rec.lastSeenAt = Date.now();
                        eligible.rec.cooldownTarget = liveCfg.cooldownSteps;
                        stepsSinceLastInject = 0;
                        saveState();

                        activeInjectedQid = eligible.uid;
                        activeInjectedSource = eligible.source;
                        var targetBlk = findBlockByUid(eligible.uid);
                        if (targetBlk) prepareBlockForReview(targetBlk);
                        renderFocusView();
                        return;
                    }
                }
            }
        } else {
            if (activeInjectedQid) {
                activeInjectedQid = null;
                activeInjectedSource = null;
                renderFocusView();
                return;
            }
        }

        var next = currentIdx + delta;
        if (next < 0) return;
        if (next >= list.length) {
            // 到达小池子末尾：若有冷却中的易错题，弹出防临时缓存提示
            var cooling = countCoolingTricky();
            var banner = document.getElementById('focus-cooldown-banner');
            if (cooling > 0 && banner) {
                document.getElementById('focus-cooldown-desc').textContent = '本轮队列已到末尾；另有 ' + cooling + ' 道易错题还在记忆冷却期内（间隔不足 8~14 题或 10 分钟，避免靠临时缓存蒙混）。建议先刷别的章节，或点下方按钮立即强行复测。';
                banner.classList.add('show');
            }
            return;
        }
        currentIdx = next;
        renderFocusView(list);
    }

    function toggleCurrentTricky() {
        var cur = getCurrentBlock();
        if (!cur) return;
        var uid = getBlockId(cur);
        if (isAnyTricky(uid)) {
            clearAllTrickyFor(uid);
        } else {
            if (isBlockMastered(cur)) {
                var mCb = cur.querySelector('.mastered-checkbox');
                if (mCb) mCb.click();
            }
            markManualTricky(uid);
        }
        if (window.FocusTrickyEngine) {
            window.FocusTrickyEngine.setTricky(uid, isAnyTricky(uid));
        }
        syncBlankPinsForBlock(cur);
        updateDockTrickyState(cur);
        var _cfg = window.FocusTrickyEngine ? window.FocusTrickyEngine.getConfig() : {};
        if (activeTypeFilter === 'tricky' || activeTypeFilter === 'mastered') {
            stickyTrickyUid = null;
            renderFocusView();
        } else if (isAnyTricky(uid)) {
            if (_cfg.autoNextOnTricky) {
                stickyTrickyUid = null;
                setTimeout(function() { renderFocusView(); }, 260);
            } else {
                // 仅标记模式：先留在原地显示胶带框/水印，切走时自动归入 ★ 易错池
                stickyTrickyUid = uid;
                renderSheet();
            }
        } else {
            stickyTrickyUid = null;
            renderSheet();
        }
    }

    // 点「✓ 已掌握 (M)」：变绿停顿 0.3s 后自动切到下一题（已掌握即移出待刷流）
    var _inLocalMasterToggle = false;
    function toggleCurrentMastered() {
        var cur = getCurrentBlock();
        if (!cur) return;
        var uid = getBlockId(cur);
        var wasDone = isBlockMastered(cur);
        var cb = cur.querySelector('.mastered-checkbox');
        _inLocalMasterToggle = true;
        if (cb) cb.click();
        setTimeout(function() { _inLocalMasterToggle = false; }, 160);
        if (!wasDone) {
            clearAllTrickyFor(uid);
            if (window.FocusTrickyEngine) window.FocusTrickyEngine.setMastered(uid, true);
            var mBtn = document.getElementById('focus-master-btn');
            if (mBtn) {
                mBtn.classList.add('is-done');
                mBtn.textContent = '✓ 已掌握';
            }
            setTimeout(function() {
                if (activeInjectedQid) {
                    activeInjectedQid = null;
                    renderFocusView();
                } else if (activeTypeFilter !== 'mastered') {
                    var _mCfg = window.FocusTrickyEngine ? window.FocusTrickyEngine.getConfig() : {};
                    if (_mCfg.autoNextOnMastered === false) {
                        // 仅标记模式：留在当前位置不强行切走
                        renderSheet();
                    } else {
                        var remList = getFilteredBlocks();
                        if (currentIdx >= remList.length) currentIdx = Math.max(0, remList.length - 1);
                        renderFocusView();
                    }
                } else {
                    stepFocus(1);
                }
            }, 300);
        } else {
            if (window.FocusTrickyEngine) window.FocusTrickyEngine.setMastered(uid, false);
            setTimeout(renderFocusView, 30);
        }
    }

    function triggerUnifiedSpace() {
        var cur = getCurrentBlock();
        if (!cur) return;
        var t = getBlockType(cur);

        if (t === 'fill' || t === 'judge') {
            var tapes = Array.prototype.slice.call(cur.querySelectorAll('.part-tape-cover'));
            if (tapes.length === 0) return;
            var nextHidden = null;
            for (var i = 0; i < tapes.length; i++) {
                if (!tapes[i].classList.contains('revealed')) { nextHidden = tapes[i]; break; }
            }
            if (nextHidden) nextHidden.click();
            else tapes.forEach(function(tp) { if (tp.classList.contains('revealed')) tp.click(); });
            setTimeout(function() { syncBlankPinsForBlock(cur); }, 40);
        } else if (t === 'single') {
            var alreadyDone = cur.querySelector('.single-row.correct');
            if (alreadyDone) {
                var rBtn = cur.querySelector('.btn-reset-q');
                if (rBtn) rBtn.click();
            } else {
                var ansRow = cur.querySelector('.single-row[data-correct="true"]');
                if (ansRow) ansRow.click();
            }
        } else if (t === 'multi') {
            var mainBtn = cur.querySelector('.part-submit-btn');
            if (mainBtn) mainBtn.click();
        } else if (t === 'short' || t === 'cards') {
            var bTapes = Array.prototype.slice.call(cur.querySelectorAll('.part-branch-tape, .branch-tape'));
            if (bTapes.length > 0) {
                var nextB = null;
                for (var j = 0; j < bTapes.length; j++) {
                    if (!bTapes[j].classList.contains('revealed') && bTapes[j].style.display !== 'none') { nextB = bTapes[j]; break; }
                }
                if (nextB) nextB.click();
                else bTapes.forEach(function(bt) { bt.click(); });
            } else {
                var card = cur.querySelector('.flip-card, .compare-flip-card, [data-action="toggle-card"]');
                if (card) card.click();
            }
        }
    }

    // 监听胶带点击（刷新悬停 ★ 显示状态）+ 客观题（单选/多选）判对/判错自动进出自动易错池
    document.addEventListener('click', function(e) {
        if (!focusActive) return;
        if (e.target.closest('.part-tape-cover')) {
            var curF = getCurrentBlock();
            if (curF) setTimeout(function() { syncBlankPinsForBlock(curF); }, 40);
            return;
        }
        var sRow = e.target.closest('.single-row');
        if (sRow) {
            var blkS = sRow.closest('.question-block');
            if (blkS) {
                var uidS = getBlockId(blkS);
                setTimeout(function() {
                    if (sRow.classList.contains('wrong')) recordObjectiveWrong(uidS);
                    else if (sRow.classList.contains('correct')) recordObjectiveRight(uidS);
                    updateDockTrickyState(blkS);
                    if (!sidebarCollapsed && window.innerWidth >= 1024) renderSheet();
                }, 60);
            }
            return;
        }
        var mSub = e.target.closest('.part-submit-btn');
        if (mSub) {
            var blkM = mSub.closest('.question-block');
            if (blkM) {
                var uidM = getBlockId(blkM);
                setTimeout(function() {
                    if (blkM.querySelector('.multi-row.wrong, .multi-row.missed')) recordObjectiveWrong(uidM);
                    else if (blkM.querySelector('.multi-row.correct')) recordObjectiveRight(uidM);
                    updateDockTrickyState(blkM);
                    if (!sidebarCollapsed && window.innerWidth >= 1024) renderSheet();
                }, 80);
            }
        }
    });

    function setFocusMode(on) {
        ensureFocusChrome();
        if (on && !focusActive && window.FocusTrickyEngine) {
            window.FocusTrickyEngine.longScrollAmbush.leaveLongMode();
            questionNodes = null;
        }
        if(!on && focusActive && window.FocusTrickyEngine) window.FocusTrickyEngine.commitBlanks(getBlockId(getCurrentBlock()));
        focusActive = !!on;
        document.body.classList.toggle('layout-focus', focusActive);
        try { localStorage.setItem(FOCUS_STORAGE_KEY, focusActive ? '1' : '0'); } catch(e) {}
        if (focusActive) {
            // 与统一内核同步双模式易错池（长卷 ↔ 专注 100% 互通）
            if (window.FocusTrickyEngine && typeof window.FocusTrickyEngine.getAllTrickyIds === 'function') {
                var uIds = window.FocusTrickyEngine.getAllTrickyIds();
                var uMap = {};
                uIds.forEach(function(id) {
                    uMap[id] = true;
                    if (!state.manual[id]) {
                        state.manual[id] = { blanks: [], lastSeenStep: state.sessionStep, lastSeenAt: Date.now(), cooldownTarget: randCooldown() };
                    }
                });
                Object.keys(state.manual).forEach(function(id) {
                    if (!uMap[id]) delete state.manual[id];
                });
                Object.keys(state.auto).forEach(function(id) {
                    if (!uMap[id] && state.auto[id]) state.auto[id].active = false;
                });
                saveState();
            }
            // 断点续刷：恢复上次停下的题目
            try {
                var lastUid = localStorage.getItem(LAST_QID_KEY);
                if (lastUid) {
                    var list = getFilteredBlocks();
                    for (var i = 0; i < list.length; i++) {
                        if (getBlockId(list[i], i) === lastUid) { currentIdx = i; break; }
                    }
                }
            } catch(e) {}
            applySidebarState();
            renderFocusView();
        } else {
            closeDrawer();
            activeInjectedQid = null;
            document.querySelectorAll('.focus-active').forEach(function(b) { b.classList.remove('focus-active'); });
            var sbEl = document.getElementById('sidebar');
            if (sbEl) sbEl.classList.remove('open');
            if (window.innerWidth >= 1200) {
                document.body.classList.add('ls-sidebar-pinned');
            }
            if (window.FocusTrickyEngine && typeof window.FocusTrickyEngine.syncAllVisuals === 'function') {
                window.FocusTrickyEngine.syncAllVisuals();
            }
        }
    }

    window.addEventListener('wheel', function(e) {
        if (!focusActive) return;
        if (e.target && e.target.closest('#focus-sheet-drawer')) return;
        var drawerOpen = document.getElementById('focus-sheet-drawer') && document.getElementById('focus-sheet-drawer').classList.contains('open');
        var modalOpen = document.querySelector('.modal-overlay.show, .sidebar.open');
        if (drawerOpen || modalOpen) return;
        if (Math.abs(e.deltaY) < 18) return;
        e.preventDefault();
        if (wheelLock) return;
        wheelLock = true;
        stepFocus(e.deltaY > 0 ? 1 : -1);
        setTimeout(function() { wheelLock = false; }, 220);
    }, { passive: false });

    document.addEventListener('keydown', function(e) {
        if (!focusActive) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        var modalOpen19 = document.querySelector('#settings-modal.show, #settings-modal.open, .modal-overlay.show, .modal-overlay.open');
        if (modalOpen19) return;
        if (e.key === 'Escape') { closeDrawer(); return; }
        if (e.key === 'g' || e.key === 'G') { e.preventDefault(); toggleSidebarOrDrawer(); return; }
        var drawerOpen = document.getElementById('focus-sheet-drawer') && document.getElementById('focus-sheet-drawer').classList.contains('open');
        if (drawerOpen) return;

        var km = window.StudyKeymap;
        var isSpace = km ? km.match(e, 'reveal') : (e.code === 'Space');
        var isTrickyK = km ? km.match(e, 'tricky') : (e.key === 'f' || e.key === 'F');
        var isMasterK = km ? km.match(e, 'master') : (e.key === 'm' || e.key === 'M');
        var isExplainK = km ? km.match(e, 'explain') : (e.key === 'e' || e.key === 'E');

        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault(); stepFocus(1);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault(); stepFocus(-1);
        } else if (isSpace) {
            e.preventDefault(); triggerUnifiedSpace();
        } else if (isTrickyK) {
            e.preventDefault(); toggleCurrentTricky();
        } else if (isMasterK) {
            e.preventDefault(); toggleCurrentMastered();
        } else if (isExplainK) {
            var cur = getCurrentBlock();
            if (!cur) return;
            var ep = cur.querySelector('[data-part="explain-toggle-panel"], .explain-text');
            var eb = cur.querySelector('[data-part="explain-toggle-btn"], .part-info-btn, [data-action="explain"]');
            if (ep && ep.classList.contains('show')) { e.preventDefault(); ep.click(); }
            else if (eb && eb.style.display !== 'none') { e.preventDefault(); eb.click(); }
        } else if (e.key >= '1' && e.key <= '5') {
            var curC = getCurrentBlock();
            if (!curC) return;
            var rows = curC.querySelectorAll('.single-row:not(.temp-hide), .multi-row:not(.temp-hide)');
            var oi = parseInt(e.key, 10) - 1;
            if (rows[oi]) { e.preventDefault(); rows[oi].click(); }
        }
    });

    var _syncTimer = null;
    if (window.Signal && typeof window.Signal.on === 'function') {
        window.Signal.on('stats-updated', function() {
            if (!focusActive || _inLocalMasterToggle) return;
            clearTimeout(_syncTimer);
            _syncTimer = setTimeout(function() { _syncTimer=null; renderFocusView(); renderSheet(); }, 40);
        });
    }
    // An archived item leaves the filtered list. Previous is not its inverse.
    window.captureFocusSwipeUndo = function(block) {
        var id = getBlockId(block), done = isBlockMastered(block);
        var manual = state.manual[id], auto = JSON.stringify(state.auto[id] || null);
        var restoreReview = window.FocusTrickyEngine.captureReviewUndo(id);
        var filter = activeTypeFilter, injected = activeInjectedQid;
        return function() {
            if (isBlockMastered(block) !== done) {
                var box = block.querySelector('.mastered-checkbox');
                if (box) box.click();
            }
            block.classList.remove('mastered-archiving');
            restoreReview();
            if (manual === undefined) delete state.manual[id]; else state.manual[id] = manual;
            if (auto === 'null') delete state.auto[id]; else state.auto[id] = JSON.parse(auto);
            saveState();
            if (!focusActive || filter !== activeTypeFilter) return;
            stickyTrickyUid = null;
            activeInjectedQid = injected;
            var idx = getFilteredBlocks().indexOf(block);
            if (idx >= 0) currentIdx = idx;
            renderFocusView();
            renderSheet();
        };
    };
    window.setFocusMode = setFocusMode;
    window.TrickyEngine = {
        setManualTricky: function(uid, on, quiet) {
            if (!uid) return;
            if (on) {
                if (!state.manual[uid]) {
                    state.manual[uid] = { blanks: [], lastSeenStep: state.sessionStep, lastSeenAt: Date.now(), cooldownTarget: randCooldown() };
                }
            } else {
                delete state.manual[uid];
            }
            saveState();
            if (focusActive && !quiet) { renderFocusView(); renderSheet(); }
        },
        getTolerance: function() { return state.tolerance; },
        setTolerance: function(v) { state.tolerance = (v === 1 ? 1 : 2); saveState(); },
        clearAllTrickyPool: function() { state.manual = {}; state.auto = {}; saveState(); if (focusActive) { renderFocusView(); renderSheet(); } }, getGraduation: function() { return state.graduation; },
        setGraduation: function(v) { state.graduation = (v === 1 || v === 3) ? v : 2; saveState(); }
    };
    try {
        if (localStorage.getItem(FOCUS_STORAGE_KEY) === '1') {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', function() { setFocusMode(true); });
            } else {
                setFocusMode(true);
            }
        }
    } catch(e) {}
})();
</script>

