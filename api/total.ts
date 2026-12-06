// Leest de actuele stand rechtstreeks bij Stripe op (som van geslaagde betalingen),
// zonder database. Gecachet aan de rand zodat Stripe niet bij elke pageview wordt bevraagd.
// Vereist de omgevingsvariabele STRIPE_SECRET_KEY (in Vercel).
import type { VercelApiHandler } from "@vercel/node";
import Stripe from "stripe";

// Begin van vandaag in Nederland, als Unix-tijd in seconden (Stripe's `created`).
function beginVandaagNl(): number {
  const nu: Date = new Date();
  const nl: Date = new Date(nu.toLocaleString("en-US", { timeZone: "Europe/Amsterdam" }));
  const verschil: number = nl.getTime() - nu.getTime(); // tijdzone-verschuiving
  nl.setHours(0, 0, 0, 0);
  return Math.floor((nl.getTime() - verschil) / 1000);
}

const handler: VercelApiHandler = async (_req, res) => {
  const key: string | undefined = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    // Geen sleutel: de site valt terug op de waarde in data/campagne.js
    res.status(503).json({ ok: false });
    return;
  }

  const stripe = new Stripe(key);
  try {
    let totalCents: number = 0;
    let count: number = 0;
    let todayCount: number = 0; // giften van vandaag (Nederlandse tijd)
    let weekCents: number = 0; // bedrag van de afgelopen 7 dagen
    const weekVanaf: number = Math.floor(Date.now() / 1000) - 7 * 24 * 60 * 60;
    const vandaagVanaf: number = beginVandaagNl();
    const teams: Record<string, number> = {};

    // Autopaginerend: telt ALLE geslaagde EUR-betalingen op.
    // Dit Stripe-account (ayman@trefpunt-capelle.nl) is uitsluitend voor de
    // stichting, dus elke betaling = een donatie (via welke methode dan ook).
    // LET OP: zou dit account ooit ook niet-donaties verwerken, dan moet hier
    // weer gefilterd worden op metadata.kenmerk === "Druppel".
    for await (const pi of stripe.paymentIntents.list({ limit: 100 })) {
      if (pi.status !== "succeeded" || pi.currency !== "eur") continue;
      const meta: Stripe.Metadata = pi.metadata || {};
      const amt: number = pi.amount_received || pi.amount || 0;
      totalCents += amt;
      count += 1;
      if (pi.created >= vandaagVanaf) todayCount += 1;
      if (pi.created >= weekVanaf) weekCents += amt;
      const team: string = meta.team || "";
      if (team) teams[team] = (teams[team] || 0) + amt;
    }

    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    res.status(200).json({ ok: true, totalCents, count, todayCount, weekCents, teams });
  } catch {
    res.status(502).json({ ok: false });
  }
};

export default handler;
