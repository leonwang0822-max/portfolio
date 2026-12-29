function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function handleXmasUnlock(req, res) {
  res.setHeader("cache-control", "no-store");
  const method = (req.method || "GET").toUpperCase();
  if (method !== "POST") {
    res.status(405).json({ ok: false, hint: "Use the donate button on the page!" });
    return;
  }

  let body = {};
  try {
    const raw = await readRawBody(req);
    body = raw.length > 0 ? JSON.parse(raw.toString("utf8")) : {};
  } catch {
    res.status(400).json({ ok: false, hint: "Invalid request." });
    return;
  }

  const currency = String(body.currency || "").trim().toUpperCase();
  if (currency !== "XMAS") {
    res.status(400).json({ ok: false, hint: "Switch to the hidden Christmas currency first! 🎄" });
    return;
  }

  const rawAmt = String(body.amount ?? "").replace(/,/g, "").trim();
  const numAmt = Number(rawAmt);
  const validAmounts = new Set([12.25, 25.12, 1225]);
  const amountOk = rawAmt !== "" && Number.isFinite(numAmt) && validAmounts.has(numAmt);

  const normName = String(body.name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ");
  const validNames = new Set([
    "santa",
    "santa claus",
    "santa clause",
    "santaclaus",
    "saint nick",
    "st nick",
    "father christmas",
  ]);
  const nameOk = validNames.has(normName);

  if (amountOk && nameOk) {
    res.status(200).json({
      ok: true,
      claimed: true,
      title: "Happy Christmas!",
      subtitle: "The gift has been claimed.",
    });
    return;
  }

  if (amountOk && !nameOk) {
    res.status(200).json({
      ok: false,
      focus: "name",
      hint: "Santa? is it you?",
    });
    return;
  }

  if (!amountOk && nameOk) {
    res.status(200).json({
      ok: false,
      focus: "amount",
      hint: "ummmmm when is christmas again? ugh",
    });
    return;
  }

  res.status(200).json({
    ok: false,
    focus: "name",
    hint: "Santa? is it you?",
  });
}

async function handler(req, res) {
  const rawPath = req.query.__path;
  const subPath = Array.isArray(rawPath) ? rawPath.join("/") : (rawPath || "");

  if (subPath === "xmas-unlock") {
    await handleXmasUnlock(req, res);
    return;
  }

  const baseUrl = (process.env.DONATE_BACKEND_URL || "").replace(/\/+$/, "");
  if (!baseUrl) {
    res.status(500).json({ error: "Backend not configured" });
    return;
  }

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(req.query || {})) {
    if (k === "__path") continue;
    if (Array.isArray(v)) {
      for (const item of v) qs.append(k, item);
    } else if (v !== undefined) {
      qs.set(k, String(v));
    }
  }
  const queryStr = qs.toString();
  const targetUrl = `${baseUrl}${subPath ? "/" + subPath : ""}${queryStr ? "?" + queryStr : ""}`;

  const headers = {};
  const forwardHeaders = [
    "user-agent",
    "accept",
    "accept-language",
    "content-type",
    "x-waffo-signature",
    "x-signature",
    "x-webhook-signature",
    "webhook-signature",
    "waffo-signature",
  ];
  for (const h of forwardHeaders) {
    if (req.headers[h]) headers[h] = req.headers[h];
  }
  // Forward any other custom webhook headers
  for (const [k, v] of Object.entries(req.headers || {})) {
    const lk = k.toLowerCase();
    if ((lk.startsWith("x-waffo") || lk.startsWith("x-pancake")) && v) {
      headers[lk] = v;
    }
  }
  if (process.env.DONATE_BACKEND_SECRET) {
    headers["x-donate-secret"] = process.env.DONATE_BACKEND_SECRET;
  }

  const method = (req.method || "GET").toUpperCase();
  const fetchOpts = {
    method,
    headers,
    redirect: "manual",
  };

  if (method !== "GET" && method !== "HEAD") {
    const bodyBuf = await readRawBody(req);
    if (bodyBuf.length > 0) {
      fetchOpts.body = bodyBuf;
    }
  }

  try {
    const upstream = await fetch(targetUrl, fetchOpts);
    res.status(upstream.status);

    const location = upstream.headers.get("location");
    if (location) {
      res.setHeader("location", location);
    }
    const contentType = upstream.headers.get("content-type");
    if (contentType) {
      res.setHeader("content-type", contentType);
    }
    res.setHeader("cache-control", "no-store");

    if (method === "HEAD") {
      res.end();
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err) {
    res.status(502).json({ error: "Upstream unavailable" });
  }
}

module.exports = handler;
module.exports.config = {
  api: {
    bodyParser: false,
  },
};
