#!/bin/sh
# Downloads the 10 offers of the S5 table into ./raw and builds ./offers/NN.json with the visible page text.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p raw offers
curl -s "https://api.lever.co/v0/postings/kavak?mode=json" -o raw/kavak.json
curl -s "https://boards-api.greenhouse.io/v1/boards/vtex/jobs/5224072004" -o raw/vtex1.json
curl -s "https://boards-api.greenhouse.io/v1/boards/vtex/jobs/6232047004" -o raw/vtex2.json
curl -s "https://boards-api.greenhouse.io/v1/boards/wildlifestudios/jobs/8912839002" -o raw/wild.json
curl -s "https://api.ashbyhq.com/posting-api/job-board/mural" -o raw/mural.json
curl -s "https://www.getonbrd.com/api/v0/search/jobs?query=desarrollador&per_page=20&expand=%5B%22company%22%5D" -o raw/gob-search.json
python3 -I "$here/build_offers.py" raw offers
python3 -I - <<'PY'
import json
for i in range(1, 11):
    f = f"offers/{i:02d}.json"
    o = json.load(open(f))
    o["dateInText"] = o["source"] == "Get on Board"
    o["expectedDate"] = o["publishedAt"] if o["dateInText"] else None
    json.dump(o, open(f, "w"), ensure_ascii=False, indent=1)
PY
