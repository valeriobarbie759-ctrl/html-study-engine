<script>
if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('global-show', function() {
        if (typeof BANK_DATA !== 'undefined' && BANK_DATA.sort) {
            BANK_DATA.sort.forEach(function(item) {
                var qid = item.id;
                if (typeof showAnswer_sort === 'function') showAnswer_sort(qid);
            });
        }
    });
    Signal.on('reset-all', function() {
        if (typeof BANK_DATA !== 'undefined' && BANK_DATA.sort) {
            BANK_DATA.sort.forEach(function(item) {
                var qid = item.id;
                if (typeof resetSort === 'function') resetSort(qid);
            });
        }
    });
}


if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('save-progress', function(data) {
        data.sort = {};
        if (typeof BANK_DATA === 'undefined' || !BANK_DATA.sort) return;
        BANK_DATA.sort.forEach(function(item) {
            var qid = item.id;
            var st = typeof getSortState === 'function' ? getSortState(qid) : null;
            if (!st) return;
            var fb = document.getElementById('fb-' + qid);
            data.sort[qid] = {
                locked: st.locked || false, order: st.order || [], baseOrder: st.baseOrder || [],
                fbText: fb && fb.classList.contains('show') ? fb.textContent : '',
                fbColor: fb && fb.classList.contains('show') ? (fb.style.color || '#000') : ''
            };
        });
    });
    Signal.on('load-progress', function(data) {
        if (!data.sort) return;
        Object.keys(data.sort).forEach(function(qid) {
            var sst = data.sort[qid];
            if (!sst) return;
            if (typeof getSortState !== 'function') return;
            var st = getSortState(qid);
            st.locked = sst.locked || false; st.order = sst.order || []; st.baseOrder = sst.baseOrder || [];
            if (typeof getSortItems === 'function') {
                getSortItems(qid).forEach(function(item) { item.classList.remove('selected','correct-final','wrong-final'); });
            }
            if (typeof renderSortList === 'function') renderSortList(qid);
            if (sst.locked && sst.submitted && typeof showAnswer_sort === 'function') {
                showAnswer_sort(qid);
            }
            var fb = document.getElementById('fb-' + qid);
            if (fb && sst.fbText) { fb.textContent = sst.fbText; fb.style.color = sst.fbColor || '#000'; fb.classList.add('show'); }
        });
    });
}

</script>
