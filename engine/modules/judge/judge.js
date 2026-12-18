<script>
    // 注册自己到骨架
    if (typeof registerModule === "function") {
        registerModule("judge", function(items, id) { renderJudge(document.getElementById(id), items); });
    }

// ==================== 判断题模块（使用零件） ====================

function renderJudge(container, judgeArray) {
    container.innerHTML = '';
    judgeArray.forEach(function(item, idx) {
        var block = document.createElement('div');
        block.className = 'question-block';
        block.setAttribute('data-answer', item.answer ? 'true' : 'false');
        block.dataset.judgeId = item.id;

        // ─── 题目标题 + 胶带（使用零件） ───
        if (typeof getPart === 'function') {
            // 使用零件系统
            var tape = getPart('tape').render({
                text: item.answer ? '\u2713' : '\u2717',
                variant: 'judge',
                answerClass: item.answer ? 'is-true' : 'is-false',
                onReveal: function(revealed) {
                    var eb = block.querySelector('.part-info-btn');
                    var et = block.querySelector('.explain-text');
                    if (revealed) {
                        if (eb) eb.style.display = 'block';
                    } else {
                        // 胶带盖上：隐藏按钮 + 关闭解析
                        if (eb) eb.style.display = 'none';
                        if (et) et.classList.remove('show');
                    }
                }
            });
            var answerWrap = document.createElement('span');
            answerWrap.className = 'part-q-answer';
            answerWrap.style.marginLeft = 'auto';
            answerWrap.appendChild(document.createTextNode('\uff08'));
            answerWrap.appendChild(tape);
            answerWrap.appendChild(document.createTextNode('\uff09'));

            var qTitle = getPart('question-stem').render({
                index: idx,
                question: item.question,
            });
            qTitle.appendChild(answerWrap);
            block.appendChild(qTitle);

            // 解析按钮（仅在存在解析内容时显示）
            if (item.explain) {
                var expCtrl = getPart('explain-toggle').render({
                    html: item.explain,
                    label: '\uD83D\uDCA1 \u89E3\u6790',
                    btnClass: 'part-info-btn',
                    initialVisible: false
                });
                block.appendChild(expCtrl.button);
                block.appendChild(expCtrl.panel);
            }
        } else {
            // 无骨架：原有逻辑
            var qTitle = document.createElement('div');
            qTitle.className = 'q-title';
            var qNumSpan = document.createElement('span');
            qNumSpan.className = 'q-num';
            qNumSpan.textContent = (idx + 1) + '.';
            qTitle.appendChild(qNumSpan);
            var questionSpan = document.createElement('span');
            questionSpan.innerHTML = ' ' + item.question;
            qTitle.appendChild(questionSpan);
            var answerArea = document.createElement('span');
            answerArea.className = 'q-answer-area';
            answerArea.innerHTML = '\uff08<span class="fill-blank"><span class="answer-text">' + (item.answer ? '\u2713' : '\u2717') + '</span><span class="tape-cover"></span></span>\uff09';
            qTitle.appendChild(answerArea);
            block.appendChild(qTitle);
            var explainBtn = document.createElement('button');
            explainBtn.className = 'explain-btn';
            explainBtn.textContent = '\uD83D\uDCA1 \u89E3\u6790';
            block.appendChild(explainBtn);
            var explainText = document.createElement('div');
            explainText.className = 'explain-text';
            explainText.innerHTML = item.explain;
            block.appendChild(explainText);

            // 旧版胶带点击
            setTimeout(function(){
                block.querySelectorAll(".tape-cover").forEach(function(t){
                    if(!t.hasAttribute("data-bound")){
                        t.setAttribute("data-bound","true");
                        t.addEventListener("click",function(e){
                            e.preventDefault();e.stopPropagation();
                            if (typeof toggleTape === 'function') toggleTape(this);
                            else {
                                if (this.classList.contains('revealed')) {
                                    this.classList.remove('revealed');
                                    this.classList.add('restoring');
                                    var _t = this;
                                    setTimeout(function(){ _t.classList.remove('restoring'); }, 420);
                                } else {
                                    this.classList.add('revealed');
                                    this.classList.remove('restoring');
                                }
                            }
                        });
                    }
                });
            },0);
        }

        container.appendChild(block);
    });
}

function showAnswer_judge(blockIdx) {
    var all = document.querySelectorAll('.question-block[data-answer]');
    var block = all[blockIdx];
    if (!block) return;
    // 用 part 类名或旧类名
    var tape = block.querySelector('.part-tape-cover') || block.querySelector('.tape-cover');
    if (tape) { tape.classList.add('revealed'); tape.classList.remove('restoring'); }
    var eb = block.querySelector('.part-info-btn, .explain-btn');
    if (eb) { eb.style.display = 'inline-block'; eb.classList.add('show'); }
}

function saveSnapshot_judge(blockIdx) {
    var all = document.querySelectorAll('.question-block[data-answer]');
    var block = all[blockIdx];
    if (!block) return null;
    var tape = block.querySelector('.part-tape-cover, .tape-cover');
    var eb = block.querySelector('.part-info-btn, .explain-btn');
    var et = block.querySelector('.explain-text');
    return {
        tapeRevealed: tape ? tape.classList.contains('revealed') : false,
        btnShow: eb ? (eb.classList.contains('show') || eb.style.display !== 'none') : false,
        textShow: et ? et.classList.contains('show') : false
    };
}

function restoreSnapshot_judge(blockIdx, snap) {
    if (!snap) return;
    var all = document.querySelectorAll('.question-block[data-answer]');
    var block = all[blockIdx];
    if (!block) return;
    var tape = block.querySelector('.part-tape-cover, .tape-cover');
    if (tape) {
        tape.classList.remove('revealed', 'restoring');
        if (snap.tapeRevealed) tape.classList.add('revealed');
    }
    var eb = block.querySelector('.part-info-btn, .explain-btn');
    if (eb) {
        eb.classList.remove('show');
        if (snap.btnShow) { eb.classList.add('show'); eb.style.display = 'inline-block'; }
        else { eb.style.display = 'none'; }
    }
    var et = block.querySelector('.explain-text');
    if (et) { et.classList.remove('show'); if (snap.textShow) et.classList.add('show'); }
}


if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('global-show', function() {
        document.querySelectorAll('.question-block[data-answer]').forEach(function(block) {
            var tape = block.querySelector('.part-tape-cover, .tape-cover');
            if (tape && !tape.classList.contains('revealed')) {
                tape.classList.add('revealed');
            }
            var eb = block.querySelector('.part-info-btn, .explain-btn');
            if (eb) { eb.style.display = 'inline-block'; eb.classList.add('show'); }
        });
    });
    Signal.on('reset-all', function() {
        document.querySelectorAll('.question-block[data-answer]').forEach(function(block) {
            var tape = block.querySelector('.part-tape-cover, .tape-cover');
            if (tape) tape.classList.remove('revealed');
            var eb = block.querySelector('.part-info-btn, .explain-btn');
            if (eb) { eb.classList.remove('show'); eb.style.display = 'none'; }
            var et = block.querySelector('.explain-text');
            if (et) et.classList.remove('show');
        });
    });
}

if (typeof Signal !== 'undefined' && Signal.on) {
    Signal.on('save-progress', function(data) {
        data.judgeTapes = [];
        document.querySelectorAll('.question-block[data-answer]').forEach(function(block) {
            var tape = block.querySelector('.part-tape-cover, .tape-cover');
            data.judgeTapes.push(tape ? tape.classList.contains('revealed') : false);
        });
    });
    Signal.on('load-progress', function(data) {
        if (!data.judgeTapes) return;
        document.querySelectorAll('.question-block[data-answer]').forEach(function(block, i) {
            if (data.judgeTapes[i]) {
                var tape = block.querySelector('.part-tape-cover, .tape-cover');
                if (tape) tape.classList.add('revealed');
            }
        });
    });
}
</script>
