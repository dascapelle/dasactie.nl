// Geeft de geheime zendlink voor de livestream, maar alleen na de juiste pincode.
// Vereist LIVE_PIN en LIVE_ZENDLINK (in Vercel). Zet ze nooit in de code: deze repo is openbaar.
import { createHash, timingSafeEqual } from "node:crypto";
import type { VercelApiHandler } from "@vercel/node";

const MAX_FOUT = 8;
const SLOT_MS = 10 * 60 * 1000;
const pogingen = new Map<string, { fout: number; vanaf: number }>();

const hash = (s: string): Buffer => createHash("sha256").update(s).digest();

const handler: VercelApiHandler = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({ ok: false });
    return;
  }
  const pin = process.env.LIVE_PIN;
  const zendlink = process.env.LIVE_ZENDLINK;
  if (!pin || !zendlink) {
    res.status(503).json({ ok: false });
    return;
  }

  const ip = String(req.headers["x-real-ip"] ?? "onbekend");
  const nu = Date.now();
  let stand = pogingen.get(ip);
  if (!stand || nu - stand.vanaf > SLOT_MS) stand = { fout: 0, vanaf: nu };
  if (stand.fout >= MAX_FOUT) {
    res.status(429).json({ ok: false });
    return;
  }

  const body: unknown = req.body;
  const invoer = typeof body === "object" && body !== null && "pin" in body ? String(body.pin).trim() : "";
  if (!timingSafeEqual(hash(invoer), hash(pin))) {
    stand.fout += 1;
    pogingen.set(ip, stand);
    await new Promise((klaar) => setTimeout(klaar, 800)); // raden vertragen
    res.status(401).json({ ok: false });
    return;
  }
  pogingen.delete(ip);
  res.status(200).json({ ok: true, url: zendlink });
};

export default handler;
