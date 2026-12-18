<script>

    // 注册自己到骨架
    if (typeof registerModule === "function") {
        registerModule("sort", function(items, id) { renderSortContainer(id, items); });
    }
// ==================== 排序题模块 ====================
var sortState = {};

function renderSortContainer(containerId, items) {
    var container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    items.forEach(function(item, idx) {
        var answerTexts = item.answer.map(function(opt) {
            var found = item.items.find(function(it) { return it.option === opt; });
            return found ? found.text : opt;
        });
        var card = document.createElement('div');
        card.className = 'question-block question-card';
        card.setAttribute('data-qid', item.id);
        card.setAttribute('data-qtype', 'sort');
        card.setAttribute('data-answer', answerTexts.join(','));
        var stem = document.createElement('div');
        stem.className = 'stem';
        stem.innerHTML = '<span class="mastered-checkbox" title="标记已掌握"></span><span class="stem-text"><span class="q-num">' + (idx + 1) + '.</span> ' + item.question + '</span>';
        card.appendChild(stem);
        var list = document.createElement('div');
        list.className = 'sort-list';
        list.id = 'list-' + item.id;
        item.items.forEach(function(it) {
            var div = document.createElement('div');
            div.className = 'sort-item';
            div.setAttribute('data-option', it.option);
            div.innerHTML = '<span class="badge-slot"><span class="wrong-badge"></span><span class="check-mark">\u2713</span></span><span class="item-text">' + it.text + '</span>';
            div.addEventListener('click', function() { handleSortSelect(item.id, div); });
            list.appendChild(div);
        });
        card.appendChild(list);
        var fb = document.createElement('div');
        fb.className = 'feedback-text';
        fb.id = 'fb-' + item.id;
        // 统一单主按钮（👁️ 显示答案 ↔ ✓ 提交核对 ↔ 🔄 重置）
        var subBtn;
        if (typeof getPart === 'function') {
            subBtn = getPart('submit-btn').render({label: '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848', onClick: function(){submitSort(item.id);}});
            subBtn.classList.add('btn-submit-multi');
        } else {
            subBtn = document.createElement('button');
            subBtn.className = 'btn-submit-multi';
            subBtn.textContent = '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848';
        }
        subBtn.setAttribute('data-action', 'submitSort');
        subBtn.setAttribute('data-qid', item.id);
        // 底部紧凑行（与多选题一致：主按钮居中，右侧在作答/显答后自动挂 💡 解析）
        var fbRow = null;
        if (typeof getPart === 'function') {
            var rp = getPart('feedback-row');
            if (rp) fbRow = rp.render({feedback: subBtn, buttons: []});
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
        shufflePositions(item.id);
    });
}

function showAnswer_sort(qid) {
    var block = document.querySelector('[data-qid="' + qid + '"]');
    if (!block) return;
    var correctTexts = getSortAnswer(qid);
    var items = getSortItems(qid);
    var list = getSortList(qid);
    list.innerHTML = '';
    correctTexts.forEach(function(text) {
        var item = items.find(function(el) { return getSortItemText(el) === text; });
        if (item) {
            item.classList.remove('selected');
            item.classList.add('correct-final');
            list.appendChild(item);
        }
    });
}

function saveSnapshot_sort(qid) {
    var st = getSortState(qid);
    var items = getSortItems(qid);
    var currentOrder = Array.from(items).map(function(el) { return getSortItemText(el); });
    return {
        locked: st.locked || false,
        order: (st.order || []).slice(),
        baseOrder: (st.baseOrder || []).slice(),
        currentOrder: currentOrder
    };
}

function restoreSnapshot_sort(qid, snap) {
    if (!snap) return;
    var st = getSortState(qid);
    st.locked = snap.locked || false;
    st.order = (snap.order || []).slice();
    st.baseOrder = (snap.baseOrder || []).slice();
    var items = getSortItems(qid);
    var list = getSortList(qid);
    if (!list) return;
    var orderToRestore = snap.currentOrder || snap.baseOrder || [];
    if (orderToRestore.length) {
        list.innerHTML = '';
        orderToRestore.forEach(function(text) {
            var item = items.find(function(el) { return getSortItemText(el) === text; });
            if (item) {
                item.classList.remove('correct-final', 'wrong-final', 'selected');
                list.appendChild(item);
            }
        });
    }
    var fb = document.getElementById('fb-' + qid);
    if (fb) fb.classList.remove('show');
    renderSortList(qid);
}

function getSortState(qid) { if (!sortState[qid]) sortState[qid] = { locked: false, order: [] }; return sortState[qid]; }
function getSortList(qid) { return document.getElementById('list-' + qid); }
function getSortItems(qid) { var list = getSortList(qid); return list ? Array.from(list.querySelectorAll('.sort-item')) : []; }
function getSortAnswer(qid) {
    var block = document.querySelector('[data-qid="' + qid + '"]');
    return block ? block.dataset.answer.split(',') : [];
}
function getSortItemText(item) { return item.querySelector('.item-text').textContent; }

function renderSortList(qid) {
    var list = getSortList(qid);
    var st = getSortState(qid);
    var items = getSortItems(qid);
    list.innerHTML = '';
    st.order.forEach(function(opt) {
        var item = items.find(function(el) { return el.dataset.option === opt; });
        if (item) { item.classList.add('selected'); list.appendChild(item); }
    });
    items.forEach(function(item) {
        if (!st.order.includes(item.dataset.option)) {
            item.classList.remove('selected');
            list.appendChild(item);
        }
    });
}

function showExplainSort(block) {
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

function clearExplainSort(block) {
    if (!block) return;
    block.querySelectorAll('[data-action="explain"], .explain-box, .part-explain-panel').forEach(function(el) { el.remove(); });
}

function updateSortBtn(qid) {
    var st = getSortState(qid);
    var btn = document.querySelector('[data-action="submitSort"][data-qid="' + qid + '"]');
    if (!btn) return;
    if (st.locked) {
        btn.textContent = '\uD83D\uDD04 \u91CD\u7F6E';
        btn.classList.add('is-reset');
        return;
    }
    btn.classList.remove('is-reset');
    btn.textContent = (st.order && st.order.length > 0)
        ? '\u2713 \u63D0\u4EA4\u6838\u5BF9'
        : '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848';
}

function handleSortSelect(qid, item) {
    var state = getSortState(qid);
    if (!state || state.locked) return;
    var opt = item.getAttribute('data-option');
    if (!opt) return;
    var idx = state.order.indexOf(opt);
    if (idx === -1) { state.order.push(opt); }
    else { state.order.splice(idx, 1); }
    renderSortList(qid);
    updateSortBtn(qid);
    saveProgress();
}

window.shufflePositions = function(qid) {
    var st = getSortState(qid);
    st.order = []; st.locked = false;
    getSortItems(qid).forEach(function(item) { item.classList.remove('selected','correct-final','wrong-final'); });
    var fb = document.getElementById('fb-' + qid);
    if (fb) fb.textContent = '';
    var _ce = document.querySelector('[data-qid="' + qid + '"]');
    if (_ce) { _ce.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong'); clearExplainSort(_ce); }
    var items = getSortItems(qid);
    for (var i = items.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = items[i]; items[i] = items[j]; items[j] = tmp;
    }
    var list = getSortList(qid);
    list.innerHTML = '';
    items.forEach(function(item) { list.appendChild(item); });
    st.baseOrder = Array.from(list.children).map(function(el) { return el.dataset.option; });
    updateSortBtn(qid);
    saveProgress();
};

window.submitSort = function(qid) {
    var st = getSortState(qid);
    if (st.locked) {
        shufflePositions(qid);
        return;
    }
    var correctTexts = getSortAnswer(qid);
    var items = getSortItems(qid);
    var total = items.length;
    var fb = document.getElementById('fb-' + qid);

    if (st.order.length === 0) {
        st.locked = true;
        var list0 = getSortList(qid);
        list0.innerHTML = '';
        correctTexts.forEach(function(text) {
            var item = items.find(function(el) { return getSortItemText(el) === text; });
            if (!item) return;
            item.classList.remove('selected');
            item.classList.add('correct-final');
            list0.appendChild(item);
        });
        var cardEl0 = document.querySelector('[data-qid="' + qid + '"]');
        if (cardEl0) {
            cardEl0.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong');
            showExplainSort(cardEl0);
        }
        if (fb) fb.textContent = '';
        updateSortBtn(qid);
        saveProgress();
        return;
    }
    if (st.order.length !== total) {
        if (fb) { fb.textContent = '\u2717 \u8BF7\u6392\u5B8C\u6240\u6709\u9009\u9879\u540E\u518D\u63D0\u4EA4'; fb.style.color = '#c0392b'; }
        return;
    }

    st.locked = true;
    var userTexts = st.order.map(function(letter) {
        var item = items.find(function(el) { return el.dataset.option === letter; });
        return item ? getSortItemText(item) : '';
    });
    var list = getSortList(qid);
    list.innerHTML = '';
    var correctCnt = 0;
    correctTexts.forEach(function(text, correctIdx) {
        var item = items.find(function(el) { return getSortItemText(el) === text; });
        if (!item) return;
        var userIdx = userTexts.indexOf(text);
        var isCorrect = (userIdx === correctIdx);
        if (isCorrect) correctCnt++;
        item.classList.remove('selected');
        item.classList.add(isCorrect ? 'correct-final' : 'wrong-final');
        if (!isCorrect) item.querySelector('.wrong-badge').textContent = userIdx + 1;
        list.appendChild(item);
    });
    var cardEl = document.querySelector('[data-qid="' + qid + '"]');
    if (cardEl) {
        cardEl.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong');
        if (correctCnt === total) cardEl.classList.add('multi-result-correct');
        else if (correctCnt > 0) cardEl.classList.add('multi-result-missed');
        else cardEl.classList.add('multi-result-wrong');
        showExplainSort(cardEl);
    }
    if (fb) fb.textContent = '';
    updateSortBtn(qid);
    saveProgress();
};

window.resetSort = function(qid) {
    var st = getSortState(qid);
    st.order = []; st.locked = false;
    getSortItems(qid).forEach(function(item) {
        item.classList.remove('selected', 'correct-final', 'wrong-final');
        var wb = item.querySelector('.wrong-badge');
        if (wb) wb.textContent = '';
    });
    var fb = document.getElementById('fb-' + qid);
    if (fb) fb.textContent = '';
    var _ce = document.querySelector('[data-qid="' + qid + '"]');
    if (_ce) { _ce.classList.remove('multi-result-correct', 'multi-result-missed', 'multi-result-wrong'); clearExplainSort(_ce); }
    if (st.baseOrder && st.baseOrder.length > 0) {
        var list = getSortList(qid);
        st.baseOrder.forEach(function(opt) {
            var item = list.querySelector('[data-option="' + opt + '"]');
            if (item) list.appendChild(item);
        });
    }
    updateSortBtn(qid);
    saveProgress();
};

// 骨架渲染完成后打乱一次
setTimeout(function() {
    document.querySelectorAll('[data-qid^="sort"]').forEach(function(block) {
        var qid = block.getAttribute('data-qid');
        if (qid && typeof window.shufflePositions === 'function') {
            window.shufflePositions(qid);
        }
    });
}, 0);

// 排序题按钮事件处理（模块自管）
registerClickAction('submitSort', '[data-action="submitSort"]', function(e, btn) {
  e.stopPropagation(); var qid = btn.getAttribute('data-qid');
  if (typeof submitSort === 'function') submitSort(qid);
});
registerClickAction('shufflePositions', '[data-action="shufflePositions"]', function(e, btn) {
  e.stopPropagation(); var qid = btn.getAttribute('data-qid');
  if (typeof shufflePositions === 'function') shufflePositions(qid);
});
registerClickAction('resetSort', '[data-action="resetSort"]', function(e, btn) {
  e.stopPropagation(); var qid = btn.getAttribute('data-qid');
  if (typeof resetSort === 'function') resetSort(qid);
});
</script>
