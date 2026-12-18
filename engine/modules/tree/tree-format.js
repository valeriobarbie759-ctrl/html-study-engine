<script>
// ==================== 数据格式归一化 ====================
// 输入 {title, children} 递归树 / {title, content} 扁平枝干 / {tape, name, leaves} 旧格式
// 输出标准 {tape, name, children/leaves}

function normalizeBranch(b) {
    var tape = b.tape || b.title || '';
    var name = b.name || b.title || '';
    
    // 有子节点：递归树（兼容 branches 和 children 两种字段名）
    var childNodes = b.children || b.branches;
    if (childNodes && childNodes.length > 0) {
        return { tape: tape, name: name, children: childNodes.map(function(c) { return normalizeBranch(c); }) };
    }
    
    // 有 leaves：直接挂在当前枝干下（不创建子枝干）
    if (b.leaves && b.leaves.length > 0) {
        return {
            tape: tape, name: name,
            leaves: b.leaves.map(function(l) {
                if (typeof l === 'string') return { front: '', back: l };
                return { front: l.front || '', back: l.back || l.title || '', terms: Array.isArray(l.terms) ? l.terms : undefined };
            })
        };
    }
    
    // 有 content：枝干+单个叶子（title→胶带，content→叶子背面）
    if (b.content) {
        return {
            tape: tape, name: name,
            leaves: [{ front: '', back: b.content }]
        };
    }
    
    // 纯 title 叶子（递归树末梢）
    return { leaves: [{ front: '', back: tape }] };
}

// ==================== 辅助工具（从 tree.js 拆分至此） ====================
function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
function makeBtn(text, colors, action, id) {
    var b = el('button', 'stem-btn');
    var c = colors.split(';');
    b.style.cssText = 'border-color:' + c[0] + ';color:' + c[1] + ';background:' + c[2] + ';';
    b.textContent = text; b.setAttribute('data-action', action); b.setAttribute('data-tree-id', id);
    return b;
}
function makeFlipCard(id) {
    if (typeof getPart === 'function') {
        var card = getPart('flip-card').render({
                front: '\u70B9\u51FB\u7FFB\u5F00',
                width: 'min(80vw, 420px)',
                margin: '10px auto',
                preventFlip: function(e) { return e.target.closest('[data-action="toggleHint"], .part-hint-btn, .stem-btn'); }
            });
        card.setAttribute('data-tree-id', id);
        return { card: card, front: card.querySelector('.part-flip-front'), back: card.querySelector('.part-flip-back') };
    }
    var card = el('div', 'compact-card');
    card.setAttribute('data-tree-id', id);
    var inner = el('div', 'compact-inner');
    var front = el('div', 'compact-front');
    var back = el('div', 'compact-back');
    inner.appendChild(front); inner.appendChild(back); card.appendChild(inner);
    return { card: card, front: front, back: back };
}
function buildBranchNode(b, depth) {
    // 无胶带也无名字：不包 branch-wrap，直接返回叶子片段
    if (!b.tape && !b.name && b.leaves && b.leaves.length > 0) {
        var frag = document.createDocumentFragment();
        b.leaves.forEach(function(l, li) {
            var leaf = el('div', 'leaf');
            var inner = el('div', 'leaf-inner');
            var f = el('div', 'leaf-front');
            var circled = ['\u2460','\u2461','\u2462','\u2463','\u2464','\u2465','\u2466','\u2467','\u2468','\u2469'];
            if (l.front) { f.textContent = l.front; }
            else if (b.leaves.length > 1) { f.textContent = circled[li] || ((li + 1) + '.'); }
            else { f.textContent = '\u70B9\u51FB\u7FFB\u5F00'; }
            var bk = el('div', 'leaf-back');
            bk.textContent = l.back || l.front || '';
            if (Array.isArray(l.terms) && l.terms.length) leaf.setAttribute('data-ai-terms', JSON.stringify(l.terms));
            inner.appendChild(f); inner.appendChild(bk); leaf.appendChild(inner);
            leaf.addEventListener('click', function(e) { e.stopPropagation(); this.classList.toggle('flipped'); });
            frag.appendChild(leaf);
        });
        return frag;
    }
    
    // 有胶带或有名字：正常包 branch-wrap
    var wrap = el('div', 'branch-wrap');
    wrap.setAttribute('data-depth', depth);
    var hasTape = b.tape || b.name;
    if (hasTape) {
        var tape = el('span', 'branch-tape');
        tape.textContent = b.tape || b.name || '';
        wrap.appendChild(tape);
    }
    var ch = el('div', 'branch-children');
    if (b.children && b.children.length > 0) {
        b.children.forEach(function(c) { ch.appendChild(buildBranchNode(c, depth + 1)); });
    }
    var leaves = b.leaves || [];
    if (leaves.length === 0 && !b.children) leaves = [{ front: '', back: b.tape || b.name || '' }];
    var circled = ['\u2460','\u2461','\u2462','\u2463','\u2464','\u2465','\u2466','\u2467','\u2468','\u2469'];
    leaves.forEach(function(l, li) {
        var leaf = el('div', 'leaf');
        var inner = el('div', 'leaf-inner');
        var f = el('div', 'leaf-front');
        if (leaves.length > 1) { f.textContent = circled[li] || ((li + 1) + '.');
        } else { f.textContent = l.front || '\u70B9\u51FB\u7FFB\u5F00'; }
        var bk = el('div', 'leaf-back');
        bk.textContent = l.back || l.front || b.tape || b.name || '';
        if (Array.isArray(l.terms) && l.terms.length) leaf.setAttribute('data-ai-terms', JSON.stringify(l.terms));
        inner.appendChild(f); inner.appendChild(bk); leaf.appendChild(inner);
        leaf.addEventListener('click', function(e) { e.stopPropagation(); this.classList.toggle('flipped'); });
        ch.appendChild(leaf);
    });
    if (b.children || leaves.length > 0) wrap.appendChild(ch);
    if (hasTape) {
    tape.addEventListener('click', function(e) {
        e.stopPropagation();
        var w = this.closest('.branch-wrap');
        var ch2 = w.querySelector(':scope > .branch-children');
        if (!ch2 || ch2.children.length === 0) return;
        if (ch2.classList.contains('show')) { toggleBranchFold(w); }
        else {
            tape.classList.add('revealed'); ch2.classList.add('show');
            setTimeout(function() {
                var lvs = ch2.querySelectorAll('.leaf');
                if (lvs.length === 1) lvs[0].scrollIntoView({ block: 'center' });
                else if (lvs.length > 1) ch2.scrollIntoView({ block: 'center' });
            }, 50);
        }
    });
    }
    return wrap;
}
function toggleBranchFold(wrap) {
    var tape = wrap.querySelector(':scope > .branch-tape');
    var ch = wrap.querySelector(':scope > .branch-children');
    if (!ch || !ch.classList.contains('show')) return;
    ch.classList.remove('show');
    if (tape) tape.classList.remove('revealed');
    function hasVisible(c) { return c.querySelectorAll('.leaf').length > 0 || c.querySelector('.branch-children.show') !== null; }
    var target = null;
    var cur = wrap;
    while (cur) {
        var p = cur.previousElementSibling;
        while (p && cur.parentNode && cur.parentNode.contains(p)) {
            var pc = p.querySelector('.branch-children.show');
            if (pc && hasVisible(pc)) { target = pc; break; }
            p = p.previousElementSibling;
        }
        if (target) break;
        var parentRow = cur.parentNode;
        if (parentRow && parentRow.classList.contains('branch-children')) {
            var pw = parentRow.closest('.branch-wrap');
            if (pw && pw !== cur) { cur = pw; continue; }
        }
        break;
    }
    if (target) setTimeout(function() {
        var leaves = target.querySelectorAll('.leaf');
        if (leaves.length === 1) leaves[0].scrollIntoView({ block: 'center' });
        else target.scrollIntoView({ block: 'center' });
    }, 50);
}
function treeResetCards(id) {
    var sec = document.getElementById('tree-' + id);
    if (sec) sec.querySelectorAll('.leaf.flipped').forEach(function(l) { l.classList.remove('flipped'); });
}
function treeShuffle(id) {
    collapseTree(id);
    // 先关胶带：复用 toggleTape，统一逻辑
    document.querySelectorAll('.tape-cover.revealed').forEach(function(t) { toggleTape(t); });
    var sec = document.getElementById('tree-' + id); if (!sec) return;
    var wraps = sec.querySelectorAll(':scope > .tree-root > .branch-wrap');
    if (wraps.length >= 2) { var p = wraps[0].parentNode; shuffleArray(Array.from(wraps)).forEach(function(w) { p.appendChild(w); }); }
    sec.querySelectorAll('.leaf-row, .leaf').forEach(function(row) {
        var parent = row.parentNode;
        var leaves = Array.from(parent.children).filter(function(c) { return c.classList.contains('leaf'); });
        if (leaves.length >= 2) {
            shuffleArray(leaves).forEach(function(l) { parent.appendChild(l); });
            leaves.forEach(function(l, i) { var f = l.querySelector('.leaf-front'); if (f) f.textContent = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩'][i] || (i + 1) + '.'; });
        }
    });
    scrollToTreeStem(id);
}
function treeResetAll(id) {
    document.querySelectorAll('.tape-cover.revealed').forEach(function(t) { toggleTape(t); });
    collapseTree(id);
    scrollToTreeStem(id);
}
function collapseTree(id) {
    var sec = document.getElementById('tree-' + id); if (!sec) return;
    sec.querySelectorAll('.leaf.flipped').forEach(function(l) { l.classList.remove('flipped'); });
}
function scrollToTreeStem(id) { var stem = document.querySelector('[data-stem-id="' + id + '"]'); if (stem) stem.scrollIntoView({ block: 'center' }); }
function shuffleArray(arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; }
    return arr;
}
function buildStructuredIndex(branches) {
    var ul = document.createElement('ul');
    ul.style.cssText = 'list-style:none;padding:8px 12px;margin:0;font-size:0.85rem;color:var(--text);';
    branches.forEach(function(b) {
        var li = document.createElement('li'); li.textContent = b.tape || b.name || ''; ul.appendChild(li);
        if (b.children) {
            var su = document.createElement('ul');
            su.style.cssText = 'list-style:none;padding-left:16px;margin:4px 0;font-size:0.8rem;color:#8b7355;';
            b.children.forEach(function(c) { var sl = document.createElement('li'); sl.textContent = c.tape || c.name || ''; su.appendChild(sl); });
            ul.appendChild(su);
        }
    });
    return ul;
}
function buildStructuredContent(branches, depth) {
    var div = document.createElement('div');
    div.style.cssText = 'padding:8px 12px;text-align:left;line-height:1.8;';
    var lc = [0];
    branches.forEach(function(b) {
        if (b.children && b.children.length > 0) {
            var h = document.createElement('div');
            h.style.cssText = 'font-weight:700;color:var(--accent);margin:6px 0 3px;font-size:' + (0.9 - depth * 0.05) + 'rem;';
            h.textContent = b.tape || b.name || '';
            div.appendChild(h);
            var sd = buildStructuredContent(b.children, depth + 1);
            sd.childNodes.forEach(function(cn) { div.appendChild(cn.cloneNode(true)); });
        } else {
            lc[0]++;
            var leaves = b.leaves || [{ back: b.content || b.tape || b.name || '' }];
            leaves.forEach(function(l) {
                var p = document.createElement('div');
                p.style.cssText = 'margin:2px 0;padding-left:' + (12 + depth * 12) + 'px;';
                p.innerHTML = '<span style="font-weight:600;color:var(--accent);">' + lc[0] + '.</span> ' + (l.back || l.front || '');
                div.appendChild(p);
            });
        }
    });
    return div;
}
function toggleHint(id) {
    var hint = document.querySelector('[data-tree-id="' + id + '"] .compact-hint');
    var frontText = document.querySelector('[data-tree-id="' + id + '"] .compact-front-text');
    var btn = document.querySelector('[data-action="toggleHint"][data-tree-id="' + id + '"]');
    if (!hint) return;
    if (hint.style.display === 'none') {
        hint.style.display = 'block';
        if (frontText) frontText.style.display = 'none';
        if (btn) btn.textContent = '\uD83D\uDCA1 \u9690\u85CF';
    } else {
        hint.style.display = 'none';
        if (frontText) frontText.style.display = '';
        if (btn) btn.textContent = '\uD83D\uDCA1 \u63D0\u793A';
    }
}
function initFrozenTitles() {
    var root = document.getElementById('frozen-root');
    if (!root) {
        root = document.createElement('div'); root.id = 'frozen-root';
        root.style.cssText = 'position:fixed;top:0;left:0;right:0;height:0;z-index:49;';
        document.body.appendChild(root);
    }
    root.innerHTML = '';
    window._frozenBars = [];
    document.querySelectorAll('.stem[data-stem-id]').forEach(function(stem) {
        var frozen = stem.cloneNode(true);
        frozen.className = 'stem frozen-title-bar'; frozen.style.display = 'none';
        root.appendChild(frozen);
        window._frozenBars.push({ stem: stem, frozen: frozen });
    });
    updateFrozenTitles();
}
function updateFrozenTitles() {
    if (!window._frozenBars) return;
    var barBottom = 0;
    var container = document.querySelector('.container');
    var activeIdx = -1;
    for (var i = 0; i < window._frozenBars.length; i++) {
        var b = window._frozenBars[i];
        var rect = b.stem.getBoundingClientRect();
        var sec = b.stem.nextElementSibling; var secH = sec ? sec.scrollHeight : 0;
        if (rect.top < barBottom && secH > window.innerHeight) { activeIdx = i; }
    }
    window._frozenBars.forEach(function(b, i) {
        if (i === activeIdx) {
            b.frozen.style.display = 'flex'; b.frozen.style.top = barBottom + 'px';
            if (container) { var cr = container.getBoundingClientRect(); b.frozen.style.left = cr.left + 'px'; b.frozen.style.width = cr.width + 'px'; }
            b.frozen.classList.add('visible');
        } else { b.frozen.style.display = 'none'; b.frozen.classList.remove('visible'); }
    });
}
if (typeof window.addEventListener === 'function') {
    window.addEventListener('scroll', updateFrozenTitles);
    window.addEventListener('resize', function() { initFrozenTitles(); });
}
</script>
