<script>
// ==================== 进度保存/恢复（信号桥接版） ====================
// 骨架只提供存储基础设施，数据内容由模块通过信号填充
var PROGRESS_VERSION = 'v5.3';
var STORE_KEY = 'reviewProgress_v5.3';
var PROGRESS_KEY = STORE_KEY;  // 兼容旧引用

function saveProgress() {
    try {
        var data = {};
        if (typeof Signal !== 'undefined') Signal.emit('save-progress', data);
        data.version = PROGRESS_VERSION;
        localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch(e) {
        // localStorage 不可用时静默失败
    }
}

function loadProgress() {
    try {
        var raw = localStorage.getItem(STORE_KEY);
        if (!raw) return;
        var data = JSON.parse(raw);
        if (data.version !== PROGRESS_VERSION) {
            localStorage.removeItem(STORE_KEY);
            return;
        }
        if (typeof Signal !== 'undefined') Signal.emit('load-progress', data);
    } catch(e) {
        // 解析失败时清除损坏数据
        try { localStorage.removeItem(STORE_KEY); } catch(ex) {}
    }
}
</script>
