# NOCTÚRNE — maison de parfum

A cinematic single-page landing site for a fictional Paris fragrance house with one
signature extrait. Ink black `#0A0A0B` · amber gold `#C8A35C` · bone white `#EDE8E0`.

Fully self-contained: **every library, font and image is vendored locally — the site
runs 100 % offline.** No CDN, no import map, no network requests.

## Run it

The scripts are ES modules, so `file://` won't work — serve the folder over HTTP
with any static server:

```bash
cd nocturne

# pick whichever you have:
python3 -m http.server 8000
# or
npx serve .
# or
php -S localhost:8000
```

Then open <http://localhost:8000>. That's it — no build step, no install.

## What's inside

```
index.html          structure (loader → hero → marquee → pyramid → numbers →
                    editorials → gallery → campaign → press → footer)
css/style.css       typography, spacing, grain, gold-duotone plates, responsive
js/main.js          CONFIG block · Lenis↔ScrollTrigger sync · all GSAP timelines
js/ink.js           the Three.js diffusing-ink fragment shader (hero + pyramid)
vendor/             gsap, ScrollTrigger, SplitText, lenis, three (all local)
fonts/              Cormorant Garamond + Jost (woff2, vendored)
img/                the gold-duotone photo plates
```

## Tuning

Every dial is documented in the `CONFIG` block at the top of `js/main.js`:
scroll weight, the single easing, grain intensity, the shader's black/gold balance
and drift speed, gallery card size, marquee speed, and the counter targets.

**Swapping imagery:** drop any dark-ish photo into `/img` and point the `<img>` at
it. CSS forces every plate to grayscale and lays a translucent gold→ink scrim over
it, so mismatched stock fuses into one amber-on-black collection. Tune the scrim
via `--scrim`, `--scrim-wash` and `--plate-brightness` in `css/style.css`. A
gradient fallback paints under every plate if an image is missing.

## Behaviour notes

- Lenis (duration 2.0) and ScrollTrigger share one scroll position and one clock:
  `gsap.ticker` drives `lenis.raf()`, Lenis' scroll event drives
  `ScrollTrigger.update()`, `lagSmoothing(0)` is set, and the WebGL shader renders
  on that same ticker.
- `prefers-reduced-motion`: native scroll, no pins, fades instead of reveals, a
  still shader frame, frozen grain, no custom cursor.
- WebGL failure falls back to a flat-ink CSS treatment; a fail-safe lifts the
  loader if scripts ever fail to boot.
- Mobile: simplified shader (3 fbm octaves, pixel ratio 1), the raw-materials
  gallery stacks vertically, numbers go two-up, press is single column.
