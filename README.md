# HTML Study Engine（V21）

一个**纯离线、单文件 HTML 交互式自测复习引擎**。无需安装软件、无需搭建服务器，把题库编译成一个独立的 `.html` 文件，就能直接在手机和电脑浏览器上刷题、遮盖答案、自动判分并保存进度。

---

## 在线试玩（GitHub Pages）

- **交互演示页（9 种题型全体验）**：<https://valeriobarbie759-ctrl.github.io/html-study-engine/demo.html>
- **按考点模板页（母题 / 变式 / 出处）**：<https://valeriobarbie759-ctrl.github.io/html-study-engine/topic_template.html>

## 直接下载离线试用包

- 前往 **Releases** 下载 `html-study-engine-v21.zip`：<https://github.com/valeriobarbie759-ctrl/html-study-engine/releases/latest>
- 解压后直接用 Chrome 或 Edge 打开 `demo.html` 即可开始体验（纯英文路径，兼容各操作系统与解压软件）。

---

## 界面与操作演示

![操作演示](./docs/media/demo-walkthrough.gif)

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/media/desktop-focus.png" alt="单题专注模式与胶带遮盖" width="100%" /><br/>
      <sub><b>单题专注模式</b>：左侧目录筛选 + 胶带逐空揭开</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/media/desktop-long.png" alt="长卷模式连续刷题" width="100%" /><br/>
      <sub><b>长卷模式</b>：多题连续浏览、批量遮盖与掌握标记</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/media/desktop-dark.png" alt="深海墨皮肤与单选判分" width="100%" /><br/>
      <sub><b>深海墨主题</b>：单选即时判分与解析联动</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/media/desktop-sync.png" alt="电脑与手机离线进度同步" width="100%" /><br/>
      <sub><b>跨设备离线同步</b>：导出带进度网页 / 进度码互传</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./docs/media/mobile-touch.png" alt="手机端触屏界面" width="260" /><br/>
  <sub><b>手机触屏适配</b>：S0~S3 渐进遮盖、换一批关键词与底部单手操作栏</sub>
</p>

---

## 怎么做出你自己的刷题网页？（3 步搞定，不用懂代码）

不需要自己写一行代码，也不用理解 JSON 结构——直接让 AI 帮你把 PDF / Word 复习题变成刷题网页：

1. **第 1 步：下载工具包**
   前往 [Releases](https://github.com/valeriobarbie759-ctrl/html-study-engine/releases/latest) 下载 `html-study-engine-v21.zip`（**不用解压**，整包直接留着给 AI 看就行）。
2. **第 2 步：把压缩包和你的题库一起丢给 AI**
   打开任意支持上传文件并运行代码的 AI（如 ChatGPT / Codex / Claude / Gemini / Cursor 等），把 **`html-study-engine-v21.zip`** 和你的复习资料（**PDF / Word / 题库文档 / 笔记** 都可以）一起发给它。
3. **第 3 步：复制下面这段话发给 AI，拿回 `.html` 直接开刷**
   AI 会自动阅读包里的 `README.txt` 和 `demo.json` 规范，模仿结构整理好题目并编译出一个独立的 `.html` 文件发还给你。你只需在电脑双击打开，或通过微信发到手机浏览器，就能立刻离线刷题：

```text
请先解压并阅读这个压缩包里的 README.txt 和 demo.json，按相同的 tree 结构把我提供的资料整理为 mybank.json。只使用已支持的 9 种题型（fill/single/multi/judge/cards/short/essay/sort/match），设置独立的 bankId，每题使用唯一的英文数字下划线 id。先取 5 道有明确答案的题试做，保留原选项、单位和答案依据，逐题核对，列出缺图、缺答案或有歧义的位置，不猜答案。只输出纯文本题目和必要的数学公式，不插入脚本、外链或 HTML。使用包内 compile_bank.py 生成 mybank.html，检查题数和判分，把生成的网页和 JSON 发给我，并先告诉我哪些题尚未核对。
```

> **使用边界**：手头已有老师发的 PDF/Word 复习题直接转换最稳；如果你没有现成题库，也可以让 AI 根据课本/笔记出题后再转换。本工具只负责交互呈现与自测，题目内容与答案准确性请结合原资料自行核对。

---

---

## 核心特性

- **9 种已验收题型**：`fill`（填空）、`single`（单选）、`multi`（多选）、`judge`（判断）、`cards`（名词解释）、`short`（简答）、`essay`（论述）、`sort`（排序）、`match`（配伍）
- **贴近纸面手感的复习交互**：胶带遮盖与揭示、单/多选/排序/配伍自动判分与洗牌重置、易错/已掌握筛选、手机端左右滑动切题与撤销手势
- **纯离线公式支持**：内置 KaTeX 离线渲染与字体，无网环境下也能正常显示数学公式
- **纯离线跨设备进度同步（电脑 ⇄ 手机）**（`设置 → 进度`）：
  - **导出带进度的网页（`.html`）**：从干净源码快照写入当前进度与时间戳，发给手机直接点开即可自动恢复所有已掌握、易错标记、作答记录与当前题号；后续在手机继续刷题再刷新页面也不会回滚覆盖新进度
  - **进度码互传（`STUDY1Z:` 纯文本短码）**：一键复制/粘贴进度码，适合微信文件传输助手快速互传，内置**防串库校验**、**导入前数量预览**及**合并 / 覆盖导入**模式

---

## 进阶：自己本地命令行编译

如果你习惯在自己电脑上手动整理 JSON 并编译，需要 **Python 3.10+** 与命令行可运行的 **Node.js**：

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
