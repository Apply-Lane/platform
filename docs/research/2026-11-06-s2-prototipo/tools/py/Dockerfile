# Chequeos de parseo del spike S2: Poppler, pdfminer.six, pypdf y PyMuPDF.
FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir pdfminer.six==20260107 pypdf==7.1.1 pymupdf==2.1
WORKDIR /work
COPY tools/py /work/tools/py
