<script>
function renderSettingsModes() {
        var container = document.getElementById('settings-display-modes');
        if (!container) return;
        container.innerHTML = '';
        container.style.display = 'none';
    }

// ==================== 设置面板模式切换点击 ====================
document.addEventListener('click', function(e) {
    var btn = e.target.closest('[data-action="set-display-mode"]');
    if (!btn) return;
    var qt = btn.getAttribute('data-mode-type');
    var idx = parseInt(btn.getAttribute('data-mode-index'), 10);
    if (qt && typeof ModeRegistry !== 'undefined' && ModeRegistry[qt] && typeof ModeRegistry[qt].set === 'function') {
        e.stopPropagation();
        ModeRegistry[qt].set(idx === 0);
        // 刷新设置面板按钮状态
        renderSettingsModes();
    }
});

window.openSettingsModal = function() {
        renderSettingsModes();
        openModal('settings-modal');
    }

window.openModal = function(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('show');
    }

window.closeModal = function(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('show');
    }

// ─── 统一弹窗创建（模块调此函数替代自建 overlay） ───
window.ensureModal = function(id, buildContent) {
        var overlay = document.getElementById(id);
        if (overlay) return overlay;
        overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.id = id;
        overlay.onclick = function(e) { if (e.target === this) { this.classList.remove('show'); if (typeof closeModal === 'function') closeModal(id); } };
        var modal = document.createElement('div');
        modal.className = 'modal';
        var closeBtn = document.createElement('button');
        closeBtn.className = 'modal-close';
        closeBtn.textContent = '\u2715';
        closeBtn.onclick = function() { if (typeof closeModal === 'function') closeModal(id); };
        modal.appendChild(closeBtn);
        if (typeof buildContent === 'function') buildContent(modal);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
        return overlay;
    }
</script>
