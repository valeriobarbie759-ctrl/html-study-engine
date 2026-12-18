<script>
function normalizeTapeWidths(container) {
        const parents = container ? [container] : [document];
        parents.forEach(p => {
            // 在每个 .branch-row 内：同级枝干胶带等宽（修复了选择器遗漏中间层 .branch-row 的bug）
            p.querySelectorAll('.branch-row').forEach(row => {
                const tapes = row.querySelectorAll(':scope > .branch-wrap > .branch-tape');
                if (tapes.length < 2) return;
                let maxW = 0;
                tapes.forEach(t => {
                    const s = document.createElement('span');
                    s.style.cssText = 'visibility:hidden;position:absolute;font-size:' + getComputedStyle(t).fontSize + ';font-weight:' + getComputedStyle(t).fontWeight + ';white-space:nowrap;';
                    s.textContent = t.textContent;
                    document.body.appendChild(s);
                    maxW = Math.max(maxW, s.offsetWidth);
                    document.body.removeChild(s);
                });
                const w = (maxW + 40) + 'px';
                tapes.forEach(t => { t.style.minWidth = w; t.style.width = w; });
                const names = row.querySelectorAll(':scope > .branch-wrap > .branch-name');
                names.forEach(n => { n.style.minWidth = w; n.style.width = w; });
            });
            // 双栏表格胶带
            p.querySelectorAll('.td-tape').forEach(tape => {
                const tr = tape.closest('tr');
                if (!tr) return;
                const rowTapes = tr.querySelectorAll('.td-tape');
                let maxW = 0;
                rowTapes.forEach(t => {
                    const s = document.createElement('span');
                    s.style.cssText = 'visibility:hidden;position:absolute;font-size:' + getComputedStyle(t).fontSize + ';white-space:nowrap;';
                    s.textContent = t.textContent;
                    document.body.appendChild(s);
                    maxW = Math.max(maxW, s.offsetWidth);
                    document.body.removeChild(s);
                });
                const w = (maxW + 28) + 'px';
                rowTapes.forEach(t => { t.style.minWidth = w; t.style.width = w; });
            });
        });
    }

function doNormalizeTapes() {
        var ids = typeof ESSAY_SEC_IDS !== 'undefined' ? ESSAY_SEC_IDS : [];
        ids.forEach(function(id) {
            var el = document.getElementById(id);
            if (el) normalizeTapeWidths(el);
        });
        // 不再强制填空题 .answer-text 等宽——每个空按其内容自然生长
    }

function _readyAndNormalize() {
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function() {
                setTimeout(doNormalizeTapes, 200);
            });
        } else {
            setTimeout(doNormalizeTapes, 500);
        }
    }
</script>
