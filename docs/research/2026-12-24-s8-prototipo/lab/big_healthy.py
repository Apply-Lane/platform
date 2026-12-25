"""python big_healthy.py <carpeta>: un CV sano cerca de los topes: 10 páginas densas, y una foto de unos 5 MB."""

import io
import os
import random
import sys
from pathlib import Path

import docx
from PIL import Image
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

out = Path(sys.argv[1])
out.mkdir(exist_ok=True)
random.seed(8)
WORDS = "coordiné equipos entregas reporte sistema clientes mejora proceso datos servicio proyecto análisis control calidad de la en con para por".split()


def line(count):
    return " ".join(random.choice(WORDS) for _ in range(count))


photo = io.BytesIO()
Image.frombytes("RGB", (2300, 1500), os.urandom(10_350_000)).save(photo, "JPEG", quality=95)
for name, pages, with_photo in (("ten-dense-pages", 10, False), ("photo-5mb", 2, True)):
    canvas = Canvas(str(out / f"{name}.pdf"), pagesize=A4)
    document = docx.Document()
    for number in range(pages):
        canvas.setFont("Helvetica", 9)
        for i in range(62):
            text = line(12)
            canvas.drawString(45, 800 - i * 12, text)
            document.add_paragraph(text)
        if with_photo and number == 0:
            photo.seek(0)
            canvas.drawImage(ImageReader(photo), 450, 700, 100, 100)
            photo.seek(0)
            document.add_picture(photo)
        canvas.showPage()
    canvas.save()
    document.save(out / f"{name}.docx")
