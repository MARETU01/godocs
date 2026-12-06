# GoDocs

**2026 AI Vibe Coding 大赛**\
主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部

**2026 AI Vibe Coding Competition**\
Presented by the Division of Intercultural Communication\
School of Humanities and Social Science\
The Chinese University of Hong Kong, Shenzhen

[简体中文](#简体中文) · [English](#english)

## 简体中文

GoDocs 是一个可自行部署的浏览器文档工作台。你可以**在线编辑 Word（DOCX）、Excel（XLSX）和 PowerPoint（PPTX）文件**，在原格式中保存修改。也可以在同一个工作区**把 Word、Excel 和 PowerPoint 转为 PDF，把 PDF 转为 Word，或在 Markdown 和 Word 之间转换**。

### 目标用户

GoDocs 的核心目标用户是大学生，尤其是有以下需求的同学。

- **需要整理课程资料的学生。** 整理教师课件、PDF 教材、扫描讲义和课堂截图，摘录重点并做成自己的复习笔记。
- **具有中英双语学习需求的学生。** 在双语教学环境中阅读英文教材，整理英文专业术语与中文解释，并提取双语海报中的信息。
- **需要撰写论文和课程作业的学生。** 阅读参考资料、摘录文字、编辑 Word 稿件、整理数据，并按课程要求转换提交格式。
- **参加社团活动和小组项目的学生。** 整理活动海报、编辑策划书和报名表格、准备汇报 PPT，并管理小组共用的文档。

### 实际问题

同一份课程作业经常涉及多种格式：阅读 PDF 资料，在 Word 中改稿，再导出 PDF 提交。如果编辑和转换分散在不同工具里，学生需要反复上传和下载，也容易把旧稿转成提交版。用 GoDocs 可以打开原件、在线编辑并保存可编辑稿，再用同一工作区里的已保存版本发起转换。需要回看修改时，可从**版本历史**下载或恢复旧稿。自行部署时，用户可以选择文件存放在本机还是自管服务器。

### 使用方法

**在线修改课程报告并导出 PDF**

1. **导入报告。** 将[合成 Word 报告样例](../testdata/report.docx)拖入 GoDocs，从文件树打开 `report.docx`。
2. **在线修改并保存。** 点击**编辑**，修改报告标题或正文，然后点击**保存**。看到新版本已保存的提示后，再导出提交版。
3. **转换为 PDF。** 从左侧打开**格式转换**，选择**Word 转 PDF**，勾选 `report.docx`，点击**开始处理**。
4. **下载并核对。** 在**任务中心**等任务显示**已完成**，点击**下载**。打开导出的 PDF，确认包含刚才的修改，并核对分页和版式。需要继续修改时，回到工作区中的 Word 稿。

- **从 PDF 开始改稿。** 选择 **PDF 转 Word**。用**智能版式还原**重建可编辑段落和简单表格，用**原版式保留**把各页作为图片放进 Word，或用**纯文本**提取可编辑文字。下载并重新上传生成的 DOCX，即可在浏览器继续编辑。复杂版式需对照原件核对。
- **处理其他课程资料。** 可以合并或拆分 PDF，或对[双语合成图片](../testdata/ocr-bilingual.png)使用**文字识别**，提取英文和简体中文，再把核对后的文字加入 Word 或 Markdown。

### AI 工具

- **ChatGPT** 协助分析 GoDocs 的定位和课程资料处理场景，并建议记录任务用时、工具切换次数和是否需要提示。参赛者将这份分析作为修订本 README 的参考。
- **OpenAI Codex** 协助检查仓库，核对在线编辑、保存版本、格式转换和下载的实际操作，并修订双语说明。开发阶段的具体分工和人工参与待根据原始协作记录补充。

### 真实用户反馈与改进

计划邀请两位大学生。征得同意后，请每位同学用平时的方法和 GoDocs 各完成一次任务，用难度相近的合成报告修改指定段落，保存可编辑稿并导出 PDF。记录完成用时、切换工具次数、导出的 PDF 是否包含修改，以及是否需要提示。根据实际反馈改进后，用同类任务复测。

| 用户 | 试用观察与实际反馈 | 已实施的改进 | 复测结果 |
| --- | --- | --- | --- |
| 用户 A | 待补 | 待补 | 待补 |
| 用户 B | 待补 | 待补 | 待补 |

## English

GoDocs is a self-hosted document workbench. You can **edit Word (DOCX), Excel (XLSX), and PowerPoint (PPTX) files in the browser** and save changes in their original formats. In the same workspace, you can **export Word, Excel, and PowerPoint files to PDF, convert PDF to Word, or convert between Markdown and Word**.

### Target users

GoDocs is designed primarily for university students with four common needs.

- **Students organizing course materials.** They need to pull key points from lecture slides, PDF textbooks, scanned handouts, and classroom screenshots and turn them into study notes.
- **Students learning in Chinese and English.** In bilingual courses, they need to read English textbooks, organize English technical terms alongside Chinese explanations, and extract information from bilingual posters.
- **Students writing papers and completing assignments.** They need to read and excerpt source materials, edit Word drafts, organize data, and convert their work to the required submission format.
- **Students taking part in clubs and group projects.** They need to organize event posters, edit proposals and registration forms, prepare PowerPoint presentations, and manage documents their group uses.

### Problem

A single assignment often spans several formats. Students read PDF sources, revise a Word draft, and submit a PDF. Switching between editing and conversion tools means moving files back and forth and can lead to exporting an older draft. In GoDocs, students can open the source, edit and save the draft in the browser, and convert the saved version from the same workspace. They can download or restore older drafts from **Version history**. When self-hosting, users choose whether to store files on their own computer or a server they control.

### How to use it

**Edit a course report in the browser and export it to PDF**

1. **Import the report.** Drag the [synthetic Word report](../testdata/report.docx) into GoDocs and open `report.docx` from the file tree.
2. **Edit and save in the browser.** Click **Edit**, revise the title or body, and click **Save**. Wait for GoDocs to confirm that it saved a new version before exporting.
3. **Convert to PDF.** Open **Convert** on the left, choose **Word to PDF**, select `report.docx`, and click **Start task**.
4. **Download and check the result.** In **Task center**, wait for **Completed**, then click **Download**. Open the PDF to check that it contains your latest changes and review pagination and layout. Return to the Word file in the workspace for further edits.

- **Start with a PDF.** Choose **PDF to Word**. Use **Smart layout** to reconstruct editable paragraphs and simple tables, **Preserve page appearance** to insert page images into Word, or **Plain text** to extract editable text. Download and re-upload the resulting DOCX to edit it in the browser. Check complex layouts against the original.
- **Work with other course materials.** Merge or split PDFs, or run **OCR** on the [synthetic bilingual image](../testdata/ocr-bilingual.png) to extract English and Simplified Chinese. Check the text before adding it to Word or Markdown.

### AI tools

- **ChatGPT** helped analyze the project's purpose and student workflows. It suggested measuring completion time, how often students switch tools, and whether they need prompts. The entrant supplied that analysis as a reference for revising this README.
- **OpenAI Codex** inspected the repository, checked the steps for editing in the browser, saving revisions, converting files, and downloading results, and revised the bilingual guide. Details of who did what during development, including manual work, are pending review of the original collaboration records.

### User feedback and improvements

The plan is to invite two university students. With their consent, each student will revise a specified paragraph, save an editable draft, and export a PDF twice, once with their usual tools and once with GoDocs, using synthetic reports of similar difficulty. Record completion time, tool switches, whether the exported PDF includes the edit, and whether the student needs help. After making changes in response to their feedback, repeat the task with a similar sample.

| User | Observations and actual feedback | Improvement made | Retest result |
| --- | --- | --- | --- |
| User A | Pending | Pending | Pending |
| User B | Pending | Pending | Pending |
