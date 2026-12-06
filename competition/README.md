# GoDocs

**2026 AI Vibe Coding 大赛**\
主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部

**2026 AI Vibe Coding Competition**\
Presented by the Division of Intercultural Communication\
School of Humanities and Social Science\
The Chinese University of Hong Kong, Shenzhen

[简体中文](#简体中文) · [English](#english)

## 简体中文

### 目标用户

GoDocs 面向需要整理中英文课程资料的大学生，尤其是经常用扫描讲义和课堂截图做复习笔记，或需要从双语活动海报里摘录信息的同学。他们需要保留原始资料，也需要把其中有用的内容整理成可编辑的笔记。

### 实际问题

如果讲义只提供扫描件，或课堂内容只保留在截图中，学生就无法像处理普通文档一样选中、复制其中的文字。把英文术语、中文说明和数字逐项抄进笔记既费时间，也容易抄错。GoDocs 在同一个浏览器工作台里保存原图和笔记，把图片中的简体中文和英文提取成可复制的文本。学生可以对照原图核对，再将需要的内容保存到笔记里。

### 使用方法

1. **添加样例。** 下载[中英双语合成样例](../testdata/ocr-bilingual.png)，打开 GoDocs，将 `ocr-bilingual.png` 拖入工作台。如果文件已出现在工作区，可以直接使用。
2. **识别文字。** 在左侧活动栏打开**文字识别**，选择**图片转文本**，勾选 `ocr-bilingual.png`。将**识别语言**设为**英文与简体中文**，点击**开始处理**。
3. **下载并核对。** 页面会切换到**任务中心**。等任务显示**已完成**后，点击**下载**取得 `.txt` 文件。打开结果，对照原图核对两种语言的文字，尤其是数字、专有名词和标点。低清晰度图片可能出现漏字或错字。
4. **整理成笔记。** 点击 `+` 打开启动器，选择**新建文档**并创建 Markdown 文档。输入笔记标题，粘贴已核对的文字，把它整理成要点，然后点击**保存**。

### AI 工具

本项目使用了 OpenAI Codex 和 ChatGPT。

- **OpenAI Codex** 协助检查仓库、核对产品界面中的功能名称与操作步骤，并起草和修订这份双语说明。开发阶段的具体使用场景待根据原始协作记录补充。
- **ChatGPT** 已用于本项目。使用场景、关键提问以及参赛者如何采用或调整它的建议，待根据实际对话补充。

### 真实用户反馈与改进

试用任务是从同一张双语样例中提取文字，并把一段中文和一段英文保存到笔记。征得同意后，用匿名代号记录两位用户各自在哪里卡住、给了什么反馈，以及针对该问题实际做了什么改动。如有复测，记录改动后同一任务的结果。

| 用户 | 试用任务与实际反馈 | 对应改进与复测结果 |
| --- | --- | --- |
| 用户 A | 待补真实试用反馈。 | 待补根据反馈实施的改进及复测结果。 |
| 用户 B | 待补真实试用反馈。 | 待补根据反馈实施的改进及复测结果。 |

## English

### Target users

GoDocs is for university students who organize course materials in Chinese and English, especially those who make revision notes from scanned handouts and lecture screenshots or need to copy details from bilingual campus posters. They need to keep the source material and turn useful excerpts into editable notes.

### Problem

When a handout is available only as a scan, or a lecture slide only as a screenshot, students cannot select and copy the text as they would in an ordinary document. Retyping English terms, Chinese explanations, and numbers takes time and can introduce errors. GoDocs keeps source images and notes in one browser workspace and extracts copyable Simplified Chinese and English text. Students can check it against the image before saving the passages they need.

### How to use it

1. **Add the sample.** Download the [synthetic bilingual sample](../testdata/ocr-bilingual.png), open GoDocs, and drag `ocr-bilingual.png` into the workspace. If the file is already there, use that copy.
2. **Extract the text.** Open **OCR** from the activity bar on the left, choose **Image to text**, and select `ocr-bilingual.png`. Set **OCR language** to **English and Simplified Chinese** and click **Start task**.
3. **Download and check the text.** GoDocs opens **Task center**. When the task shows **Completed**, click **Download** to get a `.txt` file. Open it and check both languages against the original, especially numbers, proper names, and punctuation. Blurry images can produce missing or incorrect characters.
4. **Save a note.** Click `+` to open the launcher, select **New document**, and create a Markdown file. Add a title, paste the checked text, organize it into key points, and click **Save**.

### AI tools

This project used OpenAI Codex and ChatGPT.

- **OpenAI Codex** helped inspect the repository, verify interface labels and instructions, and draft and revise this bilingual guide. Its development-stage use is pending details from the original collaboration records.
- **ChatGPT** was used in the project. The tasks it supported, the key prompts, and how the entrant used or changed its suggestions are pending details from the original conversations.

### User feedback and improvements

The test task is to extract text from the same bilingual sample and save one Chinese excerpt and one English excerpt in a note. With their consent, record where each user got stuck, what they said about the experience, and what changed in response. Use anonymous labels. If they repeat the task after the change, record the result.

| User | Task and observed feedback | Improvement and retest result |
| --- | --- | --- |
| User A | Feedback from the actual trial pending. | Improvement based on the feedback and retest result pending. |
| User B | Feedback from the actual trial pending. | Improvement based on the feedback and retest result pending. |
