// De hero-koepel: het logo als afteller.
// In het huis staat het grootste getal van de pagina (het aantal dagen dat de
// challenge nog loopt). Overdag staat er water in op de echte stand; 's avonds
// is het huis een venster op het pand (zie het dag/nacht-thema in scenes.css,
// gestuurd door <html data-tijd> uit public/dagdeel.js).
//
// Opening in drie fasen (30 fps, 90 frames = 3 s):
//   1. 0–56    acht druppels vallen gestaffeld; elke inslag tilt de waterlijn op
//   2. 46–82   het huis met maan, ster en het aftelgetal rijst uit het water
//   3. 76–90   de amberkleurige druppel landt op de top
// Daarna blijft het water leven: zachte deining en om de paar seconden valt
// een losse druppel langs het huis.
import {
  ARTBOARD_TRANSFORM,
  LAAG_TRANSFORM,
  CRESCENT,
  STAR,
  DOME,
  DOME_INNER,
  WAVE_LIGHT,
  WAVE_DARK,
  DROP_PATH,
  VIEWBOX_W,
  VIEWBOX_H,
} from "./logo-paths.js";
import type { PathShape } from "./logo-paths.js";
import { percentage } from "../../data/campagne.js";
import {
  matMul,
  parseMatrix,
  matrixStr,
  interpolate,
  easeInQuad,
  easeOutCubic,
  easeInOutCubic,
  svgEl,
  reducedMotion,
} from "./utils.js";

// Druppelvorm (zelfde als het druppel-icoon elders op de site), 10 × 12,5.
const DRUPPEL: string =
  "M5 .6C6.9 3 8.6 5.4 8.6 8.1A3.6 3.6 0 0 1 5 11.7 3.6 3.6 0 0 1 1.4 8.1C1.4 5.4 3.1 3 5 .6Z";

/* --- Tijdlijn van de opening --- */
const FPS: number = 30;
const EIND_FRAME: number = 90;
const FALL: number = 11;
const STEP: number = 10;
const RIPPLE: number = 16;
const WATER_BODEM: number = 293;
const WATER_TOP: number = 193;
const DROPS: Array<{ x: number; start: number }> = [
  { x: 115, start: 0 },
  { x: 130, start: 5 },
  { x: 95, start: 10 },
  { x: 145, start: 15 },
  { x: 70, start: 20 },
  { x: 160, start: 25 },
  { x: 45, start: 30 },
  { x: 105, start: 35 },
];
const WATER_STAP: number = (WATER_BODEM - WATER_TOP) / DROPS.length;
const REVEAL_START: number = 46;
const REVEAL_DUUR: number = 36;
const KOEPEL_CLIP_START: number = 196;
const KOEPEL_CLIP_EIND: number = -6;
const AMBER_START: number = 76;
const AMBER_DUUR: number = 14;
const AMBER_Y: number = -17;
const SWAY_FRAME: number = 82;
const SWAY_PERIODE: number = 56;
const START_Y: number = -42; // boven het beeld
// Losse druppels vallen links of rechts van het getal, nooit eroverheen.
const AMBIENT_BANEN: Array<[number, number]> = [
  [40, 56],
  [150, 166],
];

const waterLevelAt = (frame: number): number => {
  let level: number = WATER_BODEM;
  for (const drop of DROPS) {
    const inslag: number = drop.start + FALL;
    level -= WATER_STAP * interpolate(frame, [inslag, inslag + STEP], [0, 1], easeOutCubic);
  }
  return level;
};

const laag = (paths: PathShape[], cls: string): string => `
  <g transform="${ARTBOARD_TRANSFORM}"><g transform="${LAAG_TRANSFORM}">
    ${paths.map((p) => `<g transform="${p.transform}"><path d="${p.d}" class="${cls}" fill-rule="nonzero"/></g>`).join("")}
  </g></g>`;

// Golvend wateroppervlak rond y = 0, breed genoeg om voorbij te drijven.
function golfPad(amp: number, golflengte: number): string {
  let d: string = `M-160 0`;
  for (let x = -160; x < 400; x += golflengte) {
    d += ` q ${golflengte / 4} ${-amp * 2} ${golflengte / 2} 0 q ${golflengte / 4} ${amp * 2} ${golflengte / 2} 0`;
  }
  return `${d} v 340 h -600 Z`;
}

let _water: SVGGElement | null = null;
let _yVoorPct: ((p: number) => number) | null = null;
let _houder: HTMLElement | null = null;

export function bouwHeroKoepel(): void {
  const houder: HTMLElement | null = document.querySelector<HTMLElement>("[data-hero-koepel]");
  if (!houder) return;
  _houder = houder;

  // Binnencontour van het huis als één pad in wortelcoördinaten (een <g> in
  // een clipPath wordt door browsers genegeerd).
  const M: string = matrixStr(
    matMul(matMul(parseMatrix(ARTBOARD_TRANSFORM), parseMatrix(LAAG_TRANSFORM)), parseMatrix(DOME_INNER.transform)),
  );
  const B: number = VIEWBOX_W + 40;

  houder.innerHTML = `
  <svg viewBox="0 0 ${VIEWBOX_W} ${VIEWBOX_H}" overflow="visible" aria-hidden="true">
    <defs>
      <clipPath id="hk-inner"><path transform="${M}" d="${DOME_INNER.d}"/></clipPath>
      <clipPath id="hk-rijs"><rect x="-20" y="${KOEPEL_CLIP_EIND}" width="${B}" height="${VIEWBOX_H + 40}"/></clipPath>
      <clipPath id="hk-licht"><rect x="-20" y="${WATER_TOP}" width="${B}" height="${VIEWBOX_H}"/></clipPath>
      <clipPath id="hk-donker"><rect x="-20" y="${WATER_TOP}" width="${B}" height="${VIEWBOX_H}"/></clipPath>
      <linearGradient id="hk-water" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#38b6ab" stop-opacity="0.6"/>
        <stop offset="1" stop-color="#00847e" stop-opacity="0.85"/>
      </linearGradient>
      <linearGradient id="hk-scrim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#17203d" stop-opacity="0.66"/>
        <stop offset="0.55" stop-color="#17203d" stop-opacity="0.68"/>
        <stop offset="1" stop-color="#17203d" stop-opacity="0.9"/>
      </linearGradient>
    </defs>

    <circle class="hk-kring" cx="104" cy="150" r="170"/>
    <circle class="hk-kring hk-kring-2" cx="104" cy="150" r="215"/>

    <g data-meet opacity="0"><path transform="${M}" d="${DOME_INNER.d}"/></g>

    <g clip-path="url(#hk-rijs)" data-hk-huis>
      <g clip-path="url(#hk-inner)">
        <g class="hk-dag">
          <rect x="-20" y="-20" width="${B}" height="${VIEWBOX_H + 40}" fill="#ffffff" opacity="0.84"/>
          <g data-hk-water>
            <path class="k-golf k-golf-a" d="${golfPad(1.4, 46)}"/>
            <path class="k-golf k-golf-b" d="${golfPad(1.8, 64)}"/>
            <rect x="-20" y="2" width="${B}" height="340" fill="url(#hk-water)"/>
          </g>
        </g>
        <g class="hk-nacht">
          <image href="/assets/img/pand-water-regen.webp" x="-10" y="56" width="228" height="128" preserveAspectRatio="xMidYMid slice"/>
          <rect x="-20" y="-20" width="${B}" height="${VIEWBOX_H + 40}" fill="url(#hk-scrim)"/>
        </g>
      </g>

      <text class="hk-boven" x="102" y="95" text-anchor="middle" data-hk-boven></text>
      <text class="hk-getal" x="102" y="148.5" text-anchor="middle" data-hk-getal></text>
      <text class="hk-onder" x="102" y="162.5" text-anchor="middle" data-hk-onder></text>

      <g>${laag([DOME, CRESCENT, STAR], "vorm-teal")}</g>
    </g>
    <g clip-path="url(#hk-licht)" data-hk-licht>${laag([WAVE_LIGHT], "vorm-mint")}</g>
    <g clip-path="url(#hk-donker)" data-hk-donker>${laag([WAVE_DARK], "vorm-teal")}</g>

    <g data-hk-amber transform="translate(97.2 ${AMBER_Y}) scale(1.05)"><path class="hk-druppel" d="${DRUPPEL}"/></g>
    <g data-hk-fx></g>
  </svg>`;

  const svg: Element | null = houder.firstElementChild;
  const meet: SVGGraphicsElement | null = svg?.querySelector<SVGGraphicsElement>("[data-meet]") ?? null;
  _water = svg?.querySelector<SVGGElement>("[data-hk-water]") ?? null;
  if (!svg || !meet || !_water) return;
  const bbox: DOMRect = meet.getBBox();
  meet.remove();
  _yVoorPct = (p: number): number => bbox.y + bbox.height * (1 - p / 100);
  updateHeroKoepel();
  startOpening(svg, houder);
}

// De opening en daarna het levende water. Wie minder beweging wil, ziet meteen
// het eindbeeld (zo staat de SVG er al).
function startOpening(svg: Element, houder: HTMLElement): void {
  if (reducedMotion()) return;

  const huis: SVGGElement | null = svg.querySelector<SVGGElement>("[data-hk-huis]");
  const huisRect: SVGRectElement | null = svg.querySelector<SVGRectElement>("#hk-rijs rect");
  const lichtRect: SVGRectElement | null = svg.querySelector<SVGRectElement>("#hk-licht rect");
  const donkerRect: SVGRectElement | null = svg.querySelector<SVGRectElement>("#hk-donker rect");
  const lichtGroep: SVGGElement | null = svg.querySelector<SVGGElement>("[data-hk-licht]");
  const donkerGroep: SVGGElement | null = svg.querySelector<SVGGElement>("[data-hk-donker]");
  const amber: SVGGElement | null = svg.querySelector<SVGGElement>("[data-hk-amber]");
  const fx: SVGGElement | null = svg.querySelector<SVGGElement>("[data-hk-fx]");
  if (!huis || !huisRect || !lichtRect || !donkerRect || !lichtGroep || !donkerGroep || !amber || !fx) return;

  // Vaste druppel- en rimpel-elementen (hergebruikt per frame)
  const dropEls: SVGElement[] = DROPS.map((): SVGElement => {
    const p: SVGElement = svgEl("path", { d: DROP_PATH, class: "vorm-teal", opacity: 0 });
    fx.append(p);
    return p;
  });
  const rippleEls: SVGElement[] = DROPS.map((): SVGElement => {
    const e: SVGElement = svgEl("ellipse", { class: "rimpel", fill: "none", "stroke-width": 1.1, opacity: 0 });
    fx.append(e);
    return e;
  });

  const zetWater = (level: number): void => {
    const h: number = VIEWBOX_H - level + 25;
    for (const r of [lichtRect, donkerRect]) {
      r.setAttribute("y", String(level));
      r.setAttribute("height", String(h));
    }
  };

  const zetHuis = (reveal: number): void => {
    const clipY: number = interpolate(reveal, [0, 1], [KOEPEL_CLIP_START, KOEPEL_CLIP_EIND]);
    huisRect.setAttribute("y", String(clipY));
    huisRect.setAttribute("height", String(VIEWBOX_H - clipY + 20));
    huis.setAttribute("opacity", String(interpolate(reveal, [0, 0.6], [0.4, 1])));
  };

  const zetAmber = (frame: number): void => {
    const t: number = interpolate(frame, [AMBER_START, AMBER_START + AMBER_DUUR], [0, 1], easeOutCubic);
    const y: number = interpolate(t, [0, 1], [AMBER_Y - 34, AMBER_Y]);
    amber.setAttribute("transform", `translate(97.2 ${y.toFixed(2)}) scale(1.05)`);
    amber.setAttribute("opacity", interpolate(frame, [AMBER_START, AMBER_START + 5], [0, 1]).toFixed(3));
  };

  const zetSway = (frame: number): void => {
    const amp: number = interpolate(frame, [SWAY_FRAME - 6, SWAY_FRAME + 6], [0, 2]);
    const fase: number = ((frame - SWAY_FRAME) / SWAY_PERIODE) * Math.PI * 2;
    donkerGroep.style.transform = `translateY(${(amp * Math.sin(fase)).toFixed(2)}px)`;
    lichtGroep.style.transform = `translateY(${(amp * 0.85 * Math.sin(fase + 0.6)).toFixed(2)}px)`;
  };

  const tekenRimpel = (rip: SVGElement, x: number, y: number, t: number, maxR: number): void => {
    const schaal: number = easeOutCubic(t);
    rip.setAttribute("cx", String(x));
    rip.setAttribute("cy", String(y));
    rip.setAttribute("rx", (schaal * maxR).toFixed(2));
    rip.setAttribute("ry", (schaal * maxR * 0.28).toFixed(2));
    rip.setAttribute("opacity", (0.85 * (1 - t)).toFixed(3));
  };

  const tekenDrop = (i: number, frame: number): void => {
    const drop: { x: number; start: number } | undefined = DROPS[i];
    const el: SVGElement | undefined = dropEls[i];
    const rip: SVGElement | undefined = rippleEls[i];
    if (!drop || !el || !rip) return;
    const inslag: number = drop.start + FALL;
    const inslagY: number = waterLevelAt(inslag);
    const fallT: number = interpolate(frame, [drop.start, inslag], [0, 1], easeInQuad);
    const y: number = interpolate(fallT, [0, 1], [START_Y, inslagY]);
    const rek: number = 1 + 0.15 * Math.sin(fallT * Math.PI);
    const op: number =
      interpolate(frame, [drop.start, drop.start + 3], [0, 1]) * interpolate(frame, [inslag - 2, inslag], [1, 0]);

    if (op > 0.01) {
      el.setAttribute("opacity", op.toFixed(3));
      el.setAttribute("transform", `translate(${drop.x},${y.toFixed(2)}) scale(1,${rek.toFixed(3)})`);
    } else {
      el.setAttribute("opacity", "0");
    }

    if (frame >= inslag && frame <= inslag + RIPPLE) {
      const maxR: number = interpolate(inslagY, [WATER_TOP, WATER_BODEM], [11, 7]);
      tekenRimpel(rip, drop.x, Math.min(inslagY, waterLevelAt(frame)), (frame - inslag) / RIPPLE, maxR);
    } else {
      rip.setAttribute("opacity", "0");
    }
  };

  /* --- Tijdlijn --- */
  let start: number | null = null;
  let actief: boolean = true;
  let klaar: boolean = false;
  let ambient: { x: number; t0: number } | null = null; // losse druppels ná de opening
  let volgendeAmbient: number = EIND_FRAME + 5 * FPS;

  const tik = (now: number): void => {
    if (start === null) start = now;
    const frame: number = ((now - start) / 1000) * FPS;

    if (frame <= EIND_FRAME + 2) {
      zetWater(waterLevelAt(frame));
      zetHuis(interpolate(frame, [REVEAL_START, REVEAL_START + REVEAL_DUUR], [0, 1], easeInOutCubic));
      zetAmber(frame);
      DROPS.forEach((_: { x: number; start: number }, i: number): void => tekenDrop(i, frame));
    } else {
      if (!klaar) {
        // Eindbeeld exact vastzetten, ook als het tabblad even weg was.
        klaar = true;
        zetWater(WATER_TOP);
        zetHuis(1);
        zetAmber(EIND_FRAME);
        DROPS.forEach((_: { x: number; start: number }, i: number): void => tekenDrop(i, EIND_FRAME + RIPPLE));
      }
      /* --- Rustfase: af en toe één druppel --- */
      if (!ambient && frame >= volgendeAmbient) {
        const baan: [number, number] = AMBIENT_BANEN[Math.random() < 0.5 ? 0 : 1] ?? [40, 56];
        ambient = { x: baan[0] + Math.random() * (baan[1] - baan[0]), t0: frame };
      }
      if (ambient) {
        const d: number = frame - ambient.t0;
        const VAL: number = 16;
        const el: SVGElement | undefined = dropEls[0];
        const rip: SVGElement | undefined = rippleEls[0];
        if (el && rip) {
          if (d <= VAL) {
            const y: number = interpolate(easeInQuad(d / VAL), [0, 1], [START_Y, WATER_TOP]);
            el.setAttribute("opacity", String(Math.min(1, d / 3) * (d > VAL - 2 ? (VAL - d) / 2 : 1)));
            el.setAttribute("transform", `translate(${ambient.x.toFixed(1)},${y.toFixed(2)})`);
          } else if (d <= VAL + RIPPLE) {
            el.setAttribute("opacity", "0");
            tekenRimpel(rip, ambient.x, WATER_TOP, (d - VAL) / RIPPLE, 11);
          } else {
            rip.setAttribute("opacity", "0");
            ambient = null;
            volgendeAmbient = frame + (4 + Math.random() * 5) * FPS;
          }
        }
      }
    }
    zetSway(frame);
    if (actief) requestAnimationFrame(tik);
  };

  // Beginstand meteen zetten, zodat het eindbeeld niet eerst even flitst.
  zetWater(WATER_BODEM);
  zetHuis(0);
  zetAmber(0);
  requestAnimationFrame(tik);

  // Pauzeer de loop zodra de hero uit beeld is (spaart batterij)
  new IntersectionObserver(
    (entries: IntersectionObserverEntry[]): void => {
      const eerste: IntersectionObserverEntry | undefined = entries[0];
      if (!eerste) return;
      const zichtbaar: boolean = eerste.isIntersecting;
      if (zichtbaar && !actief) {
        actief = true;
        requestAnimationFrame(tik);
      } else if (!zichtbaar) {
        actief = false;
      }
    },
    { threshold: 0 },
  ).observe(houder);
}

// Waterpeil in het huis volgt de echte stand.
export function updateHeroKoepel(): void {
  if (!_water || !_yVoorPct) return;
  const p: number = Math.min(100, Math.max(0, percentage()));
  _water.setAttribute("transform", `translate(0 ${_yVoorPct(p).toFixed(2)})`);
}

export interface KoepelTekst {
  boven: string;
  getal: string;
  onder: string;
  /** Volledige zin voor schermlezers, bv. "Nog 26 dagen tot 31 december". */
  label: string;
}

// Zet het getal en de twee kleine regels in het huis.
export function zetHeroKoepel({ boven, getal, onder, label }: KoepelTekst): void {
  if (!_houder) return;
  const zet = (sel: string, tekst: string): SVGTextElement | null => {
    const el: SVGTextElement | null = _houder ? _houder.querySelector<SVGTextElement>(sel) : null;
    if (el) el.textContent = tekst;
    return el;
  };
  zet("[data-hk-boven]", boven);
  zet("[data-hk-onder]", onder);
  const getalEl: SVGTextElement | null = zet("[data-hk-getal]", getal);
  // Drie tekens of een woord passen alleen in een kleinere maat.
  getalEl?.classList.toggle("is-lang", getal.length > 2);
  _houder.setAttribute("role", "img");
  _houder.setAttribute("aria-label", label);
}
