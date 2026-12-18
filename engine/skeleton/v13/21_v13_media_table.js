<script id="v13-media-table-js">
// ==================== v13 通用带图题、填表胶带与纯离线 MathML 渲染引擎 ====================
(function() {
    // ---------- A. 零依赖离线 LaTeX → MathML Core 渲染器（真上下分数/根号/上下标/希腊字母） ----------
    var GREEK = {
        'alpha': '\u03B1', 'beta': '\u03B2', 'gamma': '\u03B3', 'delta': '\u03B4',
        'epsilon': '\u03B5', 'varepsilon': '\u03B5', 'zeta': '\u03B6', 'eta': '\u03B7',
        'theta': '\u03B8', 'iota': '\u03B9', 'kappa': '\u03BA', 'lambda': '\u03BB',
        'mu': '\u03BC', 'nu': '\u03BD', 'xi': '\u03BE', 'pi': '\u03C0',
        'rho': '\u03C1', 'sigma': '\u03C3', 'tau': '\u03C4', 'phi': '\u03C6',
        'varphi': '\u03C6', 'chi': '\u03C7', 'psi': '\u03C8', 'omega': '\u03C9',
        'Gamma': '\u0393', 'Delta': '\u0394', 'Theta': '\u0398', 'Lambda': '\u039B',
        'Xi': '\u039E', 'Pi': '\u03A0', 'Sigma': '\u03A3', 'Phi': '\u03A6',
        'Psi': '\u03A8', 'Omega': '\u03A9',
        'infty': '\u221E', 'pm': '\u00B1', 'mp': '\u2213', 'times': '\u00D7',
        'cdot': '\u00B7', 'div': '\u00F7', 'le': '\u2264', 'leq': '\u2264',
        'ge': '\u2265', 'geq': '\u2265', 'ne': '\u2260', 'neq': '\u2260',
        'approx': '\u2248', 'equiv': '\u2261', 'to': '\u2192', 'rightarrow': '\u2192',
        'leftarrow': '\u2190', 'Rightarrow': '\u21D2', 'partial': '\u2202',
        'nabla': '\u2207', 'int': '\u222B', 'sum': '\u2211', 'prod': '\u220F',
        'in': '\u2208', 'notin': '\u2209', 'subset': '\u2282', 'cup': '\u222A',
        'cap': '\u2229', 'forall': '\u2200', 'exists': '\u2203', 'degree': '\u00B0'
    };

    function escXml(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function readGroup(src, pos) {
        while (pos < src.length && src[pos] === ' ') pos++;
        if (pos >= src.length) return { content: '', next: pos };
        if (src[pos] === '{') {
            var depth = 0, start = pos + 1;
            for (var i = pos; i < src.length; i++) {
                if (src[i] === '{') depth++;
                else if (src[i] === '}') {
                    depth--;
                    if (depth === 0) return { content: src.slice(start, i), next: i + 1 };
                }
            }
            return { content: src.slice(start), next: src.length };
        }
        if (src[pos] === '\\') {
            var m = src.slice(pos + 1).match(/^[a-zA-Z]+/);
            if (m) return { content: '\\' + m[0], next: pos + 1 + m[0].length };
            return { content: src.slice(pos, pos + 2), next: pos + 2 };
        }
        return { content: src[pos], next: pos + 1 };
    }

    function latexToMathMLInner(src) {
        var out = [];
        var i = 0;
        while (i < src.length) {
            var ch = src[i];
            if (ch === ' ' || ch === '\t' || ch === '\n') { i++; continue; }
            if (ch === '\\') {
                var m = src.slice(i + 1).match(/^[a-zA-Z]+/);
                if (!m) {
                    var sym = src[i + 1] || '';
                    if (sym === ',' || sym === ';' || sym === ' ') out.push('<mspace width="0.18em"/>');
                    else out.push('<mo>' + escXml(sym) + '</mo>');
                    i += 2;
                    continue;
                }
                var cmd = m[0];
                i += 1 + cmd.length;
                if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
                    var g1 = readGroup(src, i); i = g1.next;
                    var g2 = readGroup(src, i); i = g2.next;
                    out.push('<mfrac><mrow>' + latexToMathMLInner(g1.content) + '</mrow><mrow>' + latexToMathMLInner(g2.content) + '</mrow></mfrac>');
                } else if (cmd === 'sqrt') {
                    var gs = readGroup(src, i); i = gs.next;
                    out.push('<msqrt><mrow>' + latexToMathMLInner(gs.content) + '</mrow></msqrt>');
                } else if (cmd === 'text' || cmd === 'mathrm' || cmd === 'operatorname') {
                    var gt = readGroup(src, i); i = gt.next;
                    out.push('<mtext>' + escXml(gt.content) + '</mtext>');
                } else if (cmd === 'left' || cmd === 'right') {
                    // skip sizing command, next token renders naturally
                } else if (GREEK[cmd]) {
                    var isOp = /[\u00B1\u2213\u00D7\u00B7\u00F7\u2264\u2265\u2260\u2248\u2261\u2192\u2190\u21D2\u222B\u2211\u220F\u2208\u2209\u2282\u222A\u2229]/.test(GREEK[cmd]);
                    out.push(isOp ? '<mo>' + GREEK[cmd] + '</mo>' : '<mi>' + GREEK[cmd] + '</mi>');
                } else {
                    out.push('<mi>' + escXml(cmd) + '</mi>');
                }
            } else if (ch === '^' || ch === '_') {
                var base = out.length ? out.pop() : '<mrow></mrow>';
                var isSup = (ch === '^');
                var g = readGroup(src, i + 1); i = g.next;
                var scriptML = '<mrow>' + latexToMathMLInner(g.content) + '</mrow>';
                // Check combined sub+sup
                if (!isSup && i < src.length && src[i] === '^') {
                    var gSup = readGroup(src, i + 1); i = gSup.next;
                    out.push('<msubsup>' + base + scriptML + '<mrow>' + latexToMathMLInner(gSup.content) + '</mrow></msubsup>');
                } else if (isSup && i < src.length && src[i] === '_') {
                    var gSub = readGroup(src, i + 1); i = gSub.next;
                    out.push('<msubsup>' + base + '<mrow>' + latexToMathMLInner(gSub.content) + '</mrow>' + scriptML + '</msubsup>');
                } else {
                    out.push(isSup ? '<msup>' + base + scriptML + '</msup>' : '<msub>' + base + scriptML + '</msub>');
                }
            } else if (ch === '{') {
                var gg = readGroup(src, i); i = gg.next;
                out.push('<mrow>' + latexToMathMLInner(gg.content) + '</mrow>');
            } else if (/[0-9]/.test(ch)) {
                var num = src.slice(i).match(/^[0-9]+(\.[0-9]+)?/)[0];
                out.push('<mn>' + num + '</mn>');
                i += num.length;
            } else if (/[a-zA-Z]/.test(ch)) {
                out.push('<mi>' + ch + '</mi>');
                i++;
            } else {
                var opCh = ch === '-' ? '\u2212' : ch;
                out.push('<mo>' + escXml(opCh) + '</mo>');
                i++;
            }
        }
        return out.join('');
    }

    function latexToMathML(tex, display) {
        return '<math class="v13-math" xmlns="http://www.w3.org/1998/Math/MathML"' +
            (display ? ' display="block"' : '') + '><mrow>' + latexToMathMLInner(tex) + '</mrow></math>';
    }

    window.v13RenderMath = function(rootEl) {
        var root = rootEl || document.body;
        if (!root) return;
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        var textNodes = [];
        var node;
        while ((node = walker.nextNode())) {
            var p = node.parentNode;
            if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.tagName === 'TEXTAREA' || p.closest('math')) continue;
            if (node.nodeValue && (node.nodeValue.indexOf('$') >= 0 || node.nodeValue.indexOf('\\(') >= 0)) {
                textNodes.push(node);
            }
        }
        textNodes.forEach(function(tn) {
            var s = tn.nodeValue;
            // Match $$...$$, $...$, or \(...\)
            var re = /\$\$([\s\S]+?)\$\$|\$([^\$\n]+?)\$|\\\(([\s\S]+?)\\\)/g;
            if (!re.test(s)) return;
            re.lastIndex = 0;
            var frag = document.createDocumentFragment();
            var last = 0, m;
            while ((m = re.exec(s)) !== null) {
                if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
                var isDisp = m[1] !== undefined;
                var tex = isDisp ? m[1] : (m[2] !== undefined ? m[2] : m[3]);
                var span = document.createElement('span');
                span.innerHTML = latexToMathML(tex, isDisp);
                while (span.firstChild) frag.appendChild(span.firstChild);
                last = re.lastIndex;
            }
            if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
            tn.parentNode.replaceChild(frag, tn);
        });
    };

    // ---------- B. 居中灯箱（滚轮缩放 + 鼠标拖拽 + 反色切换 + Esc 关闭） ----------
    var lb, lbImg, lbCap, lbZoomTxt;
    var scale = 1, tx = 0, ty = 0, dragging = false, sx = 0, sy = 0;

    function ensureLightbox() {
        if (lb) return;
        lb = document.createElement('div');
        lb.id = 'v13-lightbox';
        lb.innerHTML =
            '<div class="v13-lb-toolbar">' +
            '  <span id="v13-lb-zoom">100%</span>' +
            '  <button type="button" class="v13-lb-btn" data-lb="out">\uFF0D</button>' +
            '  <button type="button" class="v13-lb-btn" data-lb="in">\uFF0B</button>' +
            '  <button type="button" class="v13-lb-btn" data-lb="reset">1:1</button>' +
            '  <button type="button" class="v13-lb-btn" data-lb="invert">\u25D0 \u53CD\u8272</button>' +
            '  <button type="button" class="v13-lb-btn" data-lb="close">\u2715 \u5173\u95ED (Esc)</button>' +
            '</div>' +
            '<div class="v13-lb-stage"><img id="v13-lb-img" alt=""></div>' +
            '<div class="v13-lb-caption" id="v13-lb-cap"></div>';
        document.body.appendChild(lb);
        lbImg = document.getElementById('v13-lb-img');
        lbCap = document.getElementById('v13-lb-cap');
        lbZoomTxt = document.getElementById('v13-lb-zoom');
        var stage = lb.querySelector('.v13-lb-stage');

        function applyTransform() {
            lbImg.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
            lbZoomTxt.textContent = Math.round(scale * 100) + '%';
        }
        window._v13OpenLightbox = function(src, caption, inverted) {
            lbImg.src = src;
            lbCap.textContent = caption || '\u6EDA\u8F6E\u7F29\u653E \u00B7 \u6309\u4F4F\u62D6\u62FD \u00B7 Esc \u5173\u95ED';
            lbImg.classList.toggle('lb-inverted', !!inverted);
            scale = 1; tx = 0; ty = 0;
            applyTransform();
            lb.classList.add('open');
        };
        function closeLb() { lb.classList.remove('open'); }

        lb.addEventListener('click', function(e) {
            var btn = e.target.closest('[data-lb]');
            if (btn) {
                var act = btn.getAttribute('data-lb');
                if (act === 'in') scale = Math.min(4, scale + 0.25);
                else if (act === 'out') scale = Math.max(0.5, scale - 0.25);
                else if (act === 'reset') { scale = 1; tx = 0; ty = 0; }
                else if (act === 'invert') lbImg.classList.toggle('lb-inverted');
                else if (act === 'close') closeLb();
                applyTransform();
                return;
            }
            if (e.target === lb || e.target === stage) closeLb();
        });
        stage.addEventListener('wheel', function(e) {
            e.preventDefault();
            var delta = e.deltaY < 0 ? 0.16 : -0.16;
            scale = Math.max(0.5, Math.min(4, scale + delta));
            applyTransform();
        }, { passive: false });
        stage.addEventListener('mousedown', function(e) {
            dragging = true; sx = e.clientX - tx; sy = e.clientY - ty;
        });
        window.addEventListener('mousemove', function(e) {
            if (!dragging) return;
            tx = e.clientX - sx; ty = e.clientY - sy;
            applyTransform();
        });
        window.addEventListener('mouseup', function() { dragging = false; });
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && lb && lb.classList.contains('open')) {
                e.stopPropagation();
                closeLb();
            }
        }, true);
    }

    // ---------- C. 选项图卡渲染器（与 single/multi 洗牌完全兼容，绝不丢图） ----------
    window._v13RenderOptionImageRow = function(row, labelText, imgSrc, imgAlt) {
        row.dataset.optImgSrc = imgSrc || '';
        row.dataset.optImgAlt = imgAlt || '';
        row.innerHTML = '';
        var zBtn = document.createElement('button');
        zBtn.type = 'button';
        zBtn.className = 'v13-opt-zoom-btn';
        zBtn.textContent = '\uD83D\uDD0D';
        zBtn.title = '\u653E\u5927\u67E5\u770B\u6B64\u56FE';
        zBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            ensureLightbox();
            window._v13OpenLightbox(imgSrc, labelText, false);
        });
        var box = document.createElement('div');
        box.className = 'v13-opt-img-box';
        var im = document.createElement('img');
        im.src = imgSrc;
        im.alt = imgAlt || labelText;
        box.appendChild(im);
        var lbl = document.createElement('div');
        lbl.className = 'v13-opt-label';
        lbl.textContent = labelText;
        row.appendChild(zBtn);
        row.appendChild(box);
        row.appendChild(lbl);
        if (typeof window.v13RenderMath === 'function') window.v13RenderMath(lbl);
    };

    // ---------- D. 从 CHAPTER_DATA 自动扫描并挂载 table / images / optionImages ----------
    function collectMediaItems() {
        var out = [];
        function walk(nodes) {
            if (!Array.isArray(nodes)) return;
            nodes.forEach(function(n) {
                if (Array.isArray(n.items)) {
                    n.items.forEach(function(it) {
                        if (it && it.id && (it.table || it.images || it.image || it.optionImages)) out.push(it);
                    });
                }
                if (Array.isArray(n.children)) walk(n.children);
            });
        }
        if (typeof BANK_DATA !== 'undefined' && BANK_DATA && Array.isArray(BANK_DATA.tree)) walk(BANK_DATA.tree);
        else if (typeof CHAPTER_DATA !== 'undefined') walk(CHAPTER_DATA);
        return out;
    }

    function applyTableToBlock(blk, spec) {
        if (!blk || !spec || blk.dataset.v13TableBuilt) return;
        var blanks = Array.from(blk.querySelectorAll('.fill-blank, .part-tape'));
        if (!blanks.length) return;
        var wrap = document.createElement('div');
        wrap.className = 'v13-study-table-wrap';
        var tbl = document.createElement('table');
        tbl.className = 'v13-study-table';
        if (Array.isArray(spec.headers)) {
            var thead = document.createElement('thead');
            var htr = document.createElement('tr');
            spec.headers.forEach(function(h) {
                var th = document.createElement('th');
                th.textContent = String(h);
                htr.appendChild(th);
            });
            thead.appendChild(htr);
            tbl.appendChild(thead);
        }
        var tbody = document.createElement('tbody');
        (spec.rows || []).forEach(function(r) {
            var tr = document.createElement('tr');
            r.forEach(function(cell) {
                var td = document.createElement('td');
                if (typeof cell === 'number' && blanks[cell]) {
                    td.appendChild(blanks[cell]);
                } else {
                    td.textContent = String(cell);
                }
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        });
        tbl.appendChild(tbody);
        wrap.appendChild(tbl);

        var qLine = blk.querySelector('.fill-mode-inline, .q-title, .question-text') || blk;
        // Strip trailing blank spaces left behind after blanks moved into table
        if (qLine.parentNode) qLine.parentNode.insertBefore(wrap, qLine.nextSibling);
        else blk.appendChild(wrap);
        blk.dataset.v13TableBuilt = '1';
    }

    function applyImagesToBlock(blk, images) {
        if (!blk || !images || blk.querySelector('.v13-media-strip')) return;
        var list = Array.isArray(images) ? images : [images];
        if (!list.length) return;
        blk.classList.add('v13-has-media');
        var strip = document.createElement('div');
        strip.className = 'v13-media-strip';

        list.forEach(function(spec) {
            if (!spec || !spec.src) return;
            var card = document.createElement('div');
            card.className = 'v13-media-card';
            var img = document.createElement('img');
            img.src = spec.src;
            img.alt = spec.caption || '';
            if (spec.lineArt) img.classList.add('is-line-art');
            card.appendChild(img);

            var tools = document.createElement('div');
            tools.className = 'v13-media-tools';
            if (spec.lineArt) {
                var invBtn = document.createElement('button');
                invBtn.type = 'button';
                invBtn.className = 'v13-media-pill';
                invBtn.textContent = '\u25D0 \u53CD\u8272';
                invBtn.title = '\u5207\u6362\u7EBF\u7A3F\u53CD\u8272/\u539F\u8272';
                invBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    var isDark = document.documentElement.getAttribute('data-theme') === 'night-ink';
                    if (isDark) img.classList.toggle('force-raw');
                    else img.classList.toggle('force-invert');
                });
                tools.appendChild(invBtn);
            }
            var zoomPill = document.createElement('button');
            zoomPill.type = 'button';
            zoomPill.className = 'v13-media-pill';
            zoomPill.textContent = '\uD83D\uDD0D \u653E\u5927';
            tools.appendChild(zoomPill);
            card.appendChild(tools);

            card.addEventListener('click', function(e) {
                e.stopPropagation();
                ensureLightbox();
                var isDark = document.documentElement.getAttribute('data-theme') === 'night-ink';
                var inv = (isDark && spec.lineArt && !img.classList.contains('force-raw')) || img.classList.contains('force-invert');
                window._v13OpenLightbox(spec.src, spec.caption, inv);
            });

            strip.appendChild(card);
            if (spec.caption) {
                var cap = document.createElement('div');
                cap.className = 'v13-media-caption';
                cap.textContent = spec.caption;
                strip.appendChild(cap);
            }
        });

        var titleEl = blk.querySelector('.q-title');
        if (titleEl && titleEl.nextSibling) blk.insertBefore(strip, titleEl.nextSibling);
        else blk.insertBefore(strip, blk.firstChild);
    }

    function applyOptionImagesToBlock(blk, map) {
        if (!blk || !map) return;
        var list = blk.querySelector('.options-list');
        if (!list || list.classList.contains('v13-img-opt-grid')) return;
        list.classList.add('v13-img-opt-grid');
        list.querySelectorAll('.single-row, .multi-row').forEach(function(row) {
            var opt = row.getAttribute('data-option');
            var info = map[opt];
            if (!info || !info.src) return;
            var txt = row.textContent.trim();
            window._v13RenderOptionImageRow(row, txt, info.src, info.alt || txt);
        });
    }

    function bootMediaAndMath() {
        ensureLightbox();
        var items = collectMediaItems();
        items.forEach(function(it) {
            var blk = document.querySelector('.question-block[data-qid="' + it.id + '"], .tree-unit[data-qid="' + it.id + '"]');
            if (!blk) return;
            if (it.table) applyTableToBlock(blk, it.table);
            if (it.images || it.image) applyImagesToBlock(blk, it.images || it.image);
            if (it.optionImages) applyOptionImagesToBlock(blk, it.optionImages);
        });
        window.v13RenderMath(document.body);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function() { setTimeout(bootMediaAndMath, 60); });
    else setTimeout(bootMediaAndMath, 60);
})();
</script>
