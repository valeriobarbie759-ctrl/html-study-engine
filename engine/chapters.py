"""章节容器生成（从 下游_inject.py 拆分）"""
import json, re
from pathlib import Path
from collections import OrderedDict

from config import TYPE_ORDER, TYPE_LABELS




def process_tree_format(tree_nodes, doc_title):
    """
    递归处理中游的 tree 格式（任意层级），返回：
    - chapter_data: 扁平 CHAPTER_DATA 格式（供骨架索引）
    - flat_data: 展平的 BANK_DATA（按题型分组）
    - containers_html: 嵌套的可折叠容器 HTML
    
    树结构示例：
      [{'title': '第一章', 'children': [
        {'title': '必考内容', 'children': [
          {'title': '一、单选题', 'type': 'single', 'items': [...]}
        ]}
      ]}]

    每级生成一个 tree-block，内含 chapter-title + chapter-content。
    叶子节点（有 type + items）生成 section-title-flat + ch-section-container。
    """
    flat_data = {'title': doc_title}
    chapter_data = []
    containers_parts = []
    section_index = [0]
    has_nested = [False]

    def traverse(node, depth, title_path):
        title = node.get('title', '')
        children = node.get('children', [])
        node_type = node.get('type', '')
        items = node.get('items', [])

        has_items = bool(items) and bool(node_type)
        has_children = bool(children)

        if not has_items and not has_children:
            # 无题型也无子级但有标题 → 渲染为纯文本段落（非重点内容）
            if title:
                return f'<div style="padding:8px 14px;margin:3px 0;line-height:1.7;font-size:0.88rem;background:#f9f8f4;border:1px solid #e0d8c8;border-radius:5px;">{title}</div>'
            return None

        current_title_path = title_path + [title]
        node_html_parts = []

        if has_items:
            t = node_type
            if t not in flat_data:
                flat_data[t] = []
            for item in items:
                item['chapter'] = ' / '.join(current_title_path)
                flat_data[t].append(item)

            label = TYPE_LABELS.get(t, t)
            count = len(items)
            item_ids = [item.get('id', '') for item in items if item.get('id')]
            
            # ─── 如果超过 20 题，自动拆成多个子节 ───
            FOLD_GROUP_SIZE = 20
            if count > FOLD_GROUP_SIZE:
                # 拆成多个分组，同步修改树节点
                children = []
                for gi in range(0, count, FOLD_GROUP_SIZE):
                    group_items = items[gi:gi + FOLD_GROUP_SIZE]
                    group_ids = [it.get('id', '') for it in group_items if it.get('id')]
                    group_start = gi + 1
                    group_end = min(gi + FOLD_GROUP_SIZE, count)
                    g_title = f'{group_start}-{group_end}\u9898'
                    si_child = section_index[0]
                    section_index[0] += 1
                    children.append({
                        'items': group_items, 'ids': group_ids,
                        'title': g_title, 'si': si_child
                    })
                
                # 修改原树节点为父节点
                del node['items']
                node['type'] = None
                node['children'] = [
                    {'title': c['title'], 'type': t, 'items': c['items']}
                    for c in children
                ]
                
                # 为每个分组生成容器
                for g in children:
                    g_prefix = f'ch{g["si"]}'
                    g_cid = f'{g_prefix}-{t}-container'
                    g_label = f'{label}\uff08{g["title"]}\uff09'
                    
                    node_html_parts.append(
                        f'<div class="section-title-flat" data-sec-idx="{g["si"]}">'
                        f'<span class="fold-arrow">\u25b6</span> {g_label}</div>'
                    )
                    node_html_parts.append(
                        f'<div id="{g_cid}" class="ch-section-container"></div>'
                    )
                    node_html_parts.append(
                        f'<div class="mastered-fold-row empty" id="{g_prefix}-{t}-mastered">'
                        f'<div class="mastered-fold-header" data-action="toggleMasteredFold" '
                        f'data-section="{g_prefix}-{t}">'
                        f'<span class="mastered-fold-arrow" id="{g_prefix}-{t}-fold-arrow">\u25b6</span>'
                        f'</div>'
                        f'<div class="mastered-title">\u2705 \u5df2\u638c\u63e1\uff08<span class="mastered-count" id="{g_prefix}-{t}-mastered-count">0</span>\uff09</div>'
                        f'</div>'
                    )
                    node_html_parts.append(
                        f'<div class="mastered-container collapsed" id="{g_prefix}-{t}-mastered-container"></div>'
                    )
                    if g['ids']:
                        chapter_data.append({
                            'title': title,
                            'sections': [{'type': t, 'item_ids': g['ids']}]
                        })
            else:
                # 不超过 20 题，不拆分
                si = section_index[0]
                section_index[0] += 1
                ch_prefix = f'ch{si}'
                container_id = f'{ch_prefix}-{t}-container'
                node_html_parts.append(
                    f'<div class="section-title-flat" data-sec-idx="{si}">'
                    f'<span class="fold-arrow">\u25b6</span> {label}\uff08{count}\u9898\uff09</div>'
                )
                node_html_parts.append(
                    f'<div id="{container_id}" class="ch-section-container"></div>'
                )
                node_html_parts.append(
                    f'<div class="mastered-fold-row empty" id="{ch_prefix}-{t}-mastered">'
                    f'<div class="mastered-fold-header" data-action="toggleMasteredFold" '
                    f'data-section="{ch_prefix}-{t}">'
                    f'<span class="mastered-fold-arrow" id="{ch_prefix}-{t}-fold-arrow">\u25b6</span>'
                    f'</div>'
                    f'<div class="mastered-title">\u2705 \u5df2\u638c\u63e1\uff08<span class="mastered-count" id="{ch_prefix}-{t}-mastered-count">0</span>\uff09</div>'
                    f'</div>'
                )
                node_html_parts.append(
                    f'<div class="mastered-container collapsed" id="{ch_prefix}-{t}-mastered-container"></div>'
                )
                if item_ids:
                    chapter_data.append({
                        'title': title,
                        'sections': [{'type': t, 'item_ids': item_ids}]
                    })

        if has_children:
            child_htmls = []
            for child in children:
                child_html = traverse(child, depth + 1, current_title_path)
                if child_html:
                    child_htmls.append(child_html)

            if child_htmls:
                has_nested[0] = True
                bg = ['bg-1', 'bg-2', 'bg-3', 'bg-4', 'bg-5'][depth % 5]
                wrap = []
                wrap.append(f'<div class="tree-block {bg}" style="--depth: {depth}">')
                wrap.append(f'<div class="chapter-title" data-action="toggleTreeFold">'
                            f'<span class="chapter-arrow">\u25b6</span> {title}</div>')
                wrap.append(f'<div class="chapter-content">')
                wrap.extend(child_htmls)
                wrap.append('</div></div>')
                node_html_parts = wrap + node_html_parts

        return '\n'.join(node_html_parts) if node_html_parts else None

    for node in tree_nodes:
        result = traverse(node, 0, [])
        if result:
            containers_parts.append(result)

    containers_html = '\n'.join(containers_parts)
    if has_nested[0]:
        tree_extras = """
<style>
/* Scheme B 纯排版三级跳（由下游_章节.py 注入，与 02b_fold_section.css 同口径） */
.tree-block {
    margin: 0 0 24px 0;
    margin-left: 0 !important;
    border-radius: 0;
    background: transparent !important;
}
.tree-block > .chapter-title {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 2px 10px;
    margin: 18px 0 12px 0;
    font-weight: 700;
    font-size: 1.1rem;
    color: var(--text) !important;
    background: transparent !important;
    border-bottom: 1px solid var(--section-border, var(--border));
    border-radius: 0;
    cursor: pointer;
    user-select: none;
}
.tree-block > .chapter-title:hover {
    color: var(--accent) !important;
}
.tree-block > .chapter-title > .chapter-arrow {
    font-size: 0.72rem;
    color: var(--muted, #8b7355);
    transition: transform 0.18s ease;
    flex-shrink: 0;
    transform: rotate(90deg);
}
.tree-block > .chapter-title > .chapter-arrow.collapsed {
    transform: rotate(0deg);
}
.tree-block > .chapter-content.collapsed {
    display: none;
}
</style>


<script>
document.addEventListener("click", function(e) {
    var title = e.target.closest(".chapter-title");
    if (!title) return;
    var block = title.closest(".tree-block");
    if (!block) return;
    var arrow = title.querySelector(".chapter-arrow");
    var content = block.querySelector(".chapter-content");
    if (arrow) arrow.classList.toggle("collapsed");
    if (content) content.classList.toggle("collapsed");
    e.stopPropagation();
});
</script>"""
        containers_html = tree_extras + '\n' + containers_html

    return chapter_data, flat_data, containers_html
