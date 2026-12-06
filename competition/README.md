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

#### 图片和扫描件中的文字难以复用

扫描教材、课堂截图和双语海报里的文字经常无法直接选中。学生做笔记时需要手抄，或先把图片交给单独的识别工具，再把结果搬到笔记里。GoDocs 内置的 Tesseract OCR 支持英文、简体中文和中英混合识别。学生可以在同一个工作区对照原图核对识别结果，再将需要的文字整理进 Word 或 Markdown 笔记。

#### 在线编辑和格式转换分散在多个工具

同一份作业可能要先阅读 PDF、再修改 Word 稿，最后导出 PDF 提交。在不同工具间搬运文件会增加重复上传、下载和选错版本的机会。在 GoDocs 中，学生可以从文件树打开材料，在浏览器保存修改，并用工作区里刚保存的版本发起转换。

| 学习任务 | 在 GoDocs 中怎么处理 |
| --- | --- |
| 修改论文、作业或小组策划书 | 在线编辑 DOCX，保存可继续修改的 Word 稿。 |
| 整理实验数据、报名表或汇报课件 | 编辑 XLSX、CSV 或 PPTX。 |
| 阅读论文和整理复习笔记 | 在工作区预览 PDF，编辑并预览 Markdown 笔记。 |
| 准备提交材料 | 把 Office 文件转为 PDF，合并 PDF 附件或提取所需页面。 |

#### 上传文档时需要控制文件存放位置

报名表、未发表的论文和实验数据可能包含仅限项目成员查看的信息。自行部署 GoDocs 时，用户可以选择把原件和版本存放在本机或自管服务器。使用浏览器内置 OCR 时，识别在浏览器完成。通过远程实例使用时，上传的原件会存放在该实例上。 [安全与隐私](../docs/SECURITY.zh-CN.md)

#### PDF 资料难以再次编辑

学生拿到的可能只有 PDF 讲义，但他们需要修改其中一段文字、复用一张表格，或把扫描资料转成 Word。GoDocs 的 **PDF 转 Word** 提供三种模式，按后续用途选择。

- **智能版式还原** 尽量重建可编辑的文字、标题、段落和简单表格。转换后可继续编辑，并对照原件核查复杂版式。
- **原版式保留** 将每页作为图片放进 Word，适合保留原页外观。
- **纯文本** 提取可编辑文字，适合摘录知识点或重新排版。

#### 多轮修改后难以找回旧稿

课程论文和小组报告经常有「初稿」「修改版」和多个「最终版」副本，回看早期写法时很难确认该打开哪份。GoDocs 在同一份文件下保存版本，用户可以从**版本历史**下载旧稿，或将旧稿恢复为新的当前版本。每份文档默认保留 30 个版本，可在部署配置中调整。 [保留设置](../docs/CONFIGURATION.zh-CN.md#环境变量)

### 使用方法

**在线修改课程报告并导出 PDF**

1. **导入报告。** 将[合成 Word 报告样例](../testdata/report.docx)拖入 GoDocs，从文件树打开 `report.docx`。
2. **在线修改并保存。** 点击**编辑**，修改报告标题或正文，然后点击**保存**。看到新版本已保存的提示后，再导出提交版。
3. **转换为 PDF。** 从左侧打开**格式转换**，选择**Word 转 PDF**，勾选 `report.docx`，点击**开始处理**。
4. **下载并核对。** 在**任务中心**等任务显示**已完成**，点击**下载**。打开导出的 PDF，确认包含刚才的修改，并核对分页和版式。需要继续修改时，回到工作区中的 Word 稿。

- **从 PDF 开始改稿。** 在**格式转换**中选择 **PDF 转 Word**，按用途选取上面介绍的模式。下载并重新上传生成的 DOCX，即可在浏览器继续编辑。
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

### Problems GoDocs addresses

#### Text in images and scans is hard to reuse

Scanned textbooks, lecture screenshots, and bilingual posters often contain text students cannot select. Taking notes means typing it out or running a separate OCR tool and copying its output into a note. GoDocs includes Tesseract OCR for English, Simplified Chinese, and mixed-language materials. Students can check the results against the original and put the text they need into a Word or Markdown note in the same workspace.

#### Editing and format conversion are spread across tools

A single assignment can involve reading PDFs, editing a Word draft, and exporting a PDF for submission. Moving files between tools adds upload and download steps and makes it easier to select an older draft by mistake. In GoDocs, students can open source files from the file tree, save their edits in the browser, and convert the saved version from the same workspace.

| Student task | How GoDocs helps |
| --- | --- |
| Revise a paper, assignment, or club proposal | Edit a DOCX in the browser and keep the editable Word draft. |
| Work on lab data, registration forms, or presentation slides | Edit XLSX, CSV, or PPTX files. |
| Read papers and take study notes | Preview PDFs, then edit and preview Markdown notes in the workspace. |
| Prepare a submission | Convert Office files to PDF, merge PDF attachments, or extract the pages you need. |

#### Students need control over where uploaded files are stored

Registration forms, unpublished papers, and lab data may contain information meant for project members. When self-hosting, users can keep originals and revisions on their computers or servers they control. The built-in browser OCR runs on the user's device. When a GoDocs instance is hosted remotely, uploaded originals are stored on that instance. [Security and privacy](../docs/SECURITY.md)

#### PDFs are difficult to edit again

Students may only have a PDF handout even when they need to revise a paragraph, reuse a table, or turn scanned material into a Word document. GoDocs offers three **PDF to Word** modes for different uses.

- **Smart layout** reconstructs editable text, headings, paragraphs, and simple tables where possible. Check complex layouts against the source before editing further.
- **Preserve page appearance** places each PDF page in Word as an image to retain its appearance.
- **Plain text** extracts editable text for notes or reformatting.

#### Earlier drafts are hard to find after several rounds of edits

Course papers and group reports can accumulate first drafts, revisions, and multiple files named “final.” GoDocs keeps revisions under the same document. Students can use **Version history** to download an older revision or restore it as a new current version. The default is 30 revisions per document, and the retention setting can be adjusted at deployment. [Revision retention setting](../docs/CONFIGURATION.md#environment-variables)

### How to use it

**Edit a course report in the browser and export it to PDF**

1. **Import the report.** Drag the [synthetic Word report](../testdata/report.docx) into GoDocs and open `report.docx` from the file tree.
2. **Edit and save in the browser.** Click **Edit**, revise the title or body, and click **Save**. Wait for GoDocs to confirm that it saved a new version before exporting.
3. **Convert to PDF.** Open **Convert** on the left, choose **Word to PDF**, select `report.docx`, and click **Start task**.
4. **Download and check the result.** In **Task center**, wait for **Completed**, then click **Download**. Open the PDF to check that it contains your latest changes and review pagination and layout. Return to the Word file in the workspace for further edits.

- **Start with a PDF.** Open **PDF to Word** from **Convert** and select one of the modes described above. Download and re-upload the resulting DOCX to edit it in the browser.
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
