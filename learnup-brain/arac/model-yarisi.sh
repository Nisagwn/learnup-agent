#!/usr/bin/env bash
# MODEL YARIŞI: her model aynı ders ve kazanımlar için, aynı ÖSYM örnekleriyle (vektör araması) soru yazar.
# Canlı havuza hiçbir şey yazmaz; sonuç data/ab-<ders>-<model>.json. Kol başına üst sınır TAVAN dolar.
#   HUCRE=4 TAVAN=0.05 DERSLER="Matematik Türkçe" bash arac/model-yarisi.sh deepseek/... qwen/...
set -u
cd "$(dirname "$0")/.."
[ $# -gt 0 ] || { echo "en az bir model adı ver"; exit 1; }
HAKEM_A=${HAKEM_A:?denetleyecek model}; HAKEM_B=${HAKEM_B:?yazar HAKEM_A ise denetleyecek model}
for m in "$@"; do for d in ${DERSLER:-Matematik}; do
  hakem=$HAKEM_A; [ "$m" = "$hakem" ] && hakem=$HAKEM_B
  LLM_CHAIN_GENERATE=$m LLM_CHAIN_GENERATE_FREE=$m LLM_CHAIN_REPAIR=$m LLM_CHAIN_VERIFY=$hakem \
    bun src/scripts/ab-uretim.ts --etiket "$d-$(basename "$m" | tr ':' '_')" --ders "$d" --hucre "${HUCRE:-4}" --perCell 2 --tavan "${TAVAN:-0.05}"
done; done
