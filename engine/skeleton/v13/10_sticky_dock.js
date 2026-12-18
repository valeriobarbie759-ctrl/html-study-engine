<script>
function initStickyTitles() {
        var frozenRoot = document.getElementById("frozen-root");
        if (!frozenRoot) {
            frozenRoot = document.createElement("div");
            frozenRoot.style.cssText = "position:fixed;top:0;left:0;right:0;height:0;z-index:49;pointer-events:none;";
            document.body.appendChild(frozenRoot);
        }

        function setupSection(titleEl, sectionEl, type) {
            var frozenId = "frozen-" + titleEl.className.replace(/s+/g, "-");
            if (document.getElementById(frozenId)) return;
            var frozen = titleEl.cloneNode(true);
            frozen.id = frozenId;
            frozen.className = titleEl.className + " frozen-title-bar";
            frozen.style.cssText = "position:fixed;z-index:49;pointer-events:auto;display:none;";
            frozenRoot.appendChild(frozen);

            function updateFrozen() {
                var gb = document.querySelector(".global-bar");
                var barBottom = gb ? gb.getBoundingClientRect().bottom : 70;
                var secH = sectionEl.offsetHeight;
                if (secH < window.innerHeight) {
                    frozen.style.display = "none";
                    return;
                }
                var tr = titleEl.getBoundingClientRect();
                var sr = sectionEl.getBoundingClientRect();
                if (tr.top < barBottom + 4 && sr.bottom > barBottom + 30) {
                    frozen.style.display = "";
                    frozen.style.top = barBottom + "px";
                    if (window.innerWidth <= 767) {
                        frozen.style.left = "0";
                        frozen.style.right = "0";
                        frozen.style.width = "100%";
                    } else {
                        frozen.style.left = tr.left + "px";
                        frozen.style.width = tr.width + "px";
                        frozen.style.right = "auto";
                    }
                } else {
                    frozen.style.display = "none";
                }
            }
            window.addEventListener("scroll", updateFrozen, { passive: true });
            window.addEventListener("resize", updateFrozen, { passive: true });
            updateFrozen();
        }

        document.querySelectorAll('[id^="sec-short-"], [id^="sec-essay-"]').forEach(function(sec) {
            var stem = sec.previousElementSibling;
            if (!stem || !stem.classList.contains("stem")) return;
            setupSection(stem, sec, "stem");
        });
        document.querySelectorAll('.question-block[id*="calc"]').forEach(function(block) {
            var title = block.querySelector(".q-title");
            if (!title) return;
            setupSection(title, block, "title");
        });
    }

var _dockTimer = null;
function _clearDock() { if (_dockTimer) { clearTimeout(_dockTimer); _dockTimer = null; } }

function _startDock() {
        _clearDock();
        if (window.innerWidth > 767) return;
        _dockTimer = setTimeout(function() {
            var p = document.getElementById('migrate-panel');
            var b = document.getElementById('migrate-toggle-btn');
            if (p && window.innerWidth <= 767) {
                // 按钮列表已隐藏（收起状态），直接平移面板到半隐
                var rect = p.getBoundingClientRect();
                var cx = rect.left + rect.width / 2;
                var toLeft = cx < window.innerWidth / 2;
                if (toLeft) {
                    p.style.left = '-22px';
                    p.style.right = 'auto';
                } else {
                    p.style.left = 'auto';
                    p.style.right = '-22px';
                }
            }
            _dockTimer = null;
        }, 2000);
    }

// 拖拽处理
    (function() {
        const panel = document.getElementById('migrate-panel');
        if (!panel) return;
        let drag = null;
        function onDown(e) {
            _clearDock();
            var tb = document.getElementById('migrate-toggle-btn');
            if (tb) tb.style.transform = '';
            const r = panel.getBoundingClientRect();
            drag = { ox: e.clientX - r.left, oy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, time: Date.now(), moved: false };
        }
        function onMove(e) {
            if (!drag) return;
            const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                if (!drag.moved) panel.setPointerCapture(e.pointerId);
                drag.moved = true;
                let t = e.clientY - drag.oy, l = e.clientX - drag.ox;
                const pw = panel.offsetWidth;
                t = Math.max(0, Math.min(window.innerHeight - 40, t));
                l = Math.max(0, Math.min(window.innerWidth - pw, l));
                panel.style.top = t + 'px';
                panel.style.setProperty('left', l + 'px', 'important');
                panel.style.right = 'auto';
                panel.style.transform = 'none';
            }
        }
        function onUp(e) {
            if (drag && drag.moved) { try { panel.releasePointerCapture(e.pointerId); } catch(ex) {} }
            if (typeof _startDock === 'function' && panel.classList.contains('collapsed')) _startDock();
            drag = null;
        }
        panel.addEventListener('pointerdown', onDown);
        panel.addEventListener('pointermove', onMove);
        panel.addEventListener('pointerup', onUp);
        panel.addEventListener('pointercancel', onUp);
    })();
function saveLeftHandMode(enabled) {
        var key = window.innerWidth <= 767 ? 'leftHandMode_mobile' : 'leftHandMode_desktop';
        try { localStorage.setItem(key, enabled ? 'true' : 'false'); } catch(e) {}
        if (enabled) document.body.classList.add('left-hand-mode');
        else document.body.classList.remove('left-hand-mode');
        updateLeftHandBtn();
        updateMigrateBtnDirection();
    }

function updateLeftHandBtn() {
        var btn = document.getElementById('left-hand-toggle-btn');
        if (!btn) return;
        var isLeft = document.body.classList.contains('left-hand-mode');
        btn.textContent = isLeft ? '👈 当前为左手模式' : '👉 当前为右手模式';
        btn.style.background = ''; btn.style.color = ''; btn.style.border = '';
        btn.className = 'btn ' + (isLeft ? 'toggle-left-on' : 'toggle-left-off');
    }

function loadLeftHandMode() {
        // 电脑端永远右手
        if (window.innerWidth > 767) {
            document.body.classList.remove('left-hand-mode');
            updateLeftHandBtn();
            updateMigrateBtnDirection();
            return;
        }
        // 手机端从手机专用 key 读取
        var saved = null;
        try { saved = localStorage.getItem('leftHandMode_mobile'); } catch(e) {}
        var isEnabled = (saved === 'true');
        if (isEnabled) document.body.classList.add('left-hand-mode');
        else document.body.classList.remove('left-hand-mode');
        updateLeftHandBtn();
        updateMigrateBtnDirection();
    }

// 迁移按钮方向（根据左手模式调整箭头方向）
function updateMigrateBtnDirection() {
        var isLeft = document.body.classList.contains('left-hand-mode');
        // 迁移按钮：指向窗外
        var goArrow = isLeft ? '←' : '→';
        document.querySelectorAll('[data-action="toggleMigrate"]').forEach(function(b) {
            b.innerHTML = b.innerHTML.replace(/^[←→]/, goArrow);
        });
        // 返回按钮：指向题内（与迁移按钮相反）
        var retArrow = isLeft ? '→' : '←';
        var retIcon = document.querySelector('#migrate-panel .btn-return .btn-icon');
        if (retIcon) retIcon.textContent = retArrow;
        var closeBtns = document.querySelectorAll('[data-action="closeMigrate"]');
        closeBtns.forEach(function(b) {
            b.innerHTML = b.innerHTML.replace(/^[←→]/, retArrow);
        });
    }

window.toggleLeftHandMode = function() {
        if (window.innerWidth > 767) return; // 电脑端不允许切换
        var isLeft = document.body.classList.contains('left-hand-mode');
        if (isLeft) {
            document.body.classList.remove('left-hand-mode');
            try { localStorage.setItem('leftHandMode_mobile', 'false'); } catch(e) {}
        } else {
            document.body.classList.add('left-hand-mode');
            try { localStorage.setItem('leftHandMode_mobile', 'true'); } catch(e) {}
        }
        updateLeftHandBtn();
        updateMigrateBtnDirection();
    }

// 初始化左手模式状态
loadLeftHandMode();

// ─── 迁移面板状态（由 calc 模块的 toggleMigrate/closeMigrate 读写） ───
var currentMigrate = null;

// ─── 迁移面板展开/收起（从 calc 迁移到骨架统一管理） ───
window.toggleMigrateExpand = function() {
    if (!currentMigrate) return;
    var panel = document.getElementById('migrate-panel');
    var btns = document.getElementById('migrate-btns');
    var tgl = document.getElementById('migrate-toggle-btn');
    if (!panel) return;
    if (panel.classList.contains('collapsed')) {
        if (window.innerWidth <= 767) {
            var cr = panel.style.right, cl = panel.style.left;
            if (cr === '-22px' || cr === '-22') {
                panel.style.left = 'auto';
                panel.style.right = '0';
            } else if (cl === '-22px' || cl === '-22') {
                panel.style.right = 'auto';
                panel.style.left = '4px';
            }
        }
        if (tgl) tgl.classList.add('expanded');
        panel.classList.remove('collapsed');
        if (btns) btns.classList.remove('collapsed');
    } else {
        panel.classList.add('collapsed');
        if (btns) btns.classList.add('collapsed');
        if (tgl) tgl.classList.remove('expanded');
    }
};

// 窗口尺寸变化时重新检查左手模式（手机/电脑切换）
var _lhResizeTimer = null;
window.addEventListener('resize', function() {
    if (_lhResizeTimer) clearTimeout(_lhResizeTimer);
    _lhResizeTimer = setTimeout(function() {
        loadLeftHandMode();
    }, 200);
});
</script>
