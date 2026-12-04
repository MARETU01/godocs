# /// script
# requires-python = ">=3.12"
# dependencies = ["python-docx==1.2.0", "python-pptx==1.0.2", "pillow==13.0.0", "openpyxl==3.1.5"]
# ///
"""Generate synthetic documents used in GoDocs integration tests."""

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.shared import Inches
from openpyxl import Workbook
from pptx import Presentation
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.oxml.xmlchemy import OxmlElement
from pptx.util import Pt

directory = Path(__file__).resolve().parent

image = Image.new("RGB", (1120, 500), "white")
drawing = ImageDraw.Draw(image)
drawing.rectangle((35, 35, 1085, 465), outline="#186b5b", width=4)
drawing.text((75, 115), "GoDocs OCR SAMPLE", fill="black", font=ImageFont.load_default(size=62))
drawing.text((75, 237), "Editable text recognition", fill="black", font=ImageFont.load_default(size=42))
image.save(directory / "sample.png")
image.save(directory / "ocr-sample.jpg", quality=86)
image.save(directory / "ocr-sample.webp", lossless=True)
image.save(directory / "scanned.pdf", resolution=125)

cjk_font = os.environ.get("GODOCS_TEST_CJK_FONT")
if cjk_font:
    bilingual = Image.new("RGB", (1100, 390), "white")
    lettering = ImageDraw.Draw(bilingual)
    lettering.text((72, 64), "文档处理测试", fill="black", font=ImageFont.truetype(cjk_font, 88))
    lettering.text((72, 218), "GoDocs OCR SAMPLE", fill="black", font=ImageFont.load_default(size=61))
    bilingual.save(directory / "ocr-bilingual.png")

plain = Document()
plain.add_heading("GoDocs sample", 1)
plain.add_paragraph("The blue binder contains twenty pages.")
plain.save(directory / "plain.docx")

word = Document()
word.add_heading("GoDocs report / 项目报告", 1)
word.add_paragraph("A bilingual document with a real table and image.")
table = word.add_table(rows=2, cols=2)
for row, values in zip(table.rows, [("Item", "总数"), ("Documents", "12")]):
    for cell, text in zip(row.cells, values):
        cell.text = text
word.add_picture(str(directory / "sample.png"), width=Inches(4))
word.save(directory / "report.docx")

book = Workbook()
data = book.active
data.title = "Overview"
data.append(["Metric", "Value"])
data.append(["Files", 12])
data.append(["Pages", 26])
data.append(["Total", "=SUM(B2:B3)"])
other = book.create_sheet("详情")
other.append(["Notes", 8])
book.save(directory / "workbook.xlsx")

slides = Presentation()
for i, title in enumerate(("GoDocs slides", "Second page / 第二页")):
    slide = slides.slides.add_slide(slides.slide_layouts[5])
    slide.shapes.title.text = title
    if i == 0:
        slide.shapes.add_picture(str(directory / "sample.png"), Inches(1.1), Inches(2), width=Inches(5))
slides.save(directory / "slides.pptx")

cjk = Presentation()
cjk.slide_width = Inches(10)
cjk.slide_height = Inches(5.625)
slide = cjk.slides.add_slide(cjk.slide_layouts[6])
for top, family, text in [(1, "Microsoft YaHei", "项目进度"), (3, "SimSun", "交付计划")]:
    frame = slide.shapes.add_textbox(Inches(2.75), Inches(top), Inches(4.5), Inches(0.8)).text_frame
    frame.word_wrap = True
    frame.auto_size = MSO_AUTO_SIZE.NONE
    frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    frame.margin_left = frame.margin_right = frame.margin_top = frame.margin_bottom = 0
    paragraph = frame.paragraphs[0]
    paragraph.alignment = PP_ALIGN.CENTER
    run = paragraph.add_run()
    run.text = "Q4 " + text + " 2026"
    run.font.name = "Arial"
    run.font.size = Pt(24)
    properties = run._r.get_or_add_rPr()
    properties.set("lang", "zh-CN")
    east_asian = OxmlElement("a:ea")
    east_asian.set("typeface", family)
    properties.append(east_asian)
cjk.save(directory / "slides-cjk.pptx")

blank = Presentation()
blank.slides.add_slide(blank.slide_layouts[6])
blank.save(directory.parent / "internal" / "format" / "templates" / "blank.pptx")
