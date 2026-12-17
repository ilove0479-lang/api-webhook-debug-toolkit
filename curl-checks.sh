#!/usr/bin/env bash
# Copy-paste curl templates for inspecting common webhook and API failures.
# Replace placeholder URLs, origins, tokens, and file paths with your own test values.
# Print templates only; never send requests automatically.
cat <<'CURL_TEMPLATES'

# 1. HTTP 400 — Verify JSON syntax and Content-Type header
curl -i -X POST "https://your-endpoint.example/webhook" \
  -H "Content-Type: application/json" \
  -d '{"event":"order.paid","amount":1999}'

# 2. HTTP 401 / 403 — Verify Authorization header formatting
curl -i -X GET "https://api.your-endpoint.example/v1/resource" \
  -H "Authorization: Bearer YOUR_TEST_TOKEN"

# 3. CORS — Inspect OPTIONS preflight response headers directly
curl -i -X OPTIONS "https://api.your-endpoint.example/v1/items" \
  -H "Origin: https://app.your-endpoint.example" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type, Authorization"

# 4. Multipart form-data — Let curl generate the Content-Type boundary automatically
curl -i -X POST "https://api.your-endpoint.example/upload" \
  -H "Authorization: Bearer YOUR_TEST_TOKEN" \
  -F "file=@./sample.pdf"

CURL_TEMPLATES
