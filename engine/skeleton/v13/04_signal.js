<script>
// ==================== 模块注册系统（向后兼容） ====================
var ModuleRegistry = {};
function registerModule(type, renderFn) {
    ModuleRegistry[type] = renderFn;
}

// ==================== 信号系统（骨架↔模块通信） ====================
var Signal = {};
Signal.emit = function(name, detail) {
    document.dispatchEvent(new CustomEvent("sig:" + name, { detail: detail }));
};
Signal.on = function(name, handler) {
    document.addEventListener("sig:" + name, function(e) { handler(e.detail); });
};

// ==================== 题型模式注册系统 ====================
var ModeRegistry = {};
function registerModuleMode(type, def) {
    ModeRegistry[type] = def;
}

// ─── 全局点击动作注册（替代模块自有的 document.addEventListener） ───
var ClickActions = {};
function registerClickAction(name, selector, handler) {
    ClickActions[name] = {selector: selector, handler: handler};
}

// ==================== 零件注册系统（V6.0） ====================
var PartRegistry = {};
var QuestionTypeRegistry = {};

function registerPart(id, def) {
    PartRegistry[id] = def;
    // 自动注入 CSS（仅在浏览器环境中）
    if (def.css && typeof document !== 'undefined') {
        var styleId = 'part-css-' + id;
        if (!document.getElementById(styleId)) {
            var style = document.createElement('style');
            style.id = styleId;
            style.textContent = def.css;
            document.head.appendChild(style);
        }
    }
}

function getPart(id) {
    return PartRegistry[id];
}

function registerQuestionType(type, def) {
    QuestionTypeRegistry[type] = def;
}

// 调试工具：输出当前注册表快照
function debugParts() {
    console.log('=== PartRegistry ===');
    console.log(JSON.stringify(Object.keys(PartRegistry), null, 2));
    console.log('=== QuestionTypeRegistry ===');
    console.log(JSON.stringify(Object.keys(QuestionTypeRegistry), null, 2));
    console.log('=== ModuleRegistry ===');
    console.log(JSON.stringify(Object.keys(ModuleRegistry), null, 2));
    console.log('=== ModeRegistry ===');
    console.log(JSON.stringify(Object.keys(ModeRegistry), null, 2));
    return {
        parts: Object.keys(PartRegistry),
        questionTypes: Object.keys(QuestionTypeRegistry),
        modules: Object.keys(ModuleRegistry),
        modes: Object.keys(ModeRegistry)
    };
}
</script>
