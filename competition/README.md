# GoDocs

**2026 AI Vibe Coding 大赛**\
主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部

**2026 AI Vibe Coding Competition**\
Presented by the Division of Intercultural Communication\
School of Humanities and Social Science\
The Chinese University of Hong Kong, Shenzhen

[简体中文](#简体中文) · [English](#english)

## 简体中文

GoDocs 是一个可在个人电脑运行、也可自行部署的浏览器文档工作台。它把文件管理、Office 与 Markdown 编辑、PDF 处理、格式转换、文字识别和版本历史集中到同一个工作区。

### 目标用户

GoDocs 的参赛场景面向在中英双语环境中学习的大学生。他们经常需要把扫描讲义、课堂截图和 PDF 教材整理成复习笔记。例如，学生想从跨文化交流课的截图中摘录「高语境沟通（high-context communication）」及其解释，并保留原图以便以后核对。

### 实际问题

截图和没有可选中文字的扫描件需要手动抄录或先做文字识别。使用单独的识别工具时，学生还要在原图、识别结果和笔记软件之间切换。通过 GoDocs，学生可以在同一个工作区查看原图、运行文字识别、核对并编辑笔记，还能通过版本历史找回以前保存的内容。

自行部署时，用户可以选择原件和笔记存放在哪个 GoDocs 实例。使用内置 Tesseract 时，文字识别在浏览器中执行。以下演示使用合成样例。

### 使用方法

以「把一张双语图片整理成可编辑、可继续修改的复习笔记」为例。

1. **导入资料。** 打开 GoDocs，将下载好的[中英双语合成样例](../testdata/ocr-bilingual.png)拖入工作台。如果工作区已有 `ocr-bilingual.png`，直接选用。
2. **识别文字。** 在左侧活动栏打开**文字识别**，选择**图片转文本**，勾选 `ocr-bilingual.png`。将**识别语言**设为**英文与简体中文**，点击**开始处理**。
3. **下载并核对。** 在**任务中心**等任务显示**已完成**，点击**下载**取得 `.txt` 文件。对照原图核对专有名词、数字和标点。模糊的图片可能出现漏字或错字。
4. **整理笔记。** 点击 `+` 打开启动器，用**新建文档**创建 Markdown 笔记。粘贴核对后的文字，再按自己的理解整理成标题和要点，点击**保存**。
5. **继续维护。** 保留原图和笔记，方便后续补充资料。需要检查之前的修改时，在**版本历史**中下载旧版本，或将其恢复为当前版本。

### AI 工具

- **ChatGPT** 协助分析 GoDocs 的定位、梳理双语学习场景，并提出试用指标，例如完成笔记所需的时间、切换工具的次数和是否需要提示。参赛者将这份分析作为修订本 README 的参考。
- **OpenAI Codex** 协助检查仓库和实现，核对实际界面名称、识别结果的下载方式和版本恢复操作，并将经核对的内容写入双语 README。开发阶段的具体分工和人工参与待根据原始协作记录补充。

### 真实用户反馈与改进

计划邀请两位需要整理双语课程资料的学生。征得同意后，请每位同学用平时的方法和 GoDocs 各完成一次任务，用难度相近的合成图片，各摘录一段中文和一段英文并保存到笔记。记录完成用时、切换工具的次数、摘录与原图的差异，以及是否需要提示。根据实际反馈修改后，用同类任务复测。

| 用户 | 试用观察与实际反馈 | 已实施的改进 | 复测结果 |
| --- | --- | --- | --- |
| 用户 A | 待补 | 待补 | 待补 |
| 用户 B | 待补 | 待补 | 待补 |

## English

GoDocs is a self-hosted document workbench that runs in a browser and can be hosted on a personal computer or server. It brings file management, Office and Markdown editing, PDF tools, format conversion, OCR, and version history into one workspace.

### Target users

The competition entry focuses on university students who study in both Chinese and English. They often turn scanned handouts, lecture screenshots, and PDF textbooks into study notes. A student in an intercultural communication course, for example, might want to copy the term “high-context communication” (高语境沟通) and its explanation from a slide screenshot, then keep the image for later reference.

### Problem

Screenshots and scans without selectable text require transcription or optical character recognition (OCR). With a separate OCR tool, students have to move between the source image, the extracted text, and their note editor. In GoDocs, students can view the source, run OCR, check and edit their notes, and recover earlier revisions in the same workspace.

When self-hosting, users choose the GoDocs instance that stores their source files and notes. The built-in Tesseract engine runs OCR in the browser. The walkthrough below uses a synthetic sample.

### How to use it

Turn a bilingual image into a study note you can edit and build on later.

1. **Import the source.** Open GoDocs and drag the downloaded [synthetic bilingual sample](../testdata/ocr-bilingual.png) into the workspace. If `ocr-bilingual.png` is already there, use that copy.
2. **Extract the text.** Open **OCR** from the activity bar on the left, choose **Image to text**, and select `ocr-bilingual.png`. Set **OCR language** to **English and Simplified Chinese** and click **Start task**.
3. **Download and check the text.** In **Task center**, wait for the task to show **Completed**, then click **Download** to get a `.txt` file. Check proper names, numbers, and punctuation against the image. Blurry images can produce missing or incorrect characters.
4. **Organize the note.** Click `+` to open the launcher and use **New document** to create a Markdown note. Paste the checked text, organize it into headings and key points, and click **Save**.
5. **Keep working on it.** Keep the image and note together so you can add to them later. Use **Version history** to download an earlier revision or restore it as the current version.

### AI tools

- **ChatGPT** helped clarify the project's purpose, outline a bilingual study scenario, and suggest test measures such as time to save a note, how often users switch tools, and whether they need prompts. The entrant supplied that analysis as a reference for revising this README.
- **OpenAI Codex** inspected the repository and implementation, checked interface labels and the steps for downloading OCR output and restoring revisions, and incorporated those details into this bilingual README. Details of who did what during development, including manual work, are pending review of the original collaboration records.

### User feedback and improvements

The plan is to invite two students who work with bilingual course materials. With their consent, each student will save one Chinese excerpt and one English excerpt in a note twice, once with their usual tools and once with GoDocs, using synthetic images of similar difficulty. Record the time taken, how often they switch tools, any differences between the excerpts and the source, and whether they need help. After making changes in response to their feedback, repeat the task with a similar sample.

| User | Observations and actual feedback | Improvement made | Retest result |
| --- | --- | --- | --- |
| User A | Pending | Pending | Pending |
| User B | Pending | Pending | Pending |
