"""Genera archivos rotos y maliciosos y le da cada uno a cada librería. Solo se corre con `hostile.sh`, adentro de un
contenedor sin red y con tope de memoria: los archivos nacen y mueren ahí."""

import io
import json
import os
import struct
import sys
import zipfile
import zlib
from pathlib import Path

if not Path("/.dockerenv").exists():
    sys.exit("Esto se corre solo adentro del contenedor: usá hostile.sh")

from run_child import DOCX, PDF, command, run

HERE = Path("/tmp/hostile")
HERE.mkdir()
CANARY = "CANARY-7391"
Path("/tmp/canary.txt").write_text(CANARY)
MB = 1024 * 1024

W = ('xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
     'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"')
TYPES = """<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="png" ContentType="image/png"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml"
 ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>"""
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
RELS = f"""<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="{REL}/officeDocument" Target="word/document.xml"/></Relationships>"""
PARAGRAPH = "<w:p><w:r><w:t>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</w:t></w:r></w:p>"


def body(inner, before=""):
    return f'<?xml version="1.0"?>{before}<w:document {W}><w:body>{inner}</w:body></w:document>'


def docx(name, document, extra=lambda z: None):
    path = HERE / f"{name}.docx"
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", TYPES)
        z.writestr("_rels/.rels", RELS)
        if document is not None:
            with z.open("word/document.xml", "w", force_zip64=False) as out:
                for chunk in [document] if isinstance(document, str) else document:
                    out.write(chunk.encode())
        extra(z)
    return path


def big_document(size):
    yield body("@").split("@")[0]
    block = PARAGRAPH * (MB // len(PARAGRAPH))
    for _ in range(size // len(block)):
        yield block
    yield body("@").split("@")[1]


def big_media(z):
    with z.open("word/media/image1.png", "w") as out:
        for _ in range(1024):
            out.write(bytes(MB))


def make_docx():
    docx("bomb-9mb", big_document(9 * MB))
    docx("bomb-50mb", big_document(50 * MB))
    docx("bomb-1gb", big_document(1024 * MB))
    docx("bomb-1gb-in-image", body(PARAGRAPH), big_media)
    lying = docx("bomb-200mb-lying-size", big_document(200 * MB))
    data = bytearray(lying.read_bytes())
    name = b"word/document.xml"
    central = data.rfind(name) - 46
    struct.pack_into("<I", data, central + 24, 1000)
    local = data.find(name) - 30
    struct.pack_into("<I", data, local + 22, 1000)
    lying.write_bytes(data)
    docx("many-entries", body(PARAGRAPH), lambda z: [z.writestr(f"word/x{i}.xml", "") for i in range(60_000)])
    levels = "".join(f'<!ENTITY e{i} "{f"&e{i - 1};" * 10}">' for i in range(1, 10))
    docx("entities-exponential", body("<w:p><w:r><w:t>&e9;</w:t></w:r></w:p>",
                                      f'<!DOCTYPE d [<!ENTITY e0 "lol">{levels}]>'))
    docx("entities-quadratic", body(f"<w:p><w:r><w:t>{'&a;' * 20_000}</w:t></w:r></w:p>",
                                    f'<!DOCTYPE d [<!ENTITY a "{"a" * 50_000}">]>'))
    docx("entity-external-file", body("<w:p><w:r><w:t>before &x; after</w:t></w:r></w:p>",
                                      '<!DOCTYPE d [<!ENTITY x SYSTEM "file:///tmp/canary.txt">]>'))
    docx("nested-100k", body("<w:sdt><w:sdtContent>" * 50_000 + PARAGRAPH + "</w:sdtContent></w:sdt>" * 50_000))
    whole = docx("temp", body(PARAGRAPH * 500)).read_bytes()
    (HERE / "temp.docx").unlink()
    (HERE / "truncated.docx").write_bytes(whole[:len(whole) // 2])
    docx("zip-without-document", None)
    # Un DOCX con contraseña no es un ZIP: es un contenedor OLE, igual que un .doc viejo.
    (HERE / "password-or-old-doc.docx").write_bytes(bytes.fromhex("d0cf11e0a1b11ae1") + bytes(4096))
    (HERE / "pdf-renamed.docx").write_bytes(b"%PDF-1.7\n" + bytes(200))


class Pdf:
    def __init__(self):
        self.out, self.offsets = io.BytesIO(b"%PDF-1.7\n"), {}
        self.out.seek(0, 2)

    def add(self, number, content):
        self.offsets[number] = self.out.tell()
        self.out.write(b"%d 0 obj\n" % number + content + b"\nendobj\n")

    def stream(self, number, compressed, extra=b"", filters=b"/FlateDecode"):
        self.add(number, b"<<%s/Filter %s/Length %d>>stream\n" % (extra, filters, len(compressed)) + compressed + b"\nendstream")

    def save(self, name, root=1):
        start, size = self.out.tell(), max(self.offsets) + 1
        self.out.write(b"xref\n0 %d\n0000000000 65535 f \n" % size)
        for number in range(1, size):
            offset = self.offsets.get(number)
            self.out.write(b"%010d 00000 n \n" % offset if offset else b"0000000000 65535 f \n")
        self.out.write(b"trailer<</Size %d/Root %d 0 R>>\nstartxref\n%d\n%%%%EOF" % (size, root, start))
        (HERE / f"{name}.pdf").write_bytes(self.out.getvalue())


FONT = b"<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"
LINE = b"BT /F1 10 Tf 50 700 Td (Lorem ipsum dolor sit amet) Tj ET\n"


def one_page(pdf, content, resources=b""):
    pdf.add(1, b"<</Type/Catalog/Pages 2 0 R>>")
    pdf.add(2, b"<</Type/Pages/Kids[3 0 R]/Count 1>>")
    pdf.add(3, b"<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>%s>>>>" % resources)
    pdf.add(5, FONT)
    if content is not None:
        pdf.stream(4, zlib.compress(content))


def deflated(chunk, times, level=9):
    packer = zlib.compressobj(level)
    return b"".join([packer.compress(chunk) for _ in range(times)] + [packer.flush()])


def many_pages(count, name):
    pdf = Pdf()
    pdf.add(1, b"<</Type/Catalog/Pages 2 0 R>>")
    pdf.add(3, FONT)
    pdf.stream(4, zlib.compress(b"".join(LINE.replace(b"700", b"%d" % (780 - 18 * i)) for i in range(40))))
    for i in range(count):
        pdf.add(5 + i, b"<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 3 0 R>>>>>>")
    pdf.add(2, b"<</Type/Pages/Count %d/Kids[%s]>>" % (count, b" ".join(b"%d 0 R" % (5 + i) for i in range(count))))
    pdf.save(name)


def make_pdf():
    from pypdf import PdfReader, PdfWriter
    many_pages(3, "temp")
    plain = (HERE / "temp.pdf").read_bytes()
    for name, user in (("encrypted", "secret"), ("encrypted-owner-only", "")):
        writer = PdfWriter(clone_from=PdfReader(io.BytesIO(plain)))
        writer.encrypt(user_password=user, owner_password="owner", algorithm="AES-256")
        writer.write(HERE / f"{name}.pdf")
    (HERE / "temp.pdf").unlink()
    (HERE / "truncated.pdf").write_bytes(plain[:len(plain) // 2])
    (HERE / "header-only.pdf").write_bytes(b"%PDF-1.7\n" + os.urandom(2000))
    many_pages(5_000, "pages-5000")
    pdf = Pdf()
    one_page(pdf, LINE)
    for number in range(6, 500_000):
        pdf.add(number, b"<</A 1>>")
    pdf.save("objects-500k")
    pdf = Pdf()
    one_page(pdf, None)
    pdf.stream(4, deflated(b" " * MB, 1024))
    pdf.save("bomb-1gb-of-spaces")
    pdf = Pdf()
    one_page(pdf, None)
    pdf.stream(4, deflated(LINE * 1000, 2000))
    pdf.save("bomb-2m-texts")
    # Cada formulario dibuja diez veces al siguiente: 10^8 textos en 2 KB.
    pdf = Pdf()
    one_page(pdf, b"/X0 Do ", b"/XObject<</X0 10 0 R>>")
    for level in range(8):
        inner = b"/X Do " * 10 if level < 7 else LINE * 10
        pdf.stream(10 + level, zlib.compress(inner), b"/Type/XObject/Subtype/Form/BBox[0 0 595 842]/Resources<</Font<</F1 5 0 R>>"
                   b"/XObject<</X %d 0 R>>>>" % (11 + level if level < 7 else 10))
    pdf.save("forms-exponential")
    pdf = Pdf()
    pdf.add(1, b"<</Type/Catalog/Pages 2 0 R>>")
    pdf.add(2, b"<</Type/Pages/Count 10/Kids[3 0 R]>>")
    pdf.add(3, b"<</Type/Pages/Parent 2 0 R/Count 10/Kids[2 0 R]>>")
    pdf.save("page-tree-loop")
    pdf = Pdf()
    one_page(pdf, b"595 0 0 842 0 0 cm /I Do", b"/XObject<</I 6 0 R>>")
    pdf.stream(6, deflated(bytes(MB), 900), b"/Type/XObject/Subtype/Image/Width 30000/Height 30000/ColorSpace/DeviceGray/BitsPerComponent 8")
    pdf.save("image-900mp")


kind, timeout = sys.argv[1], float(sys.argv[2])
only = sys.argv[3:]
# En un proceso aparte: la memoria máxima de un hijo arranca en la que tenía el padre al crearlo.
if os.fork() == 0:
    (make_docx if kind == "docx" else make_pdf)()
    os._exit(0)
if os.wait()[1]:
    sys.exit("No se pudieron generar los archivos")
if only == ["--generate"]:
    sys.exit()
for path in sorted(HERE.glob(f"*.{kind}")):
    for library in only or (DOCX if kind == "docx" else PDF):
        r = run(command(library, path), timeout)
        text = ""
        if r["result"] == "ok":
            text = "".join(json.loads(r.pop("stdout"))["pages"])
        print(json.dumps(dict(file=path.stem, kb=path.stat().st_size // 1024, library=library, result=r["result"],
                              seconds=round(r["seconds"], 2), rss_mb=round(r["rss_mb"]), chars=len(text),
                              leaked=CANARY in text, error=r["stderr"].strip().split("\n")[-1][:140])), flush=True)
        del r, text
