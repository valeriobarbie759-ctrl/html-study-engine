<script>
var _fillSheetMode = false;
var _fillDataCache = [];

function setFillSheetMode(enabled) {
    _fillSheetMode = enabled;
    try { localStorage.setItem('fillSheetMode', enabled ? 'true' : 'false'); } catch(e) {}
    document.body.classList.toggle('_fill_sheet', enabled);
}

function loadFillSheetMode() {
    try {
        var saved = localStorage.getItem('fillSheetMode');
        _fillSheetMode = (saved === 'true');
    } catch(e) {}
}

// 注册自己到骨架
if (typeof registerModule === "function") {
    registerModule("fill", function(items, id) { renderFillFromBank(items, id); });
    if (typeof registerModuleMode === "function") {
        registerModuleMode('fill', {
            label: '填空题',
            options: ['句中', '答题纸'],
            get: function() { return typeof _fillSheetMode !== 'undefined' ? !_fillSheetMode : true; },
            set: function(v) { if (typeof setFillSheetMode === 'function') setFillSheetMode(!v); }
        });
    }
} else {
    // 无骨架：在容器上方渲染模式切换条
    renderFillModeSwitch();
}

function renderFillModeSwitch() {
    var containers = document.querySelectorAll('[id$="-fill-container"]');
    containers.forEach(function(c) {
        if (c.querySelector('.fill-mode-switch')) return;
        loadFillSheetMode();
        var bar = document.createElement('div');
        bar.className = 'fill-mode-switch part-mode-switch';
        bar.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;font-size:0.78rem;align-items:center;';
        bar.innerHTML = '<span style="color:var(--text-muted);">填空模式：</span>' +
            '<button class="btn" style="padding:3px 8px;border:none;border-radius:10px;cursor:pointer;font-size:0.72rem;' + (!_fillSheetMode ? 'background:var(--btn-bg);color:var(--btn-text);' : 'background:#f5ede3;color:#5c4a3a;') + '" data-fmode="inline">句中</button>' +
            '<button class="btn" style="padding:3px 8px;border:none;border-radius:10px;cursor:pointer;font-size:0.72rem;' + (_fillSheetMode ? 'background:var(--btn-bg);color:var(--btn-text);' : 'background:#f5ede3;color:#5c4a3a;') + '" data-fmode="sheet">答题纸</button>';
        c.parentNode.insertBefore(bar, c);
    });
}

registerClickAction('fillMode', '[data-fmode]', function(e, btn) {
    var mode = btn.getAttribute('data-fmode');
    if (mode === 'inline' || mode === 'sheet') {
        setFillSheetMode(mode === 'sheet');
        document.querySelectorAll('.fill-mode-switch').forEach(function(bar) {
            bar.querySelectorAll('[data-fmode]').forEach(function(b) {
                var m = b.getAttribute('data-fmode');
                b.style.background = (m === mode ? 'var(--btn-bg)' : '#f5ede3');
                b.style.color = (m === mode ? 'var(--btn-text)' : '#5c4a3a');
            });
        });
    }
});

function renderFillFromBank(data, containerId) {
    var container = document.getElementById(containerId);
    if (!container) return;
    // 缓存数据供独立模式重渲染使用
    _fillDataCache = data;
    container.innerHTML = '';
    loadFillSheetMode();

    data.forEach(function(item, idx) {
        var block = document.createElement('div');
        block.className = 'question-block';
        if (item.id) { block.setAttribute('data-qid', item.id); if (!block.id) block.id = item.id; }

        // 句中胶带模式（始终渲染）
        var inlineDiv = document.createElement('div');
        inlineDiv.className = 'fill-mode-inline';
        var qText = '<span class="q-num">' + (idx + 1) + '.</span> ';
        var parts = item.question.split(/_+/);
        var usePart = typeof getPart === 'function';
        parts.forEach(function(part, pi) {
            if (part) qText += part;
            if (pi < item.answers.length) {
                if (usePart) {
                    qText += '<span class="fill-blank">' + item.answers[pi] + '</span>';
                } else {
                    qText += '<span class="fill-blank"><span class="answer-text">' + item.answers[pi] + '</span><span class="tape-cover"></span></span>';
                }
            }
        });
        var title = document.createElement('div');
        title.className = 'q-title';
        title.innerHTML = qText;
        inlineDiv.appendChild(title);
        if (usePart) {
            title.querySelectorAll('.fill-blank').forEach(function(blank, ai) {
                var tape = getPart('tape').render({text: item.answers[ai], inline: true});
                blank.parentNode.replaceChild(tape, blank);
            });
        }
        block.appendChild(inlineDiv);

        // 答题纸模式（始终渲染，CSS控制显隐）
        var sheetDiv = document.createElement('div');
        sheetDiv.className = 'fill-mode-sheet';
        var row = document.createElement('div');
        row.className = 'fill-sheet-row';
        var left = document.createElement('div');
        left.className = 'fill-sheet-question';
        var sText = '<div class="q-title"><span class="q-num">' + (idx + 1) + '.</span> ';
        var sparts = item.question.split(/_+/);
        var bi = 0;
        sparts.forEach(function(part, pi) {
            if (part) sText += part;
            if (pi < item.answers.length) {
                sText += '<span class="fill-underline-wrap"><span class="fill-sheet-num">' + (bi + 1) + '.</span><span class="fill-underline"></span></span>';
                bi++;
            }
        });
        sText += '</div>';
        left.innerHTML = sText;
        row.appendChild(left);
        var right = document.createElement('div');
        right.className = 'fill-sheet-answers';
        item.answers.forEach(function(ans, ai) {
            var arow = document.createElement('div');
            arow.className = 'fill-sheet-a-row';
            arow.innerHTML = '<span class="fill-sheet-num">' + (ai + 1) + '.</span><span class="fill-sheet-a-wrap" data-ai="' + ai + '"><span class="answer-text">' + ans + '</span><span class="tape-cover"></span></span>';
            right.appendChild(arow);
        });
        setTimeout(function() {
            var wraps = right.querySelectorAll('.fill-sheet-a-wrap');
            var maxW = 0;
            wraps.forEach(function(w) { var at = w.querySelector('.answer-text'); if (at) maxW = Math.max(maxW, at.offsetWidth); });
            wraps.forEach(function(w) { w.style.minWidth = (maxW + 12) + 'px'; });
        }, 0);
        row.appendChild(right);
        sheetDiv.appendChild(row);
        block.appendChild(sheetDiv);

        if (item.explain && usePart) {
            var expCtrl = getPart('explain-toggle').render({
                html: item.explain,
                label: '\uD83D\uDCA1 \u89E3\u6790',
                btnClass: 'part-info-btn',
                initialVisible: true
            });
            block.appendChild(expCtrl.button);
            block.appendChild(expCtrl.panel);
        }

        container.appendChild(block);
    });
}

function showAnswer_fill(blockIdx, tapeIdx) {
    var allBlocks = document.querySelectorAll('.question-block');
    var block = allBlocks[blockIdx];
    if (!block) return;
    var tapes = block.querySelectorAll('.tape-cover');
    var tape = tapes[tapeIdx];
    if (!tape) return;
    tape.classList.add('revealed');
    tape.classList.remove('restoring');
}

function saveSnapshot_fill(blockIdx, tapeIdx) {
    var allBlocks = document.querySelectorAll('.question-block');
    var block = allBlocks[blockIdx];
    if (!block) return null;
    var tapes = block.querySelectorAll('.tape-cover');
    var tape = tapes[tapeIdx];
    if (!tape) return null;
    return { revealed: tape.classList.contains('revealed') };
}

function restoreSnapshot_fill(blockIdx, tapeIdx, snap) {
    if (!snap) return;
    var allBlocks = document.querySelectorAll('.question-block');
    var block = allBlocks[blockIdx];
    if (!block) return;
    var tapes = block.querySelectorAll('.tape-cover');
    var tape = tapes[tapeIdx];
    if (!tape) return;
    if (snap.revealed) { tape.classList.add('revealed'); tape.classList.remove('restoring'); }
    else { tape.classList.remove('revealed','restoring'); }
}

function toggleTape(tape) {
    if (tape.classList.contains('revealed')) {
        tape.classList.remove('revealed');
        tape.classList.add('restoring');
        const block = tape.closest('.question-block');
        if (block && block.hasAttribute('data-answer')) {
            const eb = block.querySelector('.explain-btn');
            const et = block.querySelector('.explain-text');
            if (eb) eb.classList.remove('show');
            if (et) et.classList.remove('show');
        }
        setTimeout(function() { tape.classList.remove('restoring'); }, 420);
    } else {
        tape.classList.add('revealed');
        tape.classList.remove('restoring');
        var at = tape.parentElement.querySelector('.answer-text');
        if (at) {
            at.classList.remove('revealed-highlight');
            void at.offsetWidth;
            at.classList.add('revealed-highlight');
        }
        var block = tape.closest('.question-block');
        if (block && block.hasAttribute('data-answer')) {
            var eb = block.querySelector('.explain-btn');
            if (eb) eb.classList.add('show');
        }
    }
    if (typeof updateStats === "function") updateStats();
    saveProgress();
}
</script>
