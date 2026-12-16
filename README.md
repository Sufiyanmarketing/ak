# Kunsten å overbevise – landingsside

Statisk landingsside for Krystallklart budskap. Åpne `index.html` i nettleseren, eller kjør `npx serve .`.

- `index.html` – innhold, SEO-metadata og strukturerte data (Course + FAQPage)
- `assets/css/styles.css` – design (navy / cyan / kobber)
- `assets/js/main.js` – meny, sticky CTA, scroll-animasjoner, FAQ
- `assets/img/` – bilder

## Før lansering
- Bytt plassholderbildene i `assets/img/` (`hero-anne-karin.webp`, `coaching.webp`) med ekte foto av Anne Karin.
- Legg inn lenke til PDF-presentasjonen («Last ned presentasjonen», merket `TODO` i `index.html`).
- Seksjonen «Hva tidligere deltakere sier» er kommentert ut – fyll inn ekte sitater og fjern kommentaren.
- Oppdater `canonical`-URL og `og:image` (absolutt URL) til endelig domene.

## Kajabi
`kajabi/kajabi-landing.html` er en selvstendig versjon (HTML + CSS + JS + bilder i én fil) som limes inn i en «Custom Code»-blokk i Kajabi. All CSS er avgrenset til `.kob`, så den ikke kolliderer med Kajabi-temaet. Bytt bilder ved å endre `--img-hero` / `--img-coach` øverst i `<style>`.

---

## Growth Vault (`growthvault/`)
Free 1:1 audit VSL landing page for getgrowthvault.com. Open `growthvault/index.html`.
- `AUDIT.md`: what's wrong with the current page and what changed
- `VSL-SCRIPT.md`: 6-minute VSL script for the hero video
- Set the video URL (`data-video` in `index.html`) plus the webhook and calendar URLs (`CONFIG` in `main.js`) before launch.

---

## The Hiring Project (`thp-landing/`)
Single-file landing page (`thp-landing/index.html`). Layout inspired by zuppo.webflow.io, colours from thehiringproject.co (`#F7F7F5` paper, `#0B0B12` ink, `#0F1E45` navy, `#5B5BFF` indigo).
- Hero chips and the testimonial carousel use small spring physics (drag 1:1, momentum projection, rubber-band edges); all motion falls back to static under `prefers-reduced-motion`.
- The booking form is a preview: connect it to the calendar/WhatsApp flow before launch.
