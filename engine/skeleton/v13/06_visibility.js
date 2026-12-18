<script>
// ==================== 折叠事件 ====================
    // 章节级折叠
    document.addEventListener('click', function(e) {
        e.stopPropagation();
        var chTitle = e.target.closest('.chapter-title');
        if (chTitle) {
            var block = chTitle.closest('.chapter-block');
            if (block) {
                var arrow = chTitle.querySelector('.chapter-arrow');
                arrow.classList.toggle('collapsed');
                var isCollapsed = arrow.classList.contains('collapsed');
                var items = block.querySelectorAll('.section-title-flat, .ch-section-container, .section-title-flat + .ch-section-container, .mastered-fold-row.collapsed, .mastered-container, .section-title-flat + .ch-section-container + .mastered-fold-row + .mastered-container');
                items.forEach(function(el) {
                    if (isCollapsed) el.classList.add('collapsed');
                    else el.classList.remove('collapsed');
                });
                // 存储折叠状态
                var chIdx = Array.from(document.querySelectorAll('.chapter-block')).indexOf(block);
                try { localStorage.setItem('fold_ch' + chIdx, isCollapsed ? '1' : '0'); } catch(e) {}
            }
            return;
        }
        // 题型级折叠（section-title-flat）
        var secTitle = e.target.closest('.section-title-flat');
        if (secTitle) {
            var container = secTitle.nextElementSibling;
            while (container && !container.classList.contains('ch-section-container')) {
                container = container.nextElementSibling;
            }
            if (container) {
                container.classList.toggle('collapsed');
                secTitle.classList.toggle('collapsed');
                // 存储折叠状态
                var id = container.id || '';
                if (id) {
                    try { localStorage.setItem('fold_' + id, container.classList.contains('collapsed') ? '1' : '0'); } catch(e) {}
                }
            }
        }
    });
    // 页面加载时恢复折叠状态
    setTimeout(function() {
        document.querySelectorAll('.chapter-block').forEach(function(block, idx) {
            try {
                var saved = localStorage.getItem('fold_ch' + idx);
                if (saved === '1') {
                    var arrow = block.querySelector('.chapter-arrow');
                    if (arrow) arrow.classList.add('collapsed');
                    block.querySelectorAll('.section-title-flat, .ch-section-container, .mastered-container').forEach(function(el) {
                        el.classList.add('collapsed');
                    });
                }
            } catch(e) {}
        });
        document.querySelectorAll('.ch-section-container').forEach(function(container) {
            try {
                var saved = localStorage.getItem('fold_' + container.id);
                if (saved === '1') {
                    container.classList.add('collapsed');
                    var prev = container.previousElementSibling;
                    while (prev && !prev.classList.contains('section-title-flat')) {
                        prev = prev.previousElementSibling;
                    }
                    if (prev) prev.classList.add('collapsed');
                }
            } catch(e) {}
        });
    }, 0);

    
function buildSectionStructure() {
        var groups = [];
        var typeOrder = ['fill','single','multi','judge','cards','short','essay','calc','sort','match'];
        typeOrder.forEach(function(qt) {
            var data = BANK_DATA[qt];
            if (!data || !data.length) return;
            var meta = TYPE_META[qt] || { title: qt, domSpan: 1 };
            groups.push({
                id: 'sec-' + qt,
                title: meta.title,
                count: data.length,
                domSpan: meta.domSpan
            });
        });
        var docTitle = BANK_DATA.title || '期末复习';
        return {
            outerBy: '题型', innerBy: '无',
            mobileTitle: docTitle,
            desktopTitle: '📒 ' + docTitle,
            groups: groups
        };
    }

function getVisibilityState() {
        try {
            var saved = JSON.parse(localStorage.getItem(VISIBILITY_KEY));
            if (saved) return saved;
        } catch(e) {}
        var state = {};
        // 默认所有题型可见且展开
        var allFieldIds = ['fill','single','multi','judge','term','short','essay','compare','shuffle','calc','sort','match'];
        allFieldIds.forEach(function(id) { state[id] = { visible: true, folded: false }; });
        return state;
    }

function saveVisibility(fieldId, changes) {
        var state = getVisibilityState();
        if (!state[fieldId]) state[fieldId] = { visible: true, folded: false };
        Object.keys(changes).forEach(function(k) { state[fieldId][k] = changes[k]; });
        try { localStorage.setItem(VISIBILITY_KEY, JSON.stringify(state)); } catch(e) {}
    }

function applyVisibility() {
        var state = getVisibilityState();
        var isCompact = false;
        // flat 格式：fold-title-row 模式
        document.querySelectorAll('.fold-title-row').forEach(function(titleRow) {
            var fid = titleRow.dataset.foldId;
            if (!fid || !state[fid]) return;
            var s = state[fid];
            var header = titleRow.querySelector('.fold-header');
            var arrow = header ? header.querySelector('.fold-arrow') : null;
            // 精简模式：不可见题型退化为折叠（留标题行但内容隐藏）
            if (isCompact && !s.visible) {
                titleRow.style.display = '';
                if (header && arrow) {
                    header.classList.add('collapsed');
                    arrow.classList.remove('expanded');
                }
                var cel = titleRow.nextElementSibling;
                while (cel) {
                    if (cel.classList && cel.classList.contains('fold-title-row')) break;
                    if (cel.id === 'sidebar-overlay') break;
                    cel.style.display = 'none';
                    cel = cel.nextElementSibling;
                }
            }
        });
        // 树形格式：ch-section-container 模式
        document.querySelectorAll('.ch-section-container').forEach(function(container) {
            if (!container.id) return;
            var fid = container.id.replace('-container', '');
            var s = state[fid];
            if (!s) return;
            // 找到对应的 section-title-flat
            var titleFlat = container.previousElementSibling;
            while (titleFlat && !titleFlat.classList.contains('section-title-flat')) {
                titleFlat = titleFlat.previousElementSibling;
            }
            if (s.visible) {
                container.style.display = '';
                if (titleFlat) titleFlat.style.display = '';
            } else {
                container.style.display = 'none';
                if (titleFlat) titleFlat.style.display = 'none';
            }
        });
    }

function buildFoldSections() {
        var container = document.querySelector('.container');
        if (!container) return;
        if (container.querySelector('.fold-header')) return; // 防止重复

        // 收集所有 section-title
        var titles = [];
        // 直接子元素
        Array.from(container.children).forEach(function(child) {
            if (child.classList && child.classList.contains('section-title')) {
                titles.push(child);
            }
        });
        // flat-content 内部的题型节（由 inject 动态生成）
        var flatContent = document.getElementById('flat-content');
        if (flatContent) {
            Array.from(flatContent.children).forEach(function(child) {
                if (child.classList && child.classList.contains('section-title')) {
                    titles.push(child);
                }
            });
        }
        if (titles.length === 0) return;
        var sectionStructure = buildSectionStructure();

        // 判断某个元素是否在 titles 中
        function isTitle(el) {
            for (var t = 0; t < titles.length; t++) {
                if (titles[t] === el) return true;
            }
            return false;
        }

        var groupIdx = 0;
        for (var ti = 0; ti < titles.length; ) {
            var cfg = sectionStructure.groups[groupIdx] || {};
            var foldId = cfg.id || ('fold-' + groupIdx);
            var domSpan = cfg.domSpan || 1;

            var firstTitle = titles[ti];

            // 创建 fold-header
            var header = document.createElement('div');
            header.className = 'fold-header';
            header.dataset.foldId = foldId;

            var arrow = document.createElement('span');
            arrow.className = 'fold-arrow expanded';
            arrow.textContent = '▶';
            header.appendChild(arrow);

            // 创建折叠行容器：把 header + section-title 包在一起
            var titleRow = document.createElement('div');
            titleRow.className = 'fold-title-row';
            titleRow.dataset.foldId = foldId;

            // 插入容器到 firstTitle 前，再把 header 和 firstTitle 移进去
            firstTitle.parentNode.insertBefore(titleRow, firstTitle);
            titleRow.appendChild(header);
            titleRow.appendChild(firstTitle);

            // 设置点击事件
            header.setAttribute('data-action', 'toggle-fold');
            header.setAttribute('data-fold-id', foldId);

            ti += domSpan;
            groupIdx++;
        }

        // 恢复折叠状态
        applyVisibility();
        updateSidebar();
        loadProgress();
    }

function toggleFold(foldId) {
        var state = getVisibilityState();
        if (!state[foldId]) state[foldId] = { visible: true, folded: false };
        // 点击一个隐藏题型 → 设为可见并展开（精简模式下标题行可见，可点击）
        if (!state[foldId].visible) {
            state[foldId].visible = true;
            state[foldId].folded = false;
        } else {
            state[foldId].folded = !state[foldId].folded;
        }
        try { localStorage.setItem(VISIBILITY_KEY, JSON.stringify(state)); } catch(e) {}
        applyVisibility();
        updateSidebar();
    }
</script>
