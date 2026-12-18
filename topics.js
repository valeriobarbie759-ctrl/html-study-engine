// Leave TeX subscripts alone even when a bank uses single-character blanks.
function splitStudyBlanks(text) {
    const parts = [''];
    for (const token of text.match(/\$\$[\s\S]*?\$\$|\$[^$\n]*\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|_+|[^$\\_]+|[\s\S]/g) || []) {
        if (/^_+$/.test(token)) parts.push('');
        else parts[parts.length - 1] += token;
    }
    return parts;
}
(function(){
    const boards = /*BOARDS*/{};
    const meta = /*TOPICS*/{};
    const math = el => {
        if (typeof renderMathInElement !== 'function') return;
        renderMathInElement(el, {throwOnError:false, ignoredClasses:['katex'],delimiters:[
            {left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false},
            {left:'\\(',right:'\\)',display:false},{left:'\\[',right:'\\]',display:true}
        ]});
    };
    function append(parent, tag, cls, text) {
        const el = document.createElement(tag);
        el.className = cls;
        el.textContent = String(text).replace(/<br\s*\/?>/gi,'\n');
        parent.appendChild(el);
        return el;
    }
    function reference(panel, q) {
        const section = append(panel,'section','topic-example','');
        for(const spec of q.images || []) {
            const img = append(section,'img','topic-figure','');
            img.alt = spec.caption || '母题配图';
            img.src = spec.src;
            img.addEventListener('click',()=>window._v13OpenLightbox?.(spec.src,img.alt,false));
        }
        const parts = splitStudyBlanks(q.question);
        const tableIds = new Set((q.table?.rows || []).flat().filter(Number.isInteger));
        const prompt = append(section,'p','topic-copy','');
        parts.forEach((part,i)=>{
            append(prompt,'span','',part);
            if(q.answers && i < q.answers.length && !tableIds.has(i)) append(prompt,'strong','',q.answers[i]);
        });
        if (q.table) {
            for (const cells of q.table.rows) {
                append(section,'p','topic-line',cells.map((v,i)=>Number.isInteger(v) ?
                    (q.table.headers?.[i] || '')+' '+q.answers[v] : v).join(' · '));
            }
        }
        if(q.type==='sort') append(section,'p','',q.answer.map(id=>q.items.find(t=>t.option===id).text).join(' → '));
        else if(q.type==='match') append(section,'p','',q.pairs.map(p=>p.left+' — '+p.right).join('\n'));
        else if(q.type==='judge') append(section,'p','',q.answer?'正确':'错误');
        else if(q.options) append(section,'p','',q.options.filter((v,i)=>[].concat(q.correct??q.answer).includes(String.fromCharCode(65+i))).join('\n'));
        else if(q.answer) append(section,'p','',q.answer);
        if(q.explain) append(section,'p','topic-note',q.explain);
        math(section);
    }
    document.addEventListener('DOMContentLoaded',()=>{
        const questions = new Map();
        function index(nodes) {
            for (const node of nodes) {
                if (node.children) index(node.children);
                for (const q of node.items || []) questions.set(q.id,q);
            }
        }
        index(BANK_DATA.tree);
        for(const block of document.querySelectorAll('.question-block,.tree-unit')){
            const id=block.dataset.qid || block.dataset.treeId || block.dataset.judgeId || block.id;
            const info=meta[id];
            if (!info) continue;
            const question=questions.get(id);
            block.dataset.studyType=question.type;
            block.dataset.topic=info.topic;
            block.dataset.roleLabel=info.practice?'自拟练习':info.role;
            const head=document.createElement('div');
            head.className='topic-head';
            const label=append(head,'span','topic-label',info.practice?'自拟练习':info.role);
            label.title=info.source;
            append(head,'span','topic-name',info.topic);
            const action=info.role==='变式'?'回看母题':info.models.length?'看前步':'出处';
            const btn=append(head,'button','topic-button',action);
            btn.type='button';
            btn.setAttribute('aria-expanded','false');
            const panel=document.createElement('div');
            panel.className='topic-details';
            panel.hidden=true;
            block.prepend(head,panel);
            // The media pass may run before or after the topic pass.
            const place=()=>{
                const strip=block.querySelector(':scope > .v13-media-strip');
                if(strip && strip.previousElementSibling!==panel) panel.after(strip);
            };
            place();
            window.addEventListener('load',place,{once:true});
            if (question.answerImages) {
                block.classList.add('has-solution-image');
                const reveal=append(head,'button','topic-button solution-toggle','对照图');
                reveal.type='button';
                reveal.setAttribute('aria-expanded','false');
                reveal.addEventListener('click',e=>{
                    e.stopPropagation();
                    const show=block.classList.toggle('show-solution-image');
                    reveal.setAttribute('aria-expanded',String(show));
                    reveal.textContent=show?'收图':'对照图';
                });
            }
            btn.addEventListener('click',e=>{
                e.stopPropagation();
                if (!panel.childElementCount) {
                    append(panel,'small','',(info.role==='变式'?'自拟变式 · 依据为母题资料。':'')+info.source);
                    if (boards[info.board]) {
                        const box=append(panel,'details','board-source','');
                        append(box,'summary','','查看老师板书 · '+(info.board==='33863'?'桁架与大题':'全景'));
                        box.addEventListener('toggle',()=>{
                            if(!box.open || box.querySelector('img')) return;
                            const photo=append(box,'img','topic-figure','');
                            photo.src=boards[info.board];
                            photo.alt='板书原照 '+info.board;
                            photo.addEventListener('click',()=>window._v13OpenLightbox?.(photo.src,photo.alt,false));
                        });
                    }
                    info.models.forEach(id=>reference(panel,questions.get(id)));
                }
                panel.hidden=!panel.hidden;
                btn.setAttribute('aria-expanded',String(!panel.hidden));
                btn.textContent=panel.hidden?action:'收起';
            });
        }
    });
    if (typeof Signal!=='undefined') Signal.on('reset-all',()=>{
        document.querySelectorAll('.show-solution-image .solution-toggle,.topic-details:not([hidden])').forEach(el=>{
            if(el.matches('.topic-details')) el.previousElementSibling.querySelector('.topic-button').click();
            else el.click();
        });
    });
    // The legacy engine also invokes this function after adding media and reshuffling options.
    if (typeof renderMathInElement==='function') {
        window.v13RenderMath = el => {
            if (!el || el === document.body) {
                document.querySelectorAll('.question-block,.tree-unit').forEach(math);
            } else math(el);
        };
    }
})();
