// Zendpagina: pincode controleren op de server en dan de camera openen.
import "../css/tokens.css";
import "../css/base.css";
import "../css/live.css";
import { plaatsLogo } from "./logo-paths.js";

plaatsLogo("[data-logo-mini]");

const form = document.querySelector<HTMLFormElement>("[data-pin-form]");
const melding = document.querySelector<HTMLElement>("[data-pin-melding]");

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const knop = form.querySelector("button");
  const veld = form.querySelector("input");
  if (!knop || !veld || !melding) return;
  knop.disabled = true;
  melding.textContent = "";
  try {
    const antwoord = await fetch("/api/livedas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: veld.value }),
    });
    if (antwoord.ok) {
      const { url }: { url: string } = await antwoord.json();
      location.href = url;
      return;
    }
    melding.textContent =
      antwoord.status === 401 ? "Die pincode klopt niet."
      : antwoord.status === 429 ? "Te vaak geprobeerd. Wacht 10 minuten."
      : "Uitzenden lukt nu niet. Probeer het zo nog eens.";
  } catch {
    melding.textContent = "Geen verbinding. Controleer je internet.";
  }
  veld.value = "";
  veld.focus();
  knop.disabled = false;
});
