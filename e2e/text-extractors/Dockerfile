# Dos extractores de texto de PDF que no existen para Node. Los usa tests/cv-pdf-text.spec.ts.
FROM python:3.13-slim-trixie
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir pdfminer.six==20260107
COPY extract.py /extract.py
USER nobody
CMD ["sleep", "infinity"]
