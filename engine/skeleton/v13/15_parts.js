<script>
// ==================== V12.2 零件定义（全量接入主题变量，零裸硬编码） ====================
// 由骨架加载，在模块渲染前完成注册
// 每个零件带 .part-xxx 前缀，不污染全局

(function() {

// ─── 重置按钮 ───
registerPart('reset-btn', {
    css: '.part-reset-btn { padding: 6px 14px; border: 1.5px solid var(--btn-border); border-radius: 14px; background: var(--btn-soft-bg); cursor: pointer; font-size: 0.75rem; font-weight: 600; color: var(--btn-soft-text); font-family: inherit; text-align: center; box-sizing: border-box; white-space: nowrap; flex-shrink: 0; transition: transform 0.1s, background-color 0.2s, border-color 0.2s; } .part-reset-btn:active { transform: scale(0.95); } .part-reset-btn:hover { background: var(--hover-bg); }',
    render: function(config) {
        var btn = document.createElement('button');
        btn.className = 'part-reset-btn';
        if (config.className) btn.className += ' ' + config.className;
        btn.textContent = config.label || '\uD83D\uDD04 \u91CD\u7F6E';
        if (config.onClick) {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                config.onClick();
            });
        }
        return btn;
    }
});

// ─── 提交按钮 ───
registerPart('submit-btn', {
    css: '.part-submit-btn { display: inline-block; padding: 6px 16px; border: 1.5px solid var(--btn-bg); border-radius: 14px; background: var(--btn-bg); cursor: pointer; font-size: 0.78rem; font-weight: 600; color: var(--btn-text); font-family: inherit; text-align: center; box-sizing: border-box; white-space: nowrap; transition: transform 0.1s; } .part-submit-btn:active { transform: scale(0.95); } .part-submit-btn:disabled { opacity: 0.5; cursor: default; }',
    render: function(config) {
        var btn = document.createElement('button');
        btn.className = 'part-submit-btn';
        btn.textContent = config.label || '\uD83D\uDC41\uFE0F \u663E\u793A\u7B54\u6848';
        if (config.onClick) {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                config.onClick();
            });
        }
        if (config.disabled) btn.disabled = true;
        return btn;
    }
});

// ─── 乱序按钮 ───
registerPart('shuffle-btn', {
    css: '.part-shuffle-btn { display: inline-block; padding: 5px 12px; border: 1.5px solid var(--btn-border); border-radius: 14px; background: var(--btn-soft-bg); cursor: pointer; font-size: 0.75rem; font-weight: 600; color: var(--btn-soft-text); font-family: inherit; white-space: nowrap; transition: transform 0.1s; } .part-shuffle-btn:active { transform: scale(0.95); }',
    render: function(config) {
        var btn = document.createElement('button');
        btn.className = 'part-shuffle-btn';
        btn.textContent = config.label || '\uD83D\uDD00 \u4E71\u5E8F';
        if (config.onClick) {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                config.onClick();
            });
        }
        return btn;
    }
});

// ─── 通用内容按钮（解析等） ───
registerPart('info-btn', {
    css: '.part-info-btn { display: inline-block; padding: 5px 12px; border: 1.5px solid var(--aux-btn-border); border-radius: 14px; background: var(--aux-btn-bg); cursor: pointer; font-size: 0.78rem; font-weight: 600; color: var(--aux-btn-text); font-family: inherit; white-space: nowrap; width: fit-content; transition: transform 0.1s; } .part-info-btn:active { transform: scale(0.95); }',
    render: function(config) {
        var btn = document.createElement('button');
        btn.className = 'part-info-btn';
        btn.textContent = config.label || '\uD83D\uDCA1 \u89E3\u6790';
        if (config.onClick) {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                config.onClick(e, btn);
            });
        }
        return btn;
    }
});

// ─── 提示按钮 ───
registerPart('hint-btn', {
    css: '.part-hint-btn { display: inline-block; padding: 5px 12px; border: 1.5px solid var(--submit-border); border-radius: 10px; background: var(--submit-bg); cursor: pointer; font-size: 0.8rem; font-weight: 600; color: var(--submit-text); font-family: inherit; transition: transform 0.1s; } .part-hint-btn:active { transform: scale(0.95); }',
    render: function(config) {
        var btn = document.createElement('button');
        btn.className = 'part-hint-btn';
        btn.textContent = config.label || '\uD83D\uDCA1 \u63D0\u793A';
        if (config.onClick) {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                config.onClick(btn);
            });
        }
        return btn;
    }
});

// ─── 题目标题容器 ───
registerPart('question-stem', {
    css: '.part-q-stem { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-weight: 700; color: var(--accent); line-height: 1.7; margin-bottom: 10px; } .part-q-stem .part-q-num { color: var(--q-num); margin-right: 4px; } .part-q-stem .part-q-answer { margin-left: auto; text-align: right; display: inline-flex; align-items: center; gap: 2px; }',
    render: function(config) {
        var div = document.createElement('div');
        div.className = 'part-q-stem';
        var numSpan = document.createElement('span');
        numSpan.className = 'part-q-num';
        numSpan.textContent = (config.index || 0) + 1 + '.';
        div.appendChild(numSpan);
        if (config.question) {
            var textSpan = document.createElement('span');
            textSpan.innerHTML = ' ' + config.question;
            div.appendChild(textSpan);
        }
        if (config.children) {
            config.children.forEach(function(child) {
                if (typeof child === 'string') {
                    div.innerHTML += child;
                } else if (child instanceof HTMLElement) {
                    div.appendChild(child);
                }
            });
        }
        return div;
    }
});

function spawnInlineTapeGhost(el, mode, onDone) {
    if (!el || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        if (typeof onDone === 'function') onDone();
        return false;
    }
    var rects = el.getClientRects();
    var validRects = [];
    if (rects && rects.length) {
        for (var i = 0; i < rects.length; i++) {
            if (rects[i].width >= 2 && rects[i].height >= 2) validRects.push(rects[i]);
        }
    }
    if (!validRects.length) {
        if (typeof onDone === 'function') onDone();
        return false;
    }
    var sx = window.scrollX || window.pageXOffset || 0;
    var sy = window.scrollY || window.pageYOffset || 0;
    var remaining = validRects.length;
    var doneCalled = false;
    var ghosts = [];
    var finishAll = function() {
        if (doneCalled) return;
        doneCalled = true;
        if (typeof onDone === 'function') onDone();
        if (mode === 'land') {
            requestAnimationFrame(function() {
                ghosts.forEach(function(g) { g.classList.add('ghost-fadeout'); });
                setTimeout(function() {
                    ghosts.forEach(function(g) {
                        if (g.parentNode) g.parentNode.removeChild(g);
                    });
                }, 90);
            });
        }
    };
    validRects.forEach(function(r, idx) {
        var ghost = document.createElement('span');
        ghost.className = mode === 'land' ? 'tape-ghost-clone landing' : 'tape-ghost-clone';
        ghost.style.left = (r.left + sx) + 'px';
        ghost.style.top = (r.top + sy) + 'px';
        ghost.style.width = r.width + 'px';
        ghost.style.height = r.height + 'px';
        if (idx > 0) ghost.style.animationDelay = (idx * 40) + 'ms';
        document.body.appendChild(ghost);
        ghosts.push(ghost);
        var cleaned = false;
        var cleanup = function() {
            if (cleaned) return;
            cleaned = true;
            if (mode !== 'land' && ghost.parentNode) ghost.parentNode.removeChild(ghost);
            remaining--;
            if (remaining <= 0) finishAll();
        };
        ghost.addEventListener('animationend', cleanup, { once: true });
        setTimeout(cleanup, mode === 'land' ? 520 : 650);
    });
    return true;
}

// ─── 胶带（全新主题化遮罩：无摩尔纹、判断题固定等宽防剧透） ───
registerPart('tape', {
    css: '.part-tape { position: relative; display: inline-block; vertical-align: middle; margin: 0 3px; overflow: hidden; border-radius: 5px; } ' +
        '.part-tape .part-tape-answer { display: inline-flex; align-items: center; justify-content: center; padding: 3px 9px; min-width: 24px; text-align: center; font-weight: 700; color: var(--tape-answer); border-radius: 5px; cursor: pointer; user-select: none; box-sizing: border-box; } ' +
        '.part-tape .part-tape-answer.is-true { color: var(--correct); } ' +
        '.part-tape .part-tape-answer.is-false { color: var(--wrong); } ' +
        '.part-tape .part-tape-cover { position: absolute; inset: 0; z-index: 10; cursor: pointer; border-radius: 5px; background-color: var(--tape-color); border: 1px solid var(--tape-border); background-image: var(--tape-pattern, none); background-size: var(--tape-pattern-size, 18px 18px); box-shadow: var(--tape-edge-shadow); transition: opacity 0.22s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease; } ' +
        '.part-tape .part-tape-cover:hover { box-shadow: var(--tape-hover-shadow); } ' +
        '.part-tape .part-tape-cover.revealed { opacity: 0; transform: translateY(-4px) scale(0.92); pointer-events: auto; } ' +
        '.part-tape .part-tape-cover.restoring { animation: tapeRestore 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards; } ' +
        '.part-tape.part-tape-judge { width: 38px; height: 26px; vertical-align: -5px; margin: 0 2px; } ' +
        '.part-tape.part-tape-judge .part-tape-answer { width: 100%; height: 100%; padding: 0; min-width: 0; font-size: 1rem; font-weight: 800; line-height: 1; } ' +
        '@keyframes tapeRestore { 0%{opacity:0;transform:translateY(-4px) scale(0.92)} 100%{opacity:1;transform:translateY(0) scale(1)} }',
    render: function(config) {
        var wrap = document.createElement('span');
        var cls = 'part-tape';
        if (config.inline) cls += ' part-tape-inline';
        if (config.variant === 'judge') cls += ' part-tape-judge';
        wrap.className = cls;
        var cover = document.createElement('span');
        cover.className = 'part-tape-cover';
        if (config.inline) {
            var _txt = config.text || '';
            cover.textContent = _txt;
            if (_txt.trim().length <= 10) cover.classList.add('tape-short');
        } else {
            var answer = document.createElement('span');
            answer.className = 'part-tape-answer' + (config.answerClass ? ' ' + config.answerClass : '');
            answer.textContent = config.text || '';
            wrap.appendChild(answer);
        }
        if (config.onReveal) {
            cover.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                this.classList.toggle('revealed');
                config.onReveal(this.classList.contains('revealed'));
            });
        } else {
            cover.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                if (this.classList.contains('ghost-landing')) return;
                if (this.classList.contains('revealed')) {
                    if (config.inline) {
                        var _el = this;
                        _el.classList.add('ghost-landing');
                        spawnInlineTapeGhost(_el, 'land', function() {
                            _el.classList.add('ghost-land-snap');
                            _el.classList.remove('revealed');
                            _el.classList.remove('ghost-landing');
                            void _el.offsetWidth;
                            requestAnimationFrame(function() {
                                requestAnimationFrame(function() {
                                    _el.classList.remove('ghost-land-snap');
                                });
                            });
                            if (typeof updateStats === 'function') updateStats();
                            if (typeof saveProgress === 'function') saveProgress();
                        });
                    } else {
                        this.classList.remove('revealed');
                        this.classList.add('restoring');
                        var _t = this;
                        setTimeout(function(){ _t.classList.remove('restoring'); }, 300);
                    }
                } else {
                    if (config.inline) {
                        spawnInlineTapeGhost(this, 'peel');
                        this.classList.add('ghost-peeling');
                        this.classList.add('revealed');
                        this.classList.remove('restoring');
                        var _el2 = this;
                        requestAnimationFrame(function() {
                            requestAnimationFrame(function() {
                                _el2.classList.remove('ghost-peeling');
                            });
                        });
                    } else {
                        this.classList.add('revealed');
                        this.classList.remove('restoring');
                    }
                }
            });
        }
        wrap.appendChild(cover);
        return wrap;
    }
});

// ─── 枝干胶带（全量主题化） ───
registerPart('branch-tape', {
    css: '.part-branch-tape { display: inline-block; cursor: pointer; text-align: left; background-color: var(--tape-color); border: 1px solid var(--tape-border); background-image: var(--tape-pattern, none); background-size: var(--tape-pattern-size, 18px 18px); color: transparent; user-select: none; box-shadow: var(--tape-edge-shadow); border-radius: 5px; padding: 5px 16px; font-size: 0.88rem; font-weight: 600; transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1); box-sizing: border-box; } .part-branch-tape:hover { transform: translateY(-1px); box-shadow: var(--tape-hover-shadow); } .part-branch-tape.revealed { background: var(--stem-bg); border-color: var(--card-border); color: var(--accent); box-shadow: none; }',
    render: function(config) {
        var tape = document.createElement('span');
        tape.className = 'part-branch-tape';
        tape.textContent = config.text || '';
        if (config.onExpand) {
            tape.addEventListener('click', function(e) {
                e.stopPropagation();
                var isRevealed = this.classList.contains('revealed');
                if (!isRevealed) {
                    this.classList.add('revealed');
                }
                config.onExpand(this, !isRevealed);
            });
        }
        return tape;
    }
});

// ─── 翻卡（全量主题化） ───
registerPart('flip-card', {
    css: '.part-flip-card { perspective: 1000px; cursor: pointer; } .part-flip-card .part-flip-inner { display: grid; transition: transform 0.5s; transform-style: preserve-3d; } .part-flip-card.flipped .part-flip-inner { transform: rotateY(180deg); } .part-flip-front, .part-flip-back { grid-area: 1 / 1 / 2 / 2; backface-visibility: hidden; border-radius: 8px; padding: 14px; font-size: 0.95rem; line-height: 1.7; } .part-flip-front { background: var(--flip-front-bg); border: 1.5px solid var(--flip-front-border); font-weight: 700; color: var(--flip-front-text); text-align: center; min-height: 60px; display: flex; flex-direction: column; align-items: center; justify-content: center; } .part-flip-back { background: var(--flip-back-bg); border: 1.5px solid var(--flip-back-border); color: var(--flip-back-text); text-align: left; transform: rotateY(180deg); line-height: 1.8; }',
    render: function(config) {
        var card = document.createElement('div');
        card.className = 'part-flip-card';
        if (config.width) card.style.width = config.width;
        if (config.margin) card.style.margin = config.margin;
        
        var inner = document.createElement('div');
        inner.className = 'part-flip-inner';
        
        var front = document.createElement('div');
        front.className = 'part-flip-front';
        front.innerHTML = config.front || '\u70B9\u51FB\u7FFB\u5F00';
        
        var back = document.createElement('div');
        back.className = 'part-flip-back';
        if (typeof config.back === 'string') {
            back.innerHTML = config.back;
        } else if (config.back instanceof HTMLElement) {
            back.appendChild(config.back);
        }
        
        inner.appendChild(front);
        inner.appendChild(back);
        card.appendChild(inner);
        
        card.addEventListener('click', function(e) {
            if (config.preventFlip && config.preventFlip(e)) return;
            this.classList.toggle('flipped');
        });
        
        return card;
    }
});

// ─── 正误标记 ───
registerPart('feedback-badge', {
    css: '.part-feedback-badge { font-weight: 700; text-align: center; margin: 8px 0 4px; font-size: 0.85rem; display: none; padding: 4px 10px; border-radius: 6px; } .part-feedback-badge.show { display: block; } .part-feedback-badge.correct { color: var(--correct); background: var(--opt-correct-bg); } .part-feedback-badge.wrong { color: var(--wrong); background: var(--wrong-list-bg); } .part-feedback-badge.partial { color: var(--missed); background: var(--opt-missed-reveal-bg); }',
    render: function(config) {
        var badge = document.createElement('div');
        badge.className = 'part-feedback-badge';
        if (config.type) badge.classList.add(config.type);
        if (config.text) badge.textContent = config.text;
        if (config.show) badge.classList.add('show');
        return badge;
    }
});

// ─── 模式开关 ───
registerPart('mode-switch', {
    css: '.part-mode-switch { display: flex; align-items: center; gap: 6px; font-size: 0.78rem; } .part-mode-switch .part-mode-label { color: var(--text-muted); flex-shrink: 0; } .part-mode-btn { padding: 4px 11px; border: 1px solid var(--btn-border); border-radius: 10px; cursor: pointer; font-size: 0.72rem; font-family: inherit; font-weight: 600; transition: background 0.2s, color 0.2s, border-color 0.2s; } .part-mode-btn.active { background: var(--btn-bg); color: var(--btn-text); border-color: var(--btn-bg); } .part-mode-btn.inactive { background: var(--btn-soft-bg); color: var(--btn-soft-text); }',
    render: function(config) {
        var bar = document.createElement('div');
        bar.className = 'part-mode-switch';
        
        if (config.label) {
            var label = document.createElement('span');
            label.className = 'part-mode-label';
            label.textContent = config.label + '\uFF1A';
            bar.appendChild(label);
        }
        
        (config.options || []).forEach(function(opt, i) {
            var btn = document.createElement('button');
            btn.className = 'part-mode-btn ' + (config.current === i ? 'active' : 'inactive');
            btn.textContent = opt;
            btn.addEventListener('click', function() {
                if (config.onChange) config.onChange(i);
            });
            bar.appendChild(btn);
        });
        
        return bar;
    }
});

// ─── 反馈行（占位块 + 反馈文字 + 按钮列，确保文字居中） ───
registerPart('feedback-row', {
    css: '.part-feedback-row { display: flex; align-items: flex-start; gap: 8px; width: 100%; margin-top: 10px; } .part-feedback-placeholder { width: 70px; flex-shrink: 0; visibility: hidden; } .part-feedback-body { flex: 1; min-width: 0; } .part-feedback-actions { display: flex; flex-direction: column; gap: 2px; width: 70px; flex-shrink: 0; align-items: flex-end; margin-right: 4px; } .part-feedback-actions .btn-reset-q { width: 100%; min-width: 0; }',
    render: function(config) {
        var row = document.createElement('div');
        row.className = 'part-feedback-row';
        var ph = document.createElement('div');
        ph.className = 'part-feedback-placeholder';
        row.appendChild(ph);
        var body = document.createElement('div');
        body.className = 'part-feedback-body';
        if (config.feedback) body.appendChild(config.feedback);
        row.appendChild(body);
        var acts = document.createElement('div');
        acts.className = 'part-feedback-actions';
        if (config.buttons && config.buttons.length > 0) {
            config.buttons.forEach(function(btn) { acts.appendChild(btn); });
        }
        row.appendChild(acts);
        return row;
    }
});

// ─── 通用解耦解析通路（v12.3 红线：点按钮→按钮隐藏+展开解析；点解析→收起+恢复按钮） ───
registerPart('explain-toggle', {
    css: '.part-explain-panel { display: none; cursor: pointer; margin-top: 8px; padding: 8px 12px; background: var(--explain-bg, #fef9e7); border-left: 3px solid var(--explain-border, #c9a040); border-radius: 0 6px 6px 0; font-size: 0.82rem; color: var(--explain-text, #5c4a1a); line-height: 1.7; text-align: left; } .part-explain-panel.show { display: block; } .part-explain-btn-hidden { display: none !important; }',
    render: function(config) {
        config = config || {};
        var label = config.label || '\uD83D\uDCA1 \u89E3\u6790';
        var initialVisible = (config.initialVisible !== false);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = (config.btnClass || 'part-info-btn') + (initialVisible ? ' show' : '');
        btn.textContent = label;
        btn.setAttribute('data-part', 'explain-toggle-btn');
        btn.setAttribute('data-initial-visible', initialVisible ? 'true' : 'false');
        if (config.dataAction) btn.setAttribute('data-action', config.dataAction);
        if (!initialVisible) btn.style.display = 'none';

        var panel = document.createElement('div');
        panel.className = 'explain-text part-explain-panel';
        panel.innerHTML = config.html || '';
        panel.setAttribute('data-part', 'explain-toggle-panel');
        panel.setAttribute('data-initial-visible', initialVisible ? 'true' : 'false');
        panel.setAttribute('title', '\u70B9\u51FB\u6536\u8D77\u89E3\u6790');

        function expand() {
            btn.classList.remove('show');
            btn.classList.add('part-explain-btn-hidden');
            btn.style.display = 'none';
            panel.classList.add('show');
        }
        function collapse() {
            panel.classList.remove('show');
            btn.classList.remove('part-explain-btn-hidden');
            btn.style.display = '';
            btn.classList.add('show');
        }
        function showButton() {
            if (panel.classList.contains('show')) return;
            btn.classList.remove('part-explain-btn-hidden');
            btn.style.display = '';
            btn.classList.add('show');
        }
        function hideAll() {
            panel.classList.remove('show');
            if (initialVisible) {
                btn.classList.remove('part-explain-btn-hidden');
                btn.style.display = '';
                btn.classList.add('show');
            } else {
                btn.classList.remove('show');
                btn.classList.add('part-explain-btn-hidden');
                btn.style.display = 'none';
            }
        }

        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            expand();
            if (typeof saveProgress === 'function') saveProgress();
        });
        panel.addEventListener('click', function(e) {
            e.stopPropagation();
            collapse();
            if (typeof saveProgress === 'function') saveProgress();
        });

        var ctrl = {
            button: btn,
            panel: panel,
            expand: expand,
            collapse: collapse,
            showButton: showButton,
            hideAll: hideAll
        };
        btn._explainController = ctrl;
        panel._explainController = ctrl;
        return ctrl;
    }
});

})();
</script>
