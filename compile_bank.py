"""Compile a trusted local question tree or a list of study topics into one offline file."""
from pathlib import Path
import base64, hashlib, json, re, subprocess, sys, tempfile

home=Path(__file__).resolve().parent
src=home/'engine'/'inject.py'
skeleton=src.parent/'skeleton'/'v13'

def prepare(data):
    if 'topics' not in data:
        return data,{}
    if 'tree' in data or not data['topics']:
        raise ValueError('请使用非空 topics 或普通 tree，二选一')
    meta={}
    tree=[]
    for topic in data['topics']:
        name=topic['title'].strip()
        models=topic['models']
        if not models or not name:
            raise ValueError('每个考点至少要有一个母题及标题')
        nodes=[]
        previous=[]
        for role,group in [('导学' if topic.get('intro') else '母题',models),('变式',topic.get('variants',[]))]:
            for item in group:
                qid=item['id']
                if not re.fullmatch('[a-zA-Z0-9_-]+',qid) or qid in meta:
                    raise ValueError('题号重复或格式无效 '+qid)
                if role=='变式' and not item.get('explain','').strip():
                    raise ValueError('变式需说明答案依据 '+qid)
                meta[qid]=dict(topic=name,role=role,board=topic.get("board"),source=item.get('source',topic.get('source','来源待核对')), practice=item.get('practice',False),
                               models=list(previous) if role!='导学' else [])
                if role=='母题':
                    previous.append(qid)
                kind=item['type']
                label=role+' · '+dict(fill='填空',single='单选',judge='判断',multi='多选',
                        match='配伍',sort='排序',short='简答',essay='论述',cards='名词解释').get(kind,kind)
                if not nodes or nodes[-1]['title']!=label:
                    nodes.append(dict(title=label,type=kind,items=[]))
                nodes[-1]['items'].append(item)
        tree.append(dict(title=name,children=nodes))
    return dict(title=data['title'],tree=tree),meta

def inline_math():
    folder=home/'katex'
    def font(match):
        encoded=base64.b64encode((folder/match[1]).read_bytes()).decode()
        return 'url(data:font/woff2;base64,'+encoded+') format("woff2")'
    css=re.sub(r'url\(fonts/([\w-]+\.woff2)\)[^}]+',font,(folder/'katex.min.css').read_text('utf8'))
    js=''.join('<script>'+ (folder/file).read_text('utf8')+'</script>' for file in ('katex.min.js','auto-render.min.js'))
    return '<!-- KaTeX\n'+(folder/'LICENSE').read_text('utf8')+'--><style>'+css+'</style>'+js

def compile_bank(data,output,prefix=None):
    raw=json.loads(Path(data).read_text('utf-8-sig'))
    bank,meta=prepare(raw)
    title=bank['title']
    bank_id = str(raw.get('bankId') or '').strip()
    if not prefix:
        if not bank_id:
            print('[提醒] 未设置 bankId，已临时按标题生成进度标识；不同题库请设置唯一 bankId，避免同名题库进度冲突。')
        prefix = 'study_' + hashlib.sha256((bank_id or title).encode()).hexdigest()[:16] + ':'
    payload=json.dumps(bank,ensure_ascii=False)
    with tempfile.NamedTemporaryFile(dir=home,suffix='.json',delete=False) as f:
        path=Path(f.name)
        f.write(payload.encode('utf8'))
    out=path.with_suffix('.html')
    try:
        subprocess.run([sys.executable,'-X','utf8',str(src),str(path),str(out)],check=True)
        text=out.read_text('utf8')
    finally:
        path.unlink(missing_ok=True)
        out.unlink(missing_ok=True)
    for f in (home/'src').glob('*.*'):
        old=(skeleton/f.name).read_text('utf-8-sig').strip()
        assert text.count(old)==1,f
        text=text.replace(old,f.read_text('utf-8-sig').strip())
    from adapt import adapt_cards
    text = adapt_cards(text)
    # Either choice module may be omitted by the upstream compiler.
    text,n=re.subn(r'function shuffleChoiceContents\(rows, isMulti, block\) \{.*?\n *\}(?=\s*// ===+ [单多]选题点击处理)', '', text, flags=re.S)
    if n:
        text=text.replace('</head>', '<script>'+(home/'choices.js').read_text('utf8')+'</script></head>',1)
        text=text.replace('row.textContent = optText;', 'row.dataset.originalOption=optText[0]; row.textContent = optText;')
        text=text.replace('Array.from(block.querySelectorAll(wrongSelector)).map(function(r) { return r.textContent; })','Array.from(block.querySelectorAll(wrongSelector))')
        text=text.replace("list.innerHTML = wrongItems.map(function(t) { return '✗ ' + t; }).join('<br>');","studyWrongList(list,wrongItems);")
        text=text.replace('var expText = expCtrl.panel;', 'var expText = expCtrl.panel; window.v13RenderMath?.(expText);')
        for kind,state in [('single','state'),('multi','st')]:
            text=text.replace('[data-qid*="'+kind+'"]','.question-block[data-qid]:has(.options-list > .'+kind+'-row)')
            key='data.'+kind+'[qid] = state;'
            text=text.replace(key,"state.order=Array.from(rows,r=>r.dataset.originalOption); "+key)
            key=f'var {state} = data.{kind}[qid];'
            text=text.replace(key,key+f' studyChoiceOrder(block,{state}?.order);')
        assert 'row.dataset.originalOption=optText' in text and 'list.innerHTML = wrongItems.map' not in text
    text=re.sub(r'\blocalStorage\.(getItem|setItem|removeItem)\(',r"localStorage.\1('__BANK_PREFIX__' + ",text)
    text=text.replace('普通地质学复习题库',title)
    text=text.replace('</head>', '<style>'+(home/'mobile.css').read_text('utf-8-sig')+'</style></head>')
    # Avoid laying out the long scroll first when opening the single-card view.
    text=text.replace('<body>',"""<body><script>
    try { if(localStorage.getItem('__BANK_PREFIX__study_focus_mode_v13')!=='0') document.body.classList.add('layout-focus'); } catch(e){}
    </script>""",1)
    text=text.replace('</body>' ,"""<script>
    window.addEventListener('load',function(){

      try { if(!localStorage.getItem('__BANK_PREFIX__initialized')){
        window.FocusTrickyEngine.setConfig({autoNextOnTricky:true});
        localStorage.setItem('__BANK_PREFIX__initialized','1');
      } } catch (_) {}
      var focus=true;
      try{ focus=localStorage.getItem('__BANK_PREFIX__study_focus_mode_v13')!=='0'; }catch(e){}
      if(focus && !document.querySelector('.focus-active'))window.setFocusMode(true);
    });
    </script></body>""")

    text=text.replace('__BANK_PREFIX__',prefix)
    boot_js=(home/'progress_boot.js').read_text('utf-8-sig')
    boot_js=boot_js.replace('__V20_BANK_PREFIX__',json.dumps(prefix,ensure_ascii=False))
    boot_js=boot_js.replace('__V20_BANK_TITLE__',json.dumps(title,ensure_ascii=False).replace('<',r'\u003c'))
    boot_block='<script id="v20-embedded-progress" type="application/json">null</script>\n<script id="v20-progress-boot">\n'+boot_js+'\n</script>'
    assert '<head>' in text
    text=text.replace('<head>','<head>\n'+boot_block,1)
    text=text.replace('</head>','<style>'+(home/'progress_sync.css').read_text('utf-8-sig')+'</style></head>',1)
    math=bool(re.search(r'\$[^$\n]+\$|\\\\\(|\\\\\[',payload))
    if math:
        text=re.sub(r'<link[^>]*href="katex/[^>]*>|<script[^>]*src="katex/[^>]*></script>', '',text)
        text=text.replace('</head>',inline_math()+'</head>',1)
        # A subscript in S_{AB} isn't a blank. Support legacy single underscores outside math.
        text=text.replace('item.question.split(/_+/)', 'splitStudyBlanks(item.question)')
    if meta or math:
        config=json.dumps(meta,ensure_ascii=False).replace('<',r'\u003c')
        text=text.replace('</head>','<style>'+(home/'topics.css').read_text('utf-8-sig')+'</style></head>',1)
        addon=(home/'topics.js').read_text('utf-8-sig').replace('/*TOPICS*/{}',config)
        addon=addon.replace('/*BOARDS*/{}',json.dumps(raw.get('boards',{})).replace('<',r'\u003c'))
        text=text.replace('</body>','<script>'+addon+'</script></body>')
    text=text.replace('</body>','<script id="v20-progress-sync-js">\n'+(home/'progress_sync.js').read_text('utf-8-sig')+'\n</script></body>',1)
    Path(output).write_text(text,'utf8')
    if meta:
        rows=['# '+title,'','按输入资料统计。题数只反映练习覆盖情况，内容和考试范围仍需核对。','',
              '| 考点 | 来源 | 导学或母题 | 变式 | 提醒 |','|---|---|---:|---:|---|']
        for topic in raw['topics']:
            count=len(topic.get('variants',[]))
            note='导学' if topic.get('intro') else ('' if count else '待补变式')
            rows.append(f"| {topic['title']} | {topic.get('source','待核对')} | {len(topic['models'])} | {count} | {note} |")
        report=Path(output).with_suffix('.coverage.md')
        report.write_text('\n'.join(rows)+'\n','utf8')

if __name__=='__main__':
    if len(sys.argv) not in (2,3):
        raise SystemExit('python compile_bank.py input.json [output.html]')
    path=Path(sys.argv[1])
    output=Path(sys.argv[2]) if len(sys.argv)==3 else path.with_suffix('.html')
    if output.suffix.lower()!='.html' or path.resolve()==output.resolve():
        raise ValueError('请指定独立的 .html 输出文件')
    compile_bank(path,output)
