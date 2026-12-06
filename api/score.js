// POST /api/score  { seed, name, answers: ["bold", ...], ms }
// replays the run on the server, stores the verified score, returns your rank and the top scores.
const { VOICES, assets, replay, cleanName, redis, parseTop, send } = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "post only" });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const seed = Math.floor(Number(body.seed));
    const ms = Number(body.ms);
    const answers = Array.isArray(body.answers) ? body.answers : null;
    if (!(seed > 0 && seed < 4294967296) || !answers || answers.length < 1 || answers.length > 100 ||
        !answers.every(function (a) { return VOICES.indexOf(a) >= 0; })) return send(res, 400, { error: "bad run" });
    // 30 second game (plus the last answer's feedback delay); nobody answers faster than 0.3 seconds each
    if (!(ms >= answers.length * 300 && ms <= 45000)) return send(res, 400, { error: "bad timing" });

    const a = assets();
    const run = replay(seed, answers, a.brands);
    const name = cleanName(body.name, a.isBlocked);
    const member = name + "|" + Math.random().toString(16).slice(2, 8);
    const day = new Date().toISOString().slice(0, 10);
    const ch = "ch:" + seed, dk = "day:" + day;
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "x";
    const rl = "rl:" + ip + ":" + Math.floor(Date.now() / 60000);

    const first = await redis([["INCR", rl], ["EXPIRE", rl, 90]]);
    if (!first) return send(res, 503, { error: "no storage" });
    if (first[0] > 12) return send(res, 429, { error: "slow down" });

    const out = await redis([
      ["ZADD", ch, run.points, member], ["EXPIRE", ch, 2592000],
      ["ZADD", dk, run.points, member], ["EXPIRE", dk, 259200],
      ["ZREVRANK", ch, member], ["ZCARD", ch],
      ["ZREVRANGE", ch, 0, 4, "WITHSCORES"], ["ZREVRANGE", dk, 0, 4, "WITHSCORES"]
    ]);
    send(res, 200, {
      points: run.points, right: run.right, answered: run.answered,
      rank: out[4] + 1, total: out[5], top: parseTop(out[6]), today: parseTop(out[7])
    });
  } catch (e) {
    send(res, 500, { error: "oops" });
  }
};
