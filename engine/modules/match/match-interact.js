<script>
// ==================== 配伍题交互逻辑 ====================

function showExplainMatch(block) {
    if (!block) return;
    var explainText = block.dataset.explain;
    if (!explainText) return;
    if (block.querySelector('[data-action="explain"]')) return;
    if (typeof getPart !== 'function' || !getPart('explain-toggle')) return;
    var expCtrl = getPart('explain-toggle').render({
        html: explainText,
        label: '\uD83D\uDCA1 \u89E3\u6790',
        btnClass: 'wrong-toggle-btn',
        dataAction: 'explain',
        initialVisible: true
    });
    var actions = block.querySelector('.part-feedback-actions');
    if (actions) actions.appendChild(expCtrl.button);
    else block.appendChild(expCtrl.button);
    var fbRow = block.querySelector('.part-feedback-row');
    if (fbRow && fbRow.parentNode) fbRow.parentNode.insertBefore(expCtrl.panel, fbRow.nextSibling);
    else block.appendChild(expCtrl.panel);
}

function clearExplainMatch(block) {
    if (!block) return;
    block.querySelectorAll('[data-action="explain"], .explain-box, .part-explain-panel').forEach(function(el) { el.remove(); });
}

function updateMatchBtn(qid) {
    var st = getMatchState(qid);
    var btn = document.querySelector('[data-action="submitMatch"][data-qid="' + qid + '"]');
    if (!btn) return;
    if (st.locked) {
        btn.textContent = '\uD83D\uDD04 \u91CD\u7F6E';
        btn.classList.add('is-reset');
        return;
    }
    btn.classList.remove('is-reset');
    btn.textContent = (st.pairs && Object.keys(st.pairs).length > 0)
        ? '\u2713 \u63D0\u4EA4\u6838\u5BF9'
        : '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848';
}

function handleLeftClick(qid, term) {
    var st = getMatchState(qid);
    if (st.locked || st.pairs[term]) return;
    st.selectedTerm = st.selectedTerm === term ? null : term;
    if (!tryMatchPair(qid)) renderMatch(qid);
    updateMatchBtn(qid);
    saveProgress();
}

function handleRightClick(qid, def) {
    var st = getMatchState(qid);
    if (st.locked || Object.values(st.pairs).includes(def)) return;
    st.selectedDef = st.selectedDef === def ? null : def;
    if (!tryMatchPair(qid)) renderMatch(qid);
    updateMatchBtn(qid);
    saveProgress();
}

function handlePairedClick(qid, term) {
    var st = getMatchState(qid);
    if (st.locked) return;
    delete st.pairs[term];
    st.selectedTerm = null;
    st.selectedDef = null;
    renderMatch(qid);
    updateMatchBtn(qid);
    saveProgress();
}

function tryMatchPair(qid) {
    var st = getMatchState(qid);
    if (st.selectedTerm && st.selectedDef) {
        if (!Object.values(st.pairs).includes(st.selectedDef) && !st.pairs[st.selectedTerm]) {
            st.pairs[st.selectedTerm] = st.selectedDef;
            st.selectedTerm = null;
            st.selectedDef = null;
            renderMatch(qid);
            return true;
        }
    }
    return false;
}

function showAnswer_match(qid) {
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    var data = getMatchData(qid);
    var st = getMatchState(qid);
    st.pairs = { ...data.answerMap };
    renderMatch(qid);
    var pairedArea = document.getElementById('paired-' + qid);
    if (pairedArea) {
        pairedArea.querySelectorAll('.paired-row').forEach(function(r) { r.classList.add('correct-pair'); });
    }
    var leftCol = document.getElementById('left-' + qid);
    var rightCol = document.getElementById('right-' + qid);
    if (leftCol) leftCol.innerHTML = '';
    if (rightCol) rightCol.innerHTML = '';
}

function fullShuffle(qid) {
    var st = getMatchState(qid);
    st.locked = false; st.selectedTerm = null; st.selectedDef = null; st.pairs = {};
    var lc = document.getElementById('left-' + qid);
    if (lc) { lc.classList.remove('temp-hide'); lc.style.display = ''; }
    var rc = document.getElementById('right-' + qid);
    if (rc) { rc.classList.remove('temp-hide'); rc.style.display = ''; }
    var fb = document.getElementById('fb-' + qid);
    if (fb) fb.textContent = '';
    var _mb = document.querySelector('[data-qid="' + qid + '"]');
    if (_mb) { _mb.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong'); clearExplainMatch(_mb); }
    updateMatchBtn(qid);
    document.getElementById('paired-' + qid).innerHTML = '';
    var data = getMatchData(qid);
    if (!data.terms.length) return;
    var terms = [...data.terms];
    var defs = [...data.defs];
    for (var i = terms.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var tmp = terms[i]; terms[i] = terms[j]; terms[j] = tmp; }
    for (var i2 = defs.length - 1; i2 > 0; i2--) { var j2 = Math.floor(Math.random() * (i2 + 1)); var tmp2 = defs[i2]; defs[i2] = defs[j2]; defs[j2] = tmp2; }
    var leftCol = document.getElementById('left-' + qid);
    leftCol.innerHTML = '';
    terms.forEach(function(t, i) {
        var slot = document.createElement('div');
        slot.className = 'left-slot';
        slot.dataset.termText = t;
        slot.dataset.letter = MATCH_LETTERS[i];
        slot.innerHTML = '<span class="term-text">' + t + '</span>';
        slot.addEventListener('click', function() { handleLeftClick(qid, t); });
        leftCol.appendChild(slot);
    });
    var rightCol = document.getElementById('right-' + qid);
    rightCol.innerHTML = '';
    defs.forEach(function(d, i) {
        var item = document.createElement('div');
        item.className = 'right-item';
        item.dataset.defText = d;
        item.dataset.num = MATCH_NUMS[i];
        item.textContent = d;
        item.addEventListener('click', function() { handleRightClick(qid, d); });
        rightCol.appendChild(item);
    });
    renderMatch(qid);
    saveProgress();
    // 重置后重新统一高度
    var matchBlock = document.querySelector('[data-qid="' + qid + '"]');
    if (matchBlock) {
        delete matchBlock.dataset.heightsInited;
        if (typeof normalizeMatchWidths === 'function') normalizeMatchWidths(qid);
    }
}

window.submitMatch = function(qid) {
    var st = getMatchState(qid);
    if (st.locked) {
        fullShuffle(qid);
        return;
    }
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    var answerMap = JSON.parse(block.dataset.answer);
    var total = Object.keys(answerMap).length;
    var fb = document.getElementById('fb-' + qid);
    var cnt = Object.keys(st.pairs).length;
    if (cnt === 0) {
        st.locked = true;
        st.pairs = { ...answerMap };
        renderMatch(qid);
        document.getElementById('paired-' + qid).querySelectorAll('.paired-row').forEach(function(r) { r.classList.add('correct-pair'); });
        block.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong');
        if (fb) fb.textContent = '';
        showExplainMatch(block);
        updateMatchBtn(qid);
        saveProgress();
        return;
    }
    if (cnt !== total) {
        if (fb) { fb.textContent = '\u2717 \u8BF7\u914D\u5B8C\u6240\u6709\u9009\u9879\u540E\u518D\u63D0\u4EA4'; fb.style.color = '#c0392b'; }
        saveProgress();
        return;
    }
    st.locked = true;
    var correctCnt = 0;
    document.getElementById('paired-' + qid).querySelectorAll('.paired-row').forEach(function(row) {
        var term = row.dataset.termText;
        var isCorrect = st.pairs[term] === answerMap[term];
        row.classList.add(isCorrect ? 'correct-pair' : 'wrong-pair');
        if (isCorrect) {
            correctCnt++;
        } else {
            row.querySelector('.def-text').textContent = answerMap[term];
        }
    });
    block.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong');
    if (correctCnt === total) block.classList.add('multi-result-correct');
    else if (correctCnt > 0) block.classList.add('multi-result-missed');
    else block.classList.add('multi-result-wrong');
    if (fb) fb.textContent = '';
    showExplainMatch(block);
    updateMatchBtn(qid);
    saveProgress();
};

// 配伍题按钮事件处理（模块自管）
registerClickAction('submitMatch', '[data-action="submitMatch"]', function(e, btn) {
  e.stopPropagation(); var qid = btn.getAttribute('data-qid');
  if (typeof submitMatch === 'function') submitMatch(qid);
});
registerClickAction('fullShuffle', '[data-action="fullShuffle"]', function(e, btn) {
  e.stopPropagation(); var qid = btn.getAttribute('data-qid');
  if (typeof fullShuffle === 'function') fullShuffle(qid);
});

// 视口变化时重置高度（手机→电脑切换后重新计算）
window.addEventListener('resize', function() {
    document.querySelectorAll('[data-qid]').forEach(function(block) {
        var qid = block.getAttribute('data-qid');
        if (qid) {
            delete block.dataset.heightsInited;
            setTimeout(function() { normalizeMatchWidths(qid); }, 100);
        }
    });
});
</script>
