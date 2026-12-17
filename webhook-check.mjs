#!/usr/bin/env node
/**
 * Zero-dependency CLI helpers for common webhook & API debugging tasks.
 * Requires Node.js 18+ (built-in modules only).
 * Use synthetic/local test data only — CLI arguments may appear in shell history and process lists.
 */
import crypto from "node:crypto";
import fs from "node:fs";

const [, , cmd, ...args] = process.argv;

function usage() {
  console.log(`Usage:
  node webhook-check.mjs hmac <raw-body-file> <secret> [received-signature]
      Compute or verify HMAC-SHA256 against exact raw file bytes.
      Accepts hex, base64, or prefixed values like "sha256=<hex>".

  node webhook-check.mjs retry <retry-after-value-or-empty> [attempts]
      Parse Retry-After (seconds or HTTP-date) or print sample backoff delays (ms).

  node webhook-check.mjs jwt <token>
      Decode JWT header & payload and display exp/nbf/iat in UTC.
      Note: Decoding does NOT verify the cryptographic signature.

Examples:
  node webhook-check.mjs hmac ./payload.json "test_secret" "sha256=..."
  node webhook-check.mjs retry "120"
  node webhook-check.mjs retry "" 5
  node webhook-check.mjs jwt "<header>.<payload>.<sig>"`);
}

function runHmac([filePath, secret, received]) {
  if (!filePath || secret === undefined) {
    console.error("Error: <raw-body-file> and <secret> are required.");
    process.exit(1);
  }
  let rawBody;
  try {
    rawBody = fs.readFileSync(filePath);
  } catch (err) {
    console.error(`Error reading file "${filePath}": ${err.message}`);
    process.exit(1);
  }

  const digest = crypto.createHmac("sha256", secret).update(rawBody).digest();
  console.log(`File bytes : ${rawBody.length}`);
  console.log(`SHA-256 hex: ${digest.toString("hex")}`);
  console.log(`SHA-256 b64: ${digest.toString("base64")}`);

  if (received === undefined) return;

  const cleaned = received.trim().replace(/^sha256=/i, "");
  const isHex = /^[a-f0-9]{64}$/i.test(cleaned);
  const isB64 = !isHex && /^[A-Za-z0-9+/]{43}=?$/.test(cleaned);
  if (!isHex && !isB64) {
    console.log("Match      : NO (expected 64-char hex or base64 digest)");
    process.exit(2);
  }

  const candidate = Buffer.from(cleaned, isHex ? "hex" : "base64");
  const match =
    (isHex || candidate.toString("base64").replace(/=+$/, "") === cleaned.replace(/=+$/, "")) &&
    candidate.length === digest.length &&
    crypto.timingSafeEqual(candidate, digest);

  console.log(`Match      : ${match ? "YES" : "NO"} (${isHex ? "hex" : "base64"})`);
  if (!match) process.exit(2);
}

function getRetryDelayMs(attempt, retryAfter) {
  const value = (retryAfter ?? "").trim();
  if (value) {
    if (/^\d+$/.test(value)) {
      const delay = Number(value) * 1000;
      if (Number.isSafeInteger(delay)) {
        return { delayMs: delay, source: "Retry-After (seconds)" };
      }
    } else {
      const retryAt = /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(value) ? Date.parse(value) : NaN;
      if (Number.isFinite(retryAt)) {
        return {
          delayMs: Math.max(0, retryAt - Date.now()),
          source: "Retry-After (HTTP-date)",
        };
      }
    }
  }
  const base = Math.min(30_000, 1000 * 2 ** Math.min(attempt, 5));
  const jitter = Math.floor(Math.random() * 500);
  return { delayMs: base + jitter, source: "exponential backoff + jitter" };
}

function runRetry([retryAfter = "", attemptsArg = "4"]) {
  const attempts = Math.max(1, Math.min(10, Number.parseInt(attemptsArg, 10) || 4));
  if (retryAfter.trim()) {
    const { delayMs, source } = getRetryDelayMs(0, retryAfter);
    console.log(`Source : ${source}`);
    console.log(`Wait   : ${delayMs} ms (${(delayMs / 1000).toFixed(2)} s)`);
    return;
  }
  console.log("No Retry-After header provided; sample backoff schedule:");
  for (let i = 0; i < attempts; i++) {
    const { delayMs } = getRetryDelayMs(i, "");
    console.log(`  attempt ${i}: ${delayMs} ms`);
  }
}

function decodeBase64UrlJson(segment) {
  if (!/^[A-Za-z0-9_-]+$/.test(segment)) throw new Error("Invalid base64url segment");
  const bytes = Buffer.from(segment, "base64url");
  if (bytes.toString("base64url") !== segment) throw new Error("Noncanonical base64url segment");
  const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected a JSON object");
  }
  return value;
}

function formatEpoch(sec) {
  if (typeof sec !== "number" || !Number.isFinite(sec)) return null;
  const date = new Date(sec * 1000);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function runJwt([token]) {
  if (!token) {
    console.error("Error: <token> is required.");
    process.exit(1);
  }
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    console.error(`Error: expected 3 JWT segments, got ${parts.length}.`);
    process.exit(1);
  }
  let header;
  let payload;
  try {
    header = decodeBase64UrlJson(parts[0]);
    payload = decodeBase64UrlJson(parts[1]);
  } catch (err) {
    console.error(`Error decoding JWT segment: ${err.message}`);
    process.exit(1);
  }

  console.log("Header :", JSON.stringify(header, null, 2));
  console.log("Payload:", JSON.stringify(payload, null, 2));
  console.log("--- Timestamps (UTC) ---");
  if ("iat" in payload) console.log(`iat: ${formatEpoch(payload.iat)}`);
  if ("nbf" in payload) console.log(`nbf: ${formatEpoch(payload.nbf)}`);
  if ("exp" in payload) {
    const formatted = formatEpoch(payload.exp);
    if (formatted === null) {
      console.log("exp: INVALID NumericDate");
    } else {
      const expired = Date.now() >= payload.exp * 1000;
      console.log(`exp: ${formatted} (${expired ? "EXPIRED" : "not expired yet"})`);
    }
  }
  console.log("Warning: decoding does NOT verify the JWT signature.");
}

switch (cmd) {
  case "hmac":
    runHmac(args);
    break;
  case "retry":
    runRetry(args);
    break;
  case "jwt":
    runJwt(args);
    break;
  default:
    usage();
    process.exit(cmd ? 1 : 0);
}

