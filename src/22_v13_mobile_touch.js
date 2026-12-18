<script id="v13-mobile-touch-js">
// ==================== v13 路线 A：按输入方式切分（touch-mode / desktop-mode）+ 6 站触控精修引擎 ====================
(function() {
    var LS_UI_MODE = 'v13_ui_mode_pref';       // 'auto' | 'touch' | 'desktop'
    var LS_CTRL = 'v13_touch_focus_ctrl';      // 'gesture' | 'buttons'
    var LS_INVERT_Y = 'v13_touch_invert_y';    // '0' | '1'
    var LS_GUIDE = 'v13_touch_guide_seen';     // '1'
    var LS_FILL_SHEET = 'v13_fill_sheet_mode'; // '0' | '1'
    var LS_FILL_REVEAL = 'v13_fill_reveal_btn';// '0' | '1'
    var LS_LEFT_HAND = 'leftHandMode_mobile';         // 'true' | 'false'

    function lsGet(k, def) { try { var v = localStorage.getItem(k); return v === null ? def : v; } catch (_) { return def; } }
    function lsSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (_) {} }

    var uiPref = lsGet(LS_UI_MODE, 'auto');
    var focusCtrl = lsGet(LS_CTRL, 'gesture');
    var invertY = lsGet(LS_INVERT_Y, '0') === '1';
    var fillSheet = lsGet(LS_FILL_SHEET, '0') === '1';
    var fillRevealBtn = lsGet(LS_FILL_REVEAL, '0') === '1';

    function detectAutoTouch() {
        var coarse = false, hoverNoneTouch = false;
        try {
            coarse = window.matchMedia('(pointer: coarse)').matches;
            hoverNoneTouch = window.matchMedia('(hover: none)').matches && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);
        } catch (_) {}
        return coarse || hoverNoneTouch || window.innerWidth <= 768;
    }

    function isTouchMode() {
        return document.body.classList.contains('touch-mode');
    }

    function hasTapeQuestions() {
        return !!document.querySelector('.part-tape-cover, .judge-tape, .fill-mode-inline, .tree-unit');
    }

    function hasFillQuestions() {
        return !!document.querySelector('.fill-mode-inline, .fill-mode-sheet');
    }

    function syncFillDisplayState() {
        document.body.classList.toggle('_fill_sheet', fillSheet);
        document.body.classList.toggle('v13-fill-reveal-on', !fillSheet && fillRevealBtn);
        if (typeof window.setFillSheetMode === 'function') {
            try { window.setFillSheetMode(fillSheet); } catch (_) {}
        }
    }

    function applyInputMode(forceMode) {
        var isTouch;
        if (forceMode === 'touch') isTouch = true;
        else if (forceMode === 'desktop') isTouch = false;
        else if (uiPref === 'touch') isTouch = true;
        else if (uiPref === 'desktop') isTouch = false;
        else isTouch = detectAutoTouch();

        document.body.classList.toggle('touch-mode', isTouch);
        document.body.classList.toggle('desktop-mode', !isTouch);
        document.body.classList.toggle('touch-ctrl-gesture', isTouch && focusCtrl === 'gesture');
        document.body.classList.toggle('touch-ctrl-buttons', isTouch && focusCtrl === 'buttons');
        document.body.classList.toggle('v13-no-tape-bank', !hasTapeQuestions());

        syncFillDisplayState();
        syncTouchSettingsUI();
        if (isTouch) {
            syncMobileFocusChrome();
            syncFocusVerticalPosition();
            enhanceFillTouchBars();
            markNoSwipeZones();
            buildTapeTouchWheels();
            maybeShowFirstGuide();
        }
    }

    // 动态输入检测（仅在 auto 模式下：平板外接键鼠切回 desktop-mode，真触控切回 touch-mode）
    window.addEventListener('pointerdown', function(e) {
        if (uiPref !== 'auto') return;
        if (e.pointerType === 'touch' && !isTouchMode()) applyInputMode('touch');
        else if (e.pointerType === 'mouse' && window.innerWidth > 768 && isTouchMode()) applyInputMode('desktop');
    }, { passive: true });

    window.addEventListener('keydown', function(e) {
        if (uiPref !== 'auto') return;
        if (window.innerWidth > 768 && isTouchMode() && ['w','s','f','m','e','g',' '].indexOf((e.key || '').toLowerCase()) >= 0) {
            applyInputMode('desktop');
        }
    }, { passive: true });

    // ==================== 1. 跟手方向印章、2.5 秒撤销条、首次引导 ====================
    var stampEl = null, undoEl = null, undoTimer = null, lastUndoFn = null, guideEl = null, guideTimer = null;

    function getStamp() {
        if (!stampEl) {
            stampEl = document.createElement('div');
            stampEl.id = 'v13-swipe-stamp';
            document.body.appendChild(stampEl);
        }
        return stampEl;
    }
    function showStamp(text, cls, opacity) {
        var el = getStamp();
        el.textContent = text;
        el.className = cls || '';
        el.style.opacity = String(opacity);
    }
    function hideStamp() {
        if (stampEl) stampEl.style.opacity = '0';
    }

    function showUndoBar(msg, undoFn, actionLabel) {
        if (!undoEl) {
            undoEl = document.createElement('div');
            undoEl.id = 'v13-undo-bar';
            undoEl.innerHTML = '<span class="v13-undo-msg"></span><button type="button" class="v13-undo-btn">撤销</button>';
            document.body.appendChild(undoEl);
            undoEl.querySelector('.v13-undo-btn').addEventListener('click', function() {
                if (typeof lastUndoFn === 'function') {
                    var fn = lastUndoFn;
                    lastUndoFn = null;
                    fn();
                }
                undoEl.classList.remove('show');
            });
        }
        lastUndoFn = undoFn || null;
        undoEl.querySelector('.v13-undo-msg').textContent = msg;
        var btn = undoEl.querySelector('.v13-undo-btn');
        btn.textContent = actionLabel || '撤销';
        btn.style.display = undoFn ? '' : 'none';
        undoEl.classList.add('show');
        clearTimeout(undoTimer);
        undoTimer = setTimeout(function() {
            if (undoEl) undoEl.classList.remove('show');
        }, 2500);
    }

    function dismissFirstGuide() {
        lsSet(LS_GUIDE, '1');
        if (guideEl) guideEl.classList.remove('show');
    }

    function maybeShowFirstGuide() {
        if (!isTouchMode() || focusCtrl !== 'gesture' || !document.body.classList.contains('layout-focus')) {
            if (guideEl) guideEl.classList.remove('show');
            return;
        }
        if (lsGet(LS_GUIDE, '0') === '1') return;
        if (!guideEl) {
            guideEl = document.createElement('div');
            guideEl.id = 'v13-first-guide';
            guideEl.innerHTML = '<span>↑↓ 切题 · ← 标易错 · → 已掌握</span><button type="button">知道了</button>';
            guideEl.querySelector('button').addEventListener('click', dismissFirstGuide);
            document.body.appendChild(guideEl);
        }
        guideEl.classList.add('show');
        clearTimeout(guideTimer);
        guideTimer = setTimeout(dismissFirstGuide, 3000);
    }

    // ==================== 2. 设置面板注入：左右手 / 界面模式 / 单题条件行 / 填空方式与揭开开关 ====================
    function isLeftHandActive() {
        return document.body.classList.contains('left-hand-mode');
    }

    function setLeftHandState(on) {
        document.body.classList.toggle('left-hand-mode', !!on);
        lsSet(LS_LEFT_HAND, on ? 'true' : 'false');
        var nativeCb = document.querySelector('#left-hand-toggle, input[data-action="toggleLeftHand"], .left-hand-toggle-row input[type="checkbox"]');
        if (nativeCb && nativeCb.checked !== !!on) {
            nativeCb.checked = !!on;
        }
        syncTouchSettingsUI();
    }

    function injectTouchSettingsBox() {
        var paneStudy = document.getElementById('pane-study');
        if (!paneStudy || document.getElementById('v13-touch-cfg-box')) return;
        var box = document.createElement('div');
        box.id = 'v13-touch-cfg-box';
        box.className = 'v13-touch-cfg-box';
        box.innerHTML =
            '<div class="v13-touch-cfg-row v13-touch-only">' +
                '<span class="v13-touch-cfg-lbl">左右手模式</span>' +
                '<div class="v13-touch-seg" data-cfg="hand">' +
                    '<button type="button" data-val="right">右手</button>' +
                    '<button type="button" data-val="left">左手</button>' +
                '</div>' +
            '</div>' +
            '<div class="v13-touch-cfg-row">' +
                '<span class="v13-touch-cfg-lbl">界面模式</span>' +
                '<div class="v13-touch-seg" data-cfg="ui">' +
                    '<button type="button" data-val="auto">自动</button>' +
                    '<button type="button" data-val="touch">触控版</button>' +
                    '<button type="button" data-val="desktop">键鼠版</button>' +
                '</div>' +
            '</div>' +
            '<div class="v13-touch-cfg-row v13-touch-only v13-focus-only-row">' +
                '<span class="v13-touch-cfg-lbl">单题操控</span>' +
                '<div class="v13-touch-seg" data-cfg="ctrl">' +
                    '<button type="button" data-val="gesture">手势模式</button>' +
                    '<button type="button" data-val="buttons">按钮模式</button>' +
                '</div>' +
            '</div>' +
            '<div class="v13-touch-cfg-row v13-touch-only v13-focus-only-row">' +
                '<span class="v13-touch-cfg-lbl">上下滑切题</span>' +
                '<div class="v13-touch-seg" data-cfg="invert">' +
                    '<button type="button" data-val="0">默认(上推下题)</button>' +
                    '<button type="button" data-val="1">反转</button>' +
                '</div>' +
            '</div>' +
            '<div class="v13-touch-cfg-row v13-touch-only" id="v13-row-fill-mode">' +
                '<span class="v13-touch-cfg-lbl">填空方式</span>' +
                '<div class="v13-touch-seg" data-cfg="fillmode">' +
                    '<button type="button" data-val="inline">句中</button>' +
                    '<button type="button" data-val="sheet">答题纸</button>' +
                '</div>' +
            '</div>' +
            '<div class="v13-touch-cfg-row v13-touch-only" id="v13-row-fill-reveal">' +
                '<span class="v13-touch-cfg-lbl">显示揭开按钮</span>' +
                '<div class="v13-touch-seg" data-cfg="fillreveal">' +
                    '<button type="button" data-val="0">关</button>' +
                    '<button type="button" data-val="1">开</button>' +
                '</div>' +
            '</div>';

        box.addEventListener('click', function(e) {
            var b = e.target.closest('button[data-val]');
            if (!b) return;
            var grp = b.parentElement.getAttribute('data-cfg');
            var val = b.getAttribute('data-val');
            if (grp === 'ui') {
                uiPref = val;
                lsSet(LS_UI_MODE, val);
                applyInputMode();
            } else if (grp === 'hand') {
                setLeftHandState(val === 'left');
            } else if (grp === 'ctrl') {
                focusCtrl = val;
                lsSet(LS_CTRL, val);
                applyInputMode();
            } else if (grp === 'invert') {
                invertY = (val === '1');
                lsSet(LS_INVERT_Y, val);
                syncTouchSettingsUI();
            } else if (grp === 'fillmode') {
                fillSheet = (val === 'sheet');
                lsSet(LS_FILL_SHEET, fillSheet ? '1' : '0');
                syncFillDisplayState();
                syncTouchSettingsUI();
            } else if (grp === 'fillreveal') {
                fillRevealBtn = (val === '1');
                lsSet(LS_FILL_REVEAL, fillRevealBtn ? '1' : '0');
                syncFillDisplayState();
                syncTouchSettingsUI();
            }
        });

        var host = isTouchMode() ? paneStudy : (document.getElementById('pane-data') || paneStudy);
        if (host === paneStudy) {
            var modeGrid = paneStudy.querySelector('.v13-mode-cards, .v13-layout-grid, [data-v13-layout-cards]');
            if (modeGrid && modeGrid.nextSibling) paneStudy.insertBefore(box, modeGrid.nextSibling);
            else paneStudy.insertBefore(box, paneStudy.firstChild);
        } else {
            host.appendChild(box);
        }
        syncTouchSettingsUI();
    }

    function syncTouchSettingsUI() {
        var box = document.getElementById('v13-touch-cfg-box');
        if (!box) return;
        var paneStudy = document.getElementById('pane-study');
        var paneData = document.getElementById('pane-data');
        var targetHost = isTouchMode() ? paneStudy : (paneData || paneStudy);
        if (targetHost && box.parentElement !== targetHost) {
            if (targetHost === paneStudy) {
                var modeGrid = paneStudy.querySelector('.v13-mode-cards, .v13-layout-grid, [data-v13-layout-cards]');
                if (modeGrid && modeGrid.nextSibling) paneStudy.insertBefore(box, modeGrid.nextSibling);
                else paneStudy.insertBefore(box, paneStudy.firstChild);
            } else {
                targetHost.appendChild(box);
            }
        }
        var hasFill = hasFillQuestions();
        var rowFillMode = document.getElementById('v13-row-fill-mode');
        var rowFillReveal = document.getElementById('v13-row-fill-reveal');
        if (rowFillMode) rowFillMode.classList.toggle('v13-row-hidden', !hasFill);
        if (rowFillReveal) rowFillReveal.classList.toggle('v13-row-hidden', !hasFill || fillSheet);

        box.querySelectorAll('[data-cfg="hand"] button').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-val') === (isLeftHandActive() ? 'left' : 'right'));
        });
        box.querySelectorAll('[data-cfg="ui"] button').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-val') === uiPref);
        });
        box.querySelectorAll('[data-cfg="ctrl"] button').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-val') === focusCtrl);
        });
        box.querySelectorAll('[data-cfg="invert"] button').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-val') === (invertY ? '1' : '0'));
        });
        box.querySelectorAll('[data-cfg="fillmode"] button').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-val') === (fillSheet ? 'sheet' : 'inline'));
        });
        box.querySelectorAll('[data-cfg="fillreveal"] button').forEach(function(b) {
            b.classList.toggle('active', b.getAttribute('data-val') === (fillRevealBtn ? '1' : '0'));
        });
    }

    // ==================== 3. 外观页 3 列竖向物理滚轮（底纹 | 排布 | 配色） ====================
    function buildTapeTouchWheels() {
        var wrap = document.getElementById('settings-theme-switcher');
        var rowsWrap = wrap ? wrap.querySelector('.v13-rows-wrap') : null;
        if (!wrap || !rowsWrap || !isTouchMode()) return;
        document.querySelectorAll('#pane-study .v13-p-sub').forEach(function(label){
            if (label.textContent.includes(' · 滚轮可切')) label.textContent = label.textContent.replace(' · 滚轮可切','');
        });

        // Keep a live wheel while the backing controls remain mounted.
        var preview = wrap.querySelector('.v13-tape-sentence');
        if (preview && !preview.dataset.live) {
            preview.dataset.live = '1';
            preview.textContent = '沿着河岸走到';
            var sample = document.createElement('button');
            sample.type = 'button';
            sample.className = 'trial-tape';
            sample.textContent = '白色石桥';
            sample.setAttribute('aria-label','试揭胶带');
            sample.onclick = function(){ sample.classList.toggle('revealed'); };
            preview.append(sample, '，再向左转。');
            wrap.querySelector('.v13-tape-stage-head').textContent = '胶带预览 · 轻点试揭';
        }
        var existing = wrap.querySelector('.v13-tape-wheels-wrap');
        if (existing && existing.source === rowsWrap) return;
        if (existing) existing.remove();

        var groups = [
            { key: 'motif',  title: '底纹', selector: '[data-action="set-tape-motif"]',  attr: 'data-motif-id' },
            { key: 'layout', title: '排布', selector: '[data-action="set-tape-layout"]', attr: 'data-layout-id' },
            { key: 'tint',   title: '配色', selector: '[data-action="set-tape-tint"]',   attr: 'data-tint-id' }
        ];

        var container = document.createElement('div');
        container.className = 'v13-tape-wheels-wrap';
        container.id = 'v13-tape-wheels-wrap';
        container.source = rowsWrap;

        groups.forEach(function(g) {
            var btns = Array.from(rowsWrap.querySelectorAll(g.selector));
            var col = document.createElement('div');
            col.className = 'v13-tape-wheel-col';
            col.setAttribute('data-wheel-col', g.key);
            var parentRow = btns[0] ? btns[0].closest('.v13-p-row') : null;
            if (parentRow && parentRow.classList.contains('is-dim')) col.classList.add('is-dim');

            var ttl = document.createElement('div');
            ttl.className = 'v13-tape-wheel-title';
            ttl.textContent = g.title;
            col.appendChild(ttl);

            var vp = document.createElement('div');
            vp.className = 'v13-tape-wheel-viewport';
            vp.setAttribute('data-no-swipe', '1');

            if (!btns.length) return;
            // Recycle five rows around a fixed centre. No scroll boundary or DOM rebuild.
            var position = Math.max(0, btns.findIndex(function(b){return b.classList.contains('active');}));
            var selected = position, frame, pointer = null, start, base, lastY, lastTime, velocity;
            var rows = Array.from({length:5}, function(){
                var row = document.createElement('div');
                row.className = 'v13-tape-wheel-item';
                vp.appendChild(row);
                return row;
            });
            vp.tabIndex = 0;
            vp.setAttribute('role','spinbutton');
            vp.setAttribute('aria-label',g.title);
            function mod(i){return (i % btns.length + btns.length) % btns.length;}
            function paint(value) {
                position = value;
                var nearest = Math.round(value), idx = mod(nearest);
                rows.forEach(function(row,k){
                    var item = btns[mod(nearest+k-2)], id = item.getAttribute(g.attr);
                    if (row.dataset.valId !== id) {
                        row.dataset.valId = id;
                        row.innerHTML = item.innerHTML;
                    }
                    row.style.transform = 'translateY('+((nearest+k-1-value)*38)+'px)';
                    if(!row.dataset.ready){row.classList.toggle('active',k===2);row.dataset.ready='1';}
                });
                if (idx===selected && vp.hasAttribute('aria-valuenow')) return;
                vp.setAttribute('aria-valuenow',idx);
                vp.setAttribute('aria-valuetext',btns[idx].textContent);
                if (idx === selected) return;
                selected = idx;
                var id = btns[idx].getAttribute(g.attr);
                btns.forEach(function(b,i){ b.classList.toggle('active',i===idx); });
                lsSet('study_tape_'+g.key+'_v13',id);
                window._v13ThemeApi.applyTapeStyle();
                if (g.key === 'motif') {
                    container.querySelectorAll('[data-wheel-col]:not([data-wheel-col=motif])').forEach(function(c){
                        c.classList.toggle('is-dim',id==='matte'||id==='washi');
                    });
                }
            }
            function settle(goal) {
                cancelAnimationFrame(frame);
                function tick(){
                    if (!vp.isConnected) return;
                    if (Math.abs(goal-position)<.015) return paint(mod(goal));
                    paint(position+(goal-position)*.3);
                    frame=requestAnimationFrame(tick);
                }
                tick();
            }
            vp.onpointerdown=function(e){
                if (!e.isPrimary || e.button!==0) return;
                cancelAnimationFrame(frame);
                vp.setPointerCapture(e.pointerId);
                pointer=e.pointerId; start=lastY=e.clientY; base=position;
                lastTime=performance.now(); velocity=0;
            };
            vp.onpointermove=function(e){
                if (pointer!==e.pointerId) return;
                var now=performance.now();
                velocity=.5*velocity+.5*(lastY-e.clientY)/Math.max(8,now-lastTime);
                lastTime=now; lastY=e.clientY;
                paint(base+(start-lastY)/38);
            };
            vp.onpointerup=function(e){
                if(pointer!==e.pointerId) return;
                pointer=null;
                var tap=Math.abs(e.clientY-start)<5;
                var extra=performance.now()-lastTime<70 && Math.abs(velocity)>.52 ? Math.max(-4,Math.min(4,velocity*1.7)) : 0;
                settle(tap ? Math.round(position)+Math.floor((e.clientY-vp.getBoundingClientRect().top)/38)-1 : Math.round(position+extra));
            };
            vp.onpointercancel=function(){pointer=null;settle(Math.round(position));};
            vp.onkeydown=function(e){
                if (['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();settle(Math.round(position)+(e.key==='ArrowDown'?1:-1));}
            };
            vp.onwheel=function(e){e.preventDefault();settle(Math.round(position)+Math.sign(e.deltaY));};
            paint(position);
            col.appendChild(vp);
            container.appendChild(col);
        });

        wrap.appendChild(container);
    }

    // ==================== 4. 专注模式顶栏精简 + 视线舒适区自适应 + 软键盘防遮挡 ====================
    function syncMobileFocusChrome() {
        if (!isTouchMode()) return;
        var tBtn = document.getElementById('focus-tricky-btn');
        var mBtn = document.getElementById('focus-master-btn');
        if (tBtn && /\([A-Za-z]\)/.test(tBtn.textContent)) {
            tBtn.textContent = tBtn.textContent.replace(/\s*\([A-Za-z]\)\s*/g, '').trim();
        }
        if (mBtn && /\([A-Za-z]\)/.test(mBtn.textContent)) {
            mBtn.textContent = mBtn.textContent.replace(/\s*\([A-Za-z]\)\s*/g, '').trim();
        }
        var sbBtn = document.getElementById('focus-sidebar-toggle');
        if (sbBtn && sbBtn.textContent.indexOf('目录') < 0) {
            sbBtn.textContent = '📋 目录';
        }
        // 砍掉专注顶栏被截断的章节名（如「判断 · ▶ 《普通...」），只留简短题型名
        var ctx = document.getElementById('focus-context-label');
        if (ctx) {
            if (!ctx.dataset.v13CtxObs) {
                ctx.dataset.v13CtxObs = '1';
                new MutationObserver(function() { syncMobileFocusChrome(); }).observe(ctx, { childList: true, characterData: true, subtree: true });
            }
            var raw = (ctx.textContent || '').trim();
            if (raw.indexOf('·') >= 0) {
                var shortType = raw.split('·')[0].trim();
                if (shortType && ctx.textContent !== shortType) ctx.textContent = shortType;
            }
        }
    }

    function syncFocusVerticalPosition() {
        if (!isTouchMode() || !document.body.classList.contains('layout-focus')) return;
        var active = document.querySelector('.question-block.focus-active, .tree-unit.focus-active');
        if (!active) return;
        var stage = document.getElementById('focus-stage-wrap');
        if (!stage || !stage.clientHeight) return;
        var layoutKey=[stage.clientWidth,stage.clientHeight,focusCtrl,active.classList.contains('fixed-review')].join('/');
        if(active.dataset.anchorSize===layoutKey)return;
        active.classList.remove('v13-focus-short','v13-focus-compact');
        var height = active.offsetHeight;
        if (!height) return;
        var space = stage.clientHeight - 28;
        if (height > space) active.classList.add('v13-focus-compact');
        // Hold this anchor during stage changes and answer reveals.
        active.style.setProperty('--card-offset', Math.max(0,Math.round((space-active.offsetHeight)/2))+'px');
        active.dataset.anchorSize=layoutKey;
    }

    var pendingLayout;
    function alignCard(){
        cancelAnimationFrame(pendingLayout);
        pendingLayout = requestAnimationFrame(syncFocusVerticalPosition);
    }
    document.addEventListener('focus-card-changed',alignCard);
    window.addEventListener('resize',alignCard);
    if(window.visualViewport) window.visualViewport.addEventListener('resize',alignCard);

    document.addEventListener('focusin', function(e) {
        if (!isTouchMode()) return;
        if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) {
            document.body.classList.add('v13-kbd-open');
        }
    });
    document.addEventListener('focusout', function() {
        document.body.classList.remove('v13-kbd-open');
    });
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', function() {
            if (!isTouchMode()) return;
            var shrunk = (window.innerHeight - window.visualViewport.height) > 140;
            document.body.classList.toggle('v13-kbd-open', shrunk);
        });
    }

    // ==================== 5. 统一双抽屉手势：目录「左侧滑出 + 右往左跟手推关」 / 设置「底部跟手拉关 + 左右滑切页」 ====================
    function openUnifiedSidebar() {
        var sb = document.getElementById('sidebar');
        var ov = document.querySelector('.sidebar-overlay');
        if (!sb) return;
        if (typeof window.openSidebar === 'function') {
            window.openSidebar();
        } else {
            sb.classList.add('open', 'show');
            if (ov) ov.classList.add('open', 'show');
        }
    }

    function closeUnifiedSidebar() {
        var sb = document.getElementById('sidebar');
        if (!sb) return;
        var c = sb.querySelector('.sidebar-close');
        if (c) c.click();
        else {
            sb.classList.remove('open', 'show');
            var ov = document.querySelector('.sidebar-overlay');
            if (ov) ov.classList.remove('open', 'show');
        }
    }

    // 目录抽屉：右往左 1:1 跟手滑关（支持 touch 与 pointer）
    function bindSidebarSwipeLeftClose(sb) {
        if (!sb || sb.dataset.v13LeftCloseBound) return;
        sb.dataset.v13LeftCloseBound = '1';
        var sx = 0, sy = 0, dx = 0, startT = 0, tracking = false, lockedX = false;
        var suppressUntil=0;
        sb.addEventListener('click',function(e){
            if(e.isTrusted && Date.now()<suppressUntil) {e.preventDefault();e.stopImmediatePropagation();}
        },true);

        function onStart(x, y, target) {
            if (!isTouchMode()) return;
            if (window.innerWidth >= 1024 && !document.body.classList.contains('layout-focus')) return;
            if (target && target.closest('input,.focus-type-row,.sidebar-quick-sheet')) return;
            tracking = true; lockedX = false;
            sx = x; sy = y; dx = 0; startT = Date.now();
        }
        function onMove(x, y, ev) {
            if (!tracking) return;
            var ddx = x - sx, ddy = y - sy;
            if (!lockedX && (Math.abs(ddx) > 10 || Math.abs(ddy) > 10)) {
                if (ddx < -8 && Math.abs(ddx) > Math.abs(ddy) * 1.2) lockedX = true;
                else { tracking = false; return; }
            }
            if (!lockedX) return;
            if (ev && ev.cancelable) ev.preventDefault();
            dx = Math.min(0, ddx);
            sb.classList.add('v13-sheet-dragging');
            sb.style.setProperty('--drag-x',dx+'px'); sb.style.transform = 'translateX(' + dx + 'px)';
        }
        function onEnd() {
            if (!tracking) return;
            var dt = Math.max(1, Date.now() - startT);
            var vel = Math.abs(dx) / dt;
            tracking = false;
            sb.classList.remove('v13-sheet-dragging');
            sb.style.transform = '';
            if (lockedX) suppressUntil = Date.now() + 220;
            if (lockedX && (dx < -65 || (dx < -24 && vel > 0.55))) {
                if (sb.id === 'focus-sheet-drawer') document.getElementById('focus-sheet-close').click();
                else closeUnifiedSidebar();
            }
            lockedX = false;
        }

        function cancelSheet() { lockedX = false; dx = 0; onEnd(); }
        sb.addEventListener('touchstart', function(e) {
            if (e.touches.length !== 1) return cancelSheet();
            onStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
        }, { passive: true });
        sb.addEventListener('touchmove', function(e) {
            if (e.touches.length !== 1) return cancelSheet();
            onMove(e.touches[0].clientX, e.touches[0].clientY, e);
        }, { passive: false });
        sb.addEventListener('touchend', onEnd, { passive: true });
        sb.addEventListener('touchcancel', cancelSheet, { passive: true });
    }

    // 设置抽屉：1:1 跟手下滑关闭（顶部拦截防浏览器下拉刷新）+ 内容区左右滑切三页
    function bindSettingsGestures(modalBox, closeFn) {
        if (!modalBox || modalBox.dataset.v13SettingsGestBound) return;
        modalBox.dataset.v13SettingsGestBound = '1';
        
        var handleEl = document.createElement('button'), canPull = false;
        handleEl.type = 'button';
        handleEl.className = 'sheet-grip';
        handleEl.setAttribute('aria-label','收起设置');
        var closing = false;
        function slideOut() {
            if (closing) return;
            closing = true;
            modalBox.style.setProperty('transform','translate3d(0,105%,0)','important');
            setTimeout(function(){
                if (modalBox.classList.contains('rhythm-open')) modalBox.querySelector('.rhythm-back').click();
                closeFn();
                modalBox.style.removeProperty('transform');
                closing = false;
            },220);
        }
        handleEl.onclick = slideOut;
        modalBox.prepend(handleEl);

        var sx = 0, sy = 0, dx = 0, dy = 0, startT = 0, mode = null, active = false, fromHandle = false;

        function onStart(x, y, target) {
            if (!isTouchMode()) return;
            if (target && target.closest('.tricky-wheel-list, .v13-tape-wheel-viewport, input, select')) return;
            fromHandle = !!(handleEl && target && handleEl.contains(target));
            if (closing) return;
            var pane=modalBox.querySelector('#pane-study.active');
            var scroller=modalBox.querySelector('.v13-pane-body');
            canPull = fromHandle || !!(pane && !pane.dataset.detail && scroller &&
                scroller.scrollHeight <= scroller.clientHeight+2 && !target.closest('.tricky-wheel-list'));
            active = true; mode = null;
            sx = x; sy = y; dx = 0; dy = 0; startT = Date.now();
        }
        function onMove(x, y, ev) {
            if (!active) return;
            var ddx = x - sx, ddy = y - sy;
            if (!mode && (Math.abs(ddx) > 10 || Math.abs(ddy) > 10)) {
                if (Math.abs(ddx) > Math.abs(ddy) * 1.35) {
                    if(modalBox.classList.contains('rhythm-open')){
                        if(ddx<0){active=false;return;}
                        mode='back';
                    }else mode='tab';
                } else if (canPull && ddy > Math.abs(ddx) * 1.25) {
                    mode = 'pull';
                } else {
                    active = false;
                    return;
                }
            }
            if (mode === 'pull') {
                if (ddy <= 0) {
                    dy = 0;
                    modalBox.style.removeProperty('transform');
                    modalBox.classList.remove('v13-sheet-dragging');
                    return;
                }
                if (ev && ev.cancelable) ev.preventDefault();
                dy = ddy;
                modalBox.classList.add('v13-sheet-dragging');
                modalBox.style.setProperty('transform','translate3d(0,'+dy+'px,0)','important');
            } else if(mode==='back'){
                if(ev.cancelable)ev.preventDefault();
                dx=Math.max(0,ddx);
                modalBox.querySelector('#pane-study').style.transform='translateX('+dx+'px)';
            } else if (mode === 'tab') {
                if (ev.cancelable) ev.preventDefault();
                dx = ddx;
            }
        }
        function onEnd() {
            if (!active) return;
            var dt = Math.max(1, Date.now() - startT);
            active = false;
            if (mode === 'pull') {
                var vel = dy / dt;
                modalBox.classList.remove('v13-sheet-dragging');
                modalBox.style.removeProperty('transform');
                if ((dy > 75 || (dy > 26 && vel > 0.55)) && typeof closeFn === 'function') {
                    slideOut();
                }
            } else if(mode==='back'){
                var pane=modalBox.querySelector('#pane-study');
                pane.style.transform='';
                if(dx>60 || (dx>28 && dx/dt>.5))pane.querySelector('.rhythm-back').click();
            } else if (mode === 'tab' && Math.abs(dx) > 52) {
                var tabs = Array.from(modalBox.querySelectorAll('.v13-station-btn')).filter(function(b) {
                    return b.getAttribute('data-pane') !== 'pane-keys';
                });
                var curIdx = tabs.findIndex(function(b) { return b.classList.contains('active'); });
                if (curIdx >= 0) {
                    var nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
                    if (nextIdx >= 0 && nextIdx < tabs.length) tabs[nextIdx].click();
                }
            }
            mode = null;
        }

        function cancelSheet() { dx = dy = 0; onEnd(); }
        modalBox.addEventListener('touchstart', function(e) {
            if (e.touches.length !== 1) return cancelSheet();
            onStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
        }, { passive: true });
        modalBox.addEventListener('touchmove', function(e) {
            if (e.touches.length !== 1) return cancelSheet();
            onMove(e.touches[0].clientX, e.touches[0].clientY, e);
        }, { passive: false });
        modalBox.addEventListener('touchend', onEnd, { passive: true });
        modalBox.addEventListener('touchcancel', cancelSheet, { passive: true });
    }

    function initTouchSheets() {
        var sb = document.getElementById('sidebar');
        if (sb) {
            bindSidebarSwipeLeftClose(sb);
            if (!sb.dataset.v13TocClickBound) {
                sb.dataset.v13TocClickBound = '1';
                // 章节名称整行点击即可展开/收起（手机 + 电脑全端生效！）
                sb.addEventListener('click', function(e) {
                    var chJump = e.target.closest('.sidebar-chapter > .sidebar-group-label .sidebar-jump');
                    if (isTouchMode() && !e.target.closest('input,.side-arrow')) {
                        var group = e.target.closest('.sidebar-chapter > .sidebar-group-label');
                        if(group) chJump=group.querySelector('.sidebar-jump');
                        var leaf=e.target.closest('.sidebar-section > .sidebar-group-label');
                        if(leaf && !e.target.closest('.sidebar-jump')){
                            var link=leaf.querySelector('.sidebar-jump');
                            if(link){e.stopPropagation();link.click();return;}
                        }
                    }
                    if (chJump) {
                        var arrow = chJump.parentElement ? chJump.parentElement.querySelector('.side-arrow[data-side-fold]') : null;
                        if (arrow) {
                            e.preventDefault();
                            e.stopPropagation();
                            arrow.click();
                            return;
                        }
                    }
                    if (!isTouchMode()) return;
                    if (window.innerWidth >= 1024 && !document.body.classList.contains('layout-focus')) return;
                    var item = e.target.closest('#sidebar-body .sidebar-jump, #sidebar-body a, #sidebar-body .toc-jump, #sidebar-body .sidebar-sec-link');
                    if (item && !e.target.closest('input[type="checkbox"]')) {
                        // 专注模式下点目录项：跳转到该分组下的第一道题并关闭抽屉
                        var targetId = item.getAttribute('data-jump-to');
                        if (document.body.classList.contains('layout-focus') && targetId) {
                            var targetSec = document.getElementById(targetId) || document.querySelector('[data-group-id="' + targetId + '"]');
                            var firstQ = targetSec ? targetSec.querySelector('.question-block, .tree-unit') : null;
                            if (firstQ && window.FocusEngine && typeof window.FocusEngine.jumpToBlock === 'function') {
                                window.FocusEngine.jumpToBlock(firstQ);
                            }
                        }
                        setTimeout(closeUnifiedSidebar, 60);
                    }
                }, true);
            }
        }

        // Keep the focus shell's own indexed drawer and its original jump handlers.
        var drawer = document.getElementById('focus-sheet-drawer');
        if (drawer) bindSidebarSwipeLeftClose(drawer);

        var ov = document.getElementById('settings-modal');
        var modalBox = ov ? ov.querySelector('.modal') : null;
        if (modalBox) {
            var close = modalBox.querySelector('.modal-close');
            if (close && close.parentNode !== modalBox) {
                close.setAttribute('aria-label', '关闭设置');
                modalBox.appendChild(close);
            }
            bindSettingsGestures(modalBox, function() {
                var c = modalBox.querySelector('.modal-close');
                if (c) c.click();
                else ov.classList.remove('open', 'show');
            });
        }
    }

    // ==================== 6. 真物理惯性触控滚轮（速度采集 + 阻尼滑行 + 吸附步进） ====================
    function initMobileWheelTouch() {
        document.querySelectorAll('.tricky-wheel-list').forEach(function(listEl) {
            if (listEl.dataset.v13PhysicsWheelBound) return;
            listEl.dataset.v13PhysicsWheelBound = '1';
            var lastY = 0, lastT = 0, accum = 0, velocity = 0, dragging = false, rafId = 0;

            function stepWheel(dir) {
                listEl.dispatchEvent(new WheelEvent('wheel', { deltaY: dir * 60, bubbles: true, cancelable: true }));
            }

            function stopCoast() {
                if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
            }

            function startCoast() {
                stopCoast();
                var v = velocity; // px/ms
                var rem = 0;
                function frame() {
                    v *= 0.91;
                    if (Math.abs(v) < 0.04) { rafId = 0; return; }
                    rem += v * 16;
                    while (Math.abs(rem) >= 18) {
                        var dir = rem < 0 ? 1 : -1;
                        rem -= (rem < 0 ? -18 : 18);
                        stepWheel(dir);
                    }
                    rafId = requestAnimationFrame(frame);
                }
                if (Math.abs(v) > 0.14) rafId = requestAnimationFrame(frame);
            }

            listEl.addEventListener('pointerdown', function(e) {
                if (!isTouchMode()) return;
                stopCoast();
                dragging = true; lastY = e.clientY; lastT = Date.now(); accum = 0; velocity = 0;
                try { listEl.setPointerCapture(e.pointerId); } catch (_) {}
            });
            listEl.addEventListener('pointermove', function(e) {
                if (!dragging) return;
                var now = Date.now();
                var dy = e.clientY - lastY;
                var dt = Math.max(1, now - lastT);
                velocity = velocity * 0.4 + (dy / dt) * 0.6;
                lastY = e.clientY;
                lastT = now;
                accum += dy;
                while (Math.abs(accum) >= 16) {
                    var dir = accum < 0 ? 1 : -1;
                    accum -= (accum < 0 ? -16 : 16);
                    stepWheel(dir);
                }
            });
            listEl.addEventListener('pointerup', function() {
                if (!dragging) return;
                dragging = false;
                startCoast();
            });
            listEl.addEventListener('pointercancel', function() { dragging = false; stopCoast(); });
        });
    }

    // ==================== 7. 防冲突标记 + 主观题 S0-S3 独立横滑 + 填空单按钮「揭开→重置」+ 多空长按左滑标单空易错 ====================
    function markNoSwipeZones() {
        document.querySelectorAll('.v13-study-table, .v13-table-wrap, table, math, .katex, .mjx-container, .v13-formula-wrap, .short-stage-bar, .sort-zone, .match-zone, .sort-list, .match-grid').forEach(function(el) {
            if (!el.hasAttribute('data-no-swipe')) el.setAttribute('data-no-swipe', '1');
        });
        if (document.body.dataset.stageDrag) return;
        document.body.dataset.stageDrag='1';
        var drag=null;
        function choose(index){
            var unit=drag.unit;
            index=Math.max(0, Math.min(3,index));
            if(index===drag.index) return;
            drag.index=index;
            // Keep the rail responsive while coalescing answer rewrites during fast drags.
            unit.querySelectorAll('.short-stage-btn').forEach(function(b){
                b.classList.toggle('active', Number(b.dataset.stage)===index);
            });
            clearTimeout(drag.pending);
            drag.pending=setTimeout(commitStage,55);
        }
        function commitStage(){
            if(!drag) return;
            clearTimeout(drag.pending);
            if(Number(drag.unit.dataset.shortStage)!==drag.index){
                var btn=drag.unit.querySelector('.short-stage-btn[data-stage="'+drag.index+'"]');
                if(btn) btn.click();
            }
        }
        document.addEventListener('pointerdown',function(e){
            var pills=e.target.closest('.short-stage-pills');
            if (!isTouchMode() || !pills || !e.isPrimary || drag) return;
            var unit=pills.closest('.tree-unit');
            if(!unit) return;
            drag={unit:unit,rect:pills.getBoundingClientRect(),id:e.pointerId,x:e.clientX,y:e.clientY,
                anchor:e.clientX,index:Number(unit.dataset.shortStage||0)};
            unit.setPointerCapture(e.pointerId);
            drag.timer=setTimeout(function(){if(drag) drag.ready=true;},300);
        });
        document.addEventListener('pointermove',function(e){
            if (!drag || drag.id!==e.pointerId) return;
            var delta=e.clientX-drag.anchor;
            var step=drag.moved?34:24;
            if(drag.direction && Math.sign(delta)!==drag.direction) step+=12;
            if(Math.abs(delta)<step) return;
            if(!drag.ready) return;
            var count=1+Math.floor((Math.abs(delta)-step)/34);
            drag.direction=Math.sign(delta);
            drag.anchor=e.clientX;
            drag.moved=true;
            choose(drag.index+Math.sign(delta)*count);
        });
        function finish(e){
            if(!drag || drag.id!==e.pointerId) return;
            clearTimeout(drag.timer);
            if(e.type==='pointerup' && !drag.moved && !drag.ready && Math.abs(e.clientX-drag.x)<12 && Math.abs(e.clientY-drag.y)<12)
                choose(Math.floor(4*(e.clientX-drag.rect.left)/drag.rect.width));
            commitStage();
            drag=null;
        }
        document.addEventListener('pointerup',finish);
        document.addEventListener('pointercancel',finish);
        document.addEventListener('lostpointercapture',function(e){
            if(drag && e.target===drag.unit) finish(e);
        });
    }

    function bindWordMarks(){
        var hold=null,hint,watch=new IntersectionObserver(function(records){
            records.forEach(function(r){
                if(!r.isIntersecting && !document.body.classList.contains('layout-focus')){
                    window.FocusTrickyEngine.commitBlanks(getQid(r.target));
                    watch.unobserve(r.target);
                }
            });
        });
        function reset(){
            if(!hold)return;
            clearTimeout(hold.timer);
            hold.cover.classList.remove('armed-word');
            if(hint)hint.remove();
            hold=null;
        }
        document.addEventListener('touchstart',function(e){
            reset();
            if(!isTouchMode() || e.touches.length!==1)return;
            var cover=e.target.closest('.part-tape-cover.revealed');
            if(!cover || !cover.closest('.fill-mode-inline,.short-prog-tape'))return;
            var block=cover.closest('.tree-unit,.question-block');
            if(!block || block.querySelectorAll('.fill-mode-inline .part-tape-cover,.short-prog-tape .part-tape-cover').length<2)return;
            var t=e.touches[0];
            hold={block:block,cover:cover,x:t.clientX,y:t.clientY};
            hold.timer=setTimeout(function(){
                hold.ready=true;
                cover.classList.add('armed-word');
                if(lsGet('wordHint','0')!=='1'){
                    hint=document.createElement('div');
                    hint.className='word-hint';hint.textContent='← 左滑标记此空易错';
                    document.body.appendChild(hint);
                }
            },360);
        },{passive:true});
        document.addEventListener('touchmove',function(e){
            if(!hold || e.touches.length!==1)return reset();
            var x=e.touches[0].clientX-hold.x,y=e.touches[0].clientY-hold.y;
            if(!hold.ready && Math.hypot(x,y)>10)return reset();
            if(hold.ready && Math.abs(y)>Math.max(15,Math.abs(x)))return reset();
            if(hold.ready && x < -8 && e.cancelable)e.preventDefault();
        },{passive:false});
        document.addEventListener('touchcancel',reset);
        document.addEventListener('touchend',function(e){
            if(!hold)return;
            var h=hold;reset();
            if(!h.ready)return;
            if(e.cancelable)e.preventDefault();
            if(e.changedTouches[0].clientX>h.x-34)return;
            var on=window.FocusTrickyEngine.editBlank(h.block,h.cover);
            if(on===undefined)return;
            lsSet('wordHint','1');
            if(!document.body.classList.contains('layout-focus'))watch.observe(h.block);
        },{passive:false});
    }

    function enhanceFillTouchBars() {
        document.querySelectorAll('.question-block').forEach(function(blk) {
            var inlineWrap = blk.querySelector('.fill-mode-inline');
            if (!inlineWrap) return;
            var covers = inlineWrap.querySelectorAll('.part-tape-cover');
            if (!covers.length) return;

            if (blk.querySelector('.v13-fill-touch-bar')) return;

            var bar = document.createElement('div');
            bar.className = 'v13-fill-touch-bar';
            var btnNext = document.createElement('button');
            btnNext.type = 'button';
            btnNext.className = 'btn v13-fill-next-btn';
            btnNext.textContent = '揭开';

            function refreshFillBtn() {
                var cs = Array.from(inlineWrap.querySelectorAll('.part-tape-cover'));
                var unrev = cs.filter(function(c) { return !c.classList.contains('revealed'); });
                btnNext.textContent = unrev.length ? '揭开' : '重置';
            }

            btnNext.addEventListener('click', function() {
                var cs = Array.from(inlineWrap.querySelectorAll('.part-tape-cover'));
                var unrev = cs.filter(function(c) { return !c.classList.contains('revealed'); });
                if (unrev.length) {
                    unrev[0].click();
                } else {
                    cs.forEach(function(c) { c.classList.remove('revealed'); });
                }
                refreshFillBtn();
            });
            inlineWrap.addEventListener('click', function() {
                setTimeout(refreshFillBtn, 30);
            });

            bar.appendChild(btnNext);
            // 确保「揭开/重置」与「解析」严格分行（插在解析按钮/解析面板之前独立成行）
            var explainAnchor = blk.querySelector('.explain-btn, .btn-explain, .explain-panel, .part-feedback-actions');
            if (explainAnchor && explainAnchor.parentNode === blk) {
                blk.insertBefore(bar, explainAnchor);
            } else {
                blk.appendChild(bar);
            }
        });
    }

    // ==================== 8. 四向手势（全站统一：左滑=标易错，右滑=标已掌握；专注全屏空白区响应） ====================
    function getQid(blk) {
        if (!blk) return '';
        if (window.FocusTrickyEngine && typeof window.FocusTrickyEngine.getCanonicalId === 'function') {
            var cid = window.FocusTrickyEngine.getCanonicalId(blk);
            if (cid) return cid;
        }
        return blk.dataset.focusUid || blk.getAttribute('data-qid') || blk.getAttribute('data-tree-id') || blk.getAttribute('data-judge-id') || blk.getAttribute('data-fill-id') || blk.id || '';
    }

    function isAtLastFocusItem() {
        var counter = document.querySelector('#focus-pos-badge, .focus-counter, #focus-counter, .focus-topbar-progress');
        if (!counter) return false;
        var m = (counter.textContent || '').match(/(\d+)\s*\/\s*(\d+)/);
        return !!(m && parseInt(m[1], 10) >= parseInt(m[2], 10));
    }

    function initUnifiedTouchSwipes() {
        if (document.body.dataset.v13MobSwipeBound) return;
        document.body.dataset.v13MobSwipeBound = '1';

        var sx = 0, sy = 0, dx = 0, dy = 0, axis = null, activeBlk = null, tracking = false, inFocus = false, noHSwipe = false;
        var swipeBack = null, lastTouchEndTs = 0, startTop, startBottom, scrollArea;
        function canTurn(delta) {
            var root = scrollArea;
            return delta < 0 ? startBottom && root.scrollTop + root.clientHeight >= root.scrollHeight - 5
                             : startTop && root.scrollTop <= 5;
        }

        function startSwipe(x, y, target) {
            finishSwipe(true);
            if (!isTouchMode() || document.querySelector('#settings-modal.open,#settings-modal.show,#focus-sheet-drawer.open,#sidebar.open')) return;
            inFocus = document.body.classList.contains('layout-focus');
            if (inFocus && focusCtrl === 'buttons') return;
            if (target && target.closest('#sidebar, #settings-modal, #focus-sheet-overlay, #focus-sheet-drawer, #v13-lightbox, #v13-undo-bar, #focus-zen-bar, #focus-dock, .global-bar-btns, a, input, textarea, select')) return;

            var blk = target ? target.closest('.question-block, .tree-unit') : null;
            // 修复专注模式 P0 Bug：短题下方空白区滑动自动落到当前 focus-active 题卡
            if (!blk && inFocus) {
                blk = document.querySelector('.question-block.focus-active, .tree-unit.focus-active');
            }
            if (!blk) return;

            tracking = true;
            activeBlk = blk;
            sx = x; sy = y; dx = 0; dy = 0; axis = null;

            // 防冲突护栏 1：表格/公式/交互组件区禁止横滑；护栏 2：屏幕左右 22px 边缘禁止横滑
            var hitNoSwipe = !!(target && target.closest('[data-no-swipe], .v13-study-table, .v13-table-wrap, table, math, .katex, .mjx-container, .v13-formula-wrap, .short-stage-bar, .sort-zone, .match-zone, input, textarea'));
            var nearEdge = (sx < 22 || sx > window.innerWidth - 22);
            if (hitNoSwipe || target.closest('img, [contenteditable=true], .short-stage-hint')) {
                tracking = false; activeBlk = null; return;
            }
            noHSwipe = nearEdge || !!target.closest('button,.part-tape,.part-tape-cover,.single-row,.multi-row');
            scrollArea = blk.closest('.focus-stage-wrap') || document.scrollingElement || document.documentElement;
            var root = scrollArea;
            startTop = root.scrollTop <= 5;
            startBottom = root.scrollTop + root.clientHeight >= root.scrollHeight - 5;
        }

        function moveSwipe(x, y, ev) {
            if (!tracking || !activeBlk) return;
            dx = x - sx;
            dy = y - sy;
            var adx = Math.abs(dx), ady = Math.abs(dy);

            if (!axis && (adx > 12 || ady > 12)) {
                if (!noHSwipe && adx > ady * 1.35) axis = 'x';
                else if (ady > adx * 1.1 && inFocus && canTurn(dy)) axis = 'y';
                else if (Math.max(adx,ady)>20 || ady>adx*1.1) return finishSwipe(true);
            }

            if (axis === 'x') {
                if (ev && ev.cancelable) ev.preventDefault();
                if (!swipeBack) {
                    swipeBack = document.createElement('div');
                    swipeBack.className = 'swipe-underlay';
                    document.body.appendChild(swipeBack);
                    var rect = activeBlk.getBoundingClientRect();
                    var top = Math.max(rect.top, inFocus ? 48 : 0);
                    var bottom = Math.min(rect.bottom, innerHeight - (inFocus ? 0 : 60));
                    Object.assign(swipeBack.style,{top:top+'px',height:Math.max(0,bottom-top)+'px',
                        left:rect.left+'px',width:rect.width+'px'});
                }
                var shift = Math.sign(dx)*Math.min(adx*.88,activeBlk.offsetWidth);
                var left = dx < 0;
                swipeBack.classList.toggle('wrong',left);
                swipeBack.textContent = left ? '★ 易错' : '✓ 已掌握';
                swipeBack.style.opacity = adx > 70 && adx > ady*1.6 ? 1 : 0.58;
                var inset = Math.max(0,activeBlk.offsetWidth-Math.abs(shift))+'px';
                swipeBack.style.clipPath = left ? 'inset(0 0 0 '+inset+')' : 'inset(0 '+inset+' 0 0)';
                activeBlk.style.transition = 'none';
                activeBlk.style.transform = 'translate3d('+shift+'px,0,0)';
            } else if (axis === 'y' && inFocus) {
                if (!canTurn(dy)) return finishSwipe(true);
                if (ev && ev.cancelable) ev.preventDefault();
            }
        }

        function finishSwipe(cancelled) {
            if (!tracking) return;
            var blk = activeBlk;
            var adx = Math.abs(dx), ady = Math.abs(dy);
            var curAxis = axis;
            tracking = false;
            activeBlk = null;
            axis = null;
            if (swipeBack) { swipeBack.remove(); swipeBack = null; }

            if (blk) {
                blk.style.transition = 'transform 0.2s ease';
                blk.style.transform = '';
                setTimeout(function() { if (blk) blk.style.transition = ''; }, 210);
            }

            if (cancelled || !isTouchMode() || inFocus !== document.body.classList.contains('layout-focus')
                || (inFocus && (focusCtrl === 'buttons' || !blk.classList.contains('focus-active')))) return;
            // 横轴标记（全站统一：左滑 dx < -70 = 标易错，右滑 dx > 70 = 标已掌握）
            if (curAxis === 'x' && !noHSwipe && adx > 70 && adx > ady * 1.6) {
                dismissFirstGuide();
                var qid = getQid(blk);
                if (inFocus) {
                    var undo = window.captureFocusSwipeUndo(blk);
                    var button = document.getElementById(dx < 0 ? 'focus-tricky-btn' : 'focus-master-btn');
                    if (!button) return;
                    // The focus controller alone owns auto-advance and the user's settings.
                    button.click();
                    var engine = window.FocusTrickyEngine;
                    var msg = dx < 0 ? (engine.isTricky(qid) ? '已标为易错' : '已取消易错')
                                     : (engine.isMastered(qid) ? '已标为掌握' : '已取消掌握');
                    showUndoBar(msg, undo);
                } else if (blk) {
                    if (dx < 0) {
                        // 长卷左滑 = 标易错
                        if (qid && window.FocusTrickyEngine && typeof window.FocusTrickyEngine.setTricky === 'function') {
                            var was = window.FocusTrickyEngine.isTricky ? window.FocusTrickyEngine.isTricky(qid) : false;
                            window.FocusTrickyEngine.setTricky(qid, !was);
                            showUndoBar(!was ? '已标为易错' : '已取消易错', function() {
                                window.FocusTrickyEngine.setTricky(qid, was);
                            });
                        } else if (qid && window.TrickyEngine && window.TrickyEngine.setManualTricky) {
                            window.TrickyEngine.setManualTricky(qid, true);
                            showUndoBar('已标为易错', function() { window.TrickyEngine.setManualTricky(qid, false); });
                        }
                    } else {
                        // 长卷右滑 = 标已掌握
                        var cb = blk.querySelector('.mastered-checkbox, .mastered-btn, input[type="checkbox"][data-mastered]');
                        if (cb) {
                            cb.click();
                            showUndoBar('已标为已掌握', function() { blk.classList.remove('mastered-archiving'); cb.click(); });
                        }
                    }
                }
                setTimeout(syncFocusVerticalPosition, 60);
                return;
            }

            // 纵轴切题（单题专注手势模式）
            if (curAxis === 'y' && inFocus && ady >= 44 && ady > adx * 1.15 && canTurn(dy)) {
                var goNext = invertY ? (dy > 0) : (dy < 0);
                dismissFirstGuide();
                if (goNext) {
                    if (isAtLastFocusItem()) {
                        if(window.FocusTrickyEngine.commitBlanks(getQid(blk))){
                            document.getElementById('focus-sidebar-toggle').click();
                            return;
                        }
                        showUndoBar('本轮已刷完', function() {
                            document.getElementById('focus-sidebar-toggle').click();
                        }, '看目录');
                        return;
                    }
                    var nextBtn = document.getElementById('focus-next-btn');
                    if (nextBtn) nextBtn.click();
                } else {
                    var prevBtn = document.getElementById('focus-prev-btn');
                    if (prevBtn) prevBtn.click();
                }
                setTimeout(function() {
                    syncMobileFocusChrome();
                    syncFocusVerticalPosition();
                }, 40);
            }
        }

        // 真机触控走 touch 事件（彻底避免移动端浏览器滚动触发 pointercancel 吞掉手势）
        document.addEventListener('touchstart', function(e) {
            if (e.touches.length !== 1) return finishSwipe(true);
            startSwipe(e.touches[0].clientX, e.touches[0].clientY, e.target);
        }, { passive: true });
        document.addEventListener('touchmove', function(e) {
            if (e.touches.length !== 1) return finishSwipe(true);
            moveSwipe(e.touches[0].clientX, e.touches[0].clientY, e);
        }, { passive: false });
        document.addEventListener('touchend', function(e) {
            lastTouchEndTs = Date.now();
            if (tracking && e.changedTouches.length) {
                dx = e.changedTouches[0].clientX - sx;
                dy = e.changedTouches[0].clientY - sy;
            }
            finishSwipe(e.touches.length > 0);
        }, { passive: true });
        document.addEventListener('touchcancel', function() {
            lastTouchEndTs = Date.now();
            finishSwipe(true);
        }, { passive: true });
        window.addEventListener('blur', function() { finishSwipe(true); });

        // 桌面模拟器 / PointerEvent 兜底（400ms 内若刚走过 touch 则自动去重）
        document.addEventListener('pointerdown', function(e) {
            if (e.pointerType === 'touch' || (Date.now() - lastTouchEndTs < 400)) return;
            startSwipe(e.clientX, e.clientY, e.target);
        }, { passive: true });
        document.addEventListener('pointermove', function(e) {
            if (e.pointerType === 'touch' || (Date.now() - lastTouchEndTs < 400)) return;
            moveSwipe(e.clientX, e.clientY, null);
        }, { passive: true });
        document.addEventListener('pointerup', function(e) {
            if (e.pointerType === 'touch' || (Date.now() - lastTouchEndTs < 400)) return;
            finishSwipe();
        }, { passive: true });
        document.addEventListener('pointercancel', function(e) {
            if (e.pointerType === 'touch') return;
            finishSwipe(true);
        }, { passive: true });
    }

    // 暴露调试与测试钩子
    window.V13TouchEngine = {
        setUIMode: function(m) { uiPref = m; lsSet(LS_UI_MODE, m); applyInputMode(); },
        setFocusCtrl: function(c) { focusCtrl = c; lsSet(LS_CTRL, c); applyInputMode(); },
        setInvertY: function(v) { invertY = !!v; lsSet(LS_INVERT_Y, v ? '1' : '0'); syncTouchSettingsUI(); },
        setFillSheet: function(v) { fillSheet = !!v; lsSet(LS_FILL_SHEET, fillSheet ? '1' : '0'); syncFillDisplayState(); syncTouchSettingsUI(); },
        setFillRevealBtn: function(v) { fillRevealBtn = !!v; lsSet(LS_FILL_REVEAL, fillRevealBtn ? '1' : '0'); syncFillDisplayState(); syncTouchSettingsUI(); },
        setLeftHand: function(v) { setLeftHandState(!!v); },
        getState: function() {
            return {
                uiPref: uiPref,
                isTouch: isTouchMode(),
                focusCtrl: focusCtrl,
                invertY: invertY,
                fillSheet: fillSheet,
                fillRevealBtn: fillRevealBtn,
                leftHand: isLeftHandActive()
            };
        }
    };

    function collapseSidebarIfTouchFocus() {
        maybeShowFirstGuide();
        syncMobileFocusChrome();
        syncFocusVerticalPosition();
        if (isTouchMode() && document.body.classList.contains('layout-focus')) {
            var sb = document.getElementById('sidebar');
            if (sb && (sb.classList.contains('open') || sb.classList.contains('show'))) {
                sb.classList.remove('open', 'show');
                var ov = document.querySelector('.sidebar-overlay');
                if (ov) ov.classList.remove('open', 'show');
            }
        }
    }

    function observeFocusSidebarCollapse() {
        if (document.body.dataset.v13FocusSbObs) return;
        document.body.dataset.v13FocusSbObs = '1';
        if (typeof window.setFocusMode === 'function' && !window.setFocusMode._v13TouchWrapped) {
            var origFocus = window.setFocusMode;
            window.setFocusMode = function() {
                var r = origFocus.apply(this, arguments);
                collapseSidebarIfTouchFocus();
                return r;
            };
            window.setFocusMode._v13TouchWrapped = true;
        }
        var obs = new MutationObserver(collapseSidebarIfTouchFocus);
        obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        var ctxEl = document.getElementById('focus-context-label');
        if (ctxEl && !ctxEl.dataset.v13CtxObs) {
            ctxEl.dataset.v13CtxObs = '1';
            var cObs = new MutationObserver(function() { syncMobileFocusChrome(); });
            cObs.observe(ctxEl, { childList: true, characterData: true, subtree: true });
        }
    }

    function wrapThemeSwitcherForTouch() {
        if (typeof window.renderThemeSwitcher === 'function' && !window.renderThemeSwitcher._v13TouchWrapped) {
            var origRTS = window.renderThemeSwitcher;
            window.renderThemeSwitcher = function() {
                var r = origRTS.apply(this, arguments);
                if (isTouchMode()) buildTapeTouchWheels();
                return r;
            };
            window.renderThemeSwitcher._v13TouchWrapped = true;
        }
    }

    function bootTouchLayer() {
        wrapThemeSwitcherForTouch();
        injectTouchSettingsBox();
        initTouchSheets();
        initMobileWheelTouch();
        bindWordMarks();
        document.querySelectorAll('.question-block,.tree-unit').forEach(function(block){
            if(window.FocusTrickyEngine.pendingWords(getQid(block)))window.FocusTrickyEngine.paintMarks(block);
        });
        initUnifiedTouchSwipes();
        observeFocusSidebarCollapse();
        applyInputMode();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { setTimeout(bootTouchLayer, 260); });
    } else {
        setTimeout(bootTouchLayer, 260);
    }
    window.addEventListener('resize', function() { applyInputMode(); });
    try {
        var _mqTouch = window.matchMedia('(hover: none), (pointer: coarse)');
        if (_mqTouch && _mqTouch.addEventListener) _mqTouch.addEventListener('change', function() { applyInputMode(); });
    } catch (_) {}
    var syncTimer;
    document.addEventListener('click', function(e) {
        if (e.target.closest('.short-stage-btn')) return;
        wrapThemeSwitcherForTouch();
        injectTouchSettingsBox();
        if (!isTouchMode()) return;
        dismissFirstGuide();
        clearTimeout(syncTimer);
        syncTimer=setTimeout(function() {
            syncMobileFocusChrome();
            syncFocusVerticalPosition();
            initMobileWheelTouch();
            initTouchSheets();
            buildTapeTouchWheels();
            maybeShowFirstGuide();
        }, 60);
    }, { passive: true });
})();
</script>


