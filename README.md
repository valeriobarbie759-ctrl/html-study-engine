# HTML Study Engine（V21）

一个**纯离线、单文件 HTML 交互式自测复习引擎**。无需安装软件、无需搭建服务器，把题库编译成一个独立的 `.html` 文件，就能直接在手机和电脑浏览器上刷题、遮盖答案、自动判分并保存进度。

---

## 在线试玩（GitHub Pages）

- **交互演示页（9 种题型全体验）**：<https://valeriobarbie759-ctrl.github.io/html-study-engine/demo.html>
- **按考点模板页（母题 / 变式 / 出处）**：<https://valeriobarbie759-ctrl.github.io/html-study-engine/topic_template.html>

## 直接下载离线试用包

- 前往 **Releases** 下载 `离线自测工具-V21-公开试用.zip`：<https://github.com/valeriobarbie759-ctrl/html-study-engine/releases/latest>
- 解压后直接用 Chrome 或 Edge 打开 `demo.html` 即可开始体验（纯英文路径，兼容各操作系统与解压软件）。

---

## 核心特性

- **9 种已验收题型**：`fill`（填空）、`single`（单选）、`multi`（多选）、`judge`（判断）、`cards`（名词解释）、`short`（简答）、`essay`（论述）、`sort`（排序）、`match`（配伍）
- **贴近纸面手感的复习交互**：胶带遮盖与揭示、单/多选/排序/配伍自动判分与洗牌重置、易错/已掌握筛选、手机端左右滑动切题与撤销手势
- **纯离线公式支持**：内置 KaTeX 离线渲染与字体，无网环境下也能正常显示数学公式
- **纯离线跨设备进度同步（电脑 ⇄ 手机）**（`设置 → 进度`）：
  - **导出带进度的网页（`.html`）**：从干净源码快照写入当前进度与时间戳，发给手机直接点开即可自动恢复所有已掌握、易错标记、作答记录与当前题号；后续在手机继续刷题再刷新页面也不会回滚覆盖新进度
  - **进度码互传（`STUDY1Z:` 纯文本短码）**：一键复制/粘贴进度码，适合微信文件传输助手快速互传，内置**防串库校验**、**导入前数量预览**及**合并 / 覆盖导入**模式

---

## 两种使用方式

1. **手头已有现成题库（最推荐）**：PDF / Word / 老师发的复习题 → 让 AI 按模板整理成 JSON → 编译成单个 `.html` 开始自测。
2. **没有现成题库**：让 AI 根据课本、课件或笔记出题并整理成 JSON → 人工核对答案后再编译使用。

> **定位说明**：本工具只负责题库的交互呈现与自测体验；题目内容与答案准确性请务必结合原资料自行核对。

### 可直接复制给 AI 的提示词

```text
请先阅读这个包里的 demo.json，按相同的 tree 结构把我提供的资料整理为 mybank.json。只使用已支持的 9 种题型（fill/single/multi/judge/cards/short/essay/sort/match），设置独立的 bankId，每题使用唯一的英文数字下划线 id。先取 5 道有明确答案的题试做，保留原选项、单位和答案依据，逐题核对，列出缺图、缺答案或有歧义的位置，不猜答案。只输出纯文本题目和必要的数学公式，不插入脚本、外链或 HTML。使用包内 compile_bank.py 生成 mybank.html，检查题数和判分，给我网页和 JSON。先告诉我哪些题尚未核对。
```

---

## 本地编译自己的题库

需要 **Python 3.10+** 与命令行可运行的 **Node.js**：

```bash
# 复现演示网页
python -X utf8 compile_bank.py demo.json trial.html

# 编译你自己的题库 JSON
python -X utf8 compile_bank.py mybank.json mybank.html
```

- 按考点分“母题 / 变式 / 出处”时，可参考 `topic_template.json`。
- 每份新题库请在 JSON 顶层设置唯一的 `bankId`（若缺失或为空，编译器会打印 `[提醒]` 并临时按标题生成标识）。

---

## 验收口径与许可

- **验收口径**：已通过编译期静态结构与 JS 语法门禁（16 项检查），并在 Windows Chrome / Edge 桌面端、Chrome 模拟触屏环境、1100 题压力测试及跨设备进度迁移测试中完成实测。
- **开源许可**：本项目基于 **MIT License** 开源（含 KaTeX MIT 许可，详见 [LICENSE](./LICENSE) 与 [katex/LICENSE](./katex/LICENSE)）。
