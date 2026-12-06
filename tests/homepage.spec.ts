// Hoofdpagina (index.html): structuur, datagedreven rendering, taalwissel,
// FAQ-accordeon, video-lightbox en IBAN-kopiëren.
//
// De teller/percentage-waarden komen uit data/campagne.js, dat het
// campagneteam wekelijks handmatig bijwerkt (zie BEHEER.md). Deze tests
// controleren daarom bewust het FORMAT en de ONDERLINGE CONSISTENTIE van
// die waarden, nooit een hardgecodeerd bedrag — anders breekt de testsuite
// bij elke normale teller-update, wat het signaal juist waardeloos maakt.
import { test, expect } from "@playwright/test";
import { sluitCookiebanner } from "./helpers.js";

const HOOFDSECTIES = [
  "zo-werkt",
  "waarom",
  "voorwie",
  "doneren",
  "grote-gift",
  "koepel",
  "hoe",
  "waterdragers",
  "betekenis",
  "deel",
  "acties",
  "sponsors",
  "faq",
] as const;

test.describe("Hoofdpagina — structuur en metadata", () => {
  test("laadt met de juiste titel, taal en meta-omschrijving", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Druppels van Sakīnah/);
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /.+/,
    );
  });

  test("bevat alle twaalf hoofdsecties van de campagnepagina, in volgorde", async ({ page }) => {
    await page.goto("/");
    // Eén assert per sectie-id: als een sectie per ongeluk verwijderd of
    // hernoemd wordt (bv. bij het herstructureren van index.html), faalt
    // precies deze test met de naam van de ontbrekende sectie.
    for (const id of HOOFDSECTIES) {
      await expect(
        page.locator(`section#${id}`),
        `sectie #${id} zou aanwezig moeten zijn`,
      ).toHaveCount(1);
    }

    // Volgorde controleren: de secties moeten in de vaste, verhalende
    // opbouw van de campagne staan (uitleg → koepel → doneren → …).
    const gevondenVolgorde = await page.locator("main > section[id]").evaluateAll(
      (secties) => secties.map((s) => s.id),
    );
    expect(gevondenVolgorde).toEqual([...HOOFDSECTIES]);
  });

  test("hero toont titel, call-to-actions en een leesbare teller", async ({ page }) => {
    await page.goto("/");
    await sluitCookiebanner(page);

    await expect(page.locator("#hero-titel")).toBeVisible();
    await expect(page.locator(".hero-lead")).toContainText("Dār as-Sakīnah");

    // Eén duidelijke knop in de hero.
    const heroKnoppen = page.locator(".hero-cta a");
    await expect(heroKnoppen).toHaveCount(1);
    await expect(heroKnoppen).toHaveText("Geef vandaag je druppel");
    await expect(heroKnoppen).toHaveAttribute("href", "#doneren");

    // De koepel is de afteller: er staat een getal in het huis.
    await expect(page.locator("[data-hero-koepel] [data-hk-getal]")).toHaveText(/^\d+$/);

    // Teller: moet een geldig eurobedrag tonen (formaat "€ 12.345"), zonder
    // dat de test het exacte bedrag hoeft te kennen.
    const tellerTekst = await page.locator(".teller-euro[data-countup]").innerText();
    expect(tellerTekst).toMatch(/^€\s*[\d.]+$/);

    // Zolang de challenge loopt, telt de vaste balk bovenaan mee af.
    const balk = page.locator("[data-aftelbalk]");
    if (await balk.isVisible()) {
      await expect(balk).toContainText(/Nog \d+ dagen|Nog 1 dag|laatste dag/);
    }
  });
});

test.describe("Hoofdpagina — datagedreven onderdelen renderen", () => {
  test("de stand toont de 25 druppels van de huidige golf en de 16 golven", async ({ page }) => {
    await page.goto("/");
    // renderStand() tekent precies 25 druppels (één golf) en 16 golfjes.
    await expect(page.locator("[data-stand-druppels] > li")).toHaveCount(25);
    await expect(page.locator("[data-stand-golven] > li")).toHaveCount(16);
    await expect(page.locator("[data-stand-titel]")).toHaveText(/golf \d+|De koepel is vol/);
    await expect(page.locator("[data-stand-zin]")).not.toBeEmpty();
  });

  test("het blok voor grotere giften noemt qarḍ ḥasan en opent een één-op-één-gesprek", async ({ page }) => {
    await page.goto("/");
    const blok = page.locator("section#grote-gift");
    await expect(blok).toContainText("Qarḍ ḥasan");
    await expect(blok.locator("[data-wa-groot]")).toHaveAttribute("href", /^(https:\/\/wa\.me\/\d+\?text=|mailto:)/);
    await expect(blok.locator("[data-mail-groot]")).toHaveAttribute("href", /^mailto:/);
  });

  test("toont nergens de letterlijke tekst &nbsp;", async ({ page }) => {
    await page.goto("/");
    expect(await page.locator("body").innerText()).not.toContain("&nbsp;");
  });

  test("de waterdragers-lijst rendert de teams uit data/campagne.js", async ({ page }) => {
    await page.goto("/");
    const teams = page.locator("[data-teams-lijst] > li");
    // Nog geen echte teams? Dan moet in elk geval "Start jouw team" er staan.
    if ((await teams.count()) === 0) {
      await expect(page.locator(".team-start [data-wa-team]")).toBeVisible();
      return;
    }
    await expect(teams.first()).toBeVisible();
    // Elk teamblok toont een naam en een voortgangsbalk met een geldig
    // aria-valuenow tussen 0 en 100 — regressie-guard tegen een kapotte
    // team.opgehaaldCents / team.doelCents-berekening in render.ts.
    const eersteBalk = teams.first().locator(".team-balk[role=progressbar]");
    const waarde = await eersteBalk.getAttribute("aria-valuenow");
    expect(Number(waarde)).toBeGreaterThanOrEqual(0);
    expect(Number(waarde)).toBeLessThanOrEqual(100);
  });
});

test.describe("Hoofdpagina — taalwissel (NL ↔ AR)", () => {
  test("schakelt naar het Arabisch: dir, lang en zichtbare tekst passen mee", async ({ page }) => {
    await page.goto("/");
    await sluitCookiebanner(page);

    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await page.locator("[data-taal-knop]").click();

    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveClass(/is-ar/);
    // Vertaalde hero-kicker: Nederlandse tekst mag niet meer zichtbaar zijn.
    await expect(page.locator(".hero-kicker [data-i18n]")).toHaveText("قطرات السكينة");
  });

  test("schakelt terug naar het Nederlands en onthoudt niets van de vorige sessie fout", async ({ page }) => {
    await page.goto("/");
    await sluitCookiebanner(page);

    await page.locator("[data-taal-knop]").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");

    await page.locator("[data-taal-knop]").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator(".hero-kicker [data-i18n]")).toHaveText("Druppels van Sakīnah");
  });
});

test.describe("Hoofdpagina — FAQ-accordeon", () => {
  test("een FAQ-item is standaard dicht en gaat open bij een klik", async ({ page }) => {
    await page.goto("/");
    await sluitCookiebanner(page);

    const eersteVraag = page.locator(".faq-item").first();
    await expect(eersteVraag).not.toHaveAttribute("open", "");

    await eersteVraag.locator("summary").click();
    await expect(eersteVraag).toHaveAttribute("open", "");
    await expect(eersteVraag).toHaveClass(/is-open/);
  });

  test("een open FAQ-item gaat weer dicht bij een tweede klik", async ({ page }) => {
    await page.goto("/");
    await sluitCookiebanner(page);

    const eersteVraag = page.locator(".faq-item").first();
    await eersteVraag.locator("summary").click();
    await expect(eersteVraag).toHaveAttribute("open", "");

    await eersteVraag.locator("summary").click();
    // Het dichtklappen wacht op een CSS transitionend-event (zie
    // startFaq() in interactions.ts) voordat het open-attribuut verdwijnt —
    // vandaar dat dit een toBeHidden-achtige polling-assert nodig heeft
    // i.p.v. een directe check.
    await expect(eersteVraag).not.toHaveAttribute("open", "", { timeout: 5000 });
  });
});

test.describe("Hoofdpagina — video-lightbox", () => {
  test("een videokaart opent de lightbox met een geladen video en sluit weer", async ({ page }) => {
    await page.goto("/");
    await sluitCookiebanner(page);

    const lightbox = page.locator("[data-video-lightbox]");
    await expect(lightbox).toBeHidden();

    await page.locator("[data-video-kaart]").first().click();
    await expect(lightbox).toBeVisible();

    const video = lightbox.locator("[data-video-lightbox-el]");
    await expect(video).toHaveAttribute("src", /\.mp4$/);

    // [data-video-lightbox-close] staat op zowel de achtergrond-scrim als
    // de zichtbare sluitknop; .first() pakt in DOM-volgorde de scrim, die
    // door de video eroverheen niet betrouwbaar aan te klikken is. Een
    // echte bezoeker klikt de zichtbare knop, dus dat testen we ook.
    await lightbox.locator(".video-lightbox-sluit").click();
    await expect(lightbox).toBeHidden();
  });

  test("Escape sluit de open lightbox", async ({ page }) => {
    await page.goto("/");
    await sluitCookiebanner(page);

    await page.locator("[data-video-kaart]").first().click();
    await expect(page.locator("[data-video-lightbox]")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.locator("[data-video-lightbox]")).toBeHidden();
  });
});

test.describe("Hoofdpagina — IBAN kopiëren", () => {
  test("toont een bevestiging na het kopiëren van het IBAN", async ({ page }) => {
    await page.goto("/");
    await sluitCookiebanner(page);

    const knop = page.locator("[data-kopieer-iban]");
    await expect(knop.locator(".kopieer-tekst")).toBeVisible();
    await expect(knop.locator(".kopieer-ok")).toBeHidden();

    await knop.click();

    await expect(knop.locator(".kopieer-ok")).toBeVisible();
    await expect(knop.locator(".kopieer-tekst")).toBeHidden();
    await expect(knop).toHaveClass(/is-gekopieerd/);
  });

  test("plaatst het daadwerkelijke IBAN-nummer op het klembord", async ({ page, context, browserName }) => {
    // navigator.clipboard-permissies zijn alleen via CDP (Chromium) te
    // verlenen; op Firefox/WebKit is dit stuk van de Clipboard API niet op
    // dezelfde manier automatiseerbaar. De UI-bevestiging hierboven wordt
    // wél op alle browsers getest — dit is de aanvullende, diepere check.
    test.skip(browserName !== "chromium", "clipboard-permissies alleen betrouwbaar in Chromium");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    await page.goto("/");
    await sluitCookiebanner(page);

    const ibanOpPagina = (await page.locator("#doneren [data-iban]").innerText()).trim();
    await page.locator("[data-kopieer-iban]").click();

    const klembordInhoud = await page.evaluate(() => navigator.clipboard.readText());
    expect(klembordInhoud).toBe(ibanOpPagina);
  });
});

test.describe("Hoofdpagina — aftellen naar het einde van de challenge", () => {
  test("de regel bij de teller toont het aantal dagen, of is verborgen als de datum voorbij is", async ({ page }) => {
    await page.goto("/");
    const regel = page.locator("[data-challenge]");
    // Na de einddatum (of met een leeg veld) hoort de regel weg te zijn;
    // daarvóór moet er een leesbare zin staan. Zo breekt de test niet op
    // 1 januari.
    if (await regel.isHidden()) return;
    await expect(regel).toHaveText(/^(Nog \d+ dagen tot|Nog 1 dag tot|Vandaag, ).+/);
  });
});

test.describe("Hoofdpagina — dag- en nachtthema van de hero", () => {
  for (const tijd of ["dag", "nacht"] as const) {
    test(`?tijd=${tijd} zet het ${tijd}thema en houdt de titel leesbaar`, async ({ page }) => {
      await page.goto(`/?tijd=${tijd}`);
      await expect(page.locator("html")).toHaveAttribute("data-tijd", tijd);
      await expect(page.locator("#hero-titel")).toBeVisible();
      // Overdag donkere titel op licht, 's avonds witte titel op donker.
      const kleur = await page.locator("#hero-titel").evaluate((el) => getComputedStyle(el).color);
      expect(kleur).toBe(tijd === "nacht" ? "rgb(255, 255, 255)" : "rgb(31, 44, 84)");
    });
  }

  test("zonder keuze kiest de pagina zelf dag of nacht", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-tijd", /^(dag|nacht)$/);
  });
});

test.describe("Hoofdpagina — aantal waterdragers", () => {
  test("toont het aantal waterdragers, of niets als het veld 0 is", async ({ page }) => {
    await page.goto("/");
    const regel = page.locator("[data-waterdragers]");
    if (await regel.isHidden()) return;
    await expect(regel).toHaveText(/^\d+ waterdragers? doe[nt] al mee$/);
  });
});
