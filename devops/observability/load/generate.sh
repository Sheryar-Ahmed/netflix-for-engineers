#!/usr/bin/env bash
# Simple traffic generator — hits /checkout in a loop so the dashboards and traces have
# something to show. No dependencies beyond curl. Ctrl-C to stop.
#
#   ./load/generate.sh            # steady ~5 req/s
#   RATE=20 ./load/generate.sh    # heavier load (watch saturation + latency climb)

GATEWAY="${GATEWAY:-http://localhost:8080}"
RATE="${RATE:-5}"                 # requests per second
SLEEP=$(awk "BEGIN { print 1/$RATE }")
ITEMS=(widget gadget sprocket bolt gizmo doohickey cable adapter)

echo "Sending ~${RATE} req/s to ${GATEWAY}/checkout  (Ctrl-C to stop)"
count=0
while true; do
  item="${ITEMS[$RANDOM % ${#ITEMS[@]}]}"
  code=$(curl -s -o /dev/null -w "%{http_code}" "${GATEWAY}/checkout?item=${item}")
  count=$((count + 1))
  if [ "$code" = "200" ]; then
    printf "\r#%-6d  last: %s %s        " "$count" "$item" "✅ $code"
  else
    printf "\r#%-6d  last: %s %s        " "$count" "$item" "❌ $code"
  fi
  sleep "$SLEEP"
done
