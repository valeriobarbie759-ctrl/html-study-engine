<script>
function getMasteredList() {
        try { return JSON.parse(localStorage.getItem(MASTERED_KEY)) || []; } catch(e) { return []; }
    }

function saveMasteredList(list) {
        try { localStorage.setItem(MASTERED_KEY, JSON.stringify(list)); } catch(e) {}
    }

function isMastered(id) { return getMasteredList().indexOf(id) !== -1; }

function generateMasteredId(block) {
        var sectionId = getSectionIdForBlock(block);
        if (!sectionId) return null;
        var room = document.getElementById(sectionId + '-container');
        if (!room) return sectionId + '_0';
        var idx = Array.from(room.children).indexOf(block);
        return sectionId + '_' + (idx >= 0 ? idx : 0);
    }

function getMasteredContainer(sectionId) {
        return document.getElementById(sectionId + '-mastered-container');
    }

function getMasteredFoldRow(sectionId) {
        return document.getElementById(sectionId + '-mastered');
    }

function addMasteredCheckboxes() {
        // 通用：所有带 .q-num 的题目容器
        var all = document.querySelectorAll('.question-block, .question-card, .single-card, .mastered-unit, .tree-unit, [data-qid*="single"], [data-qid*="multi"]');
        var seen = new Set();
        all.forEach(function(block) {
            if (seen.has(block)) return;
            seen.add(block);
            if (block.querySelector('.mastered-checkbox')) return;
            var qNum = block.querySelector('.q-num, .part-q-num');
            if (!qNum) return;
            var cb = document.createElement('span');
            cb.className = 'mastered-checkbox';
            var id = generateMasteredId(block);
            if (id) cb.dataset.masteredId = id;
            if (isMastered(id)) cb.classList.add('checked');
            cb.addEventListener('click', function(e) {
                e.stopPropagation();
                handleMasteredClick(block);
            });
            qNum.parentElement.insertBefore(cb, qNum);
        });
        // 简答/论述（mastered-block-group，无题号，插在茎干文字前）
        document.querySelectorAll('.mastered-block-group').forEach(function(block) {
            if (block.querySelector('.mastered-checkbox')) return;
            var stemText = block.querySelector('.stem-text');
            if (!stemText) return;
            var cb = document.createElement('span');
            cb.className = 'mastered-checkbox';
            var essayId = block.getAttribute('data-essay-id');
            var id = 'essay_' + essayId;
            cb.dataset.masteredId = id;
            if (isMastered(id)) cb.classList.add('checked');
            cb.addEventListener('click', function(e) {
                e.stopPropagation();
                handleMasteredClick(block);
            });
            stemText.parentElement.insertBefore(cb, stemText);
        });
    }

function moveToMastered(block, sectionId) {
        var cb = block.querySelector('.mastered-checkbox');
        if (cb) cb.classList.add('checked');
        block.setAttribute('data-mastered', 'true');
        var container = getMasteredContainer(sectionId);
        var foldRow = getMasteredFoldRow(sectionId);
        if (container && block.parentElement !== container) {
            // 按mastered ID排序插入，不往末尾塞
            var existing = Array.from(container.children);
            var blockNum = parseInt((cb ? cb.dataset.masteredId || '' : '').split('_').pop());
            var inserted = false;
            if (!isNaN(blockNum)) {
                for (var i = 0; i < existing.length; i++) {
                    var ecb = existing[i].querySelector('.mastered-checkbox');
                    if (!ecb) continue;
                    var en = parseInt((ecb.dataset.masteredId || '').split('_').pop());
                    if (!isNaN(en) && en > blockNum) {
                        container.insertBefore(block, existing[i]);
                        inserted = true;
                        break;
                    }
                }
            }
            if (!inserted) container.appendChild(block);
        }
        if (foldRow) foldRow.classList.remove('empty');
        if (container && !getHideMastered()) { container.classList.remove('collapsed'); var a = document.getElementById(sectionId + '-fold-arrow'); if (a) a.classList.add('expanded'); }
    }

function moveToNormal(block, sectionId, id) {
        var cb = block.querySelector('.mastered-checkbox');
        if (cb) cb.classList.remove('checked');
        block.removeAttribute('data-mastered');

        var containerId = sectionId + '-container';
        var originalContainer = document.getElementById(containerId);
        if (!originalContainer) originalContainer = document.querySelector('.container');
        if (originalContainer && block.parentElement !== originalContainer) {
            // 按稳定ID排序插入
            if (id) {
                var parts = id.split('_');
                var blockNum = parseInt(parts[parts.length - 1]);
                if (!isNaN(blockNum)) {
                    var existing = originalContainer.querySelectorAll(':scope > .question-block, :scope > .question-card, :scope > .single-card, :scope > .mastered-block-group, :scope > .tree-unit, :scope > [data-qid*="single"], :scope > [data-qid*="multi"]');
                    var inserted = false;
                    for (var i = 0; i < existing.length; i++) {
                        if (existing[i] === block) continue;
                        var cb2 = existing[i].querySelector('.mastered-checkbox');
                        if (!cb2) continue;
                        var parts2 = (cb2.dataset.masteredId || '').split('_');
                        var num2 = parseInt(parts2[parts2.length - 1]);
                        if (!isNaN(num2) && num2 > blockNum) {
                            originalContainer.insertBefore(block, existing[i]);
                            inserted = true;
                            break;
                        }
                    }
                    if (!inserted) originalContainer.appendChild(block);
                } else {
                    originalContainer.appendChild(block);
                }
            } else {
                originalContainer.appendChild(block);
            }
        }

        var container = getMasteredContainer(sectionId);
        var foldRow = getMasteredFoldRow(sectionId);
        if (foldRow && container && container.children.length === 0) {
            foldRow.classList.add('empty');
        }
    }

function restoreMastered() {
        var list = getMasteredList();
        if (list.length === 0) return;

        list.forEach(function(id) {
            if (!id) return;
            var cb = document.querySelector('.mastered-checkbox[data-mastered-id="' + id + '"]');
            if (!cb) return;
            var block = cb.closest('.question-block, .question-card, .single-card, .mastered-unit, .tree-unit, [data-qid*="single"], [data-qid*="multi"]');
            if (!block) return;

            // 确定 sectionId
            var sectionId = getSectionIdForBlock(block) || id.split('_')[0];
            moveToMastered(block, sectionId);
        });
        updateMasteredStats();
    }

function saveHideMastered(val) {
        try { localStorage.setItem(HIDE_MASTERED_KEY, val ? 'true' : 'false'); } catch(e) {}
    }

function applyHideMasteredState(isHidden) {
        var btn = document.getElementById('btn-hide-mastered');
        if (btn) {
            btn.textContent = isHidden ? '🙈 当前为隐藏已掌握' : '🙈 当前为显示已掌握';
        }
        document.body.classList.toggle('hide-mastered', isHidden);
    }

function initMasteredSystem() {
        addMasteredCheckboxes();
        restoreMastered();
        updateMasteredStats();
        loadHideMastered();
    }

window.clearAllMastered = function() {
        try { localStorage.removeItem('masteredList'); } catch(e) {}
        // 把已掌握容器里的所有题目块搬回原容器
        document.querySelectorAll('.mastered-container').forEach(function(container) {
            var blocks = Array.from(container.children);
            blocks.forEach(function(block) {
                var sectionId = getSectionIdForBlock(block);
                if (sectionId) {
                    var cb = block.querySelector('.mastered-checkbox');
                    if (cb) cb.classList.remove('checked');
                    block.removeAttribute('data-mastered');
                    moveToNormal(block, sectionId, cb ? cb.dataset.masteredId : null);
                }
            });
        });
        // 同时清除残留的 data-mastered 属性
        document.querySelectorAll('[data-mastered]').forEach(function(el) { el.removeAttribute('data-mastered'); });
        if (typeof updateSidebar === 'function') updateSidebar();
        if (typeof updateMasteredStats === 'function') updateMasteredStats();
    }

window.toggleHideMastered = function() {
        document.body.classList.toggle('hide-mastered');
        var isHidden = document.body.classList.contains('hide-mastered');
        try { localStorage.setItem('hideMastered', isHidden ? 'true' : 'false'); } catch(e) {}
        var btn = document.getElementById('btn-hide-mastered');
        if (btn) btn.textContent = isHidden ? '🙈 当前为隐藏已掌握' : '🙈 当前为显示已掌握';
    }

function getHideMastered() {
    return document.body.classList.contains('hide-mastered');
}

function getSectionIdForBlock(block) {
    // 从 block 向上找最近的 ch-section-container，取其 id 前缀
    var el = block;
    while (el && el !== document.body) {
        if (el.classList && el.classList.contains('ch-section-container') && el.id) {
            return el.id.replace('-container', '');
        }
        el = el.parentElement;
    }
    // 如果是已掌握容器内的块，从 mastered-container 的 id 提取
    var mc = block.closest('.mastered-container');
    if (mc && mc.id) {
        return mc.id.replace('-mastered-container', '');
    }
    // 回退：从 data-qid 提取题型前缀
    var qid = block.getAttribute && block.getAttribute('data-qid');
    if (qid) {
        var prefix = qid.split('_')[0];
        // 尝试映射到实际的 sectionId
        var containers = document.querySelectorAll('.ch-section-container');
        for (var i = 0; i < containers.length; i++) {
            var c = containers[i];
            if (c.id && c.id.indexOf(prefix) >= 0) {
                return c.id.replace('-container', '');
            }
        }
    }
    return null;
}

function handleMasteredClick(block) {
    if (block.classList.contains('mastered-archiving')) return;
    var cb = block.querySelector('.mastered-checkbox');
    if (!cb) return;
    var id = cb.dataset.masteredId;
    if (!id) return;

    var sectionId = getSectionIdForBlock(block);
    if (!sectionId) return;

    var list = getMasteredList();
    var idx = list.indexOf(id);
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (idx >= 0) {
        // 取消已掌握
        list.splice(idx, 1);
        saveMasteredList(list);
        moveToNormal(block, sectionId, id);
        if (!reduceMotion) {
            block.classList.add('mastered-settled');
            setTimeout(function() { block.classList.remove('mastered-settled'); }, 240);
        }
        updateMasteredStats();
        if (typeof updateSidebar === 'function') updateSidebar();
        if (typeof updateStats === 'function') updateStats();
    } else {
        // 标记已掌握：先绿点轻弹 + 题卡微缩右滑归档，再移入已掌握区
        list.push(id);
        saveMasteredList(list);
        cb.classList.add('checked');
        block.setAttribute('data-mastered', 'true');
        if (typeof updateStats === 'function') updateStats();
        if (reduceMotion) {
            moveToMastered(block, sectionId);
            updateMasteredStats();
            if (typeof updateSidebar === 'function') updateSidebar();
        } else {
            block.classList.add('mastered-archiving');
            setTimeout(function() {
                block.classList.remove('mastered-archiving');
                moveToMastered(block, sectionId);
                block.classList.add('mastered-settled');
                setTimeout(function() { block.classList.remove('mastered-settled'); }, 240);
                updateMasteredStats();
                if (typeof updateSidebar === 'function') updateSidebar();
                if (typeof updateStats === 'function') updateStats();
            }, 220);
        }
    }
}

function updateMasteredStats() {
    var list = getMasteredList();
    // 按 section 分组统计
    var counts = {};
    list.forEach(function(id) {
        if (!id) return;
        var lastUnderscore = id.lastIndexOf('_');
        var sectionId = lastUnderscore > 0 ? id.substring(0, lastUnderscore) : id;
        counts[sectionId] = (counts[sectionId] || 0) + 1;
    });
    // 更新每个 section 的 mastered count 显示
    document.querySelectorAll('[id$="-mastered-count"]').forEach(function(el) {
        var id = el.id;
        if (!id) return;
        var sectionId = id.replace('-mastered-count', '');
        var count = counts[sectionId] || 0;
        el.textContent = count;
    });
    // 更新 fold-row 的 empty 状态
    document.querySelectorAll('[id$="-mastered"]').forEach(function(row) {
        if (!row.id) return;
        var sectionId = row.id.replace('-mastered', '');
        if (counts[sectionId] && counts[sectionId] > 0) {
            row.classList.remove('empty');
        } else {
            row.classList.add('empty');
        }
    });
}

function loadHideMastered() {
        try {
            if (localStorage.getItem('hideMastered') === 'true') {
                document.body.classList.add('hide-mastered');
                var btn = document.getElementById('btn-hide-mastered');
                if (btn) btn.textContent = '🙈 当前为隐藏已掌握';
            }
        } catch(e) {}
    }
</script>
