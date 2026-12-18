#!/usr/bin/env python3
"""
下游组装脚本（骨架v10 + 模块版）
读取 标准JSON → 注入骨架_v10 + 模块JS → 输出成品HTML

逻辑：
  1. 读 JSON，判断需要哪些题型模块
  2. 读骨架 HTML，注入模块 JS
  3. 生成章节容器 HTML + CHAPTER_DATA（由 下游_章节.py 处理）
  4. 替换 BANK_DATA / CHAPTER_DATA / 标题

用法：
  python 下游_inject.py <标准JSON> [输出HTML]
"""

import sys, json, re
from pathlib import Path
from collections import OrderedDict

# 下游校验模块位于 04_验收与交付/设备/
_VALID_DIR = Path(__file__).parent.parent.parent / '04_验收与交付' / '设备'
if _VALID_DIR.exists():
    sys.path.insert(0, str(_VALID_DIR))

# 章节生成函数（从本文件拆分至独立模块）
from chapters import process_tree_format
from normalize import normalize_bank_data
from config import TYPE_ORDER, TYPE_LABELS, TYPE_MODULE_MAP, TYPE_META
from validator import validate_bank_data, print_report
from regression_check import run_regression_checks

HERE = Path(__file__).parent
SKEL_DIR = HERE / 'skeleton' / 'v13'
MODULE_DIR = HERE / 'modules'

def replace_json_var(html, var_name, new_json):
    """替换 HTML 中 var var_name = ...; 的内容为 new_json"""
    marker = f'var {var_name} = '
    idx = html.find(marker)
    if idx < 0:
        return html

    start = idx + len(marker)
    # 找到匹配的结束符
    rest = html[start:]
    if rest.startswith('{'):
        # JSON 对象
        depth = 0
        end_offset = 0
        for i, ch in enumerate(rest):
            if ch == '{':
                depth += 1
            elif ch == '}':
                depth -= 1
                if depth == 0:
                    end_offset = i + 1
                    break
    elif rest.startswith('['):
        # JSON 数组
        depth = 0
        end_offset = 0
        for i, ch in enumerate(rest):
            if ch == '[':
                depth += 1
            elif ch == ']':
                depth -= 1
                if depth == 0:
                    end_offset = i + 1
                    break
    else:
        # 简单值，找分号
        end_offset = rest.find(';')
        if end_offset < 0:
            end_offset = 0
        else:
            end_offset += 1

    if end_offset > 0:
        new_html = html[:start] + new_json + html[start + end_offset:]
        return new_html
    return html


def main():
    if len(sys.argv) < 2:
        print("用法: python 下游_inject.py <标准JSON> [输出HTML]")
        sys.exit(1)

    json_path = Path(sys.argv[1])
    if not json_path.exists():
        print(f"[FAIL] 文件不存在: {json_path}")
        sys.exit(1)

    out_path = Path(sys.argv[2]) if len(sys.argv) > 2 else json_path.with_suffix('.html')

    # 读取数据
    bank_data = json.loads(json_path.read_text(encoding='utf-8'))
    doc_title = bank_data.get('title', '期末复习')

    # ─── 数据校验（阻断检查） ───
    v_passed, v_errors, v_warnings = validate_bank_data(bank_data)
    if not v_passed:
        print_report(v_passed, v_errors, v_warnings)
        sys.exit(1)
    if v_warnings:
        print_report(v_passed, v_errors, v_warnings)

    # 读取骨架（从骨架_v11/ 目录读取所有文件，按文件名排序拼接）
    if not SKEL_DIR.exists():
        print(f"[FAIL] 骨架目录不存在: {SKEL_DIR}")
        sys.exit(1)
    html = ''
    for f in sorted(SKEL_DIR.iterdir()):
        if f.is_file() and not f.name.startswith('.'):
            html += f.read_text(encoding='utf-8')

    # ─── KaTeX 条件加载 ───
    all_text = json.dumps(bank_data, ensure_ascii=False)
    has_math = '\\\\(' in all_text or '\\(' in all_text or '$$' in all_text
    if not has_math:
        # 移除 KaTeX CSS link
        html = re.sub(r'<link rel="stylesheet"[^>]*katex[^>]*>', '', html)
        # 移除 KaTeX JS
        html = re.sub(r'<script[^>]*katex[^>]*>.*?</script>', '', html, flags=re.DOTALL)
        # 移除 safeRender 函数
        html = re.sub(r'    function safeRender\(el\) \{.*?\n    \}', '', html, flags=re.DOTALL)
        # 移除 safeRender 调用行
        html = re.sub(r'        if \(typeof safeRender === \'function\'\) safeRender\([^)]+\);\n', '', html)
        # 移除 renderMathInElement 调用
        html = re.sub(r'    if \(typeof renderMathInElement === \'function\'\) \{.*?\n    \}', '', html, flags=re.DOTALL)
        # 移除 .katex CSS 规则
        html = re.sub(r'        \.katex \{.*?\n', '', html)
        print(f"   KaTeX: 无公式 → 已移除")
    else:
        print(f"   KaTeX: 有公式 → 保留")

    # ─── 生成 CHAPTER_DATA + 容器（仅树形格式） ───
    if 'tree' not in bank_data:
        print('[FAIL] 输入数据缺少 tree 字段，中游产出须为树形格式')
        sys.exit(1)
    chapter_data, flat_data, tree_containers_html = process_tree_format(
        bank_data['tree'], doc_title
    )
    # 收集题型列表（供模块注入用）
    tree_types = set()
    def collect_types(nodes):
        for n in nodes:
            if n.get('type') and n.get('items'):
                tree_types.add(n['type'])
            if n.get('children'):
                collect_types(n['children'])
    collect_types(bank_data['tree'])

    # ─── 注入模块（支持单文件和目录两种格式） ───
    modules_html = ''
    inserted_types = []
    loaded_modules = set()
    # tree_mode 时从 tree_types 获取题型列表，否则从 TYPE_ORDER 遍历
    type_iter = sorted(tree_types)
    for qt in type_iter:
        if qt not in TYPE_MODULE_MAP:
            continue
        mod_name = TYPE_MODULE_MAP[qt]
        if not mod_name or mod_name in loaded_modules:
            continue
        mod_path = MODULE_DIR / mod_name
        if mod_path.is_dir():
            # 目录格式：读取目录内所有文件，按名称排序拼接
            for f in sorted(mod_path.iterdir()):
                if f.is_file() and not f.name.startswith('.') and f.suffix in {'.js', '.css', '.html'}:
                    modules_html += f.read_text(encoding='utf-8') + '\n'
            inserted_types.append(qt)
            loaded_modules.add(mod_name)
        elif mod_path.exists():
            modules_html += mod_path.read_text(encoding='utf-8') + '\n'
            inserted_types.append(qt)
            loaded_modules.add(mod_name)
    if modules_html:
        marker = '<!-- MODULE_CONTENT -->'
        if marker in html:
            html = html.replace(marker, modules_html, 1)
            print(f"   模块: {', '.join(inserted_types)}")

    # ─── 生成所有章节的容器 HTML ───
    marker = '<!-- CHAPTER_1_CONTAINERS -->'
    if marker in html:
        html = html.replace(marker, tree_containers_html, 1)
    else:
        flat_marker = '<div id="flat-content">'
        flat_idx = html.find(flat_marker)
        if flat_idx >= 0:
            html = html[:flat_idx] + tree_containers_html + '\n' + html[flat_idx:]
    # 清空 flat-content（所有题已分配到树形容器）
    flat_marker = '<div id="flat-content">'
    flat_idx = html.find(flat_marker)
    if flat_idx >= 0:
        end_idx = html.find('</div>', flat_idx)
        if end_idx > flat_idx:
            html = html[:flat_idx + len(flat_marker)] + '\n' + html[end_idx:]
    # ─── 字段映射 + 格式标准化 ───
    normalize_bank_data(bank_data, True)

    # ─── 生成 BANK_DATA（保留树形结构 + 平铺类型数组） ───
    for k, v in flat_data.items():
        if k != 'title' and v:
            bank_data[k] = v
    bank_json = json.dumps(bank_data, ensure_ascii=False)
    ch_json = json.dumps(chapter_data, ensure_ascii=False)

    # ─── 替换 BANK_DATA ───
    html = replace_json_var(html, 'BANK_DATA', bank_json)

    # ─── 替换 CHAPTER_DATA ───
    html = replace_json_var(html, 'CHAPTER_DATA', ch_json)

    # ─── 替换 TYPE_META ───
    type_meta_json = json.dumps(TYPE_META, ensure_ascii=False)
    html = html.replace('<!-- TYPE_META_JSON -->', type_meta_json, 1)

    # ─── 替换标题 ───
    # 骨架_v7 的标题在 global-bar 的 title span 里
    # 形如 <span class="title long-title">📒 下游验收_v12</span>

    html = re.sub(
        r'(<span class="title long-title">)[^<]+(</span>)',
        rf'\1📒 {doc_title}\2',
        html, count=1
    )
    html = re.sub(
        r'(<span class="title short-title[^>]*>)[^<]+(</span>)',
        rf'\1📒 {doc_title}\2',
        html, count=1
    )
    # 也替换 title 标签
    html = re.sub(
        r'(<title>)[^<]+(</title>)',
        rf'\1{doc_title}\2',
        html, count=1
    )

    # ─── 注入后校验 ───
    # 检查 placeholder 值是否已被替换（空值表示替换失败）
    import re as _re
    # 检查 BANK_DATA 是否为空值（替换失败）
    _bank_empty = len(html) > 100 and 'var BANK_DATA = {};' in html[:300]
    if _bank_empty:
        print('[FAIL] BANK_DATA 注入失败：值为空')
        sys.exit(1)
    _ch_match = _re.search(r'var CHAPTER_DATA = (\[[^\]]+\]|null|undefined)\;', html[:2000])
    if _ch_match and _ch_match.group(1) in ('[]', 'null', 'undefined'):
        print('[FAIL] CHAPTER_DATA 注入失败：值为空')
        sys.exit(1)
    if '📒 下游验收_v12' in html:
        print('[WARN] 标题替换可能失败：开发时残余值未完全清除')
    # 检查骨架 marker 是否已全部替换
    for marker in ['<!-- MODULE_CONTENT -->', '<!-- CHAPTER_1_CONTAINERS -->']:
        if marker in html:
            print(f'[FAIL] 骨架 marker 未替换: {marker}')
            sys.exit(1)

    # ─── 语法校验 ───
    import subprocess, tempfile, os as _os
    scripts = re.findall(r'<script>(.*?)</script>', html, re.DOTALL)
    for _i, _js in enumerate(scripts):
        if not _js.strip(): continue
        _tf = tempfile.NamedTemporaryFile(mode='w', suffix='.js', delete=False, encoding='utf-8')
        _tf.write(_js.strip()); _tf.close()
        _r = subprocess.run(['node', '--check', _tf.name], capture_output=True, text=True)
        _os.unlink(_tf.name)
        if _r.returncode != 0:
            print(f'[FAIL] 语法错误: script 块 {_i}')
            print(_r.stderr[:200])
            sys.exit(1)
    print('   语法校验: OK')

    # ─── v12 红线回归门禁（不通过直接阻断输出） ───
    if not run_regression_checks(html, verbose=True):
        print('[FAIL] 回归门禁未通过，已阻断产物写入')
        sys.exit(1)

    # ─── 输出 ───
    out_path.write_text(html, encoding='utf-8')

    # ─── 复制 KaTeX（按需） ───
    if has_math:
        import shutil
        katex_src = SKEL_DIR.parent / 'katex'
        if katex_src.exists():
            katex_dst = out_path.parent / 'katex'
            if not katex_dst.exists():
                shutil.copytree(katex_src, katex_dst)
                print(f'   KaTeX: 已复制到 {katex_dst}')

    # 统计
    def count_tree(nodes):
        counts = {}
        def walk(nodes):
            for n in nodes:
                t = n.get('type', '')
                items = n.get('items', [])
                if t and items:
                    counts[t] = counts.get(t, 0) + len(items)
                if n.get('children'):
                    walk(n['children'])
        walk(nodes)
        return counts
    type_counts = count_tree(bank_data['tree'])
    total = sum(type_counts.values())
    type_str = ', '.join(f'{k}({v}题)' for k, v in type_counts.items())

    print(f"[PASS] 生成: {out_path.name}")
    print(f"   标题: {doc_title}")
    print(f"   章节: \u6811\u5f62\u7ed3\u6784\uff08{len(chapter_data)} \u9898\u578b\u6bb5\uff09")
    print(f"   题型: {type_str}")
    print(f"   总计: {total} 题")


if __name__ == '__main__':
    main()
