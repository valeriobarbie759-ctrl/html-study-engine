离线自测网页 · V21 公开试用版

包内文件一览（全英文路径，避免不同解压软件乱码）
- demo.html：独立演示网页（包含 9 种已验收题型）
- demo.json：9 种题型的标准 JSON 写法样例
- topic_template.html / topic_template.json：按考点组织“母题 / 变式 / 出处”的模板
- compile_bank.py：本地生成工具（配套 engine/、src/、katex/ 等子目录）
- README.txt：本使用说明

先试一遍
解压后，用 Chrome 或 Edge 打开「demo.html」。电脑和手机都能用。
先想答案，再揭开遮盖。试做一道单选题，给没把握的题打上「易错」，然后在目录筛选易错题。练习进度默认保存在当前浏览器的本地存储。

电脑 ⇄ 手机同步进度（纯离线，不找文件管理器）
1. 电脑刷完发手机：点「设置 → 进度 → 导出网页」，生成一个自带当前进度的单文件 .html，直接发给手机点开即可自动恢复所有已掌握、易错标记与当前题号；后续在手机继续刷题再刷新页面，也不会回滚覆盖新进度。
2. 手机传回电脑 / 快速互传：点「设置 → 进度 → 复制进度码」，将生成的纯文本短码（STUDY1...）发回另一台设备，点「导入进度码」粘贴即可；支持防串库校验，并可选择「合并导入」或「覆盖导入」。

换成自己的题库
手头有 PDF、Word 或笔记，可以让你信任的 AI 按模板整理成 JSON。已有题库可直接整理，缺答案的题先核对，拿不准的题先留在待核清单。
公开试用版严格支持 9 种已验收题型：
fill（填空）、single（单选）、multi（多选）、judge（判断）、cards（名词解释）、short（简答）、essay（论述）、sort（排序）、match（配伍）。
把「demo.json」交给 AI 看 9 种题型的写法；需要按考点分母题、变式和出处时，改用「topic_template.json」。每份新题库请使用不同的英文或数字 bankId，改题后注意更新标识，避免旧进度错配。

可复制给能执行代码的 AI
“请先阅读这个包里的 demo.json，按相同的 tree 结构把我提供的资料整理为 mybank.json。只使用已支持的 9 种题型（fill/single/multi/judge/cards/short/essay/sort/match），设置独立的 bankId，每题使用唯一的英文数字下划线 id。先取 5 道有明确答案的题试做，保留原选项、单位和答案依据，逐题核对，列出缺图、缺答案或有歧义的位置，不猜答案。只输出纯文本题目和必要的数学公式，不插入脚本、外链或 HTML。使用包内 compile_bank.py 生成 mybank.html，检查题数和判分，给我网页和 JSON。先告诉我哪些题尚未核对。”

在电脑上自己生成
生成需要 Python 3.10 或更新版本，以及能在命令行运行的 Node.js。请将压缩包完整解压至可写目录，保留子目录。将 mybank.json 放在本说明旁边，在这里打开终端，运行：
python -X utf8 compile_bank.py mybank.json mybank.html
也可先用下面的命令复现演示：
python -X utf8 compile_bank.py demo.json trial.html
输出同名文件会被覆盖，请使用新文件名。生成后只需要带走单个 .html 文件即可答题。请只编译自己核对过、来源可信的资料，避免在题目里放入隐私信息。分享前检查成品中的题目、图片和解析。

验收与兼容说明
已通过编译期静态结构与 JS 语法检查，并在 Windows Chrome、Edge 桌面端、Chrome 模拟触屏环境、1100 题压力测试及跨设备进度迁移测试中完成实测。手机系统浏览器、聊天软件的内置预览可能表现不同，建议用独立浏览器打开。
本包含 MIT 许可的 HTML Study Engine 和 KaTeX，许可文本见 LICENSE 和 katex/LICENSE。
