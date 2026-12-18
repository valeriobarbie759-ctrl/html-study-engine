<script>
if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('global-show', function() {
        // 记住当前视口位置
        var scrollY = window.scrollY;
        var focusEl = document.elementFromPoint(window.innerWidth/2, window.innerHeight/3);
        
        document.querySelectorAll('.compact-card:not(.flipped)').forEach(function(c) { c.classList.add('flipped'); });
        document.querySelectorAll('.part-flip-card:not(.flipped)').forEach(function(c) { c.classList.add('flipped'); });
        document.querySelectorAll('[id^="tree-"]').forEach(function(sec) {
            sec.querySelectorAll('.branch-children:not(.show)').forEach(function(c) { c.classList.add('show'); });
            sec.querySelectorAll('.branch-tape:not(.revealed)').forEach(function(t) { t.classList.add('revealed'); });
            sec.querySelectorAll('.leaf:not(.flipped)').forEach(function(l) { l.classList.add('flipped'); });
        });
        
        // 恢复视口位置
        if (focusEl && focusEl.closest) {
            var anchor = focusEl.closest('[id], .chapter-title, .section-title-flat, .tree-unit');
            if (anchor) {
                var rect = anchor.getBoundingClientRect();
                if (rect.top < 0 || rect.bottom > window.innerHeight) {
                    setTimeout(function() { anchor.scrollIntoView({ block: 'start', behavior: 'auto' }); }, 0);
                }
            }
        }
    });
    Signal.on('reset-all', function() {
        document.querySelectorAll('.tree-unit .compact-card.flipped, .tree-unit .part-flip-card.flipped').forEach(function(card) {
            card.classList.remove('flipped');
        });
        document.querySelectorAll('[id^="tree-"]').forEach(function(sec) {
            // 只翻回叶子，不收枝干
            sec.querySelectorAll('.leaf.flipped').forEach(function(c) { c.classList.remove('flipped'); });
        });
        document.querySelectorAll('.compact-hint').forEach(function(h) { h.style.display = 'none'; });
        document.querySelectorAll('[data-action="toggleHint"]').forEach(function(b) { b.textContent = '\uD83D\uDCA1 \u63D0\u793A'; });
    });
}

if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('save-progress', function(data) {
        data.cards = {};
        document.querySelectorAll('.compact-card').forEach(function(card, idx) {
            data.cards['card_' + idx] = card.classList.contains('flipped');
        });
    });
    Signal.on('load-progress', function(data) {
        if (!data.cards) return;
        Object.keys(data.cards).forEach(function(key) {
            var match = key.match(/^card_(\d+)$/);
            if (!match) return;
            var idx = parseInt(match[1]);
            var cards = document.querySelectorAll('.compact-card');
            var card = cards[idx];
            if (card && data.cards[key]) card.classList.add('flipped');
        });
    });
}
</script>
