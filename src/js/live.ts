// Livestream bovenaan de homepage (VDO.Ninja). De telefoon zendt uit via /livedas.
// Het blok verschijnt vanzelf zodra er beeld is en verdwijnt weer na afloop.
// De kijksleutel hieronder is openbaar: je kunt er alleen mee kijken, niet uitzenden.
const HERKOMST = "https://vdo.ninja";
const KIJKLINK = `${HERKOMST}/?view=das81fa00811a4a&audience=XroEgb50kcrcAXbj&cleanoutput&autostart&mutespeaker&showlabels=0`;
// Tot dit moment staat het blok er ook vóór de uitzending ("we gaan zo live").
const WACHTSCHERM_TOT = Date.parse("2026-12-27T00:00:00+01:00");

export function startLive(): void {
  const blok = document.querySelector<HTMLElement>("[data-live]");
  const vak = blok?.querySelector<HTMLElement>("[data-live-vak]");
  const geluid = blok?.querySelector<HTMLButtonElement>("[data-live-geluid]");
  if (!blok || !vak || !geluid) return;

  const frame = document.createElement("iframe");
  frame.src = KIJKLINK;
  frame.title = "Livestream van Dar as Sakinah";
  frame.allow = "autoplay; fullscreen; picture-in-picture";
  frame.allowFullscreen = true;

  let verbondenOp = 0;

  function toon(live: boolean): void {
    if (!blok || !geluid) return;
    const zichtbaar = live || Date.now() < WACHTSCHERM_TOT;
    blok.classList.toggle("is-live", live);
    blok.classList.toggle("is-uit", !zichtbaar);
    document.documentElement.classList.toggle("heeft-live", zichtbaar);
    geluid.hidden = !live || geluid.dataset.aan === "ja";
  }

  window.addEventListener("message", (e: MessageEvent) => {
    if (e.origin !== HERKOMST || e.source !== frame.contentWindow) return;
    const data: unknown = e.data;
    if (typeof data !== "object" || data === null) return;
    if (!("action" in data) || !("value" in data)) return;
    if (data.action === "view-connection") {
      verbondenOp = data.value === true ? Date.now() : 0;
      if (data.value === false) toon(false);
    }
    // Pas bij echt beeld omslaan: verbonden zijn is nog geen video.
    if (data.action === "aspect-ratio" && Number(data.value) > 0) toon(true);
  });

  geluid.addEventListener("click", () => {
    frame.contentWindow?.postMessage({ mute: false }, HERKOMST);
    geluid.dataset.aan = "ja";
    geluid.hidden = true;
  });

  vak.prepend(frame);
  toon(false);

  // Wie er al is vóór de uitzending begint, haakt bij VDO.Ninja niet vanzelf aan
  // (gemeten 26 dec 2026). Daarom opnieuw verbinden zolang er geen beeld is.
  setInterval(() => {
    if (document.hidden || blok.classList.contains("is-live")) return;
    if (Date.now() - verbondenOp < 20000) return; // verbonden, beeld is onderweg
    verbondenOp = 0;
    toon(false);
    frame.src = KIJKLINK;
  }, 10000);
}
