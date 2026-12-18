<script>
if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('global-show', function() {
        document.querySelectorAll('[data-qid*="single"]').forEach(function(block) {
            var qid = block.getAttribute('data-qid');
            if (qid && typeof showAnswer_single === 'function') showAnswer_single(qid);
        });
    });
    Signal.on('reset-all', function() {
        document.querySelectorAll('[data-qid*="single"]').forEach(function(block) {
            var qid = block.getAttribute('data-qid');
            if (qid && typeof resetSingle === 'function') resetSingle(qid, true, true);
        });
    });
}


if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('save-progress', function(data) {
        data.single = {};
        document.querySelectorAll('[data-qid*="single"]').forEach(function(block) {
            var qid = block.getAttribute('data-qid');
            if (!qid) return;
            var rows = block.querySelectorAll('.single-row');
            var state = { hidden: [], correct: false };
            rows.forEach(function(r) {
                if (r.classList.contains('temp-hide') || r.style.display === 'none') {
                    state.hidden.push(r.getAttribute('data-option'));
                }
            });
            if (block.classList.contains('single-locked')) state.correct = true;
            data.single[qid] = state;
        });
    });
    Signal.on('load-progress', function(data) {
        if (!data.single) return;
        Object.keys(data.single).forEach(function(qid) {
            var block = document.querySelector('[data-qid="' + qid + '"]');
            if (!block) return;
            var state = data.single[qid];
            if (state.correct && typeof showAnswer_single === 'function') {
                showAnswer_single(qid);
            } else {
                block.querySelectorAll('.single-row').forEach(function(r) {
                    var opt = r.getAttribute('data-option');
                    if (state.hidden.indexOf(opt) >= 0) {
                        r.classList.add('wrong');
                        r.style.display = 'none';
                    }
                });
            }
        });
    });
}

</script>
