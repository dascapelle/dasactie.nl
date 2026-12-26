import { defineConfig } from "vite";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // Relatieve paden zodat de build op elke statische host werkt (Vercel, map op een server, enz.)
  base: "./",
  // Alleen bij lokaal ontwikkelen: de stand (/api/total) komt van de live site,
  // zodat teller, koepel en giften er lokaal hetzelfde uitzien als online.
  // Betalen (/api/create-checkout) wordt bewust niet doorgestuurd.
  server: {
    proxy: {
      "/api/total": { target: "https://dasactie.nl", changeOrigin: true },
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(here, "index.html"),
        privacy: resolve(here, "privacy.html"),
        present: resolve(here, "present.html"),
        livedas: resolve(here, "livedas.html"),
      },
    },
  },
});
