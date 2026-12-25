"""python render.py <archivo> <lado largo en px>: lo mismo que render.mjs, con pypdfium2 y Pillow."""

import io
import math
import resource
import sys
import time
from pathlib import Path

path, edge = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 1568
started = time.perf_counter()
import pypdfium2

page = pypdfium2.PdfDocument(path)[0]
image = page.render(scale=edge / max(page.get_size())).to_pil().convert("RGB")
drawn = time.perf_counter()
sizes = []
for kind in ("PNG", "JPEG"):
    data = io.BytesIO()
    image.save(data, kind, quality=80)
    sizes.append(f"{kind.lower()} {len(data.getvalue()) // 1024} KB")
print(" | ".join([path.name, "pypdfium2", f"{image.width}x{image.height}", f"{(drawn - started) * 1000:.0f} ms", *sizes,
                  f"{math.ceil(image.width / 28) * math.ceil(image.height / 28)} tokens",
                  f"{resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024} MB"]))
