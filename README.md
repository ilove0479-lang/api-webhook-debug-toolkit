# API & Webhook Debug Toolkit

Zero-dependency CLI helpers, `curl` checks, and quick triage notes for debugging webhooks, HTTP `400`/`401`/`403`/`429` errors, HMAC signatures, JWT expiration, CORS preflight, multipart uploads, and cron schedules.

Interactive browser-based companions are available on [Lada Studio](https://ladastudio.com/).

## Contents

- [`webhook-check.mjs`](./webhook-check.mjs) — Node.js 18+ CLI helper (built-in modules only) for HMAC-SHA256 verification against raw bytes, `Retry-After` / backoff calculation, and JWT claim inspection.
- [`curl-checks.sh`](./curl-checks.sh) — Ready-to-edit `curl` templates for testing JSON payloads, auth headers, CORS `OPTIONS` preflight, and multipart file uploads.

## Quick Start

Requires Node.js 18 or newer (`webhook-check.mjs`) and Bash with curl (`curl-checks.sh`). A currently supported Node.js LTS is recommended. No `npm install` needed.

```bash
# 1. Create a synthetic payload, then compute its HMAC-SHA256
node -e "require('node:fs').writeFileSync('payload.json', JSON.stringify({event:'test'}))"
node webhook-check.mjs hmac ./payload.json "test_secret"
# To verify, append the expected hex or base64 signature as the last argument.

# 2. Parse Retry-After (seconds or HTTP-date) or preview backoff delays
node webhook-check.mjs retry "120"
node webhook-check.mjs retry "Wed, 21 Oct 2026 07:28:00 GMT"
node webhook-check.mjs retry "" 5

# 3. Inspect JWT header, payload, and exp/nbf/iat in UTC (does NOT verify signature)
node webhook-check.mjs jwt "<header>.<payload>.<signature>"
```

## Quick Troubleshooting Reference

| Issue | First Thing to Check | Browser Debugger |
| :--- | :--- | :--- |
| `400 Bad Request` | Trailing commas, unescaped quotes, `Content-Type` mismatch | [Webhook 400 Bad Request Debugger](https://ladastudio.com/fix-webhook-400-bad-request-make-zapier-n8n/) |
| `401` / `403` Auth | Header format (`Bearer `) vs missing scope / IP allowlist | [API 401/403 Error Guide & Debugger](https://ladastudio.com/fix-api-401-403-errors-make-zapier-n8n/) |
| `429 Too Many Requests` | `Retry-After` header, batch concurrency, exponential backoff | [HTTP 429 Rate Limit Debugger](https://ladastudio.com/fix-429-too-many-requests-make-zapier-n8n/) |
| Invalid HMAC Signature | Raw body bytes vs re-serialized JSON, prefix (`sha256=`), hex vs base64 | [HMAC Webhook Signature Debugger](https://ladastudio.com/fix-webhook-invalid-signature-hmac-make-zapier-n8n/) |
| Cron Timing Drift | 5-field vs 6-field dialect, UTC vs local DST, DOM/DOW behavior | [Cron Expression Generator & Next-Run Simulator](https://ladastudio.com/cron-expression-generator-next-run-simulator/) |
| JWT Token Failures | Unix seconds vs ms (`exp`), clock skew, `iss`/`aud` claims | [JWT Token Decoder & Expiration Debugger](https://ladastudio.com/jwt-token-decoder-expiration-debugger/) |
| CORS Preflight Blocked | `OPTIONS` status, `Access-Control-Allow-Headers`, `*` with credentials | [CORS Preflight Request Debugger](https://ladastudio.com/cors-preflight-request-debugger/) |
| Broken File Upload | Manual `Content-Type` stripping the multipart boundary | [Multipart Form-Data Request Debugger](https://ladastudio.com/multipart-form-data-request-debugger/) |

## Safety Notes

- Use only synthetic test tokens and secrets: command-line arguments may be visible in process lists and shell history.
- The HMAC helper checks HMAC-SHA256 over file bytes only; provider-specific timestamp/signature formats require their own verification.
- Retry-After supports integer seconds and the standard IMF-fixdate HTTP-date format; invalid values use sample backoff. It does not send or retry requests.
- Run `bash curl-checks.sh` to print the templates, then copy and adapt just the needed command for an endpoint you are authorized to test.
- Remove API keys, tokens, cookies, and private webhook URLs before sharing logs or opening issues.
- Decoding a JWT only inspects its payload; verify the cryptographic signature and relevant claims (including issuer, audience and time) before trusting a token.

## License

[MIT](./LICENSE)

