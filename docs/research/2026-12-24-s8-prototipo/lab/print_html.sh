#!/usr/bin/env bash
# Imprime con el servicio `pdf` del repo cada .html de la carpeta. Sin red: se le habla desde adentro del contenedor.
set -euo pipefail
out=$1
id=$(docker run -d --rm --network none --memory 1g --cap-drop ALL al-s8-chrome)
trap 'docker stop -t 1 "$id" >/dev/null' EXIT
until docker exec "$id" node -e "fetch('http://localhost:3002/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"; do sleep 0.5; done
for page in "$out"/*.html; do
  docker exec -i "$id" node -e "
    const chunks=[];process.stdin.on('data',c=>chunks.push(c)).on('end',async()=>{
      const r=await fetch('http://localhost:3002/pdf',{method:'POST',headers:{'content-type':'text/html'},body:Buffer.concat(chunks)});
      if(!r.ok){console.error(r.status,await r.text());process.exit(1)}
      process.stdout.write(Buffer.from(await r.arrayBuffer()))})" <"$page" >"${page%.html}.pdf"
done
