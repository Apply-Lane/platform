"""python extract.py <librería> <archivo>  →  {"pages": ["texto", …]} por la salida estándar."""

import json
import sys
import time


def pypdfium2(path):
    import pypdfium2
    return [page.get_textpage().get_text_range() for page in pypdfium2.PdfDocument(path)]


def pdfminer(path):
    from pdfminer.high_level import extract_text
    # Un solo recorrido: el salto de página es el separador que escribe pdfminer.
    return extract_text(path).split("\f")[:-1]


def pypdf(path):
    from pypdf import PdfReader
    return [page.extract_text() for page in PdfReader(path).pages]


def python_docx(path):
    import docx
    from docx.table import Table

    def walk(container):
        for item in container.iter_inner_content():
            if isinstance(item, Table):
                for row in item.rows:
                    for cell in row.cells:
                        yield from walk(cell)
            else:
                yield item.text

    return ["\n".join(walk(docx.Document(path)))]


def docx2python(path):
    from docx2python import docx2python as read
    with read(path) as document:
        return [document.text]


def docx2txt(path):
    import docx2txt as library
    return [library.process(path)]


READERS = {"pypdfium2": pypdfium2, "pdfminer": pdfminer, "pypdf": pypdf, "python-docx": python_docx,
           "docx2python": docx2python, "docx2txt": docx2txt}

if __name__ == "__main__":
    started = time.perf_counter()
    try:
        pages = READERS[sys.argv[1]](sys.argv[2])
    except Exception as error:
        print(f"{type(error).__name__}: {str(error)[:160]}", file=sys.stderr)
        sys.exit(3)
    json.dump({"pages": pages, "ms": (time.perf_counter() - started) * 1000}, sys.stdout)
