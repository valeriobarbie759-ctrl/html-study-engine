<script>
// ==================== 枝干展开/折叠 ====================
function toggleBranch(wrap) {
    var tape = wrap.querySelector(':scope > .branch-tape');
    var name = wrap.querySelector(':scope > .branch-name');
    var ch = wrap.querySelector(':scope > .branch-children');
    if (!ch) return;
    if (ch.classList.contains('show')) {
        ch.classList.remove('show');
        if (tape) { tape.classList.remove('revealed'); tape.style.display = ''; }
        if (name) name.classList.remove('show');
    } else {
        if (tape) { tape.classList.add('revealed'); tape.style.display = 'none'; }
        if (name) name.classList.add('show');
        ch.classList.add('show');
    }
}

function toggleBranchName(wrap) {
    var tape = wrap.querySelector(':scope > .branch-tape');
    var name = wrap.querySelector(':scope > .branch-name');
    var ch = wrap.querySelector(':scope > .branch-children');
    if (ch) ch.classList.remove('show');
    if (tape) { tape.classList.remove('revealed'); tape.style.display = ''; }
    if (name) name.classList.remove('show');
}

// ==================== 事件委托 ====================
// ─── 树形交互 ClickActions（替代原生的 document.addEventListener） ───
registerClickAction('treeResetCards', '[data-action="treeResetCards"]', function(e, btn) { e.stopPropagation(); treeResetCards(btn.getAttribute('data-tree-id')); });
registerClickAction('treeShuffle', '[data-action="treeShuffle"]', function(e, btn) { e.stopPropagation(); treeShuffle(btn.getAttribute('data-tree-id')); });
registerClickAction('treeResetAll', '[data-action="treeResetAll"]', function(e, btn) { e.stopPropagation(); treeResetAll(btn.getAttribute('data-tree-id')); });
registerClickAction('toggleHint', '[data-action="toggleHint"]', function(e, btn) { e.stopPropagation(); toggleHint(btn.getAttribute('data-tree-id')); });
registerClickAction('closeDynamicModal', '[data-action="close-dynamic-modal"]', function(e, btn) {
    var mid = btn.getAttribute('data-modal-id');
    var el = document.getElementById(mid);
    if (el) {
        if (btn.classList.contains('modal-overlay') && e.target !== btn) return;
        closeModal(mid); setTimeout(function(){ if (el.parentNode) el.remove(); }, 300);
    }
});
registerClickAction('toggleCard', '[data-action="toggle-card"]', function(e, btn) { e.stopPropagation(); btn.classList.toggle('flipped'); });
registerClickAction('resetCompareCards', '[data-action="reset-compare-cards"]', function(e, btn) {
    var modal = btn.closest('.modal-overlay');
    if (modal) modal.querySelectorAll('.compare-flip-card.flipped').forEach(function(c) { c.classList.remove('flipped'); });
});

// ==================== 弹窗工具（独立模式后备，骨架有同名函数） ====================
window.openModal = window.openModal || function(id) { var el = document.getElementById(id); if (el) el.classList.add('show'); };
window.closeModal = window.closeModal || function(id) { var el = document.getElementById(id); if (el) el.classList.remove('show'); };

// ==================== FEATURE_REGISTRY（辅助记忆按钮） ====================
var FEATURE_REGISTRY = {
    'logic_chain': {
        buttonClass: '',
        buttonStyle: 'border-color:#4a8a9e;color:#3a6a7e;background:#eaf4f8;',
        openModal: function(data) {
            if (!data) return;
            var id = 'chain-gen-' + Date.now();
            var ov = typeof ensureModal === 'function' ? ensureModal(id, function(modal) {
                modal.innerHTML = '<div class="modal-title">\uD83E\uDDE0 ' + (data.title || '逻辑链') + '</div>' +
                    '<div class="logic-chain-text">' + (data.chain || '') + '</div>' +
                    '<div class="modal-note">辅助记忆 · 非标准答案格式</div>';
            }) : null;
            if (!ov) {
                var html = '<div class="modal-overlay" id="' + id + '">' +
                    '<div class="modal"><button class="modal-close" data-action="close-dynamic-modal" data-modal-id="' + id + '">\u2715</button>' +
                    '<div class="modal-title">\uD83E\uDDE0 ' + (data.title || '逻辑链') + '</div>' +
                    '<div class="logic-chain-text">' + (data.chain || '') + '</div>' +
                    '<div class="modal-note">辅助记忆 · 非标准答案格式</div>' +
                    '</div></div>';
                document.body.insertAdjacentHTML('beforeend', html);
            }
            openModal(id);
        }
    },
    'compare_table': {
        buttonClass: '',
        buttonStyle: 'border-color:#7a6e9e;color:#5a4a7a;background:#f4f0f8;',
        openModal: function(data) {
            if (!data) return;
            var id = 'compare-gen-' + Date.now();
            var rowsHtml = '';
            var parts = (data.title || '').split(' vs ');
            rowsHtml += '<div class="compare-flip-row"><div class="compare-flip-label"></div><div class="compare-flip-header">' + (parts[0] || '') + '</div><div class="compare-flip-header">' + (parts[1] || '') + '</div></div>';
            (data.rows || []).forEach(function(r) {
                rowsHtml += '<div class="compare-flip-row">' +
                    '<div class="compare-flip-label">' + r.label + '</div>' +
                    '<div class="compare-flip-card" data-action="toggle-card"><div class="compare-flip-inner"><div class="compare-flip-front">点击翻开</div><div class="compare-flip-back">' + r.left + '</div></div></div>' +
                    '<div class="compare-flip-card" data-action="toggle-card"><div class="compare-flip-inner"><div class="compare-flip-front">点击翻开</div><div class="compare-flip-back">' + r.right + '</div></div></div>' +
                    '</div>';
            });
            var ov = typeof ensureModal === 'function' ? ensureModal(id, function(modal) {
                modal.innerHTML = '<div class="modal-title">\uD83D\uDD1A ' + (data.title || '双栏对照') + '</div>' +
                    '<div class="compare-flip-grid">' + rowsHtml + '</div>' +
                    '<div class="modal-note">点击卡片翻转查看对比</div>' +
                    '<button class="stem-btn" style="display:block;margin:8px auto 0;border-color:#c9b896;color:#5c4a3a;background:#f5ede3;" data-action="reset-compare-cards">\u21BA 重置</button>';
            }) : null;
            if (!ov) {
                var html = '<div class="modal-overlay" id="' + id + '" data-action="close-dynamic-modal" data-modal-id="' + id + '">' +
                    '<div class="modal"><button class="modal-close" data-action="close-dynamic-modal" data-modal-id="' + id + '">\u2715</button>' +
                    '<div class="modal-title">\uD83D\uDD1A ' + (data.title || '双栏对照') + '</div>' +
                    '<div class="compare-flip-grid">' + rowsHtml + '</div>' +
                    '<div class="modal-note">点击卡片翻转查看对比</div>' +
                    '<button class="stem-btn" style="display:block;margin:8px auto 0;border-color:#c9b896;color:#5c4a3a;background:#f5ede3;" data-action="reset-compare-cards">\u21BA 重置</button>' +
                    '</div></div>';
                document.body.insertAdjacentHTML('beforeend', html);
            }
            openModal(id);
            setTimeout(function(){
                if (typeof normalizeTapeWidths === 'function') normalizeTapeWidths(document.getElementById(id));
            }, 50);
        }
    }
};
// ─── 监听 reset-all 信号，关掉自己的 branch-tape ───
if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('reset-all', function() {
        document.querySelectorAll('.branch-tape.revealed').forEach(function(t) { t.classList.remove('revealed'); });
        document.querySelectorAll('.branch-children.show').forEach(function(c) { c.classList.remove('show'); });
        document.querySelectorAll('.branch-name.show').forEach(function(n) { n.classList.remove('show'); });
    });
}
</script>
