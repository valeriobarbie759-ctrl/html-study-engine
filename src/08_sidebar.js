<script>
function openSidebar() {
        var overlay = document.getElementById('sidebar-overlay');
        var sidebar = document.getElementById('sidebar');
        if (overlay) overlay.classList.add('show');
        if (sidebar) sidebar.classList.add('open');
        updateSidebar();
    }

function closeSidebar() {
        var overlay = document.getElementById('sidebar-overlay');
        var sidebar = document.getElementById('sidebar');
        if (overlay) overlay.classList.remove('show');
        if (sidebar) sidebar.classList.remove('open');
        try {
            var foldState = {};
            document.querySelectorAll('[data-side-fold]').forEach(function(a) {
                var id = a.getAttribute('data-side-fold');
                var cd = document.getElementById('side-children-' + id);
                if (cd) foldState[id] = cd.style.display !== 'none';
            });
            localStorage.setItem('sidebarFold', JSON.stringify(foldState));
        } catch(e) {}
    }

var SIDEBAR_TYPE_LABELS = {
    fill: '填空', single: '单选', multi: '多选', judge: '判断',
    cards: '名词', short: '简答', essay: '论述',
    calc: '计算', sort: '排序', match: '配伍'
};

var SIDEBAR_TYPE_FULL_LABELS = {
    fill: '填空题', single: '单选题', multi: '多选题', judge: '判断题',
    cards: '名词解释', short: '简答题', essay: '论述题',
    calc: '计算题', sort: '排序题', match: '配伍题'
};

var SIDEBAR_FILTER_MODE = 'multi';
var SIDEBAR_QUICK_OPEN = false;
try {
    var savedMode = localStorage.getItem('sidebarFilterMode');
    if (savedMode === 'multi' || savedMode === 'solo') SIDEBAR_FILTER_MODE = savedMode;
} catch(e) {}

function collectSidebarSectionMeta() {
    var sections = [];
    var typeStats = {};
    var typeOrder = [];
    if (typeof BANK_DATA === 'undefined' || !BANK_DATA.tree) {
        return { sections: sections, typeStats: typeStats, typeOrder: typeOrder };
    }

    var realContainers = [];
    document.querySelectorAll('.ch-section-container').forEach(function(c) {
        if (c.id) realContainers.push(c.id.replace('-container', ''));
    });

    var leafIdx = 0;
    function walk(nodes) {
        nodes.forEach(function(node) {
            var hasItems = node.items && node.items.length > 0 && node.type;
            if (hasItems) {
                var realId = realContainers[leafIdx] || ('ch' + leafIdx + '-' + node.type);
                leafIdx++;
                var count = node.items.length;
                sections.push({ realId: realId, type: node.type, count: count });
                if (!typeStats[node.type]) {
                    typeStats[node.type] = { count: 0, ids: [] };
                    typeOrder.push(node.type);
                }
                typeStats[node.type].count += count;
                typeStats[node.type].ids.push(realId);
            }
            if (node.children && node.children.length > 0) walk(node.children);
        });
    }
    walk(BANK_DATA.tree);
    return { sections: sections, typeStats: typeStats, typeOrder: typeOrder };
}

function getTypeSelectionState(typeIds, visState) {
    if (!typeIds || !typeIds.length) return 'none';
    var visibleCount = 0;
    typeIds.forEach(function(id) {
        var isVis = visState[id] ? visState[id].visible !== false : true;
        if (isVis) visibleCount++;
    });
    if (visibleCount === 0) return 'none';
    if (visibleCount === typeIds.length) return 'all';
    return 'partial';
}

function syncAllChapterBlockVisibility() {
    document.querySelectorAll('.tree-block, .chapter-block').forEach(function(block) {
        var containers = block.querySelectorAll('.ch-section-container');
        if (!containers.length) return;
        var anyVisible = false;
        containers.forEach(function(c) {
            if (c.style.display !== 'none') anyVisible = true;
        });
        block.style.display = anyVisible ? '' : 'none';
    });
}

function renderSidebarQuickSheet() {
    var sheet = document.getElementById('sidebar-quick-sheet');
    var triggerBtn = document.getElementById('btn-sidebar-quick');
    if (!sheet) return;

    sheet.classList.toggle('open', SIDEBAR_QUICK_OPEN);
    sheet.setAttribute('aria-hidden', SIDEBAR_QUICK_OPEN ? 'false' : 'true');
    if (triggerBtn) {
        triggerBtn.classList.toggle('open', SIDEBAR_QUICK_OPEN);
        triggerBtn.textContent = SIDEBAR_QUICK_OPEN ? '▼ 收起快选' : '⚡ 快选';
    }

    var meta = collectSidebarSectionMeta();
    if (!meta.typeOrder.length) {
        sheet.innerHTML = '';
        return;
    }

    var visState = getVisibilityState();
    var allSelected = meta.sections.every(function(s) {
        return visState[s.realId] ? visState[s.realId].visible !== false : true;
    });
    var totalAll = 0;
    meta.sections.forEach(function(s) { totalAll += s.count; });

    var html = '';
    html += '<div class="sidebar-type-bar-title">';
    html += '<span>按题型快选</span>';
    html += '<span class="sidebar-type-mode-switch">';
    html += '<button type="button" class="sidebar-type-mode-btn ' + (SIDEBAR_FILTER_MODE === 'multi' ? 'active' : '') + '" data-action="sidebar-filter-mode" data-mode="multi">多选</button>';
    html += '<button type="button" class="sidebar-type-mode-btn ' + (SIDEBAR_FILTER_MODE === 'solo' ? 'active' : '') + '" data-action="sidebar-filter-mode" data-mode="solo">仅看</button>';
    html += '</span>';
    html += '</div>';

    html += '<div class="sidebar-type-pills">';
    meta.typeOrder.forEach(function(t) {
        var label = SIDEBAR_TYPE_LABELS[t] || t;
        var cnt = meta.typeStats[t].count;
        var st = getTypeSelectionState(meta.typeStats[t].ids, visState);
        var cls = st === 'all' ? 'active' : (st === 'partial' ? 'partial' : '');
        html += '<button type="button" class="sidebar-type-pill ' + cls + '" data-action="sidebar-type-filter" data-filter-type="' + t + '">' + label + ' <span class="sidebar-type-pill-cnt">' + cnt + '</span></button>';
    });
    html += '</div>';

    sheet.innerHTML = html;
}

function toggleQuickSheet() {
    SIDEBAR_QUICK_OPEN = !SIDEBAR_QUICK_OPEN;
    renderSidebarQuickSheet();
}

function filterSidebarByType(targetType) {
    if (targetType === 'all') {
        selectAllSections();
        return;
    }
    var meta = collectSidebarSectionMeta();
    var visState = getVisibilityState();
    var ids = (meta.typeStats[targetType] && meta.typeStats[targetType].ids) || [];
    if (!ids.length) return;

    if (SIDEBAR_FILTER_MODE === 'solo') {
        var otherVisible = meta.sections.some(function(s) {
            if (s.type === targetType) return false;
            return visState[s.realId] ? visState[s.realId].visible !== false : true;
        });
        var targetState = getTypeSelectionState(ids, visState);
        if (!otherVisible && targetState === 'all') {
            selectAllSections();
            return;
        }
        meta.sections.forEach(function(s) {
            saveVisibility(s.realId, { visible: s.type === targetType });
        });
    } else {
        var st = getTypeSelectionState(ids, visState);
        var nextVisible = (st !== 'all');
        ids.forEach(function(id) {
            saveVisibility(id, { visible: nextVisible });
        });
    }

    if (typeof applyVisibility === 'function') applyVisibility();
    syncAllChapterBlockVisibility();
    updateSidebar();
    if (typeof updateStats === 'function') updateStats();
}

function updateSidebar() {
        var body = document.getElementById('sidebar-body');
        if (!body) return;
        // 在重绘 DOM 前先读取当前实时展开状态（不依赖 localStorage，彻底防重绘折叠）
        var liveFoldState = {};
        var hasLiveNodes = false;
        body.querySelectorAll('[data-side-fold]').forEach(function(a) {
            hasLiveNodes = true;
            var id = a.getAttribute('data-side-fold');
            var cd = document.getElementById('side-children-' + id);
            if (cd) liveFoldState[id] = cd.style.display !== 'none';
        });
        var masteredList = getMasteredList();
        var visState = getVisibilityState();
        var html = '';

        function getSectionMasteredCount(realId) {
            var prefix = realId + '_';
            var cnt = 0;
            for (var i = 0; i < masteredList.length; i++) {
                if (masteredList[i] && masteredList[i].indexOf(prefix) === 0) cnt++;
            }
            return cnt;
        }

        if (typeof BANK_DATA !== 'undefined' && BANK_DATA.tree && BANK_DATA.tree.length > 0) {
            var realContainers = [];
            document.querySelectorAll('.ch-section-container').forEach(function(c) {
                if (c.id) realContainers.push(c.id.replace('-container', ''));
            });
            var leafIdx = [0];
            var parentIdx = [0];

            function renderTreeSidebar(nodes, depth) {
                nodes.forEach(function(node) {
                    var title = node.title || '';
                    var children = node.children || [];
                    var nodeType = node.type || '';
                    var items = node.items || [];
                    var hasItems = items.length > 0 && nodeType;
                    var hasChildren = children.length > 0;
                    if (!hasItems && !hasChildren) return;

                    if (hasItems) {
                        var si = leafIdx[0]++;
                        var realId = realContainers[si] || ('ch' + si + '-' + nodeType);
                        var count = items.length;
                        var mc = getSectionMasteredCount(realId);
                        var mcStr = mc > 0 ? ' <span class="sidebar-mastered-count">✓' + mc + '</span>' : '';
                        var isVisible = visState[realId] ? visState[realId].visible !== false : true;
                        html += '<div class="sidebar-section depth-' + depth + '" style="padding-left:' + (depth * 20) + 'px;">';
                        html += '<div class="sidebar-group-label">';
                        html += '<input type="checkbox" data-group-id="' + realId + '" ' + (isVisible ? 'checked' : '') + ' data-action="sidebar-toggle-check">';
                        html += '<span class="sidebar-jump" data-jump-to="' + realId + '">' + (SIDEBAR_TYPE_FULL_LABELS[nodeType] || nodeType) + '</span>';
                        html += '<span class="sidebar-count">' + count + '题' + mcStr + '</span>';
                        html += '</div></div>';
                    }

                    if (hasChildren) {
                        var pIdx = parentIdx[0]++;
                        var chId = 'tree-ch-' + pIdx;
                        html += '<div class="sidebar-chapter">';
                        html += '<div class="sidebar-group-label">';
                        html += '<input type="checkbox" data-group-id="' + chId + '" checked data-action="sidebar-chapter-check">';
                        html += '<span class="side-arrow" data-side-fold="' + chId + '">▶</span>';
                        html += '<span class="sidebar-jump" data-jump-to="' + chId + '">' + title + '</span>';
                        html += '</div>';
                        html += '<div class="sidebar-children" id="side-children-' + chId + '" style="display:none">';
                        renderTreeSidebar(children, depth + 1);
                        html += '</div></div>';
                    }
                });
            }
            renderTreeSidebar(BANK_DATA.tree, 0);
        }

        body.innerHTML = html;

        // 同步父级 checkbox
        body.querySelectorAll('[data-action="sidebar-chapter-check"]').forEach(function(parentCB) {
            var chapter = parentCB.closest('.sidebar-chapter');
            if (!chapter) return;
            var childCBs = chapter.querySelectorAll('[data-action="sidebar-toggle-check"]');
            if (childCBs.length === 0) return;
            var anyChecked = false;
            childCBs.forEach(function(c) { if (c.checked) anyChecked = true; });
            parentCB.checked = anyChecked;
        });

        // 恢复侧边栏展开状态：优先用重绘前的实时 DOM 状态，首次打开再回退 localStorage
        try {
            var foldState = hasLiveNodes ? liveFoldState : JSON.parse(localStorage.getItem('sidebarFold') || '{}');
            Object.keys(foldState).forEach(function(id) {
                var arrow = body.querySelector('[data-side-fold="' + id + '"]');
                if (!arrow) return;
                var cd = document.getElementById('side-children-' + id);
                if (!cd) return;
                if (foldState[id] === true) {
                    cd.style.display = '';
                    arrow.textContent = '▼';
                } else {
                    cd.style.display = 'none';
                    arrow.textContent = '▶';
                }
            });
        } catch(e) {}

        // 同步底部冻结快选面板状态
        renderSidebarQuickSheet();
    }

function onSidebarCheck(checkbox) {
        var groupId = checkbox.dataset.groupId;
        var isChapterCheck = checkbox.matches('[data-action="sidebar-chapter-check"]');

        if (isChapterCheck) {
            var chNode = checkbox.closest('.sidebar-chapter');
            if (chNode) {
                chNode.querySelectorAll('[data-action="sidebar-toggle-check"]').forEach(function(childCB) {
                    childCB.checked = checkbox.checked;
                    saveVisibility(childCB.dataset.groupId, { visible: checkbox.checked });
                });
            }
            saveVisibility(groupId, { visible: checkbox.checked });
            applyVisibility();
            syncAllChapterBlockVisibility();
            renderSidebarQuickSheet();
            if (typeof updateStats === 'function') updateStats();
            return;
        }

        saveVisibility(groupId, { visible: checkbox.checked });
        applyVisibility();
        syncAllChapterBlockVisibility();

        // 原位同步父级 checkbox（绝不重绘整棵目录 DOM，避免折叠与滚动条跳动）
        var chapter = checkbox.closest('.sidebar-chapter');
        if (chapter) {
            var parentCB = chapter.querySelector('[data-action="sidebar-chapter-check"]');
            var childCBs = chapter.querySelectorAll('[data-action="sidebar-toggle-check"]');
            var anyChecked = false;
            childCBs.forEach(function(c) { if (c.checked) anyChecked = true; });
            if (parentCB) parentCB.checked = anyChecked;
        }

        renderSidebarQuickSheet();
        if (typeof updateStats === 'function') updateStats();
    }

function selectAllSections() {
        document.querySelectorAll('.ch-section-container').forEach(function(c) {
            c.style.display = '';
            if (typeof saveVisibility === 'function') {
                var fid = c.id ? c.id.replace('-container', '') : '';
                if (fid) saveVisibility(fid, { visible: true });
            }
        });
        document.querySelectorAll('.section-title-flat').forEach(function(t) {
            t.style.display = '';
        });
        document.querySelectorAll('.tree-block, .chapter-block').forEach(function(b) {
            b.style.display = '';
        });
        updateSidebar();
        if (typeof updateStats === 'function') updateStats();
    }

function deselectAllSections() {
        document.querySelectorAll('.ch-section-container').forEach(function(c) {
            c.style.display = 'none';
            if (typeof saveVisibility === 'function') {
                var fid = c.id ? c.id.replace('-container', '') : '';
                if (fid) saveVisibility(fid, { visible: false });
            }
        });
        document.querySelectorAll('.section-title-flat').forEach(function(t) {
            t.style.display = 'none';
        });
        document.querySelectorAll('.tree-block, .chapter-block').forEach(function(b) {
            b.style.display = 'none';
        });
        updateSidebar();
        if (typeof updateStats === 'function') updateStats();
    }

    // 底部上滑快选面板 + 底栏触发按钮事件委托
    var sidebarEl = document.getElementById('sidebar');
    if (sidebarEl) {
        sidebarEl.addEventListener('click', function(e) {
            var quickBtn = e.target.closest('[data-action="toggle-quick-sheet"]');
            if (quickBtn) {
                e.stopPropagation();
                toggleQuickSheet();
                return;
            }
            var modeBtn = e.target.closest('[data-action="sidebar-filter-mode"]');
            if (modeBtn) {
                e.stopPropagation();
                SIDEBAR_FILTER_MODE = modeBtn.getAttribute('data-mode') || 'multi';
                try { localStorage.setItem('sidebarFilterMode', SIDEBAR_FILTER_MODE); } catch(err) {}
                renderSidebarQuickSheet();
                return;
            }
            var filterBtn = e.target.closest('[data-action="sidebar-type-filter"]');
            if (filterBtn) {
                e.stopPropagation();
                filterSidebarByType(filterBtn.getAttribute('data-filter-type'));
            }
        });

        // 左滑关闭侧边栏（手机端）
        var touchStartX = 0;
        sidebarEl.addEventListener('touchstart', function(e) {
            if (document.body.classList.contains('touch-mode')) return;
            touchStartX = e.touches[0].clientX;
        }, { passive: true });
        sidebarEl.addEventListener('touchmove', function(e) {
            if (document.body.classList.contains('touch-mode')) return;
            if (!sidebarEl.classList.contains('open')) return;
            var dx = e.touches[0].clientX - touchStartX;
            if (dx < -30) {
                sidebarEl.style.transition = 'none';
                sidebarEl.style.transform = 'translateX(' + Math.max(dx, -sidebarEl.offsetWidth * 0.5) + 'px)';
            }
        }, { passive: true });
        sidebarEl.addEventListener('touchend', function(e) {
            if (document.body.classList.contains('touch-mode')) return;
            sidebarEl.style.transition = '';
            sidebarEl.style.transform = '';
            var dx = e.changedTouches[0].clientX - touchStartX;
            if (dx < -60) closeSidebar();
        }, { passive: true });
    }
</script>
