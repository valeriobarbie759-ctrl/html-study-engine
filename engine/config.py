#!/usr/bin/env python3
"""
下游公共配置：题型常量
所有 Python 文件引用同一来源，新增题型时只改此处
"""

# 题型渲染顺序（影响页面显示顺序）
TYPE_ORDER = ['fill', 'single', 'multi', 'judge', 'cards', 'short', 'essay', 'sort', 'match']

# 题型 → 中文标签
TYPE_LABELS = {
    'fill': '填空题', 'single': '单选题', 'multi': '多选题', 'judge': '判断题',
    'cards': '名词解释', 'short': '简答题', 'essay': '论述题',
    'sort': '排序题', 'match': '配伍题',
}

# 题型 → 模块目录/文件名映射
TYPE_MODULE_MAP = {
    'fill': 'fill',
    'single': 'single',
    'multi': 'multi',
    'judge': 'judge',
    'cards': 'tree',
    'short': 'tree',
    'essay': 'tree',
    'sort': 'sort',
    'match': 'match',
}

# 题型元数据（注入骨架 TYPE_META 用）
# 注意：中游代码（midstream_pipeline.py, midstream_ai.py）各自维护了 VALID_TYPES 常量，
# 其内容与此 TYPE_ORDER 一致。新增题型时需同步修改中游的 VALID_TYPES 和本文件。
TYPE_META = {k: {'title': TYPE_LABELS[k], 'domSpan': 1} for k in TYPE_ORDER}
