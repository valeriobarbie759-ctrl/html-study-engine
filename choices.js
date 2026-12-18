// Shuffle the rows themselves. Never use the combined MathML + visual text as TeX.
function studyChoiceOrder(block, order) {
    const rows = Array.from(block.querySelectorAll('.options-list > [data-option]'));
    const map = new Map(rows.map(r=>[r.dataset.originalOption,r]));
    if (!order || order.length!==rows.length || new Set(order).size!==rows.length || order.some(id=>!map.has(id))) return;
    const multi = rows[0].classList.contains('multi-row');
    const correct = (block.dataset.correct||'').split(',');
    const next = [];
    const remap = {};
    order.forEach((id,i)=>{
        const row = map.get(id), letter = String.fromCharCode(65+i);
        if (multi && correct.includes(row.dataset.option)) next.push(letter);
        remap[id] = letter;
        row.dataset.option = letter;
        const label = row.querySelector('.v13-opt-label') || row;
        const first = label.firstChild;
        if (first?.nodeType===3) first.data=first.data.replace(/^[A-Z]/,letter);
        row.parentNode.appendChild(row);
    });
    if(multi) block.dataset.correct=next.join(',');
    if(block.dataset.explain) {
        block.dataset.initialExplain ??= block.dataset.explain;
        block.dataset.explain=block.dataset.initialExplain.replace(/选项\s*([A-Z])\b/g,(s,k)=>'选项'+(remap[k]||k));
    }
}
function shuffleChoiceContents(rows, isMulti, block) {
    const order=Array.from(rows,r=>r.dataset.originalOption);
    if(order.length<2) return;
    const before=order.join('');
    for(let i=order.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [order[i],order[j]]=[order[j],order[i]];
    }
    if(before===order.join('')) order.push(order.shift());
    studyChoiceOrder(block,order);
}
function studyWrongList(list, rows) {
    for(const row of rows) {
        const line=document.createElement('div');
        line.append('✗ ');
        const label=row.querySelector('.v13-opt-label') || row;
        for(const n of label.childNodes) line.appendChild(n.cloneNode(true));
        list.appendChild(line);
    }
}