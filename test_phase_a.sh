#!/bin/bash
# Phase A Backend Test Suite
# Run from Ecomerence-backend/: bash test_phase_a.sh

BASE="http://localhost:4000/api"
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
PASS=0; FAIL=0

check() {
  local name="$1"; local result="$2"; local expected="$3"
  if echo "$result" | grep -q "$expected"; then
    echo -e "${GREEN}PASS${NC} $name"
    ((PASS++))
  else
    echo -e "${RED}FAIL${NC} $name — expected '$expected' in: $result"
    ((FAIL++))
  fi
}

echo "=== Getting admin token ==="
TOKEN=$(curl -s -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@surgipro.com","password":"Admin@123456"}' | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('token',''))")
[ -z "$TOKEN" ] && { echo "ERROR: Could not get token"; exit 1; }
echo "Token obtained"
echo ""

AUTH="-H 'Authorization: Bearer $TOKEN'"

# ── TEST 1: Dashboard (no date range) ──
echo "=== TEST 1: Dashboard (no date range) ==="
R=$(curl -s "$BASE/admin/dashboard" -H "Authorization: Bearer $TOKEN")
check "dashboard.stats.revenue exists" "$R" '"revenue"'
check "dashboard.stats.aov exists" "$R" '"aov"'
check "dashboard.topProducts array" "$R" '"topProducts"'
check "dashboard.lowStock array" "$R" '"lowStock"'
check "dashboard.recentOrders array" "$R" '"recentOrders"'
check "dashboard.revenue = 549" "$R" '549'
check "dashboard.aov = 183" "$R" '183'
echo ""

# ── TEST 2: Dashboard with today's date range ──
echo "=== TEST 2: Dashboard with 2026-12-04 date range ==="
R=$(curl -s "$BASE/admin/dashboard?from=2026-12-04&to=2026-12-04" -H "Authorization: Bearer $TOKEN")
check "revenue 549 in date range" "$R" '549'
check "aov 183 in date range" "$R" '183'
check "topProducts populated" "$R" '"Kelly Hemostatic Forceps'
echo ""

# ── TEST 3: Dashboard outside date range ──
echo "=== TEST 3: Dashboard outside date range (zero revenue) ==="
R=$(curl -s "$BASE/admin/dashboard?from=2020-01-01&to=2020-12-31" -H "Authorization: Bearer $TOKEN")
# revenue should be 0 (or missing topProducts)
check "totalOrders 0 in old range" "$R" '"totalOrders":0'
echo ""

# ── TEST 4: Revenue chart (default 30 days) ──
echo "=== TEST 4: Revenue chart (default) ==="
R=$(curl -s "$BASE/admin/dashboard/revenue-chart" -H "Authorization: Bearer $TOKEN")
check "chart has labels" "$R" '"labels"'
check "chart has revenue array" "$R" '"revenue"'
check "chart interval=day" "$R" '"interval":"day"'
check "chart has 2026-12-04 label" "$R" '2026-12-04'
check "chart revenue 549" "$R" '549'
echo ""

# ── TEST 5: Revenue chart week interval ──
echo "=== TEST 5: Revenue chart (week interval) ==="
R=$(curl -s "$BASE/admin/dashboard/revenue-chart?interval=week" -H "Authorization: Bearer $TOKEN")
check "week interval" "$R" '"interval":"week"'
check "week chart has revenue" "$R" '"revenue"'
echo ""

# ── TEST 6: Products admin (SKU field available) ──
echo "=== TEST 6: Products — sku, metaTitle, metaDescription fields ==="
P1=$(curl -s "$BASE/admin/products?limit=1" -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['products'][0]['id'])")
# Update a product with SKU and meta fields using JSON body
R=$(curl -s -X PUT "$BASE/admin/products/$P1" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"sku":"SP-001","metaTitle":"Test Meta Title","metaDescription":"Test meta description for SEO"}')
check "sku field accepted" "$R" '"sku"'
echo ""

# ── TEST 7: Products — duplicate ──
echo "=== TEST 7: Duplicate product ==="
P2=$(curl -s "$BASE/admin/products?limit=2" -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['products'][1]['id'])")
R=$(curl -s -X POST "$BASE/admin/products/$P2/duplicate" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json")
check "duplicate returns name with Copy" "$R" '(Copy)'
check "duplicate status is draft" "$R" '"draft"'
check "duplicate stock is 0" "$R" '"stock":0'
echo ""

# ── TEST 8: Products — bulk setStatus ──
echo "=== TEST 8: Bulk setStatus ==="
IDS=$(curl -s "$BASE/admin/products?limit=3" -H "Authorization: Bearer $TOKEN" | python3 -c "
import sys,json
d=json.load(sys.stdin)
ids=[p['id'] for p in d['products'][:2]]
print(json.dumps(ids))")
R=$(curl -s -X POST "$BASE/admin/products/bulk" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"action\":\"setStatus\",\"ids\":$IDS,\"value\":\"active\"}")
check "bulk setStatus message" "$R" '"action":"setStatus"'
check "bulk updated count" "$R" '"updated"'
echo ""

# ── TEST 9: Products — bulk delete with order protection ──
echo "=== TEST 9: Bulk delete — protects products in orders ==="
# Get a product ID that IS in order_items
ORDERED_ID=$(curl -s "$BASE/admin/orders" -H "Authorization: Bearer $TOKEN" | python3 -c "
import sys,json
d=json.load(sys.stdin)
items=d['orders'][0].get('items',[]) if d['orders'] else []
print(items[0]['productId'] if items and items[0].get('productId') else '')")
if [ -n "$ORDERED_ID" ] && [ "$ORDERED_ID" != "None" ]; then
  R=$(curl -s -X POST "$BASE/admin/products/bulk" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"action\":\"delete\",\"ids\":[\"$ORDERED_ID\"]}")
  check "product in order is protected (skipped)" "$R" '"skipped":1'
else
  echo "SKIP TEST 9 — no productId in order items (productId may be null)"
fi
echo ""

# ── TEST 10: Orders — date range filter ──
echo "=== TEST 10: Orders date range filter ==="
R=$(curl -s "$BASE/admin/orders?from=2026-12-04&to=2026-12-04" -H "Authorization: Bearer $TOKEN")
check "orders date range returns 3 orders" "$R" '"total":3'
R2=$(curl -s "$BASE/admin/orders?from=2020-01-01&to=2020-12-31" -H "Authorization: Bearer $TOKEN")
check "orders outside range returns 0" "$R2" '"total":0'
echo ""

# ── TEST 11: Orders — tracking update ──
echo "=== TEST 11: Order tracking number ==="
OID=$(curl -s "$BASE/admin/orders" -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['orders'][0]['id'])")
R=$(curl -s -X PUT "$BASE/admin/orders/$OID/tracking" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"trackingNumber":"DHL-123456789","trackingCarrier":"DHL Express"}')
check "tracking number saved" "$R" '"DHL-123456789"'
check "tracking carrier saved" "$R" '"DHL Express"'
echo ""

# ── TEST 12: Orders — notes update ──
echo "=== TEST 12: Order notes ==="
R=$(curl -s -X PUT "$BASE/admin/orders/$OID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"notes":"Customer requested gift wrap"}')
check "notes saved" "$R" '"Customer requested gift wrap"'
echo ""

# ── TEST 13: Users with totalOrders + lifetimeSpend ──
echo "=== TEST 13: Users — totalOrders + lifetimeSpend ==="
R=$(curl -s "$BASE/admin/users" -H "Authorization: Bearer $TOKEN")
check "totalOrders field present" "$R" '"totalOrders"'
check "lifetimeSpend field present" "$R" '"lifetimeSpend"'
echo ""

# ── TEST 14: User order history ──
echo "=== TEST 14: User order history endpoint ==="
USER_ID=$(curl -s "$BASE/admin/users" -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['users'][0]['id'] if d['users'] else '')")
if [ -n "$USER_ID" ]; then
  R=$(curl -s "$BASE/admin/users/$USER_ID/orders" -H "Authorization: Bearer $TOKEN")
  check "user orders returns array" "$R" '\['
else
  echo "SKIP TEST 14 — no users"
fi
echo ""

# ── TEST 15: Bulk validation — invalid IDs rejected ──
echo "=== TEST 15: Bulk validation — invalid IDs ==="
R=$(curl -s -X POST "$BASE/admin/products/bulk" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action":"delete","ids":["not-a-uuid","also-invalid"]}')
check "invalid UUIDs rejected" "$R" '"message"'
echo ""

# ── TEST 16: Migration idempotency ──
echo "=== TEST 16: Migration idempotency (run twice) ==="
R=$(node src/migrations/phase_a_add_columns.js 2>&1)
check "migration skips existing columns" "$R" 'SKIP'
check "migration 0 added on second run" "$R" '0 added'
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "Results: ${GREEN}${PASS} PASS${NC}  ${RED}${FAIL} FAIL${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
[ $FAIL -gt 0 ] && exit 1 || exit 0
