// shared helpers for the score api. no dependencies.
// storage is any redis with the upstash rest api (vercel storage > upstash redis sets these env vars).
// when it is not connected every call answers 503 and the game keeps working without a leaderboard.
const fs = require("fs");
const path = require("path");

const VOICES = ["bold", "warm", "clever", "s20", "s30"];
const LIVES = 5;

// reuse the game's own files so the server and the browser can never drift apart
function loadWindow(file) {
  const w = {};
  const code = fs.readFileSync(path.join(process.cwd(), file), "utf8");
  new Function("window", code)(w);
  return w;
}
let cache = null;
function assets() {
  if (cache) return cache;
  const t = loadWindow("templates.js");
  const b = loadWindow("blocked.js");
  cache = { brands: t.DREAM_BRANDS.length, isBlocked: b.isBlocked };
  return cache;
}

// same generator as the browser (index.html makeDeck), so the server knows every right answer
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
function deckEras(seed, brandCount, length) {
  const r = mulberry32(seed), out = [];
  while (out.length < length) {
    const pool = [];
    VOICES.forEach(function (v) { for (let i = 0; i < 8; i++) pool.push({ v: v, t: i }); });
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); const x = pool[k]; pool[k] = pool[j]; pool[j] = x; }
    pool.forEach(function (p) { r(); out.push(p.v); }); // r() = the brand pick
  }
  return out;
}

// the scoring rules of the game, replayed from the answers alone
function replay(seed, answers, brandCount) {
  const eras = deckEras(seed, brandCount, 160);
  let points = 0, streak = 0, lives = LIVES, right = 0, answered = 0, bestMult = 1;
  for (let i = 0; i < answers.length && lives > 0; i++) {
    answered++;
    if (answers[i] === eras[i]) {
      const mult = Math.min(5, 1 + Math.floor(streak / 3));
      points += 100 * mult; right++; streak++; bestMult = Math.max(bestMult, mult);
    } else { streak = 0; lives--; }
  }
  return { points, right, answered, bestMult, lives };
}

function cleanName(n, isBlocked) {
  n = String(n || "").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16);
  if (!n || isBlocked(n)) return "a friend";
  return n;
}

async function redis(commands) {
  // The Vercel Marketplace integration adds its custom prefix before these
  // Upstash variables (UPSTASH_REDIS_REST_KV_REST_API_URL/TOKEN here).
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_KV_REST_API_TOKEN;
  if (!url || !token) return null;
  const res = await fetch(url.replace(/\/$/, "") + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(commands)
  });
  if (!res.ok) throw new Error("storage " + res.status);
  const out = await res.json();
  return out.map(function (o) { if (o.error) throw new Error(o.error); return o.result; });
}

function parseTop(flat) {
  const top = [];
  for (let i = 0; i + 1 < (flat || []).length; i += 2) {
    top.push({ name: String(flat[i]).split("|")[0], points: Number(flat[i + 1]) });
  }
  return top;
}

function send(res, code, body) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

module.exports = { VOICES, assets, replay, cleanName, redis, parseTop, send };
