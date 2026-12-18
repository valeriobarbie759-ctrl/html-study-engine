<script>
// ==================== 全局已掌握进度引擎（骨架_v12.2） ====================
// 进度条与顶栏统计仅追踪「已掌握 / 当前可见总题数」，彻底与“揭开/浏览”解耦
(function() {
    var QUESTION_SELECTOR = '.question-block, .question-card, .single-card, .mastered-unit, .tree-unit, .mastered-block-group';

    function isBlockHiddenBySidebar(block) {
        var el = block;
        while (el && el !== document.body) {
            if (el.classList && (
                el.classList.contains('ch-section-container') ||
                el.classList.contains('fold-section') ||
                el.classList.contains('tree-block') ||
                el.classList.contains('chapter-block') ||
                el.classList.contains('chapter-group')
            )) {
                if (el.style && el.style.display === 'none') return true;
            }
            el = el.parentElement;
        }
        return false;
    }

    function collectUniqueBlocks() {
        var raw = document.querySelectorAll(QUESTION_SELECTOR);
        var list = [];
        var seen = new Set();
        raw.forEach(function(el) {
            if (seen.has(el)) return;
            var p = el.parentElement;
            while (p && p !== document.body) {
                if (seen.has(p)) return;
                p = p.parentElement;
            }
            seen.add(el);
            list.push(el);
        });
        return list;
    }

    function updateStats() {
        var blocks = collectUniqueBlocks();
        var total = 0;
        var mastered = 0;

        blocks.forEach(function(block) {
            if (isBlockHiddenBySidebar(block)) return;
            total++;
            var isMaster = block.getAttribute('data-mastered') === 'true' ||
                !!(block.closest && block.closest('[id$="-mastered-container"]'));
            if (isMaster) mastered++;
        });

        var masteredPercent = total > 0 ? Math.round((mastered / total) * 100) : 0;
        var detail = {
            mastered: mastered,
            total: total,
            masteredPercent: masteredPercent
        };

        var masteredEl = document.getElementById('masteredCount');
        var totalEl = document.getElementById('totalCount');
        if (masteredEl) masteredEl.textContent = String(mastered);
        if (totalEl) totalEl.textContent = String(total);

        var mastEl = document.getElementById('globalProgressMastered');
        if (mastEl) mastEl.style.width = masteredPercent + '%';

        if (typeof Signal !== 'undefined') {
            Signal.emit('stats-updated', detail);
        }
        return detail;
    }

    window.updateStats = updateStats;

    var timer = null;
    function scheduleStatsUpdate() {
        if (timer) clearTimeout(timer);
        timer = setTimeout(updateStats, 35);
    }

    document.addEventListener('click', scheduleStatsUpdate, true);
    document.addEventListener('change', scheduleStatsUpdate, true);

    if (typeof Signal !== 'undefined') {
        Signal.on('global-show', scheduleStatsUpdate);
        Signal.on('reset-all', scheduleStatsUpdate);
        Signal.on('load-progress', scheduleStatsUpdate);
        Signal.on('render:section', scheduleStatsUpdate);
    }

    setTimeout(updateStats, 180);
    setTimeout(updateStats, 500);
})();
</script>
