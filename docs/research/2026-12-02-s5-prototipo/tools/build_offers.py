import json, os, subprocess, sys, datetime, re

RAW = sys.argv[1]
OUT = sys.argv[2]
TOOLS = os.path.dirname(os.path.abspath(__file__))
os.makedirs(OUT, exist_ok=True)


def fetch(url, path):
    subprocess.run(["curl", "-s", "-L", "-m", "30", "-A", "Mozilla/5.0", "-o", path, url], check=True)


def page_text(html_path):
    return subprocess.run([sys.executable, "-I", os.path.join(TOOLS, "pagetext.py"), html_path], capture_output=True, text=True, check=True).stdout


def iso(d):
    return d[:10] if d else None


offers = []

kavak = {p["id"]: p for p in json.load(open(os.path.join(RAW, "kavak.json")))}
for pid in ["5bda78de-1d63-418f-aa97-66ec9352dd20"]:
    p = kavak[pid]
    offers.append(dict(lang="es", source="Lever", url=p["hostedUrl"], company="Kavak", role=p["text"],
                       publishedAt=datetime.datetime.fromtimestamp(p["createdAt"] / 1000, datetime.UTC).date().isoformat()))

for f, company in [("vtex1.json", "VTEX"), ("vtex2.json", "VTEX"), ("wild.json", "Wildlife Studios")]:
    j = json.load(open(os.path.join(RAW, f)))
    offers.append(dict(lang="en", source="Greenhouse", url=j["absolute_url"], company=company, role=j["title"],
                       publishedAt=iso(j.get("first_published"))))

mural = {j["id"]: j for j in json.load(open(os.path.join(RAW, "mural.json")))["jobs"]}
for jid in ["3493ea21-5b96-4383-964a-996249db3a14", "5ead8b64-46fd-4b0c-8e86-6382b6debd57"]:
    j = mural[jid]
    offers.append(dict(lang="en", source="Ashby", url=j["jobUrl"], company="Mural", role=j["title"].strip(),
                       publishedAt=iso(j["publishedAt"]), ashby=j))

gob = {x["id"]: x for x in json.load(open(os.path.join(RAW, "gob-search.json")))["data"]}
for gid in ["desarrollador-semi-senior-vue-y-c-net-alluxi-remote-d2a3",
            "desarrollador-full-stack-senior-42labs-santiago",
            "desarrollador-full-stack-junior-python-django-react-magnet-santiago",
            "desarrollador-a-fullstack-semisenior-agroprime-santiago"]:
    x = gob[gid]
    a = x["attributes"]
    c = a["company"]["data"]["attributes"]["name"]
    offers.append(dict(lang="es", source="Get on Board", url=x["links"]["public_url"], company=c, role=a["title"],
                       publishedAt=datetime.datetime.fromtimestamp(a["published_at"], datetime.UTC).date().isoformat()))

for i, o in enumerate(offers, 1):
    oid = f"{i:02d}"
    if o["source"] == "Ashby":
        j = o.pop("ashby")
        text = f"{j['title'].strip()}\n{j.get('location','')} · {j.get('employmentType','')}\n\n{j['descriptionPlain']}"
    else:
        html = os.path.join(RAW, f"page-{oid}.html")
        fetch(o["url"], html)
        text = page_text(html)
    o["id"] = oid
    o["dateInText"] = None
    o["text"] = text
    json.dump(o, open(os.path.join(OUT, f"{oid}.json"), "w"), ensure_ascii=False, indent=1)
    print(oid, o["lang"], o["source"], o["company"], "|", o["role"], "|", o["publishedAt"], "|", len(text), "chars")
