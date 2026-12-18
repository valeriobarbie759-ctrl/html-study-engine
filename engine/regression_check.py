#!/usr/bin/env python3
"""
HTML 复习工具 v12 自动化回归测试门禁（regression_check.py）
可由 下游_inject.py 自动调用，也可单独运行：
    python3 regression_check.py <output.html>
"""
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path


def run_regression_checks(html: str, verbose: bool = True) -> bool:
    """运行 JS 语法校验 + 16 条不可倒退红线断言。"""
    # 1. 全量 <script> JS 语法校验
    scripts = re.findall(r"<script(?:\s[^>]*)?>([\s\S]*?)</script>", html)
    for idx, code in enumerate(scripts):
        if not code.strip():
            continue
        with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as tf:
            tf.write(code)
            tmp_path = tf.name
        try:
            res = subprocess.run(["node", "--check", tmp_path], capture_output=True, text=True)
            if res.returncode != 0:
                if verbose:
                    print(f"[FAIL] JS syntax error in <script> #{idx}:\n{res.stderr[:300]}")
                return False
        finally:
            os.unlink(tmp_path)
    if verbose:
        print(f"   [PASS] JS 语法门禁: 全部 {len(scripts)} 段 <script> 零报错")

    # 2. 16 条不可倒退红线
    stripe_grad = "linear-gradient(135deg, var(--tape-stripe-h) 25%"
    has_fill = "fill-mode-inline" in html
    has_judge = "part-tape-judge" in html
    has_choice = ("function resetSingle" in html) or ("function resetMulti" in html)

    checks = [
        ("R01 离线零外链 CDN", "cdn.jsdelivr.net" not in html and "unpkg.com" not in html),
        ("R02 顶栏 Sticky 吸顶", "position: sticky" in html and "global-bar" in html),
        ("R03 单层已掌握进度条（无双层 #globalProgressFill）",
         'id="globalProgressMastered"' in html and 'id="globalProgressFill"' not in html),
        ("R04 侧边栏底部冻结三键与快选抽屉",
         'id="sidebar-quick-sheet"' in html and 'data-action="toggle-quick-sheet"' in html),
        ("R05 正文方案 B 层级（零底色块、零左竖线、一级细底线）",
         "border-left: none !important;" in html and "margin-left: 0 !important;" in html),
        ("R06 目录二级 14px 轻缩进且无彩虹跳色",
         ".sidebar-section { padding-left: 14px; }" in html and "#3a6a3a" not in html),
        ("R07 主题注册中心 3 套独立皮肤",
         all(f"registerTheme('{t}'" in html for t in ["warm-paper", "pure-white", "night-ink"])),
        ("R08 v13 三轴参数化 DIY 胶带引擎（6 元素 × 4 防裁切排布）",
         all(f"registerTapeMotif('{m}'" in html for m in ["flower", "star", "leaf", "cat", "washi", "matte"])
         and all(f"registerTapeLayout('{l}'" in html for l in ["bouquet", "checker", "stripe", "sparse"])),
        ("R09 零 135° 斜纹警戒带残留", stripe_grad not in html),
        ("R10 设置面板模式按钮零暖纸硬编码",
         "background:#f5ede3;color:#5c4a3a;border:1.5px solid #d5c9b5;" not in html),
        ("R11 通用解耦解析通路 explain-toggle 已注册",
         "registerPart('explain-toggle'" in html),
        ("R12 填空行内零边框红线（覆盖/揭开双态）",
         (not has_fill) or (html.count("border: none !important;") >= 2)),
        ("R13 判断题胶带 38x26px 防泄密几何锁死",
         (not has_judge) or ("width: 38px" in html and "height: 26px" in html)),
        ("R14 单/多选重置洗牌未锁死",
         (not has_choice) or ("skipShuffle" in html)),
        ("R15 主题切换器 auto-fit 网格布局",
         "grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));" in html),
        ("R16 零骨架占位符残留",
         "<!-- MODULE_CONTENT -->" not in html and "<!-- CHAPTER_1_CONTAINERS -->" not in html),
    ]

    passed = True
    for name, ok in checks:
        if not ok:
            passed = False
        if verbose:
            print(f"   [{'PASS' if ok else 'FAIL'}] {name}")
    return passed


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("用法: python3 regression_check.py <output.html>")
        sys.exit(1)
    p = Path(sys.argv[1])
    ok = run_regression_checks(p.read_text(encoding="utf-8"), verbose=True)
    sys.exit(0 if ok else 1)
