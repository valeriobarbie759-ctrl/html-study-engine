<script>
// ==================== 核心渲染调度 ====================
function renderBranchCards(containerId, items) {
    var container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    items.forEach(function(item, idx) {
        var unit = document.createElement('div');
        unit.className = 'tree-unit';
        unit.setAttribute('data-tree-id', item.id);
        var branches = (item.branches || []).map(function(b) { return normalizeBranch(b); });
        var isTree = branches.length > 0;
        
        if (isTree && item.showPointCards) {
            unit.classList.add('tree-point-cards');
            renderTreeFull(unit, item, idx, branches);
            if (item.explain) {
                if (typeof getPart === 'function' && getPart('explain-toggle')) {
                    var expWrap = el('div', 'tree-explain-wrap');
                    var expCtrl = getPart('explain-toggle').render({ html: item.explain, label: '\uD83D\uDCA1 \u89E3\u6790' });
                    expWrap.appendChild(expCtrl.button);
                    expWrap.appendChild(expCtrl.panel);
                    unit.appendChild(expWrap);
                }
            }
        } else if (isTree) {
            renderTreeFull(unit, item, idx, branches);
            // 同时生成简洁模式卡片（初始隐藏）
            var card = makeFlipCard(item.id);
            card.front.innerHTML = '<span class="compact-front-text">\u70B9\u51FB\u7FFB\u5F00</span>';
            var hint = el('div', 'compact-hint');
            hint.style.display = 'none';
            hint.appendChild(buildStructuredIndex(branches));
            card.front.appendChild(hint);
            card.back.appendChild(buildStructuredContent(branches, 0));
            card.card.classList.add('tree-compact-card');
            if (typeof getPart !== 'function') {
                card.card.addEventListener('click', function(e) {
                    if (e.target.closest('[data-action="toggleHint"]')) return;
                    this.classList.toggle('flipped');
                });
            }
            unit.appendChild(card.card);
            // 初始编号
            var leaves = unit.querySelectorAll(':scope .leaf-row > .leaf, :scope .leaf:not(.leaf-row)');
            var leafGroups = {};
            unit.querySelectorAll('.leaf').forEach(function(l) {
                var p = l.parentNode;
                if (!leafGroups[p]) leafGroups[p] = [];
                leafGroups[p].push(l);
            });
            Object.keys(leafGroups).forEach(function(pid) {
                var g = leafGroups[pid];
                if (g.length >= 2) {
                    g.forEach(function(l, i) {
                        var f = l.querySelector('.leaf-front');
                        if (f) f.textContent = ['\u2460','\u2461','\u2462','\u2463','\u2464','\u2465','\u2466','\u2467','\u2468','\u2469'][i] || (i + 1) + '.';
                    });
                }
            });
        } else if (!isTree && !_treeCompactMode) {
            renderNonTreeFull(unit, item, idx);
        } else {
            renderCardOnly(unit, item, idx);
        }
        container.appendChild(unit);
    });
    // 胶带+叶子宽度统一（延迟让浏览器先布局）
    setTimeout(function() {
        normalizeTreeTapes(container);
        if (typeof initFrozenTitles === 'function') initFrozenTitles();
    }, 0);
}

function normalizeTreeTapes(root) {
    // 胶带按层级统一宽度
    var depths = {};
    root.querySelectorAll('.branch-tape').forEach(function(t) {
        var d = t.closest('.branch-wrap').getAttribute('data-depth') || '0';
        var w = t.offsetWidth || (t.textContent.length || 1) * 16 + 32;
        if (!depths[d]) depths[d] = 0;
        depths[d] = Math.max(depths[d], w);
    });
    Object.keys(depths).forEach(function(d) {
        var w = depths[d] + 'px';
        root.querySelectorAll('.branch-wrap[data-depth="' + d + '"] .branch-tape').forEach(function(t) {
            t.style.minWidth = w;
        });
    });
    // 叶子宽度统一（同样在展开后才测量，首次展开时更新）
    function normalizeLeafWidths() {
        var maxW = 0;
        root.querySelectorAll('.leaf').forEach(function(l) {
            if (l.offsetWidth > maxW) maxW = l.offsetWidth;
        });
        if (maxW > 0) {
            root.querySelectorAll('.leaf').forEach(function(l) { l.style.width = maxW + 'px'; });
        }
    }
    normalizeLeafWidths();
    // 首次展开时重新统一叶子宽度
    root.querySelectorAll('.branch-tape').forEach(function(t) {
        t.addEventListener('click', function() {
            setTimeout(normalizeLeafWidths, 50);
        }, { once: true });
    });
}

// ==================== 树形完整模式 ====================
function renderTreeFull(unit, item, idx, branches) {
    var stem = el('div', 'stem');
    stem.setAttribute('data-stem-id', item.id);
    stem.innerHTML = '<span class="stem-text"><span class="q-num">' + (idx + 1) + '.</span> ' + (item.question || item.front || '') + '</span>';
    var btns = el('span', 'stem-btns');
    btns.appendChild(makeBtn('\uD83D\uDD00 \u4E71\u5E8F', '#c08060;#8b4a3a;#fef5f0', 'treeShuffle', item.id));
    btns.appendChild(makeBtn('\uD83D\uDD04 \u91CD\u7F6E', '#c9b896;#5c4a3a;#f5ede3', 'treeResetAll', item.id));
    btns.appendChild(makeBtn('\u21BA \u590D\u4F4D', '#8aacc0;#3a5a7a;#eef3f7', 'treeResetCards', item.id));
    if (item.features && item.features.length > 0) {
        item.features.forEach(function(f) {
            var cfg = FEATURE_REGISTRY[f.type];
            if (!cfg) return;
            var b = el('button', 'stem-btn');
            b.style.cssText = cfg.buttonStyle;
            b.setAttribute('data-feature-type', f.type);
            b.textContent = f.label;
            if (f.data) b.setAttribute('data-feature-data', JSON.stringify(f.data));
            btns.appendChild(b);
        });
    }
    stem.appendChild(btns);
    unit.appendChild(stem);
    var sec = el('div', 'tree-container');
    sec.id = 'tree-' + item.id;
    var root = el('div', 'tree-root');
    branches.forEach(function(b) { root.appendChild(buildBranchNode(b, 0)); });
    sec.appendChild(root);
    unit.appendChild(sec);
}

// ==================== 树形简洁模式 ====================
function renderTreeCompact(unit, item, idx, branches) {
    var stem = el('div', 'stem');
    stem.setAttribute('data-stem-id', item.id);
    stem.innerHTML = '<span class="stem-text"><span class="q-num">' + (idx + 1) + '.</span> ' + (item.question || item.front || '') + '</span>';
    var btns = el('span', 'stem-btns');
    btns.appendChild(makeBtn('\uD83D\uDCA1 \u63D0\u793A', '#8aacc0;#3a5a7a;#eef3f7', 'toggleHint', item.id));
    if (item.features && item.features.length > 0) {
        item.features.forEach(function(f) {
            var cfg = FEATURE_REGISTRY[f.type];
            if (!cfg) return;
            var b = el('button', 'stem-btn');
            b.style.cssText = cfg.buttonStyle;
            b.setAttribute('data-feature-type', f.type);
            b.textContent = f.label;
            if (f.data) b.setAttribute('data-feature-data', JSON.stringify(f.data));
            btns.appendChild(b);
        });
    }
    stem.appendChild(btns);
    unit.appendChild(stem);
    
    var card = makeFlipCard(item.id);
    card.front.innerHTML = '<span class="compact-front-text">\u70B9\u51FB\u7FFB\u5F00</span>';
    var hint = el('div', 'compact-hint');
    hint.style.display = 'none';
    hint.appendChild(buildStructuredIndex(branches));
    card.front.appendChild(hint);
    card.back.appendChild(buildStructuredContent(branches, 0));
    // 零件版翻卡自带翻转逻辑，不需要额外监听
    if (typeof getPart !== 'function') {
        card.card.addEventListener('click', function(e) {
            if (e.target.closest('[data-action="toggleHint"]')) return;
            this.classList.toggle('flipped');
        });
    }
    unit.appendChild(card.card);
}

// ==================== 非树形完整模式 ====================
function renderNonTreeFull(unit, item, idx) {
    var qText = item.question || item.front || '';
    var aText = item.answer || item.back || '';
    var stem = el('div', 'stem');
    stem.setAttribute('data-stem-id', item.id);
    stem.innerHTML = '<span class="stem-text"><span class="q-num">' + (idx + 1) + '.</span> ' + qText + '</span>';
    if (item.features && item.features.length > 0) {
        var btns = el('span', 'stem-btns');
        item.features.forEach(function(f) {
            var cfg = FEATURE_REGISTRY[f.type];
            if (!cfg) return;
            var b = el('button', 'stem-btn');
            b.style.cssText = cfg.buttonStyle;
            b.setAttribute('data-feature-type', f.type);
            b.textContent = f.label;
            if (f.data) {
                b.setAttribute('data-feature-data', JSON.stringify(f.data));
            }
            btns.appendChild(b);
        });
        stem.appendChild(btns);
    }
    unit.appendChild(stem);
    var card = makeFlipCard(item.id);
    card.front.innerHTML = '<span class="compact-front-text">\u70B9\u51FB\u7FFB\u5F00</span>';
    card.back.innerHTML = '<div style="padding:8px 12px;text-align:left;line-height:1.8;">' + aText + '</div>';
    if (Array.isArray(item.terms) && item.terms.length) card.back.setAttribute('data-ai-terms', JSON.stringify(item.terms));
    if (typeof getPart !== 'function') {
        card.card.addEventListener('click', function() { this.classList.toggle('flipped'); });
    }
    unit.appendChild(card.card);
}

// ==================== 非树形简洁模式 ====================
function renderCardOnly(unit, item, idx) {
    var qText = item.question || item.front || '';
    var aText = item.answer || item.back || '';
    var stem = el('div', 'stem');
    stem.innerHTML = '<span class="stem-text"><span class="q-num">' + (idx + 1) + '.</span> ' + qText + '</span>';
    unit.appendChild(stem);
    var card = makeFlipCard(item.id);
    card.front.innerHTML = '<span class="compact-front-text">\u70B9\u51FB\u7FFB\u5F00</span>';
    card.back.innerHTML = '<div style="padding:8px 12px;text-align:left;line-height:1.8;">' + aText + '</div>';
    if (Array.isArray(item.terms) && item.terms.length) card.back.setAttribute('data-ai-terms', JSON.stringify(item.terms));
    if (typeof getPart !== 'function') {
        card.card.addEventListener('click', function() { this.classList.toggle('flipped'); });
    }
    unit.appendChild(card.card);
}
</script>
