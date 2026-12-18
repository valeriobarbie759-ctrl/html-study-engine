<script>
// ==================== 按钮事件委托（卡片 + 枝干） ====================
    document.addEventListener('click', function(e) {
        // 卡片 feature 按钮（逻辑链、对照、乱序）
        var btn = e.target.closest('.stem-btn[data-feature-type]');
        if (btn) {
            if (typeof FEATURE_REGISTRY === 'undefined') return;
            var featureType = btn.getAttribute('data-feature-type');
            var feature = FEATURE_REGISTRY[featureType];
            if (!feature) return;
            var cardData = null;
            var btnsEl = btn.closest('.stem-btns');
            var cardId = btnsEl ? btnsEl.getAttribute('data-card-id') : '';
            if (cardId && typeof BANK_DATA !== 'undefined' && BANK_DATA.cards) {
                BANK_DATA.cards.some(function(c) {
                    if (c.id === cardId && c.features) {
                        c.features.some(function(f) {
                            if (f.type === featureType) { cardData = f.data; return true; }
                        });
                        return true;
                    }
                });
            }
            if (typeof feature.openModal === 'function') feature.openModal(cardData);
            return;
        }
        // 全局栏按钮（目录、设置、全部显示/遮起、重置）
        var globalAction = e.target.closest('[data-action="openSidebar"],[data-action="openSettings"],[data-action="toggleReveal"],[data-action="resetAll"]');
        if (globalAction) {
            e.stopPropagation();
            var act = globalAction.getAttribute('data-action');
            if (act === 'openSidebar' && typeof openSidebar === 'function') openSidebar();
            else if (act === 'openSettings' && typeof openSettingsModal === 'function') openSettingsModal();
            else if (act === 'toggleReveal' && typeof toggleRevealAll === 'function') toggleRevealAll();
            else if (act === 'resetAll' && typeof resetAll === 'function') resetAll();
            return;
        }
        // 侧边栏/设置弹窗/迁移按钮
        var sidebarUI = e.target.closest('[data-action="close-sidebar"],[data-action="select-all-sections"],[data-action="deselect-all-sections"],[data-action="close-settings-modal"],[data-action="toggle-left-hand"],[data-action="clear-all-mastered"],[data-action="toggle-hide-mastered"],[data-action="toggle-migrate-expand"]');
        if (sidebarUI) {
            var act = sidebarUI.getAttribute('data-action');
            if (act === 'close-sidebar' && typeof closeSidebar === 'function') closeSidebar();
            else if (act === 'select-all-sections' && typeof selectAllSections === 'function') selectAllSections();
            else if (act === 'deselect-all-sections' && typeof deselectAllSections === 'function') deselectAllSections();
            else if (act === 'close-settings-modal') {
                if (sidebarUI.classList.contains('modal-overlay') && e.target !== sidebarUI) return;
                if (typeof closeModal === 'function') closeModal('settings-modal');
            }
            else if (act === 'toggle-left-hand' && typeof toggleLeftHandMode === 'function') toggleLeftHandMode();
            else if (act === 'clear-all-mastered' && typeof clearAllMastered === 'function') clearAllMastered();
            else if (act === 'toggle-hide-mastered' && typeof toggleHideMastered === 'function') toggleHideMastered();
            else if (act === 'toggle-migrate-expand' && typeof toggleMigrateExpand === 'function') toggleMigrateExpand();
            return;
        }
        // 侧边栏题型勾选
        var sidebarCheck = e.target.closest('[data-action="sidebar-toggle-check"]');
        if (sidebarCheck) {
            if (typeof onSidebarCheck === 'function') onSidebarCheck(sidebarCheck);
            return;
        }
        // 侧边栏父级勾选（联动子级，原地更新不刷新）
        var chapterCheck = e.target.closest('[data-action="sidebar-chapter-check"]');
        if (chapterCheck) {
            var chapterEl = chapterCheck.closest('.sidebar-chapter');
            if (chapterEl) {
                var childChecks = chapterEl.querySelectorAll('[data-action="sidebar-toggle-check"]');
                childChecks.forEach(function(c) {
                    c.checked = chapterCheck.checked;
                    if (typeof saveVisibility === 'function') {
                        saveVisibility(c.dataset.groupId, { visible: c.checked });
                    }
                });
                if (typeof applyVisibility === 'function') applyVisibility();
                // 控制父级章节块显示/隐藏
                var firstChild = childChecks[0];
                if (firstChild) {
                    var gid = firstChild.dataset.groupId;
                    var firstContainer = document.getElementById(gid + '-container');
                    if (firstContainer) {
                        var chapterBlock = firstContainer.closest('.tree-block, .chapter-block');
                        if (chapterBlock) {
                            chapterBlock.style.display = chapterCheck.checked ? '' : 'none';
                        }
                    }
                }
            }
            return;
        }
        // 侧边栏跳转（包含 resolve + scroll + highlight）
        var sidebarJump = e.target.closest('.sidebar-jump');
        if (sidebarJump) {
            handleSidebarJump(sidebarJump);
            return;
        }
        // 侧边栏父级折叠
        var sideFold = e.target.closest('[data-side-fold]');
        if (sideFold) {
            handleSideFold(sideFold);
            return;
        }
        // 已掌握折叠箭头
        var masteredFold = e.target.closest('[data-action="toggleMasteredFold"]');
        if (masteredFold) {
            var secId = masteredFold.getAttribute('data-section');
            if (secId) {
                var con = document.getElementById(secId + '-mastered-container');
                var arr = document.getElementById(secId + '-fold-arrow');
                if (con) {
                    con.classList.toggle('collapsed');
                    if (arr) arr.classList.toggle('expanded');
                }
            }
            return;
        }
        // 排序题选择
        var sortItem = e.target.closest('.sort-item[data-action="sort-select"]');
        if (sortItem) {
            var list = sortItem.closest('.sort-list');
            var qid = list ? list.id.replace('list-', '') : '';
            if (qid && typeof handleSortSelect === 'function') handleSortSelect(qid, sortItem);
            return;
        }
        // ─── 模块注册的点击动作（ClickActions） ───
        for (var _ca in ClickActions) {
            var _action = ClickActions[_ca];
            var _el = e.target.closest(_action.selector);
            if (_el) {
                e.stopPropagation();
                _action.handler(e, _el);
                return;
            }
        }
    });

// ==================== 侧边栏跳转核心逻辑 ====================

function handleSidebarJump(jumpEl) {
    var targetId = jumpEl.getAttribute('data-jump-to');
    if (!targetId) { closeSidebar(); return; }
    
    var isParentJump = (targetId.indexOf('tree-ch-') === 0);
    
    // 父级跳转：递归找到第一个有容器的叶子题型
    if (isParentJump) {
        targetId = resolveParentJump(targetId);
        if (!targetId) { closeSidebar(); return; }
    }
    
    var targetEl = document.getElementById(targetId + '-container');
    if (!targetEl) { closeSidebar(); return; }
    
    // 展开可能被折叠的父级容器
    expandParentBlocks(targetEl);
    
    // 使目标容器可见（可能被侧边栏勾选隐藏）
    makeContainerVisible(targetId);
    
    // 找到要滚动到的标题元素
    var scrollToEl = getHeadingElement(targetEl, isParentJump);
    if (!scrollToEl) scrollToEl = targetEl;
    
    // 滚动并高亮
    scrollToElement(scrollToEl);
    
    if (typeof closeSidebar === 'function') closeSidebar();
}

function resolveParentJump(id) {
    var childrenDiv = document.getElementById('side-children-' + id);
    if (!childrenDiv) return id;
    var jumps = childrenDiv.querySelectorAll('.sidebar-jump[data-jump-to]');
    for (var ji = 0; ji < jumps.length; ji++) {
        var jid = jumps[ji].getAttribute('data-jump-to');
        if (jid.indexOf('tree-ch-') === 0) {
            return resolveParentJump(jid);
        } else {
            if (document.getElementById(jid + '-container')) {
                return jid;
            }
        }
    }
    return id;
}

function expandParentBlocks(el) {
    var parent = el.closest('.tree-block, .chapter-block');
    if (parent) {
        var parArrow = parent.querySelector('.chapter-arrow');
        var parContent = parent.querySelector('.chapter-content, .ch-section-container');
        if (parArrow && parArrow.classList.contains('collapsed')) {
            parArrow.classList.remove('collapsed');
            if (parContent) parContent.classList.remove('collapsed');
        }
    }
}

function makeContainerVisible(containerId) {
    var el = document.getElementById(containerId + '-container');
    if (!el) return;
    el.style.display = '';
    var tFlat = el.previousElementSibling;
    while (tFlat && !tFlat.classList.contains('section-title-flat')) {
        tFlat = tFlat.previousElementSibling;
    }
    if (tFlat) tFlat.style.display = '';
    if (typeof saveVisibility === 'function') {
        saveVisibility(containerId, { visible: true });
    }
}

function getHeadingElement(targetEl, isParentJump) {
    if (isParentJump) {
        // 父级跳转：爬到最外层的 tree-block，找 chapter-title
        var block = targetEl.closest('.tree-block, .chapter-block');
        while (block) {
            var parentBlock = block.parentElement ? block.parentElement.closest('.tree-block, .chapter-block') : null;
            if (parentBlock) {
                block = parentBlock;
            } else {
                break;
            }
        }
        if (block) return block.querySelector('.chapter-title');
    } else {
        // 叶子跳转：找 section-title-flat
        var prev = targetEl.previousElementSibling;
        while (prev && !prev.classList.contains('section-title-flat')) {
            prev = prev.previousElementSibling;
        }
        if (prev) return prev;
    }
    return null;
}

function scrollToElement(el) {
    el.scrollIntoView({ behavior: 'auto', block: 'start' });
    // 避开粘性顶栏
    var gb = document.querySelector('.global-bar');
    if (gb) {
        var gbh = gb.getBoundingClientRect().bottom;
        if (gbh > 0) window.scrollBy(0, -gbh);
    }
    // 跳转高亮
    el.classList.add('heading-flash');
    setTimeout(function() { el.classList.remove('heading-flash'); }, 1000);
}

function handleSideFold(arrow) {
    var foldId = arrow.getAttribute('data-side-fold');
    var childrenDiv = document.getElementById('side-children-' + foldId);
    if (!childrenDiv) return;
    var isHidden = childrenDiv.style.display === 'none';
    childrenDiv.style.display = isHidden ? '' : 'none';
    arrow.textContent = isHidden ? '▼' : '▶';
    // 存档展开状态
    try {
        var foldState = JSON.parse(localStorage.getItem('sidebarFold') || '{}');
        foldState[foldId] = !isHidden;
        localStorage.setItem('sidebarFold', JSON.stringify(foldState));
    } catch(e) {}
}

// ==================== 胶带点击 ====================
    document.addEventListener('click', function(e) {
        var tapeCover = e.target.closest(".tape-cover");
        if (tapeCover) {
            if (typeof toggleTape === "function") toggleTape(tapeCover);
            return;
        }
    });
</script>
