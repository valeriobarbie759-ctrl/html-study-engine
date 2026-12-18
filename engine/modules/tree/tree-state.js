<script>
// ==================== tree 状态管理 + 注册 ====================
var _treeCompactMode = true;  // 默认简洁模式

function setTreeCompactMode(enabled) {
    _treeCompactMode = enabled;
    document.body.classList.toggle("_tree_compact", enabled);
    try { localStorage.setItem("treeCompactMode", enabled ? "true" : "false"); } catch(e) {}
}

function loadTreeCompactMode() {
    try { var s = localStorage.getItem("treeCompactMode"); _treeCompactMode = (s !== "false"); } catch(e) {}
}
loadTreeCompactMode();

// ==================== 注册 ====================
if (typeof registerModule === "function") {
    registerModule("cards", function(items, id) { renderBranchCards(id, items); });
    registerModule("short", function(items, id) { renderBranchCards(id, items); });
    registerModule("essay", function(items, id) { renderBranchCards(id, items); });
    if (typeof registerModuleMode === "function") {
        var md = {
            label: '简答/论述', options: ['简洁', '完整'],
            get: function() { return _treeCompactMode; },
            set: function(v) { setTreeCompactMode(v); }
        };
        registerModuleMode('short', md);
        registerModuleMode('essay', md);
    }
} else {
    renderTreeModeSwitch();
}

function renderTreeModeSwitch() {
    document.querySelectorAll('[id$="-short-container"], [id$="-essay-container"]').forEach(function(c) {
        if (c.querySelector('.tree-mode-switch')) return;
        var bar = document.createElement('div');
        bar.className = 'tree-mode-switch part-mode-switch';
        bar.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;font-size:0.78rem;align-items:center;';
        bar.innerHTML = '<span style="color:#8b7355;">显示模式：</span>' +
            '<button class="btn" style="padding:3px 8px;border:none;border-radius:10px;cursor:pointer;font-size:0.72rem;' + (_treeCompactMode ? 'background:var(--btn-bg);color:var(--btn-text);' : 'background:#f5ede3;color:#5c4a3a;') + '" data-tmode="compact">简洁</button>' +
            '<button class="btn" style="padding:3px 8px;border:none;border-radius:10px;cursor:pointer;font-size:0.72rem;' + (!_treeCompactMode ? 'background:var(--btn-bg);color:var(--btn-text);' : 'background:#f5ede3;color:#5c4a3a;') + '" data-tmode="full">完整</button>';
        c.parentNode.insertBefore(bar, c);
    });
}

registerClickAction('treeMode', '[data-tmode]', function(e, btn) {
    var mode = btn.getAttribute('data-tmode');
    setTreeCompactMode(mode === 'compact');
    document.querySelectorAll('.tree-mode-switch').forEach(function(bar) {
        bar.querySelectorAll('[data-tmode]').forEach(function(b) {
            var m = b.getAttribute('data-tmode');
            b.style.background = (m === mode ? 'var(--btn-bg)' : '#f5ede3');
            b.style.color = (m === mode ? 'var(--btn-text)' : '#5c4a3a');
        });
    });
});
</script>
