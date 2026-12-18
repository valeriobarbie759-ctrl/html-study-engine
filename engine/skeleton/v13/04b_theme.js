<script>
/* ==================== 主题 + 三轴参数化 DIY 胶带引擎（Theme & 3-Axis Tape Registry v13） ==================== */
(function() {
    var THEME_STORAGE_KEY = 'study_theme_v12';
    var MOTIF_KEY = 'study_tape_motif_v13';
    var LAYOUT_KEY = 'study_tape_layout_v13';
    var TINT_KEY = 'study_tape_tint_v13';

    var ThemeRegistry = window.ThemeRegistry = {};
    var TapePatternRegistry = window.TapePatternRegistry = {};
    var TapeMotifRegistry = window.TapeMotifRegistry = {};
    var TapeLayoutRegistry = window.TapeLayoutRegistry = {};
    var TapeTintRegistry = window.TapeTintRegistry = {};

    var _themeOrder = [];
    var _motifOrder = [];
    var _layoutOrder = [];
    var _tintOrder = [];

    function registerTheme(id, config) {
        ThemeRegistry[id] = config;
        if (_themeOrder.indexOf(id) < 0) _themeOrder.push(id);
    }
    function registerTapePattern(id, config) {
        TapePatternRegistry[id] = config;
    }
    function registerTapeMotif(id, config) {
        TapeMotifRegistry[id] = config;
        if (_motifOrder.indexOf(id) < 0) _motifOrder.push(id);
    }
    function registerTapeLayout(id, config) {
        TapeLayoutRegistry[id] = config;
        if (_layoutOrder.indexOf(id) < 0) _layoutOrder.push(id);
    }
    function registerTapeTint(id, config) {
        TapeTintRegistry[id] = config;
        if (_tintOrder.indexOf(id) < 0) _tintOrder.push(id);
    }

    window.registerTheme = registerTheme;
    window.registerTapePattern = registerTapePattern;
    window.registerTapeMotif = registerTapeMotif;
    window.registerTapeLayout = registerTapeLayout;
    window.registerTapeTint = registerTapeTint;

    // ─── 1. 保留 3 套高对比度独立皮肤（WCAG >= 4.5:1） ───
    registerTheme('warm-paper', {
        name: '暖米纸',
        icon: '☀️',
        isDark: false,
        tokens: {
            '--bg': '#faf5eb',
            '--card-bg': '#fffdf8',
            '--card-border': 'rgba(168, 145, 118, 0.22)',
            '--card-shadow': '0 1px 2px rgba(74, 55, 40, 0.04)',
            '--container-shadow': '0 2px 18px rgba(74, 55, 40, 0.05)',
            '--text': '#3a322e',
            '--accent': '#4a3728',
            '--text-muted': '#706050',
            '--q-num': '#bf6f44',
            '--stem-bg': '#f4ecde',
            '--chapter-bg': 'rgba(232, 220, 202, 0.58)',
            '--chapter-hover-bg': 'rgba(232, 220, 202, 0.85)',
            '--section-accent': '#5e8c61',
            '--section-border': 'rgba(168, 145, 118, 0.30)',
            '--sidebar-bg': '#fdfaf3',
            '--sidebar-border': '#e6dac8',
            '--quick-sheet-bg': '#f7f1e5',
            '--quick-sheet-border': '#dfd3be',
            '--hover-bg': '#f2e9da',
            '--modal-bg': '#fdfaf3',
            '--modal-overlay': 'rgba(42, 32, 22, 0.42)',
            '--btn-bg': '#5e8c61',
            '--btn-dir': '#6d7f96',
            '--btn-text': '#ffffff',
            '--btn-bg-secondary': '#847463',
            '--btn-bg-danger': '#c26d47',
            '--btn-soft-bg': '#f2e9da',
            '--btn-soft-text': '#574636',
            '--btn-border': '#d3c5ae',
            '--aux-btn-bg': '#fbf5e4',
            '--aux-btn-border': '#cca449',
            '--aux-btn-text': '#805f12',
            '--progress-track': 'rgba(139, 115, 85, 0.16)',
            '--progress-fill': '#5e8c61',
            '--progress-mastered': '#4f7f53',
            '--tape-color': '#eedcb8',
            '--tape-border': '#d4bc8e',
            '--tape-stripe-h': 'rgba(255, 255, 255, 0.28)',
            '--tape-stripe-v': 'rgba(130, 98, 52, 0.05)',
            '--tape-edge-shadow': 'inset 0 -1.5px 0 rgba(164, 134, 86, 0.36)',
            '--tape-hover-shadow': 'inset 0 -2px 0 rgba(164, 134, 86, 0.58)',
            '--tape-answer': '#b53c1f',
            '--tape-underline': 'rgba(181, 60, 31, 0.32)',
            '--correct': '#3d8243',
            '--missed': '#cf8b12',
            '--wrong': '#d9384a',
            '--opt-bg': '#ffffff',
            '--opt-border': 'rgba(168, 145, 118, 0.36)',
            '--opt-active-bg': '#efe7d8',
            '--opt-selected-bg': '#dde9f6',
            '--opt-selected-border': '#4f7699',
            '--opt-wrong-flash-bg': '#fdecec',
            '--opt-wrong-flash-glow': 'rgba(217, 56, 74, 0.22)',
            '--opt-correct-bg': 'rgba(214, 243, 220, 0.68)',
            '--opt-correct-border': '#3d8243',
            '--opt-correct-glow': 'rgba(61, 130, 67, 0.16)',
            '--opt-missed-pick-bg': 'rgba(230, 243, 200, 0.64)',
            '--opt-missed-pick-border': '#648f3b',
            '--opt-missed-reveal-bg': 'rgba(255, 232, 160, 0.68)',
            '--opt-missed-reveal-border': '#cf8b12',
            '--opt-missed-glow': 'rgba(207, 139, 18, 0.20)',
            '--opt-wrong-pick-bg': 'rgba(214, 243, 220, 0.56)',
            '--opt-wrong-pick-border': '#3d8243',
            '--opt-wrong-reveal-bg': 'rgba(255, 232, 160, 0.58)',
            '--opt-wrong-reveal-border': '#cf8b12',
            '--wm-correct': '#3d8243',
            '--wm-correct-opacity': '0.32',
            '--wm-missed': '#cf8b12',
            '--wm-missed-opacity': '0.36',
            '--wm-wrong': '#d9384a',
            '--wm-wrong-opacity': '0.40',
            '--submit-bg': '#edf3f8',
            '--submit-border': '#4f7699',
            '--submit-text': '#345473',
            '--explain-bg': '#fbf5e4',
            '--explain-border': '#cca449',
            '--explain-text': '#594616',
            '--wrong-list-bg': '#fdf2f2',
            '--wrong-list-border': '#c93b47',
            '--wrong-list-text': '#a82c37',
            '--flip-front-bg': '#8bab7e',
            '--flip-front-border': '#759668',
            '--flip-front-text': '#22331b',
            '--flip-back-bg': '#f6f9f2',
            '--flip-back-border': '#c4d5bc',
            '--flip-back-text': '#3a322e',
            '--mastered-bg': 'rgba(94, 140, 97, 0.13)',
            '--mastered-text': '#417044',
            '--mastered-dot-bg': '#ffffff',
            '--mastered-dot-border': '#c8b694',
            '--mastered-dot-checked': '#417044'
        }
    });

    // ─── 主题 2：极简白（独立现代学习应用风） ───
    registerTheme('pure-white', {
        name: '极简白',
        icon: '🤍',
        isDark: false,
        tokens: {
            '--bg': '#f2f4f8',
            '--card-bg': '#ffffff',
            '--card-border': '#e2e8f0',
            '--card-shadow': '0 1px 3px rgba(15, 23, 42, 0.04)',
            '--container-shadow': '0 4px 24px rgba(15, 23, 42, 0.05)',
            '--text': '#1e293b',
            '--accent': '#0f172a',
            '--text-muted': '#64748b',
            '--q-num': '#2563eb',
            '--stem-bg': '#f1f5f9',
            '--chapter-bg': '#e8eef7',
            '--chapter-hover-bg': '#dbe5f3',
            '--section-accent': '#2563eb',
            '--section-border': '#e2e8f0',
            '--sidebar-bg': '#ffffff',
            '--sidebar-border': '#e2e8f0',
            '--quick-sheet-bg': '#f8fafc',
            '--quick-sheet-border': '#e2e8f0',
            '--hover-bg': '#f1f5f9',
            '--modal-bg': '#ffffff',
            '--modal-overlay': 'rgba(15, 23, 42, 0.40)',
            '--btn-bg': '#16a34a',
            '--btn-dir': '#2563eb',
            '--btn-text': '#ffffff',
            '--btn-bg-secondary': '#475569',
            '--btn-bg-danger': '#e11d48',
            '--btn-soft-bg': '#f1f5f9',
            '--btn-soft-text': '#334155',
            '--btn-border': '#cbd5e1',
            '--aux-btn-bg': '#f8fafc',
            '--aux-btn-border': '#cbd5e1',
            '--aux-btn-text': '#334155',
            '--progress-track': 'rgba(37, 99, 235, 0.12)',
            '--progress-fill': '#16a34a',
            '--progress-mastered': '#16a34a',
            '--tape-color': '#dbeafe',
            '--tape-border': '#93c5fd',
            '--tape-stripe-h': 'rgba(255, 255, 255, 0.42)',
            '--tape-stripe-v': 'rgba(37, 99, 235, 0.06)',
            '--tape-edge-shadow': 'inset 0 -1.5px 0 rgba(59, 130, 246, 0.34)',
            '--tape-hover-shadow': 'inset 0 -2px 0 rgba(37, 99, 235, 0.56)',
            '--tape-answer': '#1d4ed8',
            '--tape-underline': 'rgba(37, 99, 235, 0.34)',
            '--correct': '#15803d',
            '--missed': '#d97706',
            '--wrong': '#dc2626',
            '--opt-bg': '#ffffff',
            '--opt-border': '#dde4ee',
            '--opt-active-bg': '#f1f5f9',
            '--opt-selected-bg': '#eff6ff',
            '--opt-selected-border': '#2563eb',
            '--opt-wrong-flash-bg': '#fef2f2',
            '--opt-wrong-flash-glow': 'rgba(220, 38, 38, 0.20)',
            '--opt-correct-bg': 'rgba(220, 252, 231, 0.72)',
            '--opt-correct-border': '#16a34a',
            '--opt-correct-glow': 'rgba(22, 163, 74, 0.14)',
            '--opt-missed-pick-bg': 'rgba(236, 252, 203, 0.68)',
            '--opt-missed-pick-border': '#65a30d',
            '--opt-missed-reveal-bg': 'rgba(254, 240, 138, 0.64)',
            '--opt-missed-reveal-border': '#d97706',
            '--opt-missed-glow': 'rgba(217, 119, 6, 0.18)',
            '--opt-wrong-pick-bg': 'rgba(220, 252, 231, 0.58)',
            '--opt-wrong-pick-border': '#16a34a',
            '--opt-wrong-reveal-bg': 'rgba(254, 240, 138, 0.56)',
            '--opt-wrong-reveal-border': '#d97706',
            '--wm-correct': '#16a34a',
            '--wm-correct-opacity': '0.28',
            '--wm-missed': '#d97706',
            '--wm-missed-opacity': '0.34',
            '--wm-wrong': '#e11d48',
            '--wm-wrong-opacity': '0.36',
            '--submit-bg': '#eff6ff',
            '--submit-border': '#2563eb',
            '--submit-text': '#1d4ed8',
            '--explain-bg': '#f8fafc',
            '--explain-border': '#3b82f6',
            '--explain-text': '#334155',
            '--wrong-list-bg': '#fff1f2',
            '--wrong-list-border': '#e11d48',
            '--wrong-list-text': '#be123c',
            '--flip-front-bg': '#e0ecff',
            '--flip-front-border': '#93c5fd',
            '--flip-front-text': '#1e3a8a',
            '--flip-back-bg': '#f8fafc',
            '--flip-back-border': '#cbd5e1',
            '--flip-back-text': '#1e293b',
            '--mastered-bg': 'rgba(22, 163, 74, 0.10)',
            '--mastered-text': '#15803d',
            '--mastered-dot-bg': '#ffffff',
            '--mastered-dot-border': '#cbd5e1',
            '--mastered-dot-checked': '#16a34a'
        }
    });

    // ─── 主题 3：深海墨（独立暗夜低眩光系统） ───
    registerTheme('night-ink', {
        name: '深海墨',
        icon: '🌙',
        isDark: true,
        tokens: {
            '--bg': '#0d1117',
            '--card-bg': '#161b22',
            '--card-border': '#2b3340',
            '--card-shadow': '0 2px 6px rgba(0, 0, 0, 0.36)',
            '--container-shadow': '0 6px 28px rgba(0, 0, 0, 0.48)',
            '--text': '#e6edf3',
            '--accent': '#f0f6fc',
            '--text-muted': '#8b949e',
            '--q-num': '#6cb6ff',
            '--stem-bg': '#1c2330',
            '--chapter-bg': 'rgba(108, 182, 255, 0.10)',
            '--chapter-hover-bg': 'rgba(108, 182, 255, 0.18)',
            '--section-accent': '#3fb950',
            '--section-border': '#2b3340',
            '--sidebar-bg': '#131820',
            '--sidebar-border': '#28303d',
            '--quick-sheet-bg': '#0f141b',
            '--quick-sheet-border': '#28303d',
            '--hover-bg': 'rgba(139, 148, 158, 0.12)',
            '--modal-bg': '#161b22',
            '--modal-overlay': 'rgba(2, 6, 12, 0.74)',
            '--btn-bg': '#238636',
            '--btn-dir': '#2b5b9e',
            '--btn-text': '#f0f6fc',
            '--btn-bg-secondary': '#30363d',
            '--btn-bg-danger': '#c93c52',
            '--btn-soft-bg': '#21262d',
            '--btn-soft-text': '#c9d1d9',
            '--btn-border': '#3b4452',
            '--aux-btn-bg': '#21262d',
            '--aux-btn-border': '#424d5e',
            '--aux-btn-text': '#c9d1d9',
            '--progress-track': 'rgba(139, 148, 158, 0.18)',
            '--progress-fill': '#3fb950',
            '--progress-mastered': '#3fb950',
            '--tape-color': '#26354d',
            '--tape-border': '#415a80',
            '--tape-stripe-h': 'rgba(147, 197, 253, 0.07)',
            '--tape-stripe-v': 'rgba(0, 0, 0, 0.16)',
            '--tape-edge-shadow': 'inset 0 -1.5px 0 rgba(121, 192, 255, 0.30)',
            '--tape-hover-shadow': 'inset 0 -2px 0 rgba(121, 192, 255, 0.58)',
            '--tape-answer': '#79c0ff',
            '--tape-underline': 'rgba(121, 192, 255, 0.44)',
            '--correct': '#3fb950',
            '--missed': '#e3b341',
            '--wrong': '#f85149',
            '--opt-bg': '#1c222b',
            '--opt-border': '#303846',
            '--opt-active-bg': '#252d3a',
            '--opt-selected-bg': 'rgba(56, 139, 253, 0.22)',
            '--opt-selected-border': '#58a6ff',
            '--opt-wrong-flash-bg': 'rgba(248, 81, 73, 0.22)',
            '--opt-wrong-flash-glow': 'rgba(248, 81, 73, 0.32)',
            '--opt-correct-bg': 'rgba(52, 211, 153, 0.20)',
            '--opt-correct-border': '#34d399',
            '--opt-correct-glow': 'rgba(63, 185, 80, 0.20)',
            '--opt-missed-pick-bg': 'rgba(132, 204, 22, 0.16)',
            '--opt-missed-pick-border': '#a3e635',
            '--opt-missed-reveal-bg': 'rgba(227, 179, 65, 0.18)',
            '--opt-missed-reveal-border': '#e3b341',
            '--opt-missed-glow': 'rgba(227, 179, 65, 0.20)',
            '--opt-wrong-pick-bg': 'rgba(46, 160, 67, 0.15)',
            '--opt-wrong-pick-border': '#3fb950',
            '--opt-wrong-reveal-bg': 'rgba(227, 179, 65, 0.16)',
            '--opt-wrong-reveal-border': '#e3b341',
            '--wm-correct': '#3fb950',
            '--wm-correct-opacity': '0.30',
            '--wm-missed': '#e3b341',
            '--wm-missed-opacity': '0.35',
            '--wm-wrong': '#f85149',
            '--wm-wrong-opacity': '0.42',
            '--submit-bg': 'rgba(56, 139, 253, 0.16)',
            '--submit-border': '#58a6ff',
            '--submit-text': '#79c0ff',
            '--explain-bg': 'rgba(56, 139, 253, 0.12)',
            '--explain-border': '#58a6ff',
            '--explain-text': '#c9d1d9',
            '--wrong-list-bg': 'rgba(248, 81, 73, 0.12)',
            '--wrong-list-border': '#f85149',
            '--wrong-list-text': '#ffa198',
            '--flip-front-bg': '#1e2e45',
            '--flip-front-border': '#3b5b87',
            '--flip-front-text': '#dbeafe',
            '--flip-back-bg': '#1b212b',
            '--flip-back-border': '#334155',
            '--flip-back-text': '#e6edf3',
            '--mastered-bg': 'rgba(63, 185, 80, 0.16)',
            '--mastered-text': '#56d364',
            '--mastered-dot-bg': '#1c222b',
            '--mastered-dot-border': '#485466',
            '--mastered-dot-checked': '#3fb950'
        }
    });

    // 兼容旧注册表名（满足回归门禁与外部查询）
    ['blossom', 'stars', 'washi', 'matte'].forEach(function(k) { registerTapePattern(k, { id: k }); });

    // ─── 2. 轴 1：元素库（手绘纯 SVG，颜色随配色方案自动联动） ───
    // 统一在中心 (0,0) 绘制，基准半径约 6.5
    registerTapeMotif('flower', {
        label: '🌸 小花', isPattern: true,
        render: function(c1, c2) {
            return '<g fill="' + c1 + '">'
                + '<circle cx="0" cy="-3.6" r="2.3"/>'
                + '<circle cx="3.4" cy="-1.1" r="2.3"/>'
                + '<circle cx="2.1" cy="2.9" r="2.3"/>'
                + '<circle cx="-2.1" cy="2.9" r="2.3"/>'
                + '<circle cx="-3.4" cy="-1.1" r="2.3"/>'
                + '</g><circle cx="0" cy="0" r="1.65" fill="' + c2 + '"/>';
        }
    });
    registerTapeMotif('star', {
        label: '✨ 星星', isPattern: true,
        render: function(c1, c2) {
            return '<path d="M0,-5.4 L1.4,-1.4 L5.4,0 L1.4,1.4 L0,5.4 L-1.4,1.4 L-5.4,0 L-1.4,-1.4 Z" fill="' + c1 + '"/>'
                + '<circle cx="0" cy="0" r="1.15" fill="' + c2 + '"/>';
        }
    });
    registerTapeMotif('leaf', {
        label: '🍃 树叶', isPattern: true,
        render: function(c1, c2) {
            // 饱满双叶嫩芽 + 叶柄 + 清晰叶脉
            return '<path d="M-0.4,5.4 C-0.5,3.6 -0.2,2.2 0.2,1.2" fill="none" stroke="' + c1 + '" stroke-width="1.25" stroke-linecap="round"/>'
                + '<path d="M0.1,1.6 C-3.8,1.8 -5.8,-1.2 -4.8,-4.6 C-1.4,-5.0 0.8,-2.2 0.1,1.6 Z" fill="' + c1 + '"/>'
                + '<path d="M0.3,2.0 C1.0,-1.8 3.6,-3.8 6.0,-2.6 C5.6,0.8 2.8,2.6 0.3,2.0 Z" fill="' + c1 + '"/>'
                + '<path d="M-0.3,1.0 L-3.4,-3.1 M0.8,1.4 L4.3,-1.3" fill="none" stroke="' + c2 + '" stroke-width="0.9" stroke-linecap="round"/>';
        }
    });
    registerTapeMotif('cat', {
        label: '🐱 猫头', isPattern: true, sparse: true,
        render: function(c1, c2) {
            // Q 版圆面包胖猫头：圆润软耳 + 内耳 + 低位圆眼高光 + ω嘴 + 腮红 + 短胡须
            return '<path d="M-5.8,-1.0 Q-6.3,-5.8 -4.5,-6.1 Q-2.8,-6.3 -1.6,-3.8 Q0,-4.2 1.6,-3.8 Q2.8,-6.3 4.5,-6.1 Q6.3,-5.8 5.8,-1.0 C6.7,2.6 4.1,5.1 0,5.1 C-4.1,5.1 -6.7,2.6 -5.8,-1.0 Z" fill="' + c1 + '"/>'
                + '<path d="M-4.7,-1.8 L-4.3,-4.8 L-2.2,-3.2 Z" fill="' + c2 + '" opacity="0.62"/>'
                + '<path d="M4.7,-1.8 L4.3,-4.8 L2.2,-3.2 Z" fill="' + c2 + '" opacity="0.62"/>'
                + '<circle cx="-2.1" cy="0.5" r="1.05" fill="' + c2 + '"/>'
                + '<circle cx="2.1" cy="0.5" r="1.05" fill="' + c2 + '"/>'
                + '<circle cx="-2.4" cy="0.2" r="0.34" fill="' + c1 + '"/>'
                + '<circle cx="1.8" cy="0.2" r="0.34" fill="' + c1 + '"/>'
                + '<ellipse cx="-3.5" cy="2.0" rx="1.05" ry="0.62" fill="' + c2 + '" opacity="0.55"/>'
                + '<ellipse cx="3.5" cy="2.0" rx="1.05" ry="0.62" fill="' + c2 + '" opacity="0.55"/>'
                + '<path d="M-0.5,1.5 L0.5,1.5 L0,2.1 Z" fill="' + c2 + '"/>'
                + '<path d="M-1.4,2.6 Q-0.7,3.4 0,2.4 Q0.7,3.4 1.4,2.6" fill="none" stroke="' + c2 + '" stroke-width="0.78" stroke-linecap="round"/>'
                + '<path d="M-4.6,1.1 L-6.4,0.7 M-4.6,2.1 L-6.4,2.3 M4.6,1.1 L6.4,0.7 M4.6,2.1 L6.4,2.3" fill="none" stroke="' + c2 + '" stroke-width="0.65" stroke-linecap="round"/>';
        }
    });
    registerTapeMotif('washi', { label: '🧵 微织纹', isPattern: false });
    registerTapeMotif('matte', { label: '🤍 纯磨砂', isPattern: false });

    // ─── 3. 轴 2：防裁切自动排布算法（定稿锁定：连续底纹用 round 整数无缝铺满，单排用 space 均匀防切） ───
    registerTapeLayout('bouquet', {
        label: '大小花簇', repeat: 'round',
        build: function(motif, c1, c2) {
            var w = motif.sparse ? 34 : 28;
            var h = motif.sparse ? 28 : 26;
            var body = '<g transform="translate(' + (w*0.32) + ',' + (h*0.38) + ') scale(' + (motif.sparse ? 0.92 : 0.94) + ')">' + motif.render(c1, c2) + '</g>'
                + '<g transform="translate(' + (w*0.76) + ',' + (h*0.26) + ') scale(0.52)">' + motif.render(c1, c2) + '</g>'
                + '<g transform="translate(' + (w*0.72) + ',' + (h*0.74) + ') scale(0.62)">' + motif.render(c1, c2) + '</g>'
                + '<circle cx="' + (w*0.18) + '" cy="' + (h*0.78) + '" r="1.2" fill="' + c1 + '" opacity="0.65"/>';
            return { w: w, h: h, body: body };
        }
    });
    registerTapeLayout('checker', {
        label: '棋盘交错', repeat: 'round',
        build: function(motif, c1, c2) {
            var w = motif.sparse ? 30 : 24;
            var h = motif.sparse ? 26 : 24;
            var sc = motif.sparse ? 0.78 : 0.74;
            var body = '<g transform="translate(' + (w*0.26) + ',' + (h*0.28) + ') scale(' + sc + ')">' + motif.render(c1, c2) + '</g>'
                + '<g transform="translate(' + (w*0.74) + ',' + (h*0.72) + ') scale(' + sc + ')">' + motif.render(c1, c2) + '</g>';
            return { w: w, h: h, body: body };
        }
    });
    registerTapeLayout('stripe', {
        label: '竖向条纹', repeat: 'space no-repeat',
        build: function(motif, c1, c2) {
            var w = motif.sparse ? 22 : 18;
            var h = 22;
            var sc = motif.sparse ? 0.96 : 0.86;
            var body = '<g transform="translate(' + (w*0.50) + ',' + (h*0.50) + ') scale(' + sc + ')">' + motif.render(c1, c2) + '</g>';
            return { w: w, h: h, body: body };
        }
    });
    registerTapeLayout('sparse', {
        label: '稀疏点缀', repeat: 'space no-repeat',
        build: function(motif, c1, c2) {
            var w = motif.sparse ? 36 : 32;
            var h = 22;
            var body = '<g transform="translate(' + (w*0.36) + ',' + (h*0.50) + ') scale(' + (motif.sparse ? 1.02 : 0.94) + ')">' + motif.render(c1, c2) + '</g>'
                + '<circle cx="' + (w*0.80) + '" cy="' + (h*0.34) + '" r="1.2" fill="' + c1 + '" opacity="0.55"/>'
                + '<circle cx="' + (w*0.82) + '" cy="' + (h*0.70) + '" r="0.9" fill="' + c1 + '" opacity="0.38"/>';
            return { w: w, h: h, body: body };
        }
    });

    // ─── 4. 轴 3：独立花纹配色（明暗皮肤自动适配） ───
    registerTapeTint('theme', {
        label: '随皮肤', dot: '#a65d37',
        light: { 'warm-paper': ['rgba(156,86,51,0.34)', 'rgba(255,250,240,0.88)'], 'pure-white': ['rgba(37,99,235,0.28)', 'rgba(255,255,255,0.90)'] },
        dark: ['rgba(154,193,245,0.34)', 'rgba(26,32,43,0.85)']
    });
    registerTapeTint('sakura', {
        label: '樱花粉', dot: '#e07a9a',
        light: ['rgba(218,92,132,0.38)', 'rgba(255,244,214,0.92)'],
        dark: ['rgba(244,148,178,0.42)', 'rgba(30,24,36,0.82)']
    });
    registerTapeTint('mint', {
        label: '青瓷绿', dot: '#4d9a7a',
        light: ['rgba(58,138,104,0.36)', 'rgba(250,253,246,0.92)'],
        dark: ['rgba(124,210,174,0.40)', 'rgba(22,34,30,0.82)']
    });
    registerTapeTint('lavender', {
        label: '丁香紫', dot: '#8d73c9',
        light: ['rgba(128,96,196,0.36)', 'rgba(252,248,255,0.92)'],
        dark: ['rgba(182,158,242,0.42)', 'rgba(26,24,38,0.82)']
    });
    registerTapeTint('amber', {
        label: '暖桂金', dot: '#c98a2e',
        light: ['rgba(194,126,24,0.38)', 'rgba(255,250,235,0.92)'],
        dark: ['rgba(242,188,92,0.42)', 'rgba(36,28,18,0.82)']
    });

    function getCurrentThemeId() {
        try { var t = localStorage.getItem(THEME_STORAGE_KEY); if (t && ThemeRegistry[t]) return t; } catch(e) {}
        return 'warm-paper';
    }
    function getCurrentMotifId() {
        try { var m = localStorage.getItem(MOTIF_KEY); if (m && TapeMotifRegistry[m]) return m; } catch(e) {}
        return 'flower';
    }
    function getCurrentLayoutId() {
        try { var l = localStorage.getItem(LAYOUT_KEY); if (l && TapeLayoutRegistry[l]) return l; } catch(e) {}
        return 'bouquet';
    }
    function getCurrentTintId() {
        try { var c = localStorage.getItem(TINT_KEY); if (c && TapeTintRegistry[c]) return c; } catch(e) {}
        return 'sakura';
    }

    function applyTapeStyle() {
        var root = document.documentElement;
        var themeId = getCurrentThemeId();
        var theme = ThemeRegistry[themeId] || ThemeRegistry['warm-paper'];
        var motifId = getCurrentMotifId();
        var layoutId = getCurrentLayoutId();
        var tintId = getCurrentTintId();
        var motif = TapeMotifRegistry[motifId] || TapeMotifRegistry.flower;

        if (motifId === 'matte') {
            root.style.setProperty('--tape-pattern', 'none');
            root.style.setProperty('--tape-pattern-size', 'auto');
            root.style.setProperty('--tape-repeat', 'repeat');
            root.style.setProperty('--tape-position', 'center');
            return;
        }
        if (motifId === 'washi') {
            var lineColor = theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(90,72,52,0.09)';
            var washiSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><path d="M0 3h12M0 9h12M3 0v12M9 0v12" stroke="' + lineColor + '" stroke-width="0.7"/></svg>';
            root.style.setProperty('--tape-pattern', 'url("data:image/svg+xml,' + encodeURIComponent(washiSvg) + '")');
            root.style.setProperty('--tape-pattern-size', '12px 12px');
            root.style.setProperty('--tape-repeat', 'repeat');
            root.style.setProperty('--tape-position', 'center');
            return;
        }

        var tint = TapeTintRegistry[tintId] || TapeTintRegistry.theme;
        var pair;
        if (theme.isDark) {
            pair = tint.dark;
        } else if (Array.isArray(tint.light)) {
            pair = tint.light;
        } else {
            pair = tint.light[themeId] || tint.light['warm-paper'];
        }
        var layout = TapeLayoutRegistry[layoutId] || TapeLayoutRegistry.bouquet;
        var built = layout.build(motif, pair[0], pair[1]);
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + built.w + '" height="' + built.h + '" viewBox="0 0 ' + built.w + ' ' + built.h + '">' + built.body + '</svg>';
        root.style.setProperty('--tape-pattern', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
        root.style.setProperty('--tape-pattern-size', built.w + 'px ' + built.h + 'px');
        root.style.setProperty('--tape-repeat', layout.repeat || 'space');
        root.style.setProperty('--tape-position', 'center');
    }

    function applyTheme(id) {
        if (!ThemeRegistry[id]) id = 'warm-paper';
        var theme = ThemeRegistry[id];
        var root = document.documentElement;
        root.setAttribute('data-theme', id);
        var tokenMap = theme.tokens || theme.vars;
        if (tokenMap) {
            for (var k in tokenMap) {
                if (tokenMap.hasOwnProperty(k)) root.style.setProperty(k, tokenMap[k]);
            }
        }
        try { localStorage.setItem(THEME_STORAGE_KEY, id); } catch(e) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }

    function setTapeMotif(id) {
        if (!TapeMotifRegistry[id]) return;
        try { localStorage.setItem(MOTIF_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }
    function setTapeLayout(id) {
        if (!TapeLayoutRegistry[id]) return;
        try { localStorage.setItem(LAYOUT_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }
    function setTapeTint(id) {
        if (!TapeTintRegistry[id]) return;
        try { localStorage.setItem(TINT_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }

    window._v13ThemeApi = {
        getThemeOrder: function() { return _themeOrder.slice(); },
        getMotifOrder: function() { return _motifOrder.slice(); },
        getLayoutOrder: function() { return _layoutOrder.slice(); },
        getTintOrder: function() { return _tintOrder.slice(); },
        getCurrentThemeId: getCurrentThemeId,
        getCurrentMotifId: getCurrentMotifId,
        getCurrentLayoutId: getCurrentLayoutId,
        getCurrentTintId: getCurrentTintId,
        applyTheme: applyTheme,
        applyTapeStyle: applyTapeStyle,
        setMotif: setTapeMotif,
        setLayout: setTapeLayout,
        setTint: setTapeTint
    };

    var _previewStageEl = null;
    function ensureRealTapePreviewStage() {
        if (_previewStageEl) return _previewStageEl;
        var stage = document.createElement('div');
        stage.className = 'v13-tape-stage';
        stage.id = 'v13-tape-preview-stage';
        var head = document.createElement('div');
        head.className = 'v13-tape-stage-head';
        head.innerHTML = '<span>实时胶带舞台（复用正文真胶带引擎）</span><span>点击胶带试揭开 / 盖回</span>';
        var sent = document.createElement('div');
        sent.className = 'v13-tape-sentence';
        sent.appendChild(document.createTextNode('以现今正在发生的 '));
        if (typeof getPart === 'function' && getPart('tape')) {
            var t1 = getPart('tape').render({ inline: true, text: '地质作用规律' });
            t1.setAttribute('data-preview-tape', '1');
            sent.appendChild(t1);
            sent.appendChild(document.createTextNode('，解释历史地质记录，该原理也叫 '));
            var t2 = getPart('tape').render({ inline: true, text: '均变论' });
            t2.setAttribute('data-preview-tape', '2');
            sent.appendChild(t2);
            sent.appendChild(document.createTextNode('。'));
        } else {
            sent.innerHTML += '<span class="part-tape part-tape-inline" data-preview-tape="1"><span class="part-tape-cover tape-short">地质作用规律</span></span>，该原理也叫 <span class="part-tape part-tape-inline" data-preview-tape="2"><span class="part-tape-cover tape-short">均变论</span></span>。';
        }
        stage.appendChild(head);
        stage.appendChild(sent);
        _previewStageEl = stage;
        return stage;
    }

    function renderFocusRulesInto(host) {
        if (!host) return;
        var isFocus = document.body && document.body.classList.contains('layout-focus');
        var tol = (window.TrickyEngine && window.TrickyEngine.getTolerance) ? window.TrickyEngine.getTolerance() : 2;
        var grad = (window.TrickyEngine && window.TrickyEngine.getGraduation) ? window.TrickyEngine.getGraduation() : 2;
        var h = '';
        h += '<div class="v13-sec-cap"><span>① 阅读视图与翻题</span><span class="v13-wheel-tag">🖱️ 悬停滚轮直接切换</span></div>';
        h += '<div class="v13-mode-pair" data-wheel-group="focusLayout">';
        h +=   '<button type="button" class="v13-mode-card' + (!isFocus ? ' active' : '') + '" data-action="set-focus-layout" data-focus="0">' +
                 '<div class="v13-wf"><div class="v13-wf-side"></div><div class="v13-wf-col"><div class="v13-wf-bar"></div><div class="v13-wf-bar hi"></div><div class="v13-wf-bar"></div></div></div>' +
                 '<div><div class="v13-mode-name">长卷全览</div><div class="v13-mode-sub">目录常驻 + 聚焦线连刷</div></div>' +
               '</button>';
        h +=   '<button type="button" class="v13-mode-card' + (isFocus ? ' active' : '') + '" data-action="set-focus-layout" data-focus="1">' +
                 '<div class="v13-wf"><div class="v13-wf-stage"></div></div>' +
                 '<div><div class="v13-mode-name">单题专注</div><div class="v13-mode-sub">一屏一题 + 沉浸背诵</div></div>' +
               '</button>';
        h += '</div>';
        h += '<div class="v13-rows-wrap v13-focus-rules-rows" style="display:' + (isFocus ? 'flex' : 'none') + '">';
        h +=   '<div class="v13-p-row">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">自动易错入池</span><span class="v13-p-sub">' + (isFocus ? '防手滑容忍度 · 滚轮可切' : '单题专注生效') + '</span></div>' +
                 '<div class="v13-seg" data-wheel-group="trickyTol">' +
                   '<button type="button" class="' + (tol === 1 ? 'active' : '') + '" data-action="set-tricky-tol" data-val="1">错 1 次入池</button>' +
                   '<button type="button" class="' + (tol === 2 ? 'active' : '') + '" data-action="set-tricky-tol" data-val="2">错 2 次入池</button>' +
                 '</div>' +
               '</div>';
        h +=   '<div class="v13-p-row">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">自动易错毕业线</span><span class="v13-p-sub">' + (isFocus ? '连对次数移出 · 滚轮可切' : '单题专注生效') + '</span></div>' +
                 '<div class="v13-seg" data-wheel-group="trickyGrad">' +
                   [1, 2, 3].map(function(n) {
                       return '<button type="button" class="' + (grad === n ? 'active' : '') + '" data-action="set-tricky-grad" data-val="' + n + '">连对 ' + n + ' 次</button>';
                   }).join('') +
                 '</div>' +
               '</div>';
        h += '</div>';
        host.innerHTML = h;
    }
    window._v13RenderFocusRules = renderFocusRulesInto;

    function setTapeMotif(id) {
        if (!TapeMotifRegistry[id]) return;
        try { localStorage.setItem(MOTIF_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }
    function setTapeLayout(id) {
        if (!TapeLayoutRegistry[id]) return;
        try { localStorage.setItem(LAYOUT_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }
    function setTapeTint(id) {
        if (!TapeTintRegistry[id]) return;
        try { localStorage.setItem(TINT_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }

    window._v13ThemeApi = {
        getThemeOrder: function() { return _themeOrder.slice(); },
        getMotifOrder: function() { return _motifOrder.slice(); },
        getLayoutOrder: function() { return _layoutOrder.slice(); },
        getTintOrder: function() { return _tintOrder.slice(); },
        getCurrentThemeId: getCurrentThemeId,
        getCurrentMotifId: getCurrentMotifId,
        getCurrentLayoutId: getCurrentLayoutId,
        getCurrentTintId: getCurrentTintId,
        applyTheme: applyTheme,
        applyTapeStyle: applyTapeStyle,
        setMotif: setTapeMotif,
        setLayout: setTapeLayout,
        setTint: setTapeTint
    };

    var _previewStageEl = null;
    function ensureRealTapePreviewStage() {
        if (_previewStageEl) return _previewStageEl;
        var stage = document.createElement('div');
        stage.className = 'v13-tape-stage';
        stage.id = 'v13-tape-preview-stage';
        var head = document.createElement('div');
        head.className = 'v13-tape-stage-head';
        head.innerHTML = '<span>实时胶带舞台（复用正文真胶带引擎）</span><span>点击胶带试揭开 / 盖回</span>';
        var sent = document.createElement('div');
        sent.className = 'v13-tape-sentence';
        sent.appendChild(document.createTextNode('以现今正在发生的 '));
        if (typeof getPart === 'function' && getPart('tape')) {
            var t1 = getPart('tape').render({ inline: true, text: '地质作用规律' });
            t1.setAttribute('data-preview-tape', '1');
            sent.appendChild(t1);
            sent.appendChild(document.createTextNode('，解释历史地质记录，该原理也叫 '));
            var t2 = getPart('tape').render({ inline: true, text: '均变论' });
            t2.setAttribute('data-preview-tape', '2');
            sent.appendChild(t2);
            sent.appendChild(document.createTextNode('。'));
        } else {
            sent.innerHTML += '<span class="part-tape part-tape-inline" data-preview-tape="1"><span class="part-tape-cover tape-short">地质作用规律</span></span>，该原理也叫 <span class="part-tape part-tape-inline" data-preview-tape="2"><span class="part-tape-cover tape-short">均变论</span></span>。';
        }
        stage.appendChild(head);
        stage.appendChild(sent);
        _previewStageEl = stage;
        return stage;
    }

    function renderFocusRulesInto(host) {
        if (!host) return;
        var isFocus = document.body && document.body.classList.contains('layout-focus');
        var tol = (window.TrickyEngine && window.TrickyEngine.getTolerance) ? window.TrickyEngine.getTolerance() : 2;
        var grad = (window.TrickyEngine && window.TrickyEngine.getGraduation) ? window.TrickyEngine.getGraduation() : 2;
        var h = '';
        h += '<div class="v13-sec-cap"><span>① 阅读视图与翻题</span><span class="v13-wheel-tag">🖱️ 悬停滚轮直接切换</span></div>';
        h += '<div class="v13-mode-pair" data-wheel-group="focusLayout">';
        h +=   '<button type="button" class="v13-mode-card' + (!isFocus ? ' active' : '') + '" data-action="set-focus-layout" data-focus="0">' +
                 '<div class="v13-wf"><div class="v13-wf-side"></div><div class="v13-wf-col"><div class="v13-wf-bar"></div><div class="v13-wf-bar hi"></div><div class="v13-wf-bar"></div></div></div>' +
                 '<div><div class="v13-mode-name">长卷全览</div><div class="v13-mode-sub">目录常驻 + 聚焦线连刷</div></div>' +
               '</button>';
        h +=   '<button type="button" class="v13-mode-card' + (isFocus ? ' active' : '') + '" data-action="set-focus-layout" data-focus="1">' +
                 '<div class="v13-wf"><div class="v13-wf-stage"></div></div>' +
                 '<div><div class="v13-mode-name">单题专注</div><div class="v13-mode-sub">一屏一题 + 沉浸背诵</div></div>' +
               '</button>';
        h += '</div>';
        h += '<div class="v13-rows-wrap v13-focus-rules-rows">';
        h +=   '<div class="v13-p-row' + (!isFocus ? ' is-dim' : '') + '">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">自动易错入池</span><span class="v13-p-sub">' + (isFocus ? '防手滑容忍度 · 滚轮可切' : '单题专注生效') + '</span></div>' +
                 '<div class="v13-seg" data-wheel-group="trickyTol">' +
                   '<button type="button" class="' + (tol === 1 ? 'active' : '') + '" data-action="set-tricky-tol" data-val="1">错 1 次入池</button>' +
                   '<button type="button" class="' + (tol === 2 ? 'active' : '') + '" data-action="set-tricky-tol" data-val="2">错 2 次入池</button>' +
                 '</div>' +
               '</div>';
        h +=   '<div class="v13-p-row' + (!isFocus ? ' is-dim' : '') + '">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">自动易错毕业线</span><span class="v13-p-sub">' + (isFocus ? '连对次数移出 · 滚轮可切' : '单题专注生效') + '</span></div>' +
                 '<div class="v13-seg" data-wheel-group="trickyGrad">' +
                   [1, 2, 3].map(function(n) {
                       return '<button type="button" class="' + (grad === n ? 'active' : '') + '" data-action="set-tricky-grad" data-val="' + n + '">连对 ' + n + ' 次</button>';
                   }).join('') +
                 '</div>' +
               '</div>';
        h += '</div>';
        host.innerHTML = h;
    }
    window._v13RenderFocusRules = renderFocusRulesInto;

    function setTapeMotif(id) {
        if (!TapeMotifRegistry[id]) return;
        try { localStorage.setItem(MOTIF_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }
    function setTapeLayout(id) {
        if (!TapeLayoutRegistry[id]) return;
        try { localStorage.setItem(LAYOUT_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }
    function setTapeTint(id) {
        if (!TapeTintRegistry[id]) return;
        try { localStorage.setItem(TINT_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }

    window._v13ThemeApi = {
        getThemeOrder: function() { return _themeOrder.slice(); },
        getMotifOrder: function() { return _motifOrder.slice(); },
        getLayoutOrder: function() { return _layoutOrder.slice(); },
        getTintOrder: function() { return _tintOrder.slice(); },
        getCurrentThemeId: getCurrentThemeId,
        getCurrentMotifId: getCurrentMotifId,
        getCurrentLayoutId: getCurrentLayoutId,
        getCurrentTintId: getCurrentTintId,
        applyTheme: applyTheme,
        applyTapeStyle: applyTapeStyle,
        setMotif: setTapeMotif,
        setLayout: setTapeLayout,
        setTint: setTapeTint
    };

    var _previewStageEl = null;
    function ensureRealTapePreviewStage() {
        if (_previewStageEl) return _previewStageEl;
        var stage = document.createElement('div');
        stage.className = 'v13-tape-stage';
        stage.id = 'v13-tape-preview-stage';
        var head = document.createElement('div');
        head.className = 'v13-tape-stage-head';
        head.innerHTML = '<span>实时胶带舞台（复用正文真胶带引擎）</span><span>点击胶带试揭开 / 盖回</span>';
        var sent = document.createElement('div');
        sent.className = 'v13-tape-sentence';
        sent.appendChild(document.createTextNode('以现今正在发生的 '));
        if (typeof getPart === 'function' && getPart('tape')) {
            var t1 = getPart('tape').render({ inline: true, text: '地质作用规律' });
            t1.setAttribute('data-preview-tape', '1');
            sent.appendChild(t1);
            sent.appendChild(document.createTextNode('，解释历史地质记录，该原理也叫 '));
            var t2 = getPart('tape').render({ inline: true, text: '均变论' });
            t2.setAttribute('data-preview-tape', '2');
            sent.appendChild(t2);
            sent.appendChild(document.createTextNode('。'));
        } else {
            sent.innerHTML += '<span class="part-tape part-tape-inline" data-preview-tape="1"><span class="part-tape-cover tape-short">地质作用规律</span></span>，该原理也叫 <span class="part-tape part-tape-inline" data-preview-tape="2"><span class="part-tape-cover tape-short">均变论</span></span>。';
        }
        stage.appendChild(head);
        stage.appendChild(sent);
        _previewStageEl = stage;
        return stage;
    }

    function renderFocusRulesInto(host) {
        if (!host) return;
        var isFocus = document.body && document.body.classList.contains('layout-focus');
        var tol = (window.TrickyEngine && window.TrickyEngine.getTolerance) ? window.TrickyEngine.getTolerance() : 2;
        var grad = (window.TrickyEngine && window.TrickyEngine.getGraduation) ? window.TrickyEngine.getGraduation() : 2;
        var h = '';
        h += '<div class="v13-sec-cap"><span>① 阅读视图与翻题</span><span class="v13-wheel-tag">🖱️ 悬停滚轮直接切换</span></div>';
        h += '<div class="v13-mode-pair" data-wheel-group="focusLayout">';
        h +=   '<button type="button" class="v13-mode-card' + (!isFocus ? ' active' : '') + '" data-action="set-focus-layout" data-focus="0">' +
                 '<div class="v13-wf"><div class="v13-wf-side"></div><div class="v13-wf-col"><div class="v13-wf-bar"></div><div class="v13-wf-bar hi"></div><div class="v13-wf-bar"></div></div></div>' +
                 '<div><div class="v13-mode-name">长卷全览</div><div class="v13-mode-sub">目录常驻 + 聚焦线连刷</div></div>' +
               '</button>';
        h +=   '<button type="button" class="v13-mode-card' + (isFocus ? ' active' : '') + '" data-action="set-focus-layout" data-focus="1">' +
                 '<div class="v13-wf"><div class="v13-wf-stage"></div></div>' +
                 '<div><div class="v13-mode-name">单题专注</div><div class="v13-mode-sub">一屏一题 + 沉浸背诵</div></div>' +
               '</button>';
        h += '</div>';
        h += '<div class="v13-rows-wrap v13-focus-rules-rows">';
        h +=   '<div class="v13-p-row' + (!isFocus ? ' is-dim' : '') + '">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">自动易错入池</span><span class="v13-p-sub">' + (isFocus ? '防手滑容忍度 · 滚轮可切' : '单题专注生效') + '</span></div>' +
                 '<div class="v13-seg" data-wheel-group="trickyTol">' +
                   '<button type="button" class="' + (tol === 1 ? 'active' : '') + '" data-action="set-tricky-tol" data-val="1">错 1 次入池</button>' +
                   '<button type="button" class="' + (tol === 2 ? 'active' : '') + '" data-action="set-tricky-tol" data-val="2">错 2 次入池</button>' +
                 '</div>' +
               '</div>';
        h +=   '<div class="v13-p-row' + (!isFocus ? ' is-dim' : '') + '">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">自动易错毕业线</span><span class="v13-p-sub">' + (isFocus ? '连对次数移出 · 滚轮可切' : '单题专注生效') + '</span></div>' +
                 '<div class="v13-seg" data-wheel-group="trickyGrad">' +
                   [1, 2, 3].map(function(n) {
                       return '<button type="button" class="' + (grad === n ? 'active' : '') + '" data-action="set-tricky-grad" data-val="' + n + '">连对 ' + n + ' 次</button>';
                   }).join('') +
                 '</div>' +
               '</div>';
        h += '</div>';
        host.innerHTML = h;
    }
    window._v13RenderFocusRules = renderFocusRulesInto;

    function setTapeMotif(id) {
        if (!TapeMotifRegistry[id]) return;
        try { localStorage.setItem(MOTIF_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }
    function setTapeLayout(id) {
        if (!TapeLayoutRegistry[id]) return;
        try { localStorage.setItem(LAYOUT_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }
    function setTapeTint(id) {
        if (!TapeTintRegistry[id]) return;
        try { localStorage.setItem(TINT_KEY, id); } catch(err) {}
        applyTapeStyle();
        renderThemeSwitcher();
    }

    window._v13ThemeApi = {
        getThemeOrder: function() { return _themeOrder.slice(); },
        getMotifOrder: function() { return _motifOrder.slice(); },
        getLayoutOrder: function() { return _layoutOrder.slice(); },
        getTintOrder: function() { return _tintOrder.slice(); },
        getCurrentThemeId: getCurrentThemeId,
        getCurrentMotifId: getCurrentMotifId,
        getCurrentLayoutId: getCurrentLayoutId,
        getCurrentTintId: getCurrentTintId,
        applyTheme: applyTheme,
        applyTapeStyle: applyTapeStyle,
        setMotif: setTapeMotif,
        setLayout: setTapeLayout,
        setTint: setTapeTint
    };

    var _previewStageEl = null;
    function ensureRealTapePreviewStage() {
        if (_previewStageEl) return _previewStageEl;
        var stage = document.createElement('div');
        stage.className = 'v13-tape-stage';
        stage.id = 'v13-tape-preview-stage';
        var head = document.createElement('div');
        head.className = 'v13-tape-stage-head';
        head.innerHTML = '<span>实时胶带舞台（复用正文真胶带引擎）</span><span>点击胶带试揭开 / 盖回</span>';
        var sent = document.createElement('div');
        sent.className = 'v13-tape-sentence';
        sent.appendChild(document.createTextNode('以现今正在发生的 '));
        if (typeof getPart === 'function' && getPart('tape')) {
            var t1 = getPart('tape').render({ inline: true, text: '地质作用规律' });
            t1.setAttribute('data-preview-tape', '1');
            sent.appendChild(t1);
            sent.appendChild(document.createTextNode('，解释历史地质记录，该原理也叫 '));
            var t2 = getPart('tape').render({ inline: true, text: '均变论' });
            t2.setAttribute('data-preview-tape', '2');
            sent.appendChild(t2);
            sent.appendChild(document.createTextNode('。'));
        } else {
            sent.innerHTML += '<span class="part-tape part-tape-inline" data-preview-tape="1"><span class="part-tape-cover tape-short">地质作用规律</span></span>，该原理也叫 <span class="part-tape part-tape-inline" data-preview-tape="2"><span class="part-tape-cover tape-short">均变论</span></span>。';
        }
        stage.appendChild(head);
        stage.appendChild(sent);
        _previewStageEl = stage;
        return stage;
    }

    function renderFocusRulesInto(host) {
        if (!host) return;
        var isFocus = document.body && document.body.classList.contains('layout-focus');
        var tol = (window.TrickyEngine && window.TrickyEngine.getTolerance) ? window.TrickyEngine.getTolerance() : 2;
        var grad = (window.TrickyEngine && window.TrickyEngine.getGraduation) ? window.TrickyEngine.getGraduation() : 2;
        var h = '';
        h += '<div class="v13-sec-cap"><span>① 阅读视图与翻题</span><span class="v13-wheel-tag">🖱️ 悬停滚轮直接切换</span></div>';
        h += '<div class="v13-mode-pair" data-wheel-group="focusLayout">';
        h +=   '<button type="button" class="v13-mode-card' + (!isFocus ? ' active' : '') + '" data-action="set-focus-layout" data-focus="0">' +
                 '<div class="v13-wf"><div class="v13-wf-side"></div><div class="v13-wf-col"><div class="v13-wf-bar"></div><div class="v13-wf-bar hi"></div><div class="v13-wf-bar"></div></div></div>' +
                 '<div><div class="v13-mode-name">长卷全览</div><div class="v13-mode-sub">目录常驻 + 聚焦线连刷</div></div>' +
               '</button>';
        h +=   '<button type="button" class="v13-mode-card' + (isFocus ? ' active' : '') + '" data-action="set-focus-layout" data-focus="1">' +
                 '<div class="v13-wf"><div class="v13-wf-stage"></div></div>' +
                 '<div><div class="v13-mode-name">单题专注</div><div class="v13-mode-sub">一屏一题 + 沉浸背诵</div></div>' +
               '</button>';
        h += '</div>';
        h += '<div class="v13-rows-wrap v13-focus-rules-rows">';
        h +=   '<div class="v13-p-row' + (!isFocus ? ' is-dim' : '') + '">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">自动易错入池</span><span class="v13-p-sub">' + (isFocus ? '防手滑容忍度 · 滚轮可切' : '单题专注生效') + '</span></div>' +
                 '<div class="v13-seg" data-wheel-group="trickyTol">' +
                   '<button type="button" class="' + (tol === 1 ? 'active' : '') + '" data-action="set-tricky-tol" data-val="1">错 1 次入池</button>' +
                   '<button type="button" class="' + (tol === 2 ? 'active' : '') + '" data-action="set-tricky-tol" data-val="2">错 2 次入池</button>' +
                 '</div>' +
               '</div>';
        h +=   '<div class="v13-p-row' + (!isFocus ? ' is-dim' : '') + '">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">自动易错毕业线</span><span class="v13-p-sub">' + (isFocus ? '连对次数移出 · 滚轮可切' : '单题专注生效') + '</span></div>' +
                 '<div class="v13-seg" data-wheel-group="trickyGrad">' +
                   [1, 2, 3].map(function(n) {
                       return '<button type="button" class="' + (grad === n ? 'active' : '') + '" data-action="set-tricky-grad" data-val="' + n + '">连对 ' + n + ' 次</button>';
                   }).join('') +
                 '</div>' +
               '</div>';
        h += '</div>';
        host.innerHTML = h;
    }
    window._v13RenderFocusRules = renderFocusRulesInto;

    function renderThemeSwitcher() {
        var wrap = document.getElementById('settings-theme-switcher');
        if (!wrap) return;
        var curTheme = getCurrentThemeId();
        var curMotif = getCurrentMotifId();
        var curLayout = getCurrentLayoutId();
        var curTint = getCurrentTintId();
        var isPattern = TapeMotifRegistry[curMotif] && TapeMotifRegistry[curMotif].isPattern;

        var stage = ensureRealTapePreviewStage();
        var controls = document.getElementById('v13-appear-controls');
        if (!controls) {
            wrap.innerHTML = '';
            wrap.appendChild(stage);
            controls = document.createElement('div');
            controls.id = 'v13-appear-controls';
            controls.className = 'v13-appear-controls';
            wrap.appendChild(controls);
        } else if (!wrap.contains(stage)) {
            wrap.insertBefore(stage, controls);
        }

        var themeMeta = {
            'warm-paper': { bg: '#faf5eb', fg: '#3a322e', sub: '护眼阅读' },
            'pure-white': { bg: '#ffffff', fg: '#1a1f29', sub: '清爽高对比' },
            'night-ink':  { bg: '#181c24', fg: '#e6e9ef', sub: '夜间专注' }
        };

        var h = '';
        h += '<div>';
        h +=   '<div class="v13-sec-cap"><span>界面皮肤</span><span class="v13-wheel-tag">🖱️ 悬停滚轮可切</span></div>';
        h +=   '<div class="v13-theme-grid" data-wheel-group="theme">';
        _themeOrder.forEach(function(id) {
            var t = ThemeRegistry[id];
            var m = themeMeta[id] || { bg: '#fff', fg: '#333', sub: '' };
            h += '<button type="button" class="v13-theme-card' + (id === curTheme ? ' active' : '') + '" data-action="set-theme" data-theme-id="' + id + '">' +
                   '<span class="v13-theme-swatch" style="background:' + m.bg + ';color:' + m.fg + '">Aa</span>' +
                   '<div><div class="v13-theme-name">' + t.name + '</div><div class="v13-theme-sub">' + m.sub + '</div></div>' +
                 '</button>';
        });
        h +=   '</div>';
        h += '</div>';

        h += '<div class="v13-rows-wrap">';
        h +=   '<div class="v13-p-row">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">胶带元素</span><span class="v13-p-sub">滚轮切换 6 种底纹</span></div>' +
                 '<div class="v13-seg v13-seg-wrap" data-wheel-group="motif">';
        _motifOrder.forEach(function(id) {
            var m = TapeMotifRegistry[id];
            h += '<button type="button" class="' + (id === curMotif ? 'active' : '') + '" data-action="set-tape-motif" data-motif-id="' + id + '">' + m.label + '</button>';
        });
        h +=     '</div>' +
               '</div>';

        h +=   '<div class="v13-p-row' + (!isPattern ? ' is-dim' : '') + '">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">排布方式</span><span class="v13-p-sub">' + (isPattern ? '防裁切 4 种排布 · 滚轮可切' : '纯磨砂/微织纹无需排布') + '</span></div>' +
                 '<div class="v13-seg" data-wheel-group="layout">';
        _layoutOrder.forEach(function(id) {
            var l = TapeLayoutRegistry[id];
            h += '<button type="button" class="' + (id === curLayout ? 'active' : '') + '" data-action="set-tape-layout" data-layout-id="' + id + '">' + l.label + '</button>';
        });
        h +=     '</div>' +
               '</div>';

        h +=   '<div class="v13-p-row' + (!isPattern ? ' is-dim' : '') + '">' +
                 '<div class="v13-p-lbl"><span class="v13-p-main">花纹配色</span><span class="v13-p-sub">' + (isPattern ? '5 种花纹色 · 滚轮可切' : '纯磨砂/微织纹随皮肤') + '</span></div>' +
                 '<div class="v13-seg v13-seg-tints" data-wheel-group="tint">';
        _tintOrder.forEach(function(id) {
            var c = TapeTintRegistry[id];
            h += '<button type="button" class="' + (id === curTint ? 'active' : '') + '" data-action="set-tape-tint" data-tint-id="' + id + '"><span class="v13-tint-dot" style="background:' + c.dot + '"></span>' + c.label + '</button>';
        });
        h +=     '</div>' +
               '</div>';
        h += '</div>';

        controls.innerHTML = h;

        var focusHost = document.getElementById('v13-focus-rules-host');
        if (focusHost) renderFocusRulesInto(focusHost);
        if (typeof window._v13SyncModeDims === 'function') window._v13SyncModeDims();
    }

    document.addEventListener('click', function(e) {
        var btn = e.target.closest('[data-action="set-theme"]');
        if (btn) { applyTheme(btn.getAttribute('data-theme-id')); return; }

        var fl = e.target.closest('[data-action="set-focus-layout"]');
        if (fl) {
            var wantFocus = fl.getAttribute('data-focus') === '1';
            if (typeof window.setFocusMode === 'function') window.setFocusMode(wantFocus);
            renderThemeSwitcher();
            return;
        }
        var tt = e.target.closest('[data-action="set-tricky-tol"]');
        if (tt && window.TrickyEngine) {
            window.TrickyEngine.setTolerance(parseInt(tt.getAttribute('data-val'), 10) || 2);
            renderThemeSwitcher();
            return;
        }
        var tg = e.target.closest('[data-action="set-tricky-grad"]');
        if (tg && window.TrickyEngine) {
            window.TrickyEngine.setGraduation(parseInt(tg.getAttribute('data-val'), 10) || 2);
            renderThemeSwitcher();
            return;
        }
        var mb = e.target.closest('[data-action="set-tape-motif"]');
        if (mb) { setTapeMotif(mb.getAttribute('data-motif-id')); return; }
        var lb = e.target.closest('[data-action="set-tape-layout"]');
        if (lb) { setTapeLayout(lb.getAttribute('data-layout-id')); return; }
        var tb = e.target.closest('[data-action="set-tape-tint"]');
        if (tb) { setTapeTint(tb.getAttribute('data-tint-id')); return; }
    });

    function initThemeSystem() {
        applyTheme(getCurrentThemeId());
    }
    window.applyTheme = applyTheme;
    window.renderThemeSwitcher = renderThemeSwitcher;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initThemeSystem);
    } else {
        initThemeSystem();
    }
})();
</script>
