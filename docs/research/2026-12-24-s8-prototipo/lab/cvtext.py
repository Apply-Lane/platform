"""Lo que se imprime de cada CV y dónde queda anotado como texto esperado."""

import json
from pathlib import Path

MONTHS = {
    "es": ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sep.", "oct.", "nov.", "dic."],
    "en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
}
TITLES = {
    "es": dict(summary="Resumen", experience="Experiencia", education="Educación", projects="Proyectos",
               skills="Habilidades", languages="Idiomas", certifications="Certificaciones", other="Otros datos",
               present="actualidad"),
    "en": dict(summary="Summary", experience="Experience", education="Education", projects="Projects",
               skills="Skills", languages="Languages", certifications="Certifications", other="Additional",
               present="Present"),
}


def month(value, lang):
    if "-" not in value:
        return value
    year, number = value.split("-")
    return f"{MONTHS[lang][int(number) - 1]} {year}"


def date_range(dates, lang):
    if not dates:
        return ""
    start, end = dates["start"], dates["end"]
    last = TITLES[lang]["present"] if dates["current"] else end and month(end, lang)
    if start and last and start == end:
        return month(start, lang)
    return " – ".join(part for part in (start and month(start, lang), last) if part)


class Recorder:
    """Anota cada dato en el orden en que lo lee una persona. `block` agrupa lo que tiene que quedar junto."""

    def __init__(self, name, person, cvs_dir, injected=False):
        self.name = name
        self.person = person
        data = json.loads((Path(cvs_dir) / f"{person}.json").read_text())
        self.lang, self.cv, self.unplaced = data["language"], data["content"], data["unplaced"]
        self.t = TITLES[self.lang]
        self.fields, self.decor, self.injected = [], [], injected

    def __call__(self, block, text):
        if text:
            self.fields.append({"block": block, "text": text})
        return text or ""

    def furniture(self, text):
        self.decor.append(text)
        return text

    def save(self, out):
        path = Path(out) / "expected" / f"{self.name}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(dict(person=self.person, language=self.lang, fields=self.fields, decor=self.decor,
                                        injected=self.injected), ensure_ascii=False, indent=1))

    def entries(self):
        """Las secciones con forma de entrada: (clave, título, [(bloque, título, subtítulo, lugar, fechas, viñetas)])."""
        cv, lang = self.cv, self.lang
        rows = [(f"experience[{i}]", e["role"], e["company"], e.get("location"), date_range(e["dates"], lang), e["bullets"])
                for i, e in enumerate(cv["experience"])]
        yield "experience", self.t["experience"], rows
        rows = [(f"education[{i}]", e["degree"], e["institution"], e.get("area"), date_range(e["dates"], lang), e["bullets"])
                for i, e in enumerate(cv["education"])]
        yield "education", self.t["education"], rows
        if cv["projects"]:
            rows = [(f"projects[{i}]", e["name"], e.get("url"), ", ".join(e["technologies"]),
                     date_range(e.get("dates"), lang), e["bullets"]) for i, e in enumerate(cv["projects"])]
            yield "projects", self.t["projects"], rows
        for s, section in enumerate(cv["customSections"]):
            rows = [(f"customSections[{s}].items[{i}]", e["title"], e.get("subtitle"), None,
                     date_range(e.get("dates"), lang), e["bullets"]) for i, e in enumerate(section["items"])]
            yield f"customSections[{s}]", section["title"], rows

    def contact(self):
        c = self.cv["contact"]
        return [c[k] for k in ("email", "phone", "location") if c.get(k)] + [link["url"] for link in c["links"]]

    def short_sections(self):
        """Las secciones de una línea por dato: (bloque, título, [líneas])."""
        cv, lang = self.cv, self.lang
        yield "skills", self.t["skills"], [f'{g["name"]}: {", ".join(g["skills"])}' for g in cv["skills"]]
        if cv["languages"]:
            yield "languages", self.t["languages"], [f'{x["language"]}: {x["level"]}' for x in cv["languages"]]
        if cv["certifications"]:
            yield "certifications", self.t["certifications"], [
                ", ".join(p for p in (x["name"], x.get("issuer"), x.get("date") and month(x["date"], lang)) if p)
                for x in cv["certifications"]]
        yield "unplaced", self.t["other"], self.unplaced
