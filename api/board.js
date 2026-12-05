// GET /api/board?seed=123  ->  who has played this challenge, best first
const { redis, parseTop, send } = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "get only" });
  try {
    const seed = Math.floor(Number(new URL(req.url, "http://x").searchParams.get("seed")));
    if (!(seed > 0 && seed < 4294967296)) return send(res, 400, { error: "bad seed" });
    const out = await redis([["ZCARD", "ch:" + seed], ["ZREVRANGE", "ch:" + seed, 0, 2, "WITHSCORES"]]);
    if (!out) return send(res, 503, { error: "no storage" });
    send(res, 200, { total: out[0], top: parseTop(out[1]) });
  } catch (e) {
    send(res, 500, { error: "oops" });
  }
};
