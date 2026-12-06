/* Dag of nacht in Capelle aan den IJssel.
   Zet <html data-tijd="dag|nacht"> vóór de eerste weergave (dit script laadt
   bewust blokkerend in de <head>, zodat het thema niet verspringt).
   Overdag (zonsopkomst tot zonsondergang) is de hero licht; vanaf
   zonsondergang (maghrib) tot zonsopkomst is hij donker.
   De zonnestand wordt hier zelf berekend (NOAA-benadering, op ongeveer een
   minuut nauwkeurig); er is geen externe dienst nodig.
   Testen: voeg ?tijd=dag of ?tijd=nacht toe aan het adres. */
(function () {
  var LAT = 51.93; // Capelle aan den IJssel
  var LON = 4.58;
  var RAD = Math.PI / 180;

  // Zonsopkomst en zonsondergang van de dag van `nu`, in minuten na 00:00 UTC.
  function zon(nu) {
    var jaarStart = Date.UTC(nu.getUTCFullYear(), 0, 0);
    var dagNr = Math.floor((nu.getTime() - jaarStart) / 864e5);
    var g = ((2 * Math.PI) / 365) * (dagNr - 1 + 0.5);
    var tijdvereffening =
      229.18 *
      (0.000075 +
        0.001868 * Math.cos(g) -
        0.032077 * Math.sin(g) -
        0.014615 * Math.cos(2 * g) -
        0.040849 * Math.sin(2 * g));
    var declinatie =
      0.006918 -
      0.399912 * Math.cos(g) +
      0.070257 * Math.sin(g) -
      0.006758 * Math.cos(2 * g) +
      0.000907 * Math.sin(2 * g) -
      0.002697 * Math.cos(3 * g) +
      0.00148 * Math.sin(3 * g);
    var cosUurhoek =
      Math.cos(90.833 * RAD) / (Math.cos(LAT * RAD) * Math.cos(declinatie)) -
      Math.tan(LAT * RAD) * Math.tan(declinatie);
    var uurhoek = Math.acos(Math.max(-1, Math.min(1, cosUurhoek))) / RAD;
    return {
      op: 720 - 4 * (LON + uurhoek) - tijdvereffening,
      onder: 720 - 4 * (LON - uurhoek) - tijdvereffening,
    };
  }

  function dagdeel() {
    var gekozen = /[?&]tijd=(dag|nacht)\b/.exec(location.search);
    if (gekozen) return gekozen[1];
    var nu = new Date();
    var z = zon(nu);
    var minuten = nu.getUTCHours() * 60 + nu.getUTCMinutes();
    return minuten >= z.op && minuten < z.onder ? "dag" : "nacht";
  }

  function zet() {
    var deel = dagdeel();
    var html = document.documentElement;
    if (html.getAttribute("data-tijd") !== deel) html.setAttribute("data-tijd", deel);
  }

  zet();
  // Blijft de pagina open staan, dan wisselt het thema vanzelf bij zonsondergang.
  setInterval(zet, 60000);
})();
