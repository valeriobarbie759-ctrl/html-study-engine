#!/usr/bin/env python3
"""
数据格式处理模块：标准化题库数据的格式转换
从 下游_inject.py 拆分而来，负责：
  - 题型字段映射（AI answer → 渲染函数字段名）
  - 选项格式标准化（dict → 'A. text'）
  - short/essay 的 branches 由 AI 直接产出，本模块不再做文本拆分
"""

from config import TYPE_ORDER


# 字段映射：AI 统一用 answer → 各题型渲染函数需要的字段名
FIELD_MAP = {
    'fill': {'answer': 'answers'},
    'single': {'answer': 'correct'},
    'multi': {'answer': 'correct'},
    'judge': {},
    'cards': {},
    'short': {},
    'essay': {},
    'sort': {},
    'match': {},
}


def normalize_options(options):
    """将 options: [{label, text}] 转为 ['A. text', 'B. text', ...]"""
    if not options:
        return options
    if isinstance(options, list) and len(options) > 0:
        if isinstance(options[0], dict) and 'label' in options[0] and 'text' in options[0]:
            return [f"{o['label']}. {o['text']}" for o in options]
    return options


def _normalize_branches(branches):
    """将 AI 产出的 branches 格式适配为渲染器所需格式：
    - leaves 中的字符串 → {front, back} 对象
    - 递归处理子 branches
    - AI 产出 dict，渲染器需要 array → 自动包装
    """
    if isinstance(branches, dict):
        # AI 产出 dict {leaves: [...]}, 渲染器要 [{leaves: [...]}]
        branches = [branches]
    if isinstance(branches, list):
        for b in branches:
            if isinstance(b, dict):
                if 'leaves' in b:
                    b['leaves'] = [
                        {'front': l, 'back': l} if isinstance(l, str) else l
                        for l in b['leaves']
                    ]
                if 'branches' in b:
                    b['branches'] = _normalize_branches(b['branches'])
    return branches


def _normalize_single_item(item, qt):
    """对单个题目进行字段映射和格式标准化"""
    field_map = FIELD_MAP.get(qt, {})
    for old_key, new_key in field_map.items():
        if old_key in item:
            item[new_key] = item.pop(old_key)
    if 'options' in item:
        item['options'] = normalize_options(item['options'])
    if qt == 'fill' and 'question' in item:
        # 统一 ____ 占位符为6个下划线
        item['question'] = __import__('re').sub(r'_{4,}', '______', item['question'])
    if qt == 'single' and isinstance(item.get('correct'), list) and len(item['correct']) == 1:
        item['correct'] = item['correct'][0]
    if qt in ('short', 'essay'):
        if 'branches' in item:
            item['branches'] = _normalize_branches(item['branches'])


def map_tree_items(nodes):
    """递归处理树形数据中的所有题目"""
    for node in nodes:
        t = node.get('type', '')
        items = node.get('items', [])
        if t and items:
            for item in items:
                _normalize_single_item(item, t)
        if node.get('children'):
            map_tree_items(node['children'])


def normalize_bank_data(bank_data, tree_mode=False):
    """
    统一入口：对 BANK_DATA 进行字段映射和格式标准化
    
    参数：
        bank_data: 原始题库数据（dict）
        tree_mode: 是否为树形数据格式
    
    返回：
        处理后的 bank_data（原地修改）
    """
    if tree_mode:
        map_tree_items(bank_data.get('tree', []))
    else:
        for qt in TYPE_ORDER:
            items = bank_data.get(qt, [])
            if not items:
                continue
            for item in items:
                _normalize_single_item(item, qt)
    return bank_data
