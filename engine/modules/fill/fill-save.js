<script>
if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('global-show', function() {
        document.querySelectorAll('.tape-cover:not(.revealed)').forEach(function(tape) { tape.classList.add('revealed'); });
        document.querySelectorAll('.part-tape-cover:not(.revealed)').forEach(function(tape) { tape.classList.add('revealed'); });
    });
    Signal.on('reset-all', function() {
        document.querySelectorAll('.tape-cover.revealed').forEach(function(tape) { tape.classList.remove('revealed'); });
        document.querySelectorAll('.part-tape-cover.revealed').forEach(function(tape) { tape.classList.remove('revealed'); });
    });
}


if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('save-progress', function(data) {
        var tapes = [];
        document.querySelectorAll('.tape-cover.revealed').forEach(function(t) {
            var block = t.closest('.question-block');
            if (!block) return;
            var allBlocks = Array.from(document.querySelectorAll('.question-block'));
            var blockIdx = allBlocks.indexOf(block);
            if (blockIdx >= 0) {
                var tapesInBlock = block.querySelectorAll('.tape-cover');
                var tapeIdx = Array.from(tapesInBlock).indexOf(t);
                if (tapeIdx >= 0) tapes.push({block: blockIdx, tape: tapeIdx});
            }
        });
        data.fillTapes = tapes;
    });
    Signal.on('load-progress', function(data) {
        if (!data.fillTapes) return;
        data.fillTapes.forEach(function(t) {
            var blocks = document.querySelectorAll('.question-block');
            var block = blocks[t.block];
            if (!block) return;
            var tapes = block.querySelectorAll('.tape-cover');
            var tape = tapes[t.tape];
            if (tape) tape.classList.add('revealed');
        });
    });
}

</script>
