"""PDFs para la regla de «sin capa de texto»: escaneados, mezclados, ilegibles, y sanos que se le parecen."""

import io
import random
import re
import sys
from pathlib import Path

import pypdfium2 as pdfium
import reportlab
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment
from fontTools.ttLib import TTFont
from PIL import Image, ImageFilter
from pypdf import PdfReader, PdfWriter
from pypdf.generic import DecodedStreamObject, NameObject
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

SRC = Path(sys.argv[1])
OUT = SRC / "layers"
OUT.mkdir(exist_ok=True)
WIDTH, HEIGHT = A4
random.seed(8)


def scans(name, dpi=150):
    for page in pdfium.PdfDocument(SRC / f"{name}.pdf"):
        image = page.render(scale=dpi / 72).to_pil().convert("L").rotate(random.uniform(-0.8, 0.8), fillcolor=250)
        noise = Image.effect_noise(image.size, 18)
        yield Image.blend(image.filter(ImageFilter.GaussianBlur(0.6)), noise, 0.08)


def lines(name):
    return [t for page in PdfReader(SRC / f"{name}.pdf").pages for t in page.extract_text().splitlines() if t.strip()]


def as_page(image, over=lambda canvas: None):
    data = io.BytesIO()
    canvas = Canvas(data, pagesize=A4)
    jpeg = io.BytesIO()
    image.save(jpeg, "JPEG", quality=70)
    canvas.drawImage(ImageReader(jpeg), 0, 0, WIDTH, HEIGHT)
    over(canvas)
    canvas.showPage()
    canvas.save()
    return PdfReader(io.BytesIO(data.getvalue())).pages[0]


def write(name, pages):
    writer = PdfWriter()
    for page in pages:
        writer.add_page(page)
    writer.write(OUT / f"{name}.pdf")


FONT = TTFont(Path(reportlab.__file__).parent / "fonts" / "Vera.ttf")


def draw_curves(canvas, text, x, y, size):
    glyphs, scale = FONT.getGlyphSet(), size / FONT["head"].unitsPerEm
    for char in text:
        name = FONT.getBestCmap().get(ord(char), "space")
        pen, shape, last = DecomposingRecordingPen(glyphs), canvas.beginPath(), (0, 0)
        glyphs[name].draw(pen)
        for operator, points in pen.value:
            if operator == "closePath":
                shape.close()
                continue
            for part in decomposeQuadraticSegment(points) if operator == "qCurveTo" else [points]:
                part = [(x + px * scale, y + py * scale) for px, py in part]
                if operator == "moveTo":
                    shape.moveTo(*part[0])
                elif operator == "lineTo":
                    shape.lineTo(*part[0])
                else:
                    (cx, cy), end = part
                    shape.curveTo(last[0] + (cx - last[0]) * 2 / 3, last[1] + (cy - last[1]) * 2 / 3,
                                  end[0] + (cx - end[0]) * 2 / 3, end[1] + (cy - end[1]) * 2 / 3, *end)
                last = part[-1]
        canvas.drawPath(shape, stroke=0, fill=1)
        x += glyphs[name].width * scale


def draw(name, texts, size=10, before=lambda canvas: None, blank_pages=0, mode="text"):
    canvas = Canvas(str(OUT / f"{name}.pdf"), pagesize=A4)
    before(canvas)
    canvas.setFont("Helvetica", size)
    for i, text in enumerate(texts):
        y = HEIGHT - 60 - i * size * 1.5
        if mode == "curves":
            draw_curves(canvas, text, 50, y, size)
        else:
            canvas.drawString(50, y, text)
    canvas.showPage()
    for _ in range(blank_pages):
        canvas.showPage()
    canvas.save()


def broken_fonts(name, source, change):
    """Rompe el mapa de glifos a Unicode, que es lo que deja un texto que se ve bien y se copia mal."""
    writer = PdfWriter(clone_from=str(SRC / f"{source}.pdf"))
    for item in writer._objects:
        if isinstance(item, dict) and item.get("/Type") == "/Font" and "/ToUnicode" in item:
            if change is None:
                del item["/ToUnicode"]
                continue
            cmap = item["/ToUnicode"].get_object().get_data().decode("latin-1")

            def moved(match):
                return "<" + "".join(f"{change(int(match[1][i:i + 4], 16)):04X}" for i in range(0, len(match[1]), 4)) + ">"

            head, *sections = re.split(r"(?<=beginbfchar)|(?<=beginbfrange)", cmap)
            # En cada renglón el último valor es el destino; los códigos de glifo quedan como están.
            sections = [re.sub(r"<([0-9A-Fa-f]+)>(?=\s*(?:\n|\]))", moved, s) for s in sections]
            stream = DecodedStreamObject()
            stream.set_data((head + "".join(sections)).encode("latin-1"))
            item[NameObject("/ToUnicode")] = writer._add_object(stream)
    writer.write(OUT / f"{name}.pdf")


def shift(code):
    for low, high in ((0x41, 0x5A), (0x61, 0x7A)):
        if low <= code <= high:
            return low + (code - low + 5) % 26
    return code


# --- Sin texto que sirva ---
write("bad-scan-full", [as_page(p) for p in scans("01-single-column")])
write("bad-scan-with-stamp", [as_page(p, lambda c: c.drawString(50, 20, "Scanned with ExampleScan, free version"))
                              for p in scans("01-single-column")])
photo = list(scans("04-photo-header-footer"))
write("bad-second-page-scanned", [PdfReader(SRC / "04-photo-header-footer.pdf").pages[0], as_page(photo[1])])
write("bad-first-page-scanned", [as_page(photo[0]), PdfReader(SRC / "04-photo-header-footer.pdf").pages[1]])
draw("bad-text-as-curves", lines("01-single-column")[:45], mode="curves")
broken_fonts("bad-no-unicode-map", "01-single-column", None)
broken_fonts("bad-shifted-letters", "01-single-column", shift)
broken_fonts("bad-private-use", "01-single-column", lambda code: 0xE000 + code % 0x800)

# --- Sanos que se parecen a uno malo ---
TEXT = lines("04-photo-header-footer")
draw("ok-short", ["Priya Lindqvist", "priya@example.com", "Data analyst", "Fjordline Energy, 2023 – Present",
                  "MSc Statistics, 2022", "Python, R, SQL"])
draw("ok-keywords-only", ["Dermot Achterberg", "dermot@example.com", "CSS", "HTML", "SQL", "PHP", "AWS", "GCP", "Kubernetes",
                          "Terraform", "TypeScript", "PostgreSQL", "MySQL", "Redis", "NGINX", "CI/CD", "Docker", "Scrum",
                          "Java, Kotlin, Rust, C++, C#", "Git, npm, bash, zsh"])
background = Image.linear_gradient("L").resize((1240, 1754)).convert("RGB")
draw("ok-background-image", TEXT[:30], before=lambda c: c.drawImage(ImageReader(background), 0, 0, WIDTH, HEIGHT))
draw("ok-blank-last-page", TEXT[:30], blank_pages=1)
draw("ok-german", ["Lebenslauf", "Jonas Brückner", "jonas@example.de", "Berufserfahrung", "Softwareentwickler bei Beispielwerk",
                   "Entwicklung einer Schnittstelle für die Lagerverwaltung", "Verantwortlich für Qualitätssicherung und Betrieb",
                   "Ausbildung", "Fachinformatiker für Anwendungsentwicklung", "Kenntnisse: Java, Datenbanken, Netzwerktechnik"])


def hidden_text(canvas):
    text = canvas.beginText(50, HEIGHT - 60)
    text.setTextRenderMode(3)
    text.setFont("Helvetica", 9)
    for line in lines("03-table"):
        text.textLine(line)
    canvas.drawText(text)


write("ok-scan-with-ocr", [as_page(p, hidden_text) for p in scans("03-table")])
