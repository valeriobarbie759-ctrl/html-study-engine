<script>
// ==================== 多选题错项模式 ====================
var _multiWrongMode = 'all'; // 'all' | 'mistakes'

function setMultiWrongMode(enabled) {
    _multiWrongMode = enabled ? 'all' : 'mistakes';
    try { localStorage.setItem('multiWrongMode', _multiWrongMode); } catch(e) {}
}

function loadMultiWrongMode() {
    try {
        var saved = localStorage.getItem('multiWrongMode');
        if (saved === 'all' || saved === 'mistakes') _multiWrongMode = saved;
    } catch(e) {}
}
loadMultiWrongMode();

    // 注册自己到骨架
    if (typeof registerModule === "function") {
        registerModule("multi", function(items, id) { renderMulti(document.getElementById(id), items); });
        if (typeof registerModuleMode === "function") {
            registerModuleMode('multi', {
                label: '多选题错项',
                options: ['全部干扰', '仅手误'],
                get: function() { return _multiWrongMode === 'all'; },
                set: function(v) { setMultiWrongMode(v); }
            });
        }
    } else {
        // 无骨架：在容器上方渲染模式切换条
        renderMultiModeSwitch();
    }

function renderMultiModeSwitch() {
    var containers = document.querySelectorAll('[id$="-multi-container"]');
    containers.forEach(function(c) {
        if (c.querySelector('.multi-mode-switch')) return;
        var bar = document.createElement('div');
        bar.className = 'multi-mode-switch part-mode-switch';
        bar.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;font-size:0.78rem;align-items:center;';
        bar.innerHTML = '<span style="color:#8b7355;">错项模式：</span>' +
            '<button class="btn" style="padding:3px 8px;border:none;border-radius:10px;cursor:pointer;font-size:0.72rem;' + (_multiWrongMode === 'all' ? 'background:var(--btn-bg);color:var(--btn-text);' : 'background:#f5ede3;color:#5c4a3a;') + '" data-mmode="all">全部干扰</button>' +
            '<button class="btn" style="padding:3px 8px;border:none;border-radius:10px;cursor:pointer;font-size:0.72rem;' + (_multiWrongMode === 'mistakes' ? 'background:var(--btn-bg);color:var(--btn-text);' : 'background:#f5ede3;color:#5c4a3a;') + '" data-mmode="mistakes">仅手误</button>';
        c.parentNode.insertBefore(bar, c);
    });
}

registerClickAction('multiMode', '[data-mmode]', function(e, btn) {
    var mode = btn.getAttribute('data-mmode');
    if (mode === 'all' || mode === 'mistakes') {
        _multiWrongMode = mode;
        try { localStorage.setItem('multiWrongMode', mode); } catch(e) {}
        document.querySelectorAll('.multi-mode-switch, .single-mode-switch').forEach(function(bar) {
            bar.querySelectorAll('[data-mmode]').forEach(function(b) {
                var m = b.getAttribute('data-mmode');
                b.style.background = (m === mode ? 'var(--btn-bg)' : '#f5ede3');
                b.style.color = (m === mode ? 'var(--btn-text)' : '#5c4a3a');
            });
        });
    }
});

// ==================== 多选题模块 ====================

function renderMulti(container, multiArray) {
    container.innerHTML = '';
    multiArray.forEach(function(item, idx) {
        var block = document.createElement('div');
        block.className = 'question-block';
        block.setAttribute('data-qid', item.id);
        block.setAttribute('data-correct', item.correct.join(','));
        var qTitle = document.createElement('div');
        qTitle.className = 'q-title';
        var qNumSpan = document.createElement('span');
        qNumSpan.className = 'q-num';
        qNumSpan.textContent = (idx + 1) + '.';
        qTitle.appendChild(qNumSpan);
        qTitle.appendChild(document.createTextNode(' ' + item.question));
        block.appendChild(qTitle);
        var optionsDiv = document.createElement('div');
        optionsDiv.className = 'options-list';
        optionsDiv.id = 'multi-list-' + item.id;
        item.options.forEach(function(optText) {
            var optLetter = optText.charAt(0);
            var row = document.createElement('div');
            row.className = 'multi-row';
            row.setAttribute('data-option', optLetter);
            row.textContent = optText;
            optionsDiv.appendChild(row);
        });
        block.appendChild(optionsDiv);
        var feedback = document.createElement('div');
        feedback.className = 'choice-feedback part-feedback-badge';
        var submitBtn;
        if (typeof getPart === 'function') {
            submitBtn = getPart('submit-btn').render({label: '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848', onClick: function(){submitMulti(item.id);}});
            submitBtn.classList.add('btn-submit-multi');
        } else {
            submitBtn = document.createElement('button');
            submitBtn.className = 'btn-submit-multi';
            submitBtn.textContent = '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848';
        }
        submitBtn.setAttribute('data-action', 'submitMulti');
        submitBtn.setAttribute('data-qid', item.id);

        // 底部紧凑行：中间放主按钮（显示答案/提交核对/重置），右侧列固定放错项/解析
        var fbRow = null;
        if (typeof getPart === 'function') {
            var rp = getPart('feedback-row');
            if (rp) fbRow = rp.render({feedback: submitBtn, buttons: []});
        }
        if (fbRow) {
            fbRow.appendChild(feedback);
            block.appendChild(fbRow);
        } else {
            var row2 = document.createElement('div');
            row2.className = 'multi-submit-row';
            row2.appendChild(submitBtn);
            block.appendChild(row2);
            block.appendChild(feedback);
        }
        if (item.explain) {
            block.dataset.explain = item.explain;
        }
        container.appendChild(block);
    });
}

function showAnswer_multi(qid) {
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    var correctStr = block.getAttribute('data-correct');
    if (!correctStr) return;
    var correct = correctStr.split(',');
    block.classList.add('multi-locked');
    block.querySelectorAll('.multi-row').forEach(function(r) {
        r.classList.remove('selected');
        if (correct.includes(r.getAttribute('data-option'))) r.classList.add('correct-pick');
        else { r.classList.add('wrong-reveal'); r.classList; }
    });
    block.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong');
    var fb = block.querySelector('.choice-feedback');
    if (fb) { fb.textContent = '答案已显示（共' + correct.length + '个正确答案）'; fb.style.color = '#5b8c5a'; fb.className = 'choice-feedback show'; }
    updateMultiButtonState(qid);
}

function saveSnapshot_multi(qid) {
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return null;
    var snap = { locked: block.classList.contains('multi-locked'), rows: [] };
    block.querySelectorAll('.multi-row').forEach(function(r) {
        snap.rows.push({
            selected: r.classList.contains('selected'),
            correctPick: r.classList.contains('correct-pick'),
            wrongReveal: r.classList.contains('wrong-reveal'),
            correctReveal: r.classList.contains('correct-reveal'),
            tempHide: r.classList.contains('temp-hide'),
            display: r.style.display
        });
    });
    var fb = block.querySelector('.choice-feedback');
    if (fb && fb.classList.contains('show')) {
        snap.fbText = fb.textContent;
        snap.fbColor = fb.style.color || '#000';
    }
    return snap;
}

function restoreSnapshot_multi(qid, snap) {
    if (!snap) return;
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    block.classList.remove('multi-locked');
    block.querySelectorAll('.multi-row').forEach(function(r) {
        r.classList.remove('selected','correct-pick','wrong-reveal','correct-reveal','temp-hide');
        r.style.display = '';
    });
    var fb = block.querySelector('.choice-feedback');
    if (fb) { fb.className = 'choice-feedback'; fb.textContent = ''; }
    var submitBtn = block.querySelector('.btn-submit-multi');
    if (submitBtn) { submitBtn.textContent = '✓ 提交核对'; submitBtn.disabled = false; }
}

function updateMultiButtonState(qid) {
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    var btn = block.querySelector('.btn-submit-multi');
    if (!btn) return;
    if (block.classList.contains('multi-locked')) {
        btn.textContent = '\uD83D\uDD04 \u91CD\u7F6E';
        btn.classList.add('is-reset');
        return;
    }
    btn.classList.remove('is-reset');
    var hasSelection = block.querySelectorAll('.multi-row.selected').length > 0;
    btn.textContent = hasSelection ? '\u2713 \u63D0\u4EA4\u6838\u5BF9' : '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848';
}

function submitMulti(qid) {
    const block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    if (block.classList.contains('multi-locked')) {
        resetMulti(qid, false, false);
        return;
    }
    const btn = block.querySelector('.btn-submit-multi');
    const isShowAnswer = btn && btn.textContent.includes('\u663E\u793A\u7B54\u6848');
    const correctStr = block.getAttribute('data-correct');
    if (!correctStr) return;
    const correct = correctStr.split(',');
    const rows = block.querySelectorAll('.multi-row');
    block.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong');
    if (isShowAnswer) {
        block.classList.add('multi-locked');
        rows.forEach(function(r) {
            var opt = r.getAttribute('data-option');
            if (correct.includes(opt)) r.classList.add('correct-pick');
            else r.classList.add('wrong-reveal');
        });
        var fb = block.querySelector('.choice-feedback');
        if (fb) { fb.textContent = '\u7B54\u6848\u5DF2\u663E\u793A\uFF08\u5171' + correct.length + '\u4E2A\u6B63\u786E\u7B54\u6848\uFF09'; fb.style.color = '#5b8c5a'; fb.classList.add('show'); }
        showWrongOptions_multi(block, '.multi-row', 'wrong-reveal');
        showExplainMulti(block);
        updateMultiButtonState(qid);
        saveProgress();
        return;
    }
    let correctPicks = 0, wrongPicks = 0, missed = 0;
    var wrongPickedRows = [];
    rows.forEach(function(r) {
        const opt = r.getAttribute('data-option');
        const isSelected = r.classList.contains('selected');
        const isCorrect = correct.includes(opt);
        if (isSelected && isCorrect) { r.classList.add('correct-pick'); correctPicks++; }
        if (isCorrect && !isSelected) { r.classList.add('correct-reveal'); missed++; }
        if (!isCorrect && isSelected) {
            r.classList.add('wrong-flash');
            r.classList.add('wrong-picked');
            wrongPickedRows.push(r);
            wrongPicks++;
        }
        if (!isCorrect && !isSelected) { r.classList.add('wrong-reveal'); }
    });
    var fb = block.querySelector('.choice-feedback');
    var total = correct.length;
    if (missed === 0 && wrongPicks === 0) {
        block.classList.add('multi-result-correct');
        if (fb) { fb.textContent = '\u2713 \u5168\u90E8\u6B63\u786E\uFF08\u5171' + total + '\u4E2A\u6B63\u786E\u7B54\u6848\uFF09'; fb.style.color = '#5b8c5a'; }
        if (_multiWrongMode === 'all') {
            showWrongOptions_multi(block, '.multi-row', 'wrong-reveal');
        }
        showExplainMulti(block);
    } else {
        if (wrongPicks > 0) {
            block.classList.add('multi-result-wrong');
            if (fb) fb.style.color = '#c0392b';
        } else {
            block.classList.add('multi-result-missed');
            if (fb) fb.style.color = '#a67c1e';
        }
        if (fb) { fb.textContent = (wrongPicks > 0 ? '\u2717 ' : '\u25B3 ') + '\u9009\u5BF9' + correctPicks + '\u4E2A\uFF0C\u9009\u9519' + wrongPicks + '\u4E2A\uFF0C\u6F0F\u9009' + missed + '\u4E2A\uFF08\u5171' + total + '\u4E2A\u6B63\u786E\u7B54\u6848\uFF09'; }
        showWrongOptions_multi(block, '.multi-row', 'wrong-reveal');
        showExplainMulti(block);
    }
    if (fb) fb.classList.add('show');
    block.classList.add('multi-locked');
    updateMultiButtonState(qid);
    if (wrongPickedRows.length > 0) {
        setTimeout(function() {
            wrongPickedRows.forEach(function(r) {
                if (!block.classList.contains('multi-locked')) return;
                r.classList.remove('wrong-flash');
                r.classList.add('wrong-reveal');
            });
            saveProgress();
        }, 280);
    }
    saveProgress();
}

function resetMulti(qid, skipSave, skipShuffle) {
    const block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    block.classList.remove('multi-locked', 'multi-result-correct', 'multi-result-missed', 'multi-result-wrong');
    block.querySelectorAll('.multi-row').forEach(function(r) {
        r.classList.remove('selected','correct-pick','wrong-reveal','correct-reveal','wrong-flash','wrong-picked','temp-hide');
        r.style.display = '';
    });
    var fb = block.querySelector('.choice-feedback');
    if (fb) { fb.className = 'choice-feedback'; fb.textContent = ''; }
    block.querySelectorAll('.wrong-toggle-btn, .wrong-list, [data-action="explain"], .explain-text').forEach(function(el) {
        el.remove();
    });
    if (!skipShuffle) shuffleChoiceContents(block.querySelectorAll('.multi-row'), true, block);
    updateMultiButtonState(qid);
    if (!skipSave) saveProgress();
}

function showWrongOptions_multi(block, selector, wrongClass) {
        if (!wrongClass) wrongClass = 'wrong';
        var oldBtn = block.querySelector('.wrong-toggle-btn:not([data-action="explain"])');
        if (oldBtn) oldBtn.remove();
        var oldList = block.querySelector('.wrong-list');
        if (oldList) oldList.remove();
        var wrongSelector;
        if (_multiWrongMode === 'mistakes') {
            wrongSelector = selector + '.' + wrongClass + ', ' + selector + '.wrong-picked';
        } else {
            wrongSelector = selector + '.' + wrongClass + ', ' + selector + '.wrong-picked, ' + selector + '.temp-hide:not(.correct-reveal):not(.' + wrongClass + ')';
        }
        var wrongItems = Array.from(block.querySelectorAll(wrongSelector)).map(function(r) { return r.textContent; });
        if (wrongItems.length === 0) return;
        var btn = document.createElement('button');
        btn.className = 'wrong-toggle-btn show';
        btn.textContent = '📋 错项';
        // 创建错误列表（原地展开，铺满容器）
        var list = document.createElement('div');
        list.className = 'wrong-list';
        list.innerHTML = wrongItems.map(function(t) { return '✗ ' + t; }).join('<br>');
        list.addEventListener('click', function(e) {
            e.stopPropagation();
            this.classList.remove('show');
            var b = this.closest('.question-block').querySelector('.wrong-toggle-btn');
            if (b) b.classList.add('show');
            saveProgress();
        });
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            this.classList.remove('show');
            list.classList.add('show');
            saveProgress();
        });
        // 错项按钮放入右边按钮区（重置下方）
        var actions = block.querySelector('.part-feedback-actions');
        if (actions) {
            actions.appendChild(btn);
        } else {
            block.appendChild(btn);
        }
        // 错误列表插入在反馈行之后（原地展开）
        var fbRow = block.querySelector('.part-feedback-row');
        if (fbRow) {
            fbRow.parentNode.insertBefore(list, fbRow.nextSibling);
        } else {
            block.appendChild(list);
        }
}

// ==================== 独立的解析按钮 ====================
function showExplainMulti(block) {
    var explainText = block.dataset.explain;
    if (!explainText) return;
    if (block.querySelector('[data-action="explain"]')) return;
    var expCtrl = getPart('explain-toggle').render({
        html: explainText,
        label: '\uD83D\uDCA1 \u89E3\u6790',
        btnClass: 'wrong-toggle-btn',
        dataAction: 'explain',
        initialVisible: true
    });
    var expBtn = expCtrl.button;
    var expText = expCtrl.panel;
    var actions = block.querySelector('.part-feedback-actions');
    if (actions) actions.appendChild(expBtn);
    else block.appendChild(expBtn);
    var listRef = block.querySelector('.wrong-list');
    if (listRef) listRef.parentNode.insertBefore(expText, listRef.nextSibling);
    else block.querySelector('.part-feedback-row') ? block.querySelector('.part-feedback-row').parentNode.insertBefore(expText, block.querySelector('.part-feedback-row').nextSibling) : block.appendChild(expText);
}

function shuffleChoiceContents(rows, isMulti, block) {
        var letters = ['A','B','C','D','E','F','G','H','I','J'];
        var items = Array.from(rows);
        var payloads = items.map(function(r) { var lbl = r.querySelector('.v13-opt-label'); var t = (lbl ? lbl.textContent : r.textContent).replace(/^[A-Z]\.\s*/, ''); return { text: t, imgSrc: r.dataset.optImgSrc || '', imgAlt: r.dataset.optImgAlt || '' }; });
        var texts = payloads.map(function(p) { return p.text; });
        var correctContents = [];
        if (isMulti) {
            var correctStr = block.getAttribute('data-correct');
            if (correctStr) {
                var correctLetters = correctStr.split(',');
                correctLetters.forEach(function(l) {
                    var idx = letters.indexOf(l);
                    if (idx >= 0 && idx < texts.length) correctContents.push(texts[idx]);
                });
            }
        } else {
            items.forEach(function(r, idx) {
                if (r.hasAttribute('data-correct')) correctContents.push(texts[idx]);
            });
        }
        /* AFTER_IF_ELSE */
        // This shared global overrides the single module's shuffler after multi.js loads.
        // Always clear old correctness markers first, or single-choice resets accumulate data-correct.
        items.forEach(function(r) { r.removeAttribute('data-correct'); });
        if (isMulti) block.removeAttribute('data-correct');
        // 记录打乱前的字母→文本映射
        var oldLetterMap = {};
        items.forEach(function(r, idx) {
            oldLetterMap[letters[idx]] = texts[idx];
        });
        for (var i = texts.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = texts[i]; texts[i] = texts[j]; texts[j] = tmp; var tmpP = payloads[i]; payloads[i] = payloads[j]; payloads[j] = tmpP;
        }
        items.forEach(function(r, idx) {
            if (payloads[idx].imgSrc && typeof window._v13RenderOptionImageRow === 'function') { window._v13RenderOptionImageRow(r, letters[idx] + '. ' + payloads[idx].text, payloads[idx].imgSrc, payloads[idx].imgAlt); } else { r.textContent = letters[idx] + '. ' + texts[idx]; if (typeof window.v13RenderMath === 'function') window.v13RenderMath(r); }
        });
        // 记录打乱后的文本→新字母映射
        var newLetterMap = {};
        items.forEach(function(r, idx) {
            newLetterMap[texts[idx]] = letters[idx];
        });
        var letterMapping = {};
        for (var oldL in oldLetterMap) {
            var t = oldLetterMap[oldL];
            if (newLetterMap[t]) letterMapping[oldL] = newLetterMap[t];
        }
        if (isMulti) {
            var newCorrect = [];
            items.forEach(function(r, idx) {
                if (correctContents.indexOf(texts[idx]) >= 0) newCorrect.push(letters[idx]);
            });
            block.setAttribute('data-correct', newCorrect.join(','));
            // 同步更新解析文本
            var expTxt = block.querySelector('.explain-text');
            if (expTxt) {
                var oldHtml = expTxt.innerHTML;
                for (var ol in letterMapping) {
                    var nl = letterMapping[ol];
                    oldHtml = oldHtml.replace(new RegExp('选项' + ol + '(?=[\"\'）)、，\\s]|$)', 'g'), '选项' + nl);
                    oldHtml = oldHtml.replace(new RegExp('（' + ol + '）', 'g'), '（' + nl + '）');
                }
                expTxt.innerHTML = oldHtml;
                if (block.dataset.explain) block.dataset.explain = oldHtml;
            }
        } else {
            items.forEach(function(r, idx) {
                if (correctContents.indexOf(texts[idx]) >= 0) r.setAttribute('data-correct', 'true');
            });
        }
    }
        
// ==================== 多选题点击处理（模块自管）====================
registerClickAction('multiRow', '.multi-row', function(e, row) {
    var block = row.closest('.question-block');
    if (!block || block.classList.contains('multi-locked')) return;
    if (e.target.closest('.btn-submit-multi')) return;
    row.classList.toggle('selected');
    var qid = block.getAttribute('data-qid');
    if (qid && typeof updateMultiButtonState === 'function') updateMultiButtonState(qid);
    if (typeof saveProgress === 'function') saveProgress();
});

registerClickAction('submitMulti', '[data-action="submitMulti"]', function(e, btn) {
  e.stopPropagation(); var id = btn.getAttribute('data-qid') || (btn.closest('[data-qid]') || {}).getAttribute('data-qid');
  if (id && typeof submitMulti === 'function') submitMulti(id);
});
registerClickAction('resetMulti', '[data-action="resetMulti"]', function(e, btn) {
  e.stopPropagation(); var id = btn.getAttribute('data-qid') || (btn.closest('[data-qid]') || {}).getAttribute('data-qid');
  if (id && typeof resetMulti === 'function') resetMulti(id, false, false);
});
</script>
