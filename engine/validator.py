#!/usr/bin/env python3
"""
下游数据校验器：在 inject 之前运行，检查 BANK_DATA 是否符合标准中间接口定义 v2

阻断规则（来自 SPEC/01-设计文档/标准中间接口定义_v2.md 第六章）：
  1. 每个 item 必须有 id、type、question、answer
  2. type 必须在枚举值列表中
  3. 字段类型符合定义
  4. question 非空（长度 ≥ 3）
  5. single/multi 的 options 长度 ≥ 2
  6. sort 的 items 长度 ≥ 2
  7. match 的 pairs 长度 ≥ 1
  8. calc 的 title 长度 ≥ 3
  9. fill 的 ____ 占位符数量 === answer 数组长度

返回：
  (passed: bool, errors: list, warnings: list)
"""

import sys
from pathlib import Path
# 下游_config 位于 03_下游/设备/
_DOWNSTREAM_DIR = Path(__file__).parent.parent.parent / '03_下游' / '设备'
if _DOWNSTREAM_DIR.exists():
    sys.path.insert(0, str(_DOWNSTREAM_DIR))

from config import TYPE_ORDER


# 需要 options 的题型
OPTIONS_TYPES = {'single', 'multi'}

# 阻断检查
BLOCKING_CHECKS = [
    ('id', 'id 缺失'),
    ('type', 'type 缺失'),
    ('question', 'question 缺失'),
    ('answer', 'answer 字段缺失'),
]


def validate_item(item, qt):
    """对单个 item 执行阻断检查，返回 (errors, warnings)"""
    errors = []
    warnings = []

    # 1. 通用字段存在性检查
    for field, msg in BLOCKING_CHECKS:
        if field not in item:
            errors.append(f'[{item.get("id", "?")}] {msg}')

    qtype = item.get('type', qt)

    # 2. type 有效性
    if qtype and qtype not in TYPE_ORDER:
        errors.append(f'[{item.get("id", "?")}] type="{qtype}" 不在枚举值列表中')

    # 3. question 非空
    question = item.get('question', '')
    if isinstance(question, str) and len(question.strip()) < (2 if item.get('type') == 'cards' else 3):
        errors.append(f'[{item.get("id", "?")}] question 为空或长度不足')

    # 4. options 检查（single/multi）
    if qtype in OPTIONS_TYPES:
        options = item.get('options', [])
        if not isinstance(options, list) or len(options) < 2:
            errors.append(f'[{item.get("id", "?")}] options 缺失或不足 2 项')

    # 5. items 检查（sort）
    if qtype == 'sort':
        items = item.get('items', [])
        if not isinstance(items, list) or len(items) < 2:
            errors.append(f'[{item.get("id", "?")}] items 缺失或不足 2 项')

    # 6. pairs 检查（match）
    if qtype == 'match':
        pairs = item.get('pairs', [])
        if not isinstance(pairs, list) or len(pairs) < 1:
            errors.append(f'[{item.get("id", "?")}] pairs 缺失或为空')

    # 7. calc title
    if qtype == 'calc':
        title = item.get('title', '')
        if not isinstance(title, str) or len(title.strip()) < 3:
            errors.append(f'[{item.get("id", "?")}] calc title 为空或长度不足')

    # 8. fill 占位符对齐
    if qtype == 'fill':
        q_text = item.get('question', '')
        answers = item.get('answer', item.get('answers', []))
        if isinstance(answers, list):
            placeholder_count = q_text.count('____')
            if placeholder_count != len(answers):
                errors.append(
                    f'[{item.get("id", "?")}] fill 占位符数量({placeholder_count}) '
                    f'与 answer 数量({len(answers)})不匹配'
                )

    # ─── 非阻断警告（6.2） ───
    answer = item.get('answer')
    if answer is None or (isinstance(answer, str) and answer == '') or (isinstance(answer, list) and len(answer) == 0):
        warnings.append(f'[{item.get("id", "?")}] answer 为空')

    if qtype in ('short', 'essay'):
        branches = item.get('branches')
        if branches is not None and not isinstance(branches, list):
            warnings.append(f'[{item.get("id", "?")}] branches 类型异常（非数组）')

    if qtype == 'calc':
        solutions = item.get('solutions', {})
        if not solutions or not isinstance(solutions, dict):
            warnings.append(f'[{item.get("id", "?")}] calc solutions 为空')

    explain = item.get('explain', '')
    if isinstance(explain, str) and len(explain) > 2000:
        warnings.append(f'[{item.get("id", "?")}] explain 超长（{len(explain)} 字符，限制 2000）')

    return errors, warnings


def validate_bank_data(bank_data):
    """
    对完整 BANK_DATA 执行校验

    参数：
        bank_data: dict，与 inject 接收的格式一致

    返回：
        (passed: bool, all_errors: list, all_warnings: list)
    """
    all_errors = []
    all_warnings = []

    for qt in TYPE_ORDER:
        items = bank_data.get(qt, [])
        if not items:
            continue
        for item in items:
            errors, warnings = validate_item(item, qt)
            all_errors.extend(errors)
            all_warnings.extend(warnings)

    passed = len(all_errors) == 0
    return passed, all_errors, all_warnings


def print_report(passed, errors, warnings):
    """打印校验报告"""
    if passed:
        print(f'   数据校验: [PASS] 通过（{len(warnings)} 条警告）')
    else:
        print(f'   数据校验: [FAIL] 阻断（{len(errors)} 条错误）')
    for w in warnings:
        print(f'   [WARN] {w}')
    for e in errors:
        print(f'   [FAIL] {e}')
    return passed


if __name__ == '__main__':
    # 独立运行模式：python 下游_校验.py <JSON文件>
    import sys, json
    if len(sys.argv) < 2:
        print("用法: python 下游_校验.py <标准JSON>")
        sys.exit(1)
    with open(sys.argv[1], 'r', encoding='utf-8') as f:
        data = json.load(f)
    passed, errors, warnings = validate_bank_data(data)
    print_report(passed, errors, warnings)
    sys.exit(0 if passed else 1)
