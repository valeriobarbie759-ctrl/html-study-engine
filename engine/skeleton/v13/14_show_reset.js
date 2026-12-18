<script>
function resetLegacyExplainState() {
        // 旧式解析按钮不属于题型模块，不会自动响应 reset-all 信号。
        document.querySelectorAll('.explain-text.show').forEach(function(text) {
            text.classList.remove('show');
        });
        document.querySelectorAll('.explain-btn.show').forEach(function(btn) {
            btn.classList.remove('show');
        });
        document.querySelectorAll('[data-part="explain-toggle-panel"]').forEach(function(panel) {
            if (panel._explainController) panel._explainController.hideAll();
        });
    }

function toggleRevealAll() {
        var btn = document.getElementById('btn-reveal-all');
        if (btn && btn.textContent.indexOf('遮起') >= 0) {
            // 当前是遮起状态 → 重置
            if (typeof Signal !== 'undefined') Signal.emit('reset-all');
            resetLegacyExplainState();
            if (btn) { btn.textContent = '👁️ 全部显示'; btn.className = 'btn btn-reveal'; }
        } else {
            // 当前是显示状态 → 全部显示
            if (typeof Signal !== 'undefined') Signal.emit('global-show');
            if (btn) { btn.textContent = '🩹 全部遮起'; btn.className = 'btn btn-hide'; }
        }
    }

function resetAll() {
        // 重置流程：发信号给所有模块 + 滚动到顶部
        if (typeof Signal !== 'undefined') Signal.emit('reset-all');
        resetLegacyExplainState();
        if (typeof saveProgress === 'function') saveProgress();
        var btn = document.getElementById('btn-reveal-all');
        if (btn) { btn.textContent = '👁️ 全部显示'; btn.className = 'btn btn-reveal'; }
        window.scrollTo({ top: 0, behavior: 'instant' });
    }

document.querySelectorAll(".explain-btn").forEach(function(btn) {
        btn.addEventListener("click", function() {
            var block = this.closest(".question-block");
            if (block) {
                var text = block.querySelector(".explain-text");
                if (text) { this.classList.remove("show"); text.classList.add("show"); }
            }
            saveProgress();
        });
    });
    document.querySelectorAll(".explain-text").forEach(function(text) {
        text.addEventListener("click", function() {
            var block = this.closest(".question-block");
            if (block) {
                var btn = block.querySelector(".explain-btn");
                if (btn) { this.classList.remove("show"); btn.classList.add("show"); }
            }
            saveProgress();
        });
    });

</script>
