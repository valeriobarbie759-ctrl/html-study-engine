<script>
if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('global-show', function() {
        document.querySelectorAll('[data-qid*="multi"]').forEach(function(block) {
            var qid = block.getAttribute('data-qid');
            if (qid && typeof showAnswer_multi === 'function') showAnswer_multi(qid);
        });
    });
    Signal.on('reset-all', function() {
        document.querySelectorAll('[data-qid*="multi"]').forEach(function(block) {
            var qid = block.getAttribute('data-qid');
            if (qid && typeof resetMulti === 'function') resetMulti(qid, true, true);
        });
    });
}


if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('save-progress', function(data) {
        data.multi = {};
        document.querySelectorAll('[data-qid*="multi"]').forEach(function(block) {
            var qid = block.getAttribute('data-qid');
            if (!qid) return;
            var rows = block.querySelectorAll('.multi-row');
            var state = { selected: [], correctPick: [], wrongReveal: [], correctReveal: [], locked: false, resultState: '', fbText: '', fbColor: '' };
            rows.forEach(function(r, i) {
                state.selected[i] = r.classList.contains('selected');
                state.correctPick[i] = r.classList.contains('correct-pick');
                state.wrongReveal[i] = r.classList.contains('wrong-reveal');
                state.correctReveal[i] = r.classList.contains('correct-reveal');
            });
            if (block.classList.contains('multi-locked')) state.locked = true;
            if (block.classList.contains('multi-result-correct')) state.resultState = 'correct';
            else if (block.classList.contains('multi-result-missed')) state.resultState = 'missed';
            else if (block.classList.contains('multi-result-wrong')) state.resultState = 'wrong';
            var fb = block.querySelector('.choice-feedback');
            if (fb && fb.classList.contains('show')) { state.fbText = fb.textContent; state.fbColor = fb.style.color || '#000'; }
            data.multi[qid] = state;
        });
    });
    Signal.on('load-progress', function(data) {
        if (!data.multi) return;
        Object.keys(data.multi).forEach(function(qid) {
            var block = document.querySelector('[data-qid="' + qid + '"]');
            if (!block) return;
            var st = data.multi[qid];
            if (!st || !st.selected) return;
            if (st.locked) block.classList.add('multi-locked');
            if (st.resultState) block.classList.add('multi-result-' + st.resultState);
            block.querySelectorAll('.multi-row').forEach(function(r, i) {
                if (st.selected[i]) r.classList.add('selected');
                if (st.correctPick[i]) r.classList.add('correct-pick');
                if (st.wrongReveal[i]) r.classList.add('wrong-reveal');
                if (st.correctReveal[i]) r.classList.add('correct-reveal');
            });
            var fb = block.querySelector('.choice-feedback');
            if (fb && st.fbText) { fb.textContent = st.fbText; fb.className = 'choice-feedback show'; fb.style.color = st.fbColor || '#000'; }
            if (typeof updateMultiButtonState === 'function') updateMultiButtonState(qid);
        });
    });
}

</script>
