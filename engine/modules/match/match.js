<script>

    // 注册自己到骨架
    if (typeof registerModule === "function") {
        registerModule("match", function(items, id) { renderMatchContainer(id, items); });
    }
// ==================== 配伍题模块 ====================
var matchData = {};
var matchState = {};
var MATCH_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
var MATCH_NUMS = ['\u2460','\u2461','\u2462','\u2463','\u2464','\u2465','\u2466','\u2467','\u2468','\u2469'];

function renderMatchContainer(containerId, items) {
    var container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    items.forEach(function(item, idx) {
        var raw = item.pairs || item.answerMap || {};
        var answerMap = Array.isArray(raw)
            ? raw.reduce(function(m, p) { m[p.left] = p.right; return m; }, {})
            : raw;
        var card = document.createElement('div');
        card.className = 'question-block question-card';
        card.setAttribute('data-qid', item.id);
        card.setAttribute('data-qtype', 'match');
        card.setAttribute('data-answer', JSON.stringify(answerMap));
        var title = document.createElement('div');
        title.className = 'q-title';
        title.innerHTML = '<span class="mastered-checkbox" title="标记已掌握"></span><span class="stem-text"><span class="q-num">' + (idx + 1) + '.</span> ' + item.question + '</span>';
        card.appendChild(title);
        var wrapper = document.createElement('div');
        wrapper.className = 'match-wrapper';
        wrapper.id = 'wrap-' + item.id;
        var paired = document.createElement('div');
        paired.className = 'paired-area';
        paired.id = 'paired-' + item.id;
        wrapper.appendChild(paired);
        var unpaired = document.createElement('div');
        unpaired.className = 'unpaired-area';
        unpaired.id = 'unpaired-' + item.id;
        var leftCol = document.createElement('div');
        leftCol.className = 'left-col';
        leftCol.id = 'left-' + item.id;
        unpaired.appendChild(leftCol);
        var rightCol = document.createElement('div');
        rightCol.className = 'right-col';
        rightCol.id = 'right-' + item.id;
        unpaired.appendChild(rightCol);
        wrapper.appendChild(unpaired);
        card.appendChild(wrapper);
        var fb = document.createElement('div');
        fb.className = 'feedback-text';
        fb.id = 'fb-' + item.id;
        // 统一单主按钮（👁️ 显示答案 ↔ ✓ 提交核对 ↔ 🔄 重置）
        var subBtn;
        if (typeof getPart === 'function') {
            subBtn = getPart('submit-btn').render({label: '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848', onClick: function(){submitMatch(item.id);}});
            subBtn.classList.add('btn-submit-multi');
        } else {
            subBtn = document.createElement('button');
            subBtn.className = 'btn-submit-multi';
            subBtn.textContent = '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848';
        }
        subBtn.setAttribute('data-action', 'submitMatch');
        subBtn.setAttribute('data-qid', item.id);
        // 底部紧凑行（与多选题一致：主按钮居中，右侧在作答/显答后自动挂 💡 解析）
        var fbRow = null;
        if (typeof getPart === 'function') {
            var part = getPart('feedback-row');
            if (part) fbRow = part.render({feedback: subBtn, buttons: []});
        }
        if (fbRow) {
            card.appendChild(fbRow);
            card.appendChild(fb);
        } else {
            card.appendChild(subBtn);
            card.appendChild(fb);
        }
        if (item.explain) {
            card.dataset.explain = item.explain;
        }
        container.appendChild(card);
        fullShuffle(item.id);
    });
}

function getMatchData(qid) {
    if (!matchData[qid]) {
        var block = document.querySelector('[data-qid="' + qid + '"]');
        if (!block || !block.dataset.answer) return { terms: [], defs: [], answerMap: {} };
        var raw = JSON.parse(block.dataset.answer);
        var answerMap = Array.isArray(raw)
            ? raw.reduce(function(m, p) { m[p.left] = p.right; return m; }, {})
            : raw;
        matchData[qid] = { terms: Object.keys(answerMap), defs: Object.values(answerMap), answerMap: { ...answerMap } };
    }
    return matchData[qid];
}

function getMatchState(qid) {
    if (!matchState[qid]) matchState[qid] = { locked: false, selectedTerm: null, selectedDef: null, pairs: {} };
    return matchState[qid];
}

function normalizeMatchWidths(qid) {
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    // 首次渲染后固定高度，后续交互只切换显隐，不再重新测量
    if (block.dataset.heightsInited) return;
    var items = block.querySelectorAll('.left-slot, .right-item, .paired-row');
    // 清理 inline 高度后测量真实高度
    items.forEach(function(el) {
        if (el.style.display === 'none') return;
        el.style.height = ''; el.style.minHeight = '';
    });
    setTimeout(function() {
        var maxH = 0;
        items.forEach(function(el) {
            if (el.style.display === 'none') return;
            if (el.offsetHeight > maxH) maxH = el.offsetHeight;
        });
        if (maxH > 0) {
            var h = maxH + 'px';
            items.forEach(function(el) {
                if (el.style.display !== 'none') { el.style.height = h; el.style.minHeight = h; }
            });
            block.dataset.heightsInited = 'true';
        }
    }, 30);
}

function renderMatch(qid) {
    var st = getMatchState(qid);
    var pairedArea = document.getElementById('paired-' + qid);
    var leftCol = document.getElementById('left-' + qid);
    var rightCol = document.getElementById('right-' + qid);
    if (!pairedArea || !leftCol || !rightCol) return;
    pairedArea.innerHTML = '';
    Object.entries(st.pairs).forEach(function(entry) {
        var term = entry[0], def = entry[1];
        var row = document.createElement('div');
        row.className = 'paired-row';
        row.dataset.termText = term;
        row.innerHTML = '<span class="term-side"><span class="term-text">' + term + '</span></span><span class="connector">\u2014</span><span class="def-side"><span class="def-text">' + def + '</span></span>';
        row.addEventListener('click', function() { handlePairedClick(qid, term); });
        pairedArea.appendChild(row);
    });
    leftCol.querySelectorAll('.left-slot').forEach(function(s) {
        s.classList.remove('selected');
        s.style.display = st.pairs[s.dataset.termText] ? 'none' : '';
        if (st.selectedTerm && s.dataset.termText === st.selectedTerm) s.classList.add('selected');
    });
    rightCol.querySelectorAll('.right-item').forEach(function(item) {
        item.classList.remove('selected');
        item.style.display = Object.values(st.pairs).includes(item.dataset.defText) ? 'none' : '';
        if (st.selectedDef && item.dataset.defText === st.selectedDef) item.classList.add('selected');
    });
    normalizeMatchWidths(qid);
    // 首次渲染后固定容器高度，消除跳动
    var wrapper = document.getElementById('wrap-' + qid);
    if (wrapper && !wrapper.dataset.heightFixed) {
        setTimeout(function() {
            wrapper.style.minHeight = wrapper.offsetHeight + 'px';
            wrapper.dataset.heightFixed = 'true';
        }, 50);
    }
}

function saveSnapshot_match(qid) {
    var st = getMatchState(qid);
    var leftCol = document.getElementById('left-' + qid);
    var rightCol = document.getElementById('right-' + qid);
    var leftOrder = []; if (leftCol) { leftCol.querySelectorAll('.left-slot').forEach(function(s) { if (s.dataset.termText) leftOrder.push(s.dataset.termText); }); }
    var rightOrder = []; if (rightCol) { rightCol.querySelectorAll('.right-item').forEach(function(it) { if (it.dataset.defText) rightOrder.push(it.dataset.defText); }); }
    return { locked: st.locked || false, pairs: Object.assign({}, st.pairs), leftOrder: leftOrder, rightOrder: rightOrder };
}

function restoreSnapshot_match(qid, snap) {
    if (!snap) return;
    var st = getMatchState(qid);
    st.locked = snap.locked || false;
    st.pairs = snap.pairs || {};
    st.selectedTerm = null; st.selectedDef = null;
    var data = getMatchData(qid);
    var leftCol = document.getElementById('left-' + qid);
    var rightCol = document.getElementById('right-' + qid);
    if (leftCol && snap.leftOrder && snap.leftOrder.length) {
        leftCol.innerHTML = '';
        snap.leftOrder.forEach(function(t, i) {
            var slot = document.createElement('div'); slot.className = 'left-slot';
            slot.dataset.termText = t; slot.dataset.letter = MATCH_LETTERS[i];
            slot.innerHTML = '<span class="term-text">' + t + '</span>';
            slot.addEventListener('click', function() { handleLeftClick(qid, t); });
            leftCol.appendChild(slot);
        });
    }
    if (rightCol && snap.rightOrder && snap.rightOrder.length) {
        rightCol.innerHTML = '';
        snap.rightOrder.forEach(function(d, i) {
            var item = document.createElement('div'); item.className = 'right-item';
            item.dataset.defText = d; item.dataset.num = MATCH_NUMS[i];
            item.textContent = d;
            item.addEventListener('click', function() { handleRightClick(qid, d); });
            rightCol.appendChild(item);
        });
    }
    renderMatch(qid);
    var fb = document.getElementById('fb-' + qid);
    if (fb) { fb.classList.remove('show'); fb.textContent = ''; }
}

// 交互逻辑已拆分到 match-interact.js
</script>
