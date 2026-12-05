// De hero-koepel: het logo als afteller.
// In het huis staat het grootste getal van de pagina (het aantal dagen dat de
// challenge nog loopt). Overdag staat er water in op de echte stand; 's avonds
// is het huis een venster op het pand (zie het dag/nacht-thema in scenes.css,
// gestuurd door <html data-tijd> uit public/dagdeel.js).
import {
  ARTBOARD_TRANSFORM,
  LAAG_TRANSFORM,
  CRESCENT,
  STAR,
  DOME,
  DOME_INNER,
  WAVE_LIGHT,
  WAVE_DARK,
  VIEWBOX_W,
  VIEWBOX_H,
} from "./logo-paths.js";
import type { PathShape } from "./logo-paths.js";
import { percentage } from "../../data/campagne.js";
import { matMul, parseMatrix, matrixStr } from "./utils.js";

// Druppelvorm (zelfde als het druppel-icoon elders op de site), 10 × 12,5.
const DRUPPEL: string =
  "M5 .6C6.9 3 8.6 5.4 8.6 8.1A3.6 3.6 0 0 1 5 11.7 3.6 3.6 0 0 1 1.4 8.1C1.4 5.4 3.1 3 5 .6Z";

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

  houder.innerHTML = `
  <svg viewBox="0 0 ${VIEWBOX_W} ${VIEWBOX_H}" overflow="visible" aria-hidden="true">
    <defs>
      <clipPath id="hk-inner"><path transform="${M}" d="${DOME_INNER.d}"/></clipPath>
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

    <g clip-path="url(#hk-inner)">
      <g class="hk-dag">
        <rect x="-20" y="-20" width="${VIEWBOX_W + 40}" height="${VIEWBOX_H + 40}" fill="#ffffff" opacity="0.84"/>
        <g data-hk-water>
          <path class="k-golf k-golf-a" d="${golfPad(1.4, 46)}"/>
          <path class="k-golf k-golf-b" d="${golfPad(1.8, 64)}"/>
          <rect x="-20" y="2" width="${VIEWBOX_W + 40}" height="340" fill="url(#hk-water)"/>
        </g>
      </g>
      <g class="hk-nacht">
        <image href="/assets/img/pand-water-regen.webp" x="-10" y="56" width="228" height="128" preserveAspectRatio="xMidYMid slice"/>
        <rect x="-20" y="-20" width="${VIEWBOX_W + 40}" height="${VIEWBOX_H + 40}" fill="url(#hk-scrim)"/>
      </g>
    </g>

    <text class="hk-boven" x="102" y="95" text-anchor="middle" data-hk-boven></text>
    <text class="hk-getal" x="102" y="148.5" text-anchor="middle" data-hk-getal></text>
    <text class="hk-onder" x="102" y="162.5" text-anchor="middle" data-hk-onder></text>

    <g>${laag([DOME, CRESCENT, STAR], "vorm-teal")}</g>
    <g>${laag([WAVE_LIGHT], "vorm-mint")}</g>
    <g>${laag([WAVE_DARK], "vorm-teal")}</g>

    <g transform="translate(97.2 -17) scale(1.05)"><path class="hk-druppel" d="${DRUPPEL}"/></g>
  </svg>`;

  const svg: Element | null = houder.firstElementChild;
  const meet: SVGGraphicsElement | null = svg?.querySelector<SVGGraphicsElement>("[data-meet]") ?? null;
  _water = svg?.querySelector<SVGGElement>("[data-hk-water]") ?? null;
  if (!meet || !_water) return;
  const bbox: DOMRect = meet.getBBox();
  meet.remove();
  _yVoorPct = (p: number): number => bbox.y + bbox.height * (1 - p / 100);
  updateHeroKoepel();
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
