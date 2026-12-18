<script>
function getItemIdsForChapter(ch) {
        var ids = {};
        ch.sections.forEach(function(sec) {
            sec.item_ids.forEach(function(id) { ids[id] = true; });
        });
        return ids;
    }

Signal.on('render:section', function(detail) {
        var fn = ModuleRegistry[detail.type];
        if (fn) {
            fn(detail.data, detail.containerId);
        }
    });

    if (typeof BANK_DATA !== 'undefined') {
        // 优先从树形数据渲染
        if (BANK_DATA.tree && BANK_DATA.tree.length > 0) {
            var treeSectionIdx = [0];
            function renderTreeNodes(nodes) {
                nodes.forEach(function(node) {
                    if (node.type && node.items && node.items.length > 0) {
                        var si = treeSectionIdx[0]++;
                        var prefix = 'ch' + si;
                        var containerId = prefix + '-' + node.type + '-container';
                        Signal.emit('render:section', {
                            type: node.type,
                            containerId: containerId,
                            data: node.items
                        });
                        // 注册到 ALL_SECTIONS
                        var sid = prefix + '-' + node.type;
                        if (typeof ALL_SECTIONS !== 'undefined' && ALL_SECTIONS.indexOf(sid) < 0) {
                            ALL_SECTIONS.push(sid);
                        }
                    }
                    if (node.children && node.children.length > 0) {
                        renderTreeNodes(node.children);
                    }
                });
            }
            // 延迟渲染（等容器 DOM 就绪）
            setTimeout(function() { renderTreeNodes(BANK_DATA.tree); }, 0);
        }
    }

    // ==================== 页面初始化 ====================
    setTimeout(function() {
        if (typeof initMasteredSystem === 'function') initMasteredSystem();
        if (typeof initStickyTitles === 'function') initStickyTitles();
        if (typeof loadProgress === 'function') loadProgress();
    }, 100);
</script>
