<script>
function buildShuffleGroups(groups) {
        var gs = groups.map(function(g) { return { label: g.label, items: g.items.slice() }; });
        gs = shuffleArray(gs);
        gs = gs.map(function(g) { return { label: g.label, items: shuffleArray(g.items) }; });
        var h = '<div class="branch-row">';
        gs.forEach(function(g) {
            h += '<div class="branch-wrap" style="margin-bottom:6px;">';
            h += '<span class="branch-tape">' + g.label + '</span>';
            h += '<span class="branch-name">' + g.label + '</span>';
            h += '<div class="branch-children">';
            g.items.forEach(function(item, i) {
                h += '<div class="leaf" data-action="toggle-leaf"><div class="leaf-inner"><div class="leaf-front">要点' + (i + 1) + '</div><div class="leaf-back">' + item + '</div></div></div>';
            });
            h += '</div></div>';
        });
        h += '</div>';
        return h;
    }

function shuffleLeavesContent(sc) {
        var wraps = sc.querySelectorAll('.branch-wrap');
        wraps.forEach(function(wrap) {
            var leaves = Array.from(wrap.querySelectorAll(':scope > .branch-children > .leaf'));
            if (leaves.length < 2) return;
            // 先翻回正面
            leaves.forEach(function(l) { l.classList.remove('flipped'); });
            setTimeout(function() {
                var backContents = leaves.map(function(l) {
                    var back = l.querySelector('.leaf-back');
                    return back ? back.innerHTML : '';
                });
                backContents = shuffleArray(backContents);
                leaves.forEach(function(l, idx) {
                    var back = l.querySelector('.leaf-back');
                    if (back) back.innerHTML = backContents[idx];
                });
            }, 300);
        });
    }
</script>
