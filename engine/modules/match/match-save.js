<script>
if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('global-show', function() {
        if (typeof BANK_DATA !== 'undefined' && BANK_DATA.match) {
            BANK_DATA.match.forEach(function(item) {
                var qid = item.id;
                if (typeof showAnswer_match === 'function') showAnswer_match(qid);
            });
        }
    });
    Signal.on('reset-all', function() {
        if (typeof BANK_DATA !== 'undefined' && BANK_DATA.match) {
            BANK_DATA.match.forEach(function(item) {
                var qid = item.id;
                // 重置状态
                var st = typeof getMatchState === 'function' ? getMatchState(qid) : null;
                if (st) { st.locked = false; st.selectedTerm = null; st.selectedDef = null; st.pairs = {}; }
                // 重置配对区域
                var pa = document.getElementById('paired-' + qid);
                if (pa) pa.innerHTML = '';
                // 重置反馈
                var fb = document.getElementById('fb-' + qid);
                if (fb) { fb.textContent = ''; fb.className = 'feedback-text'; }
                // 重置提交按钮文字
                var subBtn = document.querySelector('[data-action="submitMatch"][data-qid="' + qid + '"]');
                if (subBtn) subBtn.textContent = '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848';
                // 重建左右列（列内容可能被 showAnswer_match 清空过）
                if (typeof fullShuffle === 'function') fullShuffle(qid);
            });
        }
    });
}


if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('save-progress', function(data) {
        data.match = {};
        if (typeof BANK_DATA === 'undefined' || !BANK_DATA.match) return;
        BANK_DATA.match.forEach(function(item) {
            var qid = item.id;
            var block = document.querySelector('[data-qid="' + qid + '"]');
            if (!block) return;
            var st = typeof getMatchState === 'function' ? getMatchState(qid) : null;
            if (!st) return;
            var leftCol = document.getElementById('left-' + qid);
            var rightCol = document.getElementById('right-' + qid);
            var fb = document.getElementById('fb-' + qid);
            var leftOrder = []; var rightOrder = [];
            if (leftCol) leftCol.querySelectorAll('.left-slot').forEach(function(s) { if (s.dataset.termText) leftOrder.push(s.dataset.termText); });
            if (rightCol) rightCol.querySelectorAll('.right-item').forEach(function(item) { if (item.dataset.defText) rightOrder.push(item.dataset.defText); });
            data.match[qid] = {
                pairs: Object.assign({}, st.pairs), locked: st.locked || false,
                leftOrder: leftOrder, rightOrder: rightOrder,
                fbText: fb && fb.classList.contains('show') ? fb.textContent : '',
                fbColor: fb && fb.classList.contains('show') ? (fb.style.color || '#000') : ''
            };
        });
    });
    Signal.on('load-progress', function(data) {
        if (!data.match) return;
        Object.keys(data.match).forEach(function(qid) {
            var saved = data.match[qid];
            if (!saved) return;
            if (typeof getMatchState !== 'function' || typeof getMatchData !== 'function' || typeof renderMatch !== 'function') return;
            if ((!saved.pairs || Object.keys(saved.pairs).length === 0) && (!saved.leftOrder || saved.leftOrder.length === 0)) return;
            var st = getMatchState(qid);
            st.locked = saved.locked || false; st.pairs = saved.pairs || {}; st.selectedTerm = null; st.selectedDef = null;
            var data_q = getMatchData(qid);
            var leftCol = document.getElementById('left-' + qid);
            var rightCol = document.getElementById('right-' + qid);
            if (!leftCol || !rightCol) return;
            leftCol.innerHTML = '';
            (saved.leftOrder || data_q.terms).forEach(function(t, i) {
                var slot = document.createElement('div'); slot.className = 'left-slot';
                slot.dataset.termText = t; slot.dataset.letter = 'ABCDEFGHIJ'[i];
                slot.innerHTML = '<span class="term-text">' + t + '</span>';
                slot.addEventListener('click', function() { if (typeof handleLeftClick === 'function') handleLeftClick(qid, t); });
                leftCol.appendChild(slot);
            });
            rightCol.innerHTML = '';
            (saved.rightOrder || data_q.defs).forEach(function(d, i) {
                var item = document.createElement('div'); item.className = 'right-item';
                item.dataset.defText = d; item.dataset.num = '①②③④⑤⑥⑦⑧⑨⑩'[i];
                item.textContent = d;
                item.addEventListener('click', function() { if (typeof handleRightClick === 'function') handleRightClick(qid, d); });
                rightCol.appendChild(item);
            });
            renderMatch(qid);
            var fb = document.getElementById('fb-' + qid);
            if (fb && saved.fbText) { fb.textContent = saved.fbText; fb.style.color = saved.fbColor || '#000'; fb.classList.add('show'); }
            if (typeof normalizeMatchWidths === 'function') normalizeMatchWidths(qid);
        });
    });
}

</script>
