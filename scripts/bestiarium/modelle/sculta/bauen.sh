#!/bin/bash
# Erzeugt aus jeder .sculta-Datei dieses Ordners die .glb (oder nur aus den genannten). Dasselbe tut `baue.py … --sculta`.
cd "$(dirname "$0")"
for f in ${@:-*.sculta}; do
  n="${f%.sculta}"
  npx -y -p sculta-3d sculta eval --no-strict --scene --out "$n.glb" ${BILD:+--render "$BILD/$n.png" --view ${SICHT:-quad} --size 900} "$n.sculta" 2>&1 | grep -E "^ERR|lint\[ERR|^OK \[" | sed "s/^/$n: /"
done
