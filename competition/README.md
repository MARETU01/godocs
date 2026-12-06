# GoDocs

2026 AI Vibe Coding 大赛\
主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部

2026 AI Vibe Coding Competition\
Presented by the Division of Intercultural Communication\
School of Humanities and Social Science\
The Chinese University of Hong Kong, Shenzhen

[简体中文](#简体中文) · [English](#english)

## 简体中文

- **在线演示**　待补可直接访问的链接。若演示需登录，评审访问凭据随报名材料单独提交。
- **AI 协作日志**　待补至少三轮真实迭代的记录链接，记录每轮的关键 Prompt、遇到的问题、修改过程和参赛者的判断。

### 目标用户与实际问题

GoDocs 面向需要整理中英双语课程资料的学生。扫描讲义、课堂截图和活动资料里的文字常常无法直接复制或搜索，做笔记时需要手动转录。GoDocs 可以把原始资料和笔记放在同一个浏览器工作台，并将图像里的中英文文字提取为可复制的文本。

### 使用方法

1. 打开 GoDocs，上传[中英双语合成样例](../testdata/ocr-bilingual.png)。若演示工作区已预置该样例，可直接使用。
2. 在左侧活动栏打开**文字识别**，选择**图片转文本**，勾选样例文件，将**识别语言**设为**英文与简体中文**，然后点击**开始处理**。
3. 在**任务中心**下载 `.txt` 结果。对照原图核对文字，再将需要的片段复制到笔记。清晰度、版式和语言选择会影响识别结果。

[项目 README](../README.zh-CN.md) · [文档索引](../docs/README.zh-CN.md) · [格式与识别限制](../docs/FORMATS.zh-CN.md#pdf-工具与-ocr)

### AI 工具、创作平台与人工参与

- **项目平台**　源代码托管于 GitHub。GoDocs 使用 Go 后端和 React/TypeScript 浏览器界面，支持独立程序和 Docker 部署。
- **已确认的 AI 协作**　参赛者在对话中选定独立的参赛目录和单份双语 README。OpenAI Codex 协助核对参赛要求、检查仓库和起草这份材料。
- **作品开发阶段待补**　参赛者需补录实际使用的 AI 工具与创作平台，以及各自承担的工作。说明已有项目基础、人工编程、测试、关键决策和外部协助的实际情况，并与协作日志对应。

### 真实用户反馈与改进

待征得至少两位真实用户同意后补录。使用匿名代号和合成样例，记录用户实际体验到的问题及已实施的改进。

| 用户 | 试用任务与实际反馈 | 对应改进与复测结果 |
| --- | --- | --- |
| 用户 A | 待补试用任务、观察到的问题及反馈。 | 待补实际改动、对应提交或截图，以及复测结果。 |
| 用户 B | 待补试用任务、观察到的问题及反馈。 | 待补实际改动、对应提交或截图，以及复测结果。 |

## English

- **Live demo** Direct access link pending. If sign-in is required, demo credentials will be shared privately with the submission.
- **AI collaboration log** Link pending. The log will document at least three real iterations, including the key prompt, the problem encountered, the changes made, and the entrant’s reasoning for each one.

### Target users and problem

GoDocs is intended for students who work with course materials in both Chinese and English. Scanned handouts, lecture screenshots, and event materials often contain text that cannot be copied or searched directly, leaving students to transcribe it when taking notes. GoDocs brings source materials and notes into one browser workspace and extracts copyable text in both languages from images.

### How to use it

1. Open GoDocs and upload the [synthetic bilingual sample](../testdata/ocr-bilingual.png). If the demo workspace already contains the sample, use that copy.
2. Open **OCR** from the activity bar on the left, select **Image to text**, and select the sample. Set **OCR language** to **English and Simplified Chinese** and click **Start task**.
3. Download the `.txt` result from **Task center**. Check the text against the image and copy the relevant passages into your notes. Image clarity, layout, and language selection affect recognition quality.

[Project README](../README.md) · [Documentation index](../docs/README.md) · [Formats and recognition limits](../docs/FORMATS.md#pdf-tools-and-ocr)

### AI tools, development platforms, and human contributions

- **Project platform** The source code is hosted on GitHub. GoDocs uses a Go backend and a React/TypeScript browser interface, with standalone and Docker deployment options.
- **Confirmed AI collaboration** The entrant chose a dedicated competition directory and a single bilingual README during the conversation. OpenAI Codex helped check the entry requirements, inspect the repository, and draft this document.
- **Development disclosure pending** The entrant will document the AI tools and development platforms actually used and what each contributed. This disclosure will cover any existing project baseline, manual coding, testing, key decisions, and external assistance, with references to the collaboration log.

### User feedback and improvements

Feedback from at least two real users is pending their consent. Use anonymous labels and synthetic sample files. Record the issues each user experienced and the improvements actually made.

| User | Task and observed feedback | Improvement and retest result |
| --- | --- | --- |
| User A | Trial task, observed issue, and feedback pending. | Implemented change, a supporting commit or screenshot, and retest result pending. |
| User B | Trial task, observed issue, and feedback pending. | Implemented change, a supporting commit or screenshot, and retest result pending. |
