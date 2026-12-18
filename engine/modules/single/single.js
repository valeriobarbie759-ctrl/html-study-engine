<script>
// ==================== 单选题错项模式 ====================
var _singleWrongMode = 'all'; // 'all' | 'mistakes'

function setSingleWrongMode(enabled) {
    _singleWrongMode = enabled ? 'all' : 'mistakes';
    try { localStorage.setItem('singleWrongMode', _singleWrongMode); } catch(e) {}
}

function loadSingleWrongMode() {
    try {
        var saved = localStorage.getItem('singleWrongMode');
        if (saved === 'all' || saved === 'mistakes') _singleWrongMode = saved;
    } catch(e) {}
}
loadSingleWrongMode();

    // 注册自己到骨架
    if (typeof registerModule === "function") {
        registerModule("single", function(items, id) { renderSingle(document.getElementById(id), items); });
        if (typeof registerModuleMode === "function") {
            registerModuleMode('single', {
                label: '单选题错项',
                options: ['全部干扰', '仅手误'],
                get: function() { return _singleWrongMode === 'all'; },
                set: function(v) { setSingleWrongMode(v); }
            });
        }
    } else {
        // 无骨架:在容器上方渲染模式切换条
        renderSingleModeSwitch();
    }

function renderSingleModeSwitch() {
    var containers = document.querySelectorAll('[id$="-single-container"]');
    containers.forEach(function(c) {
        if (c.querySelector('.single-mode-switch')) return;
        var bar = document.createElement('div');
        bar.className = 'single-mode-switch part-mode-switch';
        bar.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;font-size:0.78rem;align-items:center;';
        bar.innerHTML = '<span style="color:#8b7355;">错项模式:</span>' +
            '<button class="btn" style="padding:3px 8px;border:none;border-radius:10px;cursor:pointer;font-size:0.72rem;' + (_singleWrongMode === 'all' ? 'background:var(--btn-bg);color:var(--btn-text);' : 'background:#f5ede3;color:#5c4a3a;') + '" data-smode="all">全部干扰</button>' +
            '<button class="btn" style="padding:3px 8px;border:none;border-radius:10px;cursor:pointer;font-size:0.72rem;' + (_singleWrongMode === 'mistakes' ? 'background:var(--btn-bg);color:var(--btn-text);' : 'background:#f5ede3;color:#5c4a3a;') + '" data-smode="mistakes">仅手误</button>';
        c.parentNode.insertBefore(bar, c);
    });
}

registerClickAction('singleMode', '[data-smode]', function(e, btn) {
    var mode = btn.getAttribute('data-smode');
    if (mode === 'all' || mode === 'mistakes') {
        _singleWrongMode = mode;
        try { localStorage.setItem('singleWrongMode', mode); } catch(e) {}
        document.querySelectorAll('.single-mode-switch').forEach(function(bar) {
            bar.querySelectorAll('[data-smode]').forEach(function(b) {
                var m = b.getAttribute('data-smode');
                b.style.background = (m === mode ? 'var(--btn-bg)' : '#f5ede3');
                b.style.color = (m === mode ? 'var(--btn-text)' : '#5c4a3a');
            });
        });
    }
});

// ==================== 单选题模块 ====================

function renderSingle(container, singleArray) {
    container.innerHTML = '';
    singleArray.forEach(function(item, idx) {
        var block = document.createElement('div');
        block.className = 'question-block';
        block.setAttribute('data-qid', item.id);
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
        optionsDiv.id = 'single-list-' + item.id;
        item.options.forEach(function(optText) {
            var optionLetter = optText.charAt(0);
            var row = document.createElement('div');
            row.className = 'single-row';
            row.setAttribute('data-option', optionLetter);
            if (item.correct === optionLetter) {
                row.setAttribute('data-correct', 'true');
            }
            row.textContent = optText;
            optionsDiv.appendChild(row);
        });
        block.appendChild(optionsDiv);
        var feedback = document.createElement('div');
        feedback.className = 'choice-feedback part-feedback-badge';
        var resetBtn;
        if (typeof getPart === 'function') {
            resetBtn = getPart('reset-btn').render({label: '\uD83D\uDD04 \u91CD\u7F6E', className: 'btn-reset-q', onClick: function() { resetSingle(item.id); }});
            resetBtn.setAttribute('data-action', 'resetSingle');
        } else {
            resetBtn = document.createElement('button');
            resetBtn.className = 'btn-reset-q';
            resetBtn.textContent = '\uD83D\uDD04 \u91CD\u7F6E';
            resetBtn.setAttribute('data-action', 'resetSingle');
        }
        // 用 feedback-row 零件
        var fbRow = null;
        if (typeof getPart === 'function') {
            var rp = getPart('feedback-row');
            if (rp) fbRow = rp.render({feedback: feedback, buttons: [resetBtn]});
        }
        if (fbRow) {
            block.appendChild(fbRow);
        } else {
            block.appendChild(feedback);
            block.appendChild(resetBtn);
        }
        // 存储解析文本
        if (item.explain) {
            block.dataset.explain = item.explain;
        }
        container.appendChild(block);
    });
}

function showAnswer_single(qid) {
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    block.querySelectorAll('.single-row').forEach(function(r) {
        r.classList.remove('wrong','wrong-flash');
        if (r.hasAttribute('data-correct')) r.classList.add('correct');
        else r.classList.add('temp-hide');
    });
    block.classList.add('single-locked');
    var fb = block.querySelector('.choice-feedback');
    if (fb) { fb.textContent = '✓ 正确答案'; fb.style.color = '#5b8c5a'; fb.className = 'choice-feedback show'; }
}

function saveSnapshot_single(qid) {
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return null;
    var snap = { locked: block.classList.contains('single-locked'), rows: {} };
    block.querySelectorAll('.single-row').forEach(function(r) {
        var opt = r.getAttribute('data-option');
        snap.rows[opt] = {
            wrong: r.classList.contains('wrong'),
            correct: r.classList.contains('correct'),
            flash: r.classList.contains('wrong-flash'),
            tempHide: r.classList.contains('temp-hide'),
            display: r.style.display
        };
    });
    var fb = block.querySelector('.choice-feedback');
    if (fb && fb.classList.contains('show')) {
        snap.fbText = fb.textContent;
        snap.fbColor = fb.style.color || '#000';
    }
    return snap;
}

function restoreSnapshot_single(qid, snap) {
    if (!snap) return;
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    block.classList.remove('single-locked');
    block.querySelectorAll('.single-row').forEach(function(r) {
        r.classList.remove('correct','wrong','wrong-flash','temp-hide','attempted');
        r.style.display = '';
    });
    var fb = block.querySelector('.choice-feedback');
    if (fb) { fb.className = 'choice-feedback'; fb.textContent = ''; }
    var errBtn = block.querySelector('.wrong-toggle-btn');
    if (errBtn) errBtn.remove();
    var errList = block.querySelector('.wrong-list');
    if (errList) errList.remove();
}

function resetSingle(qid, skipSave, skipShuffle) {
    const block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    block.classList.remove('single-locked');
    block.querySelectorAll('.single-row').forEach(function(r) { r.classList.remove('correct','wrong','wrong-flash','temp-hide','attempted'); r.style.display = ''; });
    var fb = block.querySelector('.choice-feedback');
    if (fb) { fb.className = 'choice-feedback'; fb.textContent = ''; }
    // 动态节点可能因旧版全局重置缺陷发生重复；题内重置必须全部清除。
    block.querySelectorAll('.wrong-toggle-btn, .wrong-list, [data-action="explain"], .explain-text').forEach(function(el) {
        el.remove();
    });
    if (!skipShuffle) shuffleChoiceContents(block.querySelectorAll('.single-row'), false, block);
    if (!skipSave) saveProgress();
}


function showWrongOptions_single(block, selector, wrongClass) {
    if (!wrongClass) wrongClass = 'wrong';
    var oldBtn = block.querySelector('.wrong-toggle-btn');
    if (oldBtn) oldBtn.remove();
    var oldList = block.querySelector('.wrong-list');
    if (oldList) oldList.remove();
    var wrongSelector = (_singleWrongMode === 'mistakes') ? (selector + ':not([data-correct]).attempted') : (selector + ':not([data-correct])');
    var wrongItems = Array.from(block.querySelectorAll(wrongSelector)).map(function(r) { return r.textContent; });
    if (wrongItems.length === 0) return;
    var btn = document.createElement('button');
    btn.className = 'wrong-toggle-btn show';
    btn.textContent = '📋 错项';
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
    // 错项按钮放入右边按钮区(重置下方)
    var actions = block.querySelector('.part-feedback-actions');
    if (actions) {
        actions.appendChild(btn);
    } else {
        block.appendChild(btn);
    }
    // 错误列表插入在反馈行之后(原地展开)
    var fbRow = block.querySelector('.part-feedback-row');
    if (fbRow) {
        fbRow.parentNode.insertBefore(list, fbRow.nextSibling);
    } else {
        block.appendChild(list);
    }

    // 解析按钮(从 BANK_DATA 查找解析文本)
    var explainText = block.dataset.explain;
    if (!explainText) {
        var blockId = block.getAttribute('data-qid');
        if (blockId && typeof BANK_DATA !== 'undefined') {
            // 从 tree 中查找
            function findExplain(nodes) {
                for (var ni = 0; ni < nodes.length; ni++) {
                    var n = nodes[ni];
                    if (n.items) {
                        for (var ii = 0; ii < n.items.length; ii++) {
                            if (n.items[ii].id === blockId && n.items[ii].explain) {
                                return n.items[ii].explain;
                            }
                        }
                    }
                    if (n.children) {
                        var r = findExplain(n.children);
                        if (r) return r;
                    }
                }
                return null;
            }
            explainText = findExplain(BANK_DATA.tree);
        }
    }
    if (explainText) {
        var oldExpBtn = block.querySelector('.explain-btn');
        if (oldExpBtn) oldExpBtn.remove();
        var oldExpText = block.querySelector('.explain-text');
        if (oldExpText) oldExpText.remove();

        var expCtrl = getPart('explain-toggle').render({
            html: explainText,
            label: '\uD83D\uDCA1 \u89E3\u6790',
            btnClass: 'wrong-toggle-btn',
            dataAction: 'explain',
            initialVisible: true
        });
        var expBtn = expCtrl.button;
        var expText = expCtrl.panel;
        // 解析按钮放入右边按钮区(错项下方)
        var actions2 = block.querySelector('.part-feedback-actions');
        if (actions2) {
            actions2.appendChild(expBtn);
        } else {
            block.appendChild(expBtn);
        }
        // 解析文本放在错项列表之后
        var listRef = block.querySelector('.wrong-list');
        if (listRef) {
            listRef.parentNode.insertBefore(expText, listRef.nextSibling);
        } else {
            var fbRow2 = block.querySelector('.part-feedback-row');
            if (fbRow2) fbRow2.parentNode.insertBefore(expText, fbRow2.nextSibling);
            else block.appendChild(expText);
        }
    }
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
    // 记录打乱前的字母→文本映射
    var oldLetterMap = {};
    items.forEach(function(r, idx) {
        oldLetterMap[letters[idx]] = texts[idx];
    });
    var _origOrder = texts.slice();
    for (var i = texts.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = texts[i]; texts[i] = texts[j]; texts[j] = tmp; var tmpP = payloads[i]; payloads[i] = payloads[j]; payloads[j] = tmpP;
    }
    if (texts.length > 1 && texts.every(function(t, idx) { return t === _origOrder[idx]; })) {
        texts.push(texts.shift());
    }
    // 先清除所有旧 data-correct
    items.forEach(function(r) { r.removeAttribute('data-correct'); });
    if (isMulti) block.removeAttribute('data-correct');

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
                oldHtml = oldHtml.replace(new RegExp('选项' + ol + '(?=[\"\'))、,\\s]|$)', 'g'), '选项' + nl);
                oldHtml = oldHtml.replace(new RegExp('(' + ol + ')', 'g'), '(' + nl + ')');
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

// ==================== 单选题点击处理 ====================
registerClickAction('resetSingle', '[data-action="resetSingle"]', function(e, resetBtn) {
    e.stopPropagation();
    var qid = resetBtn.closest('.question-block').getAttribute('data-qid');
    if (qid && typeof resetSingle === 'function') resetSingle(qid, false, false);
});
registerClickAction('singleRow', '.single-row', function(e, row) {
    var block = row.closest('.question-block');
    if (!block || block.classList.contains('single-locked')) return;
    var isCorrect = row.hasAttribute('data-correct');
    var rows = block.querySelectorAll('.single-row');
    var fb = block.querySelector('.choice-feedback');
    if (isCorrect) {
        row.classList.add('correct');
        rows.forEach(function(r) { if (r !== row) r.classList.add('wrong'); });
        block.classList.add('single-locked');
        if (fb) { fb.textContent = '\u2713 \u5BF9\u4E86\uFF01'; fb.className = 'choice-feedback show'; fb.style.color = '#5b8c5a'; }
        if (typeof showWrongOptions_single === 'function') {
            if (_singleWrongMode === 'mistakes') {
                if (block.querySelectorAll('.single-row.attempted').length > 0) {
                    showWrongOptions_single(block, '.single-row');
                }
            } else {
                showWrongOptions_single(block, '.single-row');
            }
        }
    } else {
        if (row.classList.contains('wrong-flash') || row.classList.contains('wrong')) return;
        row.classList.add('wrong-flash');
        row.classList.add('attempted');
        var remNow = Array.from(rows).filter(function(r) {
            return !r.classList.contains('wrong') && !r.classList.contains('wrong-flash');
        });
        if (fb && remNow.length > 1) {
            fb.textContent = '\u2717 \u4E0D\u5BF9\uFF0C\u8FD8\u5269 ' + remNow.length + ' \u4E2A\u9009\u9879';
            fb.className = 'choice-feedback show';
            fb.style.color = '#c0392b';
        }
        setTimeout(function() {
            if (!row.classList.contains('wrong-flash')) return;
            row.classList.remove('wrong-flash');
            row.classList.add('wrong');
            var rem = Array.from(rows).filter(function(r) {
                return !r.classList.contains('wrong') && !r.classList.contains('wrong-flash');
            });
            if (rem.length === 1 && !block.classList.contains('single-locked')) {
                rem[0].classList.add('correct');
                block.classList.add('single-locked');
                if (fb) { fb.textContent = '\u53EA\u5269\u5B83\u4E86\uFF0C\u5C31\u662F\u7B54\u6848\u3002'; fb.className = 'choice-feedback show'; fb.style.color = '#5b8c5a'; }
                if (typeof showWrongOptions_single === 'function') {
                    if (_singleWrongMode === 'mistakes') {
                        if (block.querySelectorAll('.single-row.attempted').length > 0) {
                            showWrongOptions_single(block, '.single-row');
                        }
                    } else {
                        showWrongOptions_single(block, '.single-row');
                    }
                }
            }
            if (typeof saveProgress === 'function') saveProgress();
            if (typeof updateStats === 'function') updateStats();
        }, 270);
    }
    if (typeof saveProgress === 'function') saveProgress();
});
</script>
