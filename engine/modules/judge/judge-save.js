<script>
if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('global-show', function() {
        document.querySelectorAll('.question-block[data-answer]').forEach(function(block) {
            var tape = block.querySelector('.tape-cover');
            if (tape && !tape.classList.contains('revealed')) {
                tape.classList.add('revealed');
            }
            var eb = block.querySelector('.explain-btn');
            if (eb) eb.classList.add('show');
        });
    });
    Signal.on('reset-all', function() {
        document.querySelectorAll('.question-block[data-answer]').forEach(function(block) {
            var tape = block.querySelector('.tape-cover');
            if (tape) tape.classList.remove('revealed');
            var eb = block.querySelector('.explain-btn');
            if (eb) eb.classList.remove('show');
            var et = block.querySelector('.explain-text');
            if (et) et.classList.remove('show');
        });
    });
}


if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('save-progress', function(data) {
        data.judgeTapes = [];
        document.querySelectorAll('.question-block[data-answer]').forEach(function(block) {
            var tape = block.querySelector('.tape-cover');
            if (tape && tape.classList.contains('revealed')) {
                data.judgeTapes.push(true);
            } else {
                data.judgeTapes.push(false);
            }
        });
    });
    Signal.on('load-progress', function(data) {
        if (!data.judgeTapes) return;
        document.querySelectorAll('.question-block[data-answer]').forEach(function(block, i) {
            if (data.judgeTapes[i]) {
                var tape = block.querySelector('.tape-cover');
                if (tape) tape.classList.add('revealed');
            }
        });
    });
}

</script>
