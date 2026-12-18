<script id="v13-mobile-touch-js">
// ==================== v13 路线 A：按输入方式切分（touch-mode / desktop-mode）+ 6 站触控精修引擎 ====================
(function() {
    var LS_UI_MODE = 'v13_ui_mode_pref';       // 'auto' | 'touch' | 'desktop'
    var LS_CTRL = 'v13_touch_focus_ctrl';      // 'gesture' | 'buttons'
    var LS_INVERT_Y = 'v13_touch_invert_y';    // '0' | '1'
    var LS_GUIDE = 'v13_touch_guide_seen';     // '1'
    var LS_FILL_SHEET = 'v13_fill_sheet_mode'; // '0' | '1'
    var LS_FILL_REVEAL = 'v13_fill_reveal_btn';// '0' | '1'
    var LS_LEFT_HAND = 'leftHandMode';         // 'true' | 'false'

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
        if (!wrap || !rowsWrap) return;

        var existing = wrap.querySelector('.v13-tape-wheels-wrap');
        if (existing) existing.remove();

        var groups = [
            { key: 'motif',  title: '底纹', selector: '[data-action="set-tape-motif"]',  attr: 'data-motif-id' },
            { key: 'layout', title: '排布', selector: '[data-action="set-tape-layout"]', attr: 'data-layout-id' },
            { key: 'tint',   title: '配色', selector: '[data-action="set-tape-tint"]',   attr: 'data-tint-id' }
        ];

        var container = document.createElement('div');
        container.className = 'v13-tape-wheels-wrap';
        container.id = 'v13-tape-wheels-wrap';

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

            var activeIdx = 0;
            btns.forEach(function(origBtn, idx) {
                var item = document.createElement('div');
                item.className = 'v13-tape-wheel-item' + (origBtn.classList.contains('active') ? ' active' : '');
                if (origBtn.classList.contains('active')) activeIdx = idx;
                item.setAttribute('data-val-id', origBtn.getAttribute(g.attr) || '');
                item.innerHTML = origBtn.innerHTML;
                item.addEventListener('click', function() {
                    origBtn.click();
                    setTimeout(buildTapeTouchWheels, 30);
                });
                vp.appendChild(item);
            });

            var snapTimer = null;
            vp.addEventListener('scroll', function() {
                clearTimeout(snapTimer);
                snapTimer = setTimeout(function() {
                    var idx = Math.round(vp.scrollTop / 38);
                    if (idx < 0) idx = 0;
                    if (idx >= btns.length) idx = btns.length - 1;
                    var targetBtn = btns[idx];
                    if (targetBtn && !targetBtn.classList.contains('active')) {
                        targetBtn.click();
                        setTimeout(buildTapeTouchWheels, 40);
                    }
                }, 130);
            }, { passive: true });

            col.appendChild(vp);
            container.appendChild(col);

            setTimeout(function() {
                vp.scrollTop = activeIdx * 38;
            }, 0);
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
            sbBtn.textContent = '☰ 目录';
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
        active.classList.remove('v13-focus-short', 'v13-focus-compact');
        var availH = window.innerHeight - (focusCtrl === 'buttons' ? 128 : 68);
        var cardH = active.getBoundingClientRect().height;
        if (cardH > 0 && cardH < availH * 0.56) {
            active.classList.add('v13-focus-short');
        } else if (cardH > availH) {
            active.classList.add('v13-focus-compact');
        }
    }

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

        function onStart(x, y, target) {
            if (!isTouchMode()) return;
            if (window.innerWidth >= 1024 && !document.body.classList.contains('layout-focus')) return;
            if (target && target.closest('input, button')) return;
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
            sb.style.transform = 'translateX(' + dx + 'px)';
        }
        function onEnd() {
            if (!tracking) return;
            var dt = Math.max(1, Date.now() - startT);
            var vel = Math.abs(dx) / dt;
            tracking = false;
            sb.classList.remove('v13-sheet-dragging');
            sb.style.transform = '';
            if (lockedX && (dx < -65 || (dx < -24 && vel > 0.55))) {
                closeUnifiedSidebar();
            }
            lockedX = false;
        }

        sb.addEventListener('touchstart', function(e) {
            if (e.touches.length !== 1) return;
            onStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
        }, { passive: true });
        sb.addEventListener('touchmove', function(e) {
            if (e.touches.length !== 1) return;
            onMove(e.touches[0].clientX, e.touches[0].clientY, e);
        }, { passive: false });
        sb.addEventListener('touchend', onEnd, { passive: true });
        sb.addEventListener('touchcancel', onEnd, { passive: true });
    }

    // 设置抽屉：1:1 跟手下滑关闭（顶部拦截防浏览器下拉刷新）+ 内容区左右滑切三页
    function bindSettingsGestures(modalBox, closeFn) {
        if (!modalBox || modalBox.dataset.v13SettingsGestBound) return;
        modalBox.dataset.v13SettingsGestBound = '1';
        var scrollEl = modalBox.querySelector('.v13-station-content') || modalBox.querySelector('.v13-settings-main');
        var handleEl = modalBox.querySelector('.v13-station-rail');

        var sx = 0, sy = 0, dx = 0, dy = 0, startT = 0, mode = null, active = false, fromHandle = false;

        function onStart(x, y, target) {
            if (!isTouchMode()) return;
            if (target && target.closest('.tricky-wheel-list, .v13-tape-wheel-viewport, input, select')) return;
            fromHandle = !!(handleEl && target && handleEl.contains(target));
            active = true; mode = null;
            sx = x; sy = y; dx = 0; dy = 0; startT = Date.now();
        }
        function onMove(x, y, ev) {
            if (!active) return;
            var ddx = x - sx, ddy = y - sy;
            if (!mode && (Math.abs(ddx) > 10 || Math.abs(ddy) > 10)) {
                if (!fromHandle && Math.abs(ddx) > Math.abs(ddy) * 1.35) {
                    mode = 'tab';
                } else if (ddy > 6 && (fromHandle || !scrollEl || scrollEl.scrollTop <= 0)) {
                    mode = 'pull';
                } else {
                    active = false;
                    return;
                }
            }
            if (mode === 'pull') {
                if (ddy <= 0) {
                    modalBox.style.transform = '';
                    modalBox.classList.remove('v13-sheet-dragging');
                    return;
                }
                if (ev && ev.cancelable) ev.preventDefault();
                dy = ddy;
                modalBox.classList.add('v13-sheet-dragging');
                modalBox.style.transform = 'translateY(' + dy + 'px)';
            } else if (mode === 'tab') {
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
                modalBox.style.transform = '';
                if ((dy > 75 || (dy > 26 && vel > 0.55)) && typeof closeFn === 'function') {
                    closeFn();
                }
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

        modalBox.addEventListener('touchstart', function(e) {
            if (e.touches.length !== 1) return;
            onStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
        }, { passive: true });
        modalBox.addEventListener('touchmove', function(e) {
            if (e.touches.length !== 1) return;
            onMove(e.touches[0].clientX, e.touches[0].clientY, e);
        }, { passive: false });
        modalBox.addEventListener('touchend', onEnd, { passive: true });
        modalBox.addEventListener('touchcancel', onEnd, { passive: true });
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

        // 触控专注模式点击顶栏「目录」：统一打开 #sidebar 抽屉（与长卷共用一套！）
        var focusTocBtn = document.getElementById('focus-sidebar-toggle');
        if (focusTocBtn && !focusTocBtn.dataset.v13UnifiedTocBound) {
            focusTocBtn.dataset.v13UnifiedTocBound = '1';
            focusTocBtn.addEventListener('click', function(e) {
                if (!isTouchMode()) return;
                e.preventDefault();
                e.stopImmediatePropagation();
                var sbEl = document.getElementById('sidebar');
                if (sbEl && (sbEl.classList.contains('open') || sbEl.classList.contains('show'))) {
                    closeUnifiedSidebar();
                } else {
                    openUnifiedSidebar();
                }
            }, true);
        }

        var ov = document.getElementById('settings-modal');
        var modalBox = ov ? ov.querySelector('.modal') : null;
        if (modalBox) {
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
        document.querySelectorAll('.short-stage-bar').forEach(function(bar) {
            if (bar.dataset.v13StageSwipe) return;
            bar.dataset.v13StageSwipe = '1';
            var sx = 0, active = false;
            bar.addEventListener('pointerdown', function(e) {
                if (!isTouchMode()) return;
                active = true; sx = e.clientX;
            }, { passive: true });
            bar.addEventListener('pointerup', function(e) {
                if (!active) return;
                active = false;
                var dx = e.clientX - sx;
                if (Math.abs(dx) > 32) {
                    bar.dispatchEvent(new WheelEvent('wheel', { deltaY: dx > 0 ? 60 : -60, bubbles: true, cancelable: true }));
                }
            }, { passive: true });
        });
    }

    function enhanceFillTouchBars() {
        document.querySelectorAll('.question-block').forEach(function(blk) {
            var inlineWrap = blk.querySelector('.fill-mode-inline');
            if (!inlineWrap) return;
            var covers = inlineWrap.querySelectorAll('.part-tape-cover');
            if (!covers.length) return;

            // 多空单空标易错：已揭开的空长按 + 向左滑（易错方向）标记该单空易错
            covers.forEach(function(cov, idx) {
                if (cov.dataset.v13BlankLongSwipe) return;
                cov.dataset.v13BlankLongSwipe = '1';
                var lpTimer = null, armed = false, sx = 0;
                cov.addEventListener('touchstart', function(e) {
                    if (!isTouchMode() || !cov.classList.contains('revealed') || e.touches.length !== 1) return;
                    armed = false;
                    sx = e.touches[0].clientX;
                    clearTimeout(lpTimer);
                    lpTimer = setTimeout(function() { armed = true; }, 360);
                }, { passive: true });
                cov.addEventListener('touchmove', function(e) {
                    if (!armed || e.touches.length !== 1) return;
                    var dx = e.touches[0].clientX - sx;
                    if (dx < -34) {
                        armed = false;
                        clearTimeout(lpTimer);
                        var qid = getQid(blk);
                        if (qid && window.FocusTrickyEngine && typeof window.FocusTrickyEngine.toggleBlankTricky === 'function') {
                            window.FocusTrickyEngine.toggleBlankTricky(qid, idx);
                        } else {
                            cov.classList.toggle('v13-blank-tricky');
                        }
                        showUndoBar('已标记第 ' + (idx + 1) + ' 空为易错', function() {
                            if (qid && window.FocusTrickyEngine && typeof window.FocusTrickyEngine.toggleBlankTricky === 'function') {
                                window.FocusTrickyEngine.toggleBlankTricky(qid, idx);
                            } else {
                                cov.classList.toggle('v13-blank-tricky');
                            }
                        });
                    }
                }, { passive: true });
                cov.addEventListener('touchend', function() { clearTimeout(lpTimer); armed = false; }, { passive: true });
                cov.addEventListener('touchcancel', function() { clearTimeout(lpTimer); armed = false; }, { passive: true });
            });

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
        return blk.getAttribute('data-qid') || blk.getAttribute('data-tree-id') || blk.getAttribute('data-judge-id') || blk.getAttribute('data-fill-id') || blk.id || '';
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
        var lastTouchEndTs = 0;

        function startSwipe(x, y, target) {
            if (!isTouchMode()) return;
            inFocus = document.body.classList.contains('layout-focus');
            if (inFocus && focusCtrl === 'buttons') return;
            if (target && target.closest('#sidebar, #settings-modal, #v13-lightbox, #v13-undo-bar, #focus-zen-bar, #focus-dock, .global-bar-btns, button, a, input, textarea, select')) return;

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
            noHSwipe = hitNoSwipe || nearEdge;
        }

        function moveSwipe(x, y, ev) {
            if (!tracking || !activeBlk) return;
            dx = x - sx;
            dy = y - sy;
            var adx = Math.abs(dx), ady = Math.abs(dy);

            if (!axis && (adx > 12 || ady > 12)) {
                if (!noHSwipe && adx > ady * 1.35) axis = 'x';
                else axis = 'y';
            }

            if (axis === 'x') {
                if (ev && ev.cancelable) ev.preventDefault();
                var damped = dx * 0.45;
                activeBlk.style.transition = 'none';
                activeBlk.style.transform = 'translate3d(' + damped + 'px, 0, 0)';
                // 全站统一：左滑 = 标易错，右滑 = 标已掌握
                if (dx < -26) showStamp('★ 易错', 'is-tricky', Math.min(1, (-dx - 26) / 52));
                else if (dx > 26) showStamp('✓ 已掌握', 'is-mastered', Math.min(1, (dx - 26) / 52));
                else hideStamp();
            } else if (axis === 'y' && inFocus) {
                var scroller = document.scrollingElement || document.documentElement;
                var atTop = scroller.scrollTop <= 1;
                var atBottom = (scroller.scrollTop + window.innerHeight) >= (scroller.scrollHeight - 2);
                if ((dy < 0 && atBottom) || (dy > 0 && atTop)) {
                    if (ev && ev.cancelable) ev.preventDefault();
                }
                if (ady > 28) {
                    var goNext = invertY ? (dy > 0) : (dy < 0);
                    showStamp(goNext ? '下一题 ↑' : '上一题 ↓', 'is-nav', Math.min(0.95, (ady - 28) / 48));
                }
            }
        }

        function finishSwipe() {
            if (!tracking) return;
            var blk = activeBlk;
            var adx = Math.abs(dx), ady = Math.abs(dy);
            var curAxis = axis;
            tracking = false;
            activeBlk = null;
            axis = null;
            hideStamp();

            if (blk) {
                blk.style.transition = 'transform 0.2s ease';
                blk.style.transform = '';
                setTimeout(function() { if (blk) blk.style.transition = ''; }, 210);
            }

            // 横轴标记（全站统一：左滑 dx < -70 = 标易错，右滑 dx > 70 = 标已掌握）
            if (curAxis === 'x' && !noHSwipe && adx > 70 && adx > ady * 1.6) {
                dismissFirstGuide();
                var qid = getQid(blk);
                if (inFocus) {
                    if (dx < 0) {
                        // 左滑 = 标易错
                        var tBtn = document.getElementById('focus-tricky-btn');
                        if (tBtn) tBtn.click();
                        var nBtn = document.getElementById('focus-next-btn');
                        if (nBtn && !isAtLastFocusItem()) nBtn.click();
                        showUndoBar('已标为易错', function() {
                            if (qid && window.FocusTrickyEngine && typeof window.FocusTrickyEngine.setTricky === 'function') {
                                window.FocusTrickyEngine.setTricky(qid, false);
                            } else if (qid && window.TrickyEngine && window.TrickyEngine.setManualTricky) {
                                window.TrickyEngine.setManualTricky(qid, false);
                            }
                            var p = document.getElementById('focus-prev-btn');
                            if (p) p.click();
                        });
                    } else {
                        // 右滑 = 标已掌握
                        var prevId = getQid(blk);
                        var mBtn = document.getElementById('focus-master-btn');
                        if (mBtn) mBtn.click();
                        showUndoBar('已标为已掌握', function() {
                            var curActive = document.querySelector('.question-block.focus-active, .tree-unit.focus-active');
                            if (curActive && getQid(curActive) !== prevId) {
                                var p = document.getElementById('focus-prev-btn');
                                if (p) p.click();
                            }
                            if (blk) blk.classList.remove('mastered-archiving');
                            var cb = blk ? blk.querySelector('.mastered-checkbox, .mastered-btn, input[type="checkbox"][data-mastered]') : null;
                            if (cb) cb.click();
                            else {
                                var mb = document.getElementById('focus-master-btn');
                                if (mb) mb.click();
                            }
                        });
                    }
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
            if (curAxis === 'y' && inFocus && ady > 60) {
                var scroller = document.scrollingElement || document.documentElement;
                var atTop = scroller.scrollTop <= 1;
                var atBottom = (scroller.scrollTop + window.innerHeight) >= (scroller.scrollHeight - 2);
                var goNext = invertY ? (dy > 0) : (dy < 0);
                if (goNext && !atBottom && dy < 0) return;
                if (!goNext && !atTop && dy > 0) return;

                dismissFirstGuide();
                if (goNext) {
                    if (isAtLastFocusItem()) {
                        showUndoBar('本轮已刷完', function() {
                            openUnifiedSidebar();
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
            if (e.touches.length !== 1) return;
            startSwipe(e.touches[0].clientX, e.touches[0].clientY, e.target);
        }, { passive: true });
        document.addEventListener('touchmove', function(e) {
            if (e.touches.length !== 1) return;
            moveSwipe(e.touches[0].clientX, e.touches[0].clientY, e);
        }, { passive: false });
        document.addEventListener('touchend', function() {
            lastTouchEndTs = Date.now();
            finishSwipe();
        }, { passive: true });
        document.addEventListener('touchcancel', function() {
            lastTouchEndTs = Date.now();
            finishSwipe();
        }, { passive: true });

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
            finishSwipe();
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
    document.addEventListener('click', function() {
        wrapThemeSwitcherForTouch();
        injectTouchSettingsBox();
        if (!isTouchMode()) return;
        buildTapeTouchWheels();
        setTimeout(function() {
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
