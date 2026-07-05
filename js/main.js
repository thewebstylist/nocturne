/* ============================================================
   NOCTÚRNE — main choreography
   One scroll position (Lenis), one clock (gsap.ticker),
   one easing personality (slow, weighted expo.out).
   ============================================================ */

import { initInk } from './ink.js';

/* ============================================================
   CONFIG — every dial in one place
   ============================================================ */
const CONFIG = {
  /* -- scroll weight: how heavy the page feels ---------------
     duration = seconds Lenis takes to settle (2.0 = luxury slow).
     Raise toward 2.4 for even heavier; ~1.2 feels "normal web". */
  scroll: { duration: 2.0, wheelMultiplier: 0.9, touchMultiplier: 1.5 },

  /* -- the single easing personality. Everything uses this
     (the loader curtain uses its inOut sibling). Never snappy. */
  ease: 'expo.out',
  easeCurtain: 'expo.inOut',

  /* -- film grain: intensity lives in CSS as --grain-opacity
     (0.04 subtle → 0.12 heavy print). This only mirrors it.   */
  grain: 0.075,

  /* -- the ink shader: black/gold balance + drift ------------
     drift     = how fast the smoke wanders (0.03 glacial – 0.09 restless)
     goldGain  = how much gold collects on the folds (0 = pure ink)
     inkFloor  = darkness of the deepest ink (1 = spec black)
     glowIdle / glowPeak = flacon glow at rest / at the FOND note */
  ink: { drift: 0.05, goldGain: 0.55, inkFloor: 1.0, glowIdle: 0.3, glowPeak: 0.85 },

  /* -- horizontal gallery: card size + gap are CSS vars ------
     --card-w / --card-gap in style.css. scrubLag = how far the
     pan trails the scrollbar (higher = heavier).               */
  gallery: { scrubLag: 1.2 },

  /* -- marquee: pxPerSec = resting drift speed; velocityGain
     maps Lenis velocity → timeScale; maxBoost caps it so the
     ticker never turns sporty (negative = it glides backward). */
  marquee: { pxPerSec: 55, velocityGain: 0.045, maxBoost: 2.4 },

  /* -- maison numbers (the count-up targets live in the HTML
     as data-target on each .figure__value) -------------------*/
  counters: { duration: 2.8 },

  /* -- velocity skew on photos: whisper only ------------------*/
  skew: { gain: 0.05, max: 3.5 },

  /* -- imagery / gold duotone --------------------------------
     Swap any photo: drop a file in /img and change the <img src>.
     Any dark-ish photo works — CSS forces grayscale and lays the
     gold→ink scrim over it. Tune the fusion in style.css:
       --scrim            gold→ink gradient (multiply)
       --scrim-wash       gold tint strength (blend-mode: color)
       --plate-brightness pre-darkening of the photo             */
};

/* ============================================================
   BOOT
   ============================================================ */
gsap.registerPlugin(ScrollTrigger, SplitText);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const smallScreen = window.matchMedia('(max-width: 768px)').matches;

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => gsap.utils.toArray(s, c);

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ---------- WebGL ink (with flat-ink fallback) ---------- */
let ink = null;
try {
  ink = initInk($('#ink'), {
    ...CONFIG.ink,
    octaves: smallScreen ? 3 : 5,               // mobile: fewer fbm octaves
    pixelRatio: smallScreen ? 1 : Math.min(window.devicePixelRatio, 1.75),
    glowIdle: CONFIG.ink.glowIdle,
  });
} catch (err) {
  // No WebGL: hide the canvas, CSS paints a still amber-on-ink glow instead.
  document.documentElement.classList.add('no-webgl');
  console.warn('NOCTÚRNE: WebGL unavailable — flat ink fallback.', err);
}

/* ============================================================
   LENIS ↔ SCROLLTRIGGER SYNC — one scroll, one clock
   ------------------------------------------------------------
   · Lenis owns the scroll position (smooth, heavy, duration 2s)
   · gsap.ticker is the ONLY rAF: it drives lenis.raf(), which
     fires Lenis 'scroll' → ScrollTrigger.update(), and the same
     tick renders the shader — so scroll, tweens and WebGL can
     never drift apart.
   · lagSmoothing(0) stops GSAP from "catching up" after a hitch,
     which would otherwise desync it from Lenis.
   ============================================================ */
let lenis = null;
let velocity = 0; // shared Lenis velocity (marquee + skew read this)

if (!reduceMotion) {
  lenis = new Lenis({
    duration: CONFIG.scroll.duration,
    wheelMultiplier: CONFIG.scroll.wheelMultiplier,
    touchMultiplier: CONFIG.scroll.touchMultiplier,
    // same personality as CONFIG.ease (expo-style decay)
    easing: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  });
  lenis.on('scroll', (e) => {
    velocity = e.velocity;
    ScrollTrigger.update();
  });
}

gsap.ticker.add((time) => {
  if (lenis) lenis.raf(time * 1000);   // Lenis stepped by GSAP's clock
  if (ink && !reduceMotion) ink.render(time); // shader on the same tick
});
gsap.ticker.lagSmoothing(0);

if (reduceMotion) document.documentElement.classList.add('reduced-motion');

/* ============================================================
   BUILD — wait for fonts so SplitText measures real glyphs
   ============================================================ */
document.fonts.ready.then(() => {
  try {
    intro();
    if (reduceMotion) buildReduced();
    else buildFull();
    chrome();
    window.__nocturneBooted = true;
  } catch (err) {
    document.documentElement.classList.add('boot-failed');
    console.error('NOCTÚRNE boot error:', err);
  }
});
// late images can change layout → re-measure every trigger
window.addEventListener('load', () => ScrollTrigger.refresh());

/* ============================================================
   1 · INTRO — counter over black, then the curtain lifts
   ============================================================ */
function intro() {
  const loader = $('#loader');
  const count = $('#loader-count');
  const heroChars = SplitText.create('#hero-brand', { type: 'chars', mask: 'chars' });

  // hidden states are set from JS only — if JS dies, nothing is ever hidden
  gsap.set(heroChars.chars, { yPercent: 130 });
  gsap.set('#hero-rule', { scaleX: 0 });
  gsap.set('#hero-over, #hero-tagline, #hero-meta-l, #hero-meta-r, #hero-hint', { autoAlpha: 0, y: 24 });
  gsap.set('#site-head', { autoAlpha: 0 });

  if (reduceMotion) {
    // no ceremony: lift the curtain, show everything
    count.textContent = '100';
    gsap.timeline()
      .to(loader, { yPercent: -100, duration: 0.9, ease: CONFIG.easeCurtain })
      .set(loader, { display: 'none' })
      .set([heroChars.chars, '#hero-rule'], { clearProps: 'all' })
      .to('#hero-over, #hero-tagline, #hero-meta-l, #hero-meta-r, #hero-hint, #site-head',
        { autoAlpha: 1, y: 0, duration: 1.2, ease: CONFIG.ease }, '<');
    return;
  }

  const tick = { v: 0 };
  gsap.timeline()
    // fine type counts to 100 over black…
    .to(tick, {
      v: 100, duration: 2.3, ease: 'power2.inOut',
      onUpdate: () => (count.textContent = String(Math.round(tick.v)).padStart(3, '0')),
    })
    // …then the whole panel lifts like a curtain — no fade flourish
    .to(loader, { yPercent: -100, duration: 1.6, ease: CONFIG.easeCurtain }, '+=0.25')
    .set(loader, { display: 'none' })

    // the maison assembles: sequential letters, no randomness
    .to(heroChars.chars, {
      yPercent: 0, duration: 1.7, ease: CONFIG.ease,
      stagger: 0.12,                     // one letter at a time
      onComplete: () => heroChars.revert(), // clean DOM once assembled
    }, '-=1.0')
    .to('#hero-over', { autoAlpha: 1, y: 0, duration: 1.4, ease: CONFIG.ease }, '-=1.6')
    // a single thin gold line draws in
    .to('#hero-rule', { scaleX: 1, duration: 2.0, ease: CONFIG.ease }, '-=1.2')
    .to('#hero-tagline', { autoAlpha: 1, y: 0, duration: 1.6, ease: CONFIG.ease }, '-=1.5')
    .to('#hero-meta-l, #hero-meta-r', { autoAlpha: 1, y: 0, duration: 1.4, ease: CONFIG.ease, stagger: 0.15 }, '-=1.2')
    .to('#site-head', { autoAlpha: 1, duration: 1.4, ease: CONFIG.ease }, '-=1.2')
    .to('#hero-hint', { autoAlpha: 1, y: 0, duration: 1.4, ease: CONFIG.ease }, '-=1.0');
}

/* ============================================================
   FULL MOTION BUILD
   ============================================================ */
function buildFull() {
  marquee();
  scentPyramid();
  maisonNumbers(false);
  editorials();
  horizontalGallery();
  campaign();
  press();
  velocitySkew();
  inkCulling();
}

/* ---------- masked line reveal, shared by all headlines ----------
   autoSplit re-splits on resize and replays the returned tween. */
function linesReveal(el, { stagger = 0.18, start = 'top 80%' } = {}) {
  SplitText.create(el, {
    type: 'lines', mask: 'lines', autoSplit: true,
    onSplit: (self) => gsap.from(self.lines, {
      yPercent: 120, duration: 1.8, ease: CONFIG.ease, stagger,
      scrollTrigger: { trigger: el, start, once: true },
    }),
  });
}

/* ============================================================
   2 · MARQUEE — languid ticker, speed follows scroll velocity
   ------------------------------------------------------------
   The loop is a plain x-tween over ONE segment width (clones
   fill the track), so wrapping is seamless. Lenis velocity is
   lerped into timeScale: scroll down → it hurries a little,
   scroll up → it glides backward. Clamped: never sporty.
   ============================================================ */
function marquee() {
  const track = $('#marquee-track');
  const seg = $('.marquee__seg', track);
  let tween = null;

  const build = () => {
    if (tween) tween.kill();
    gsap.set(track, { x: 0 });
    $$('.marquee__seg', track).slice(1).forEach((c) => c.remove());
    const w = seg.offsetWidth;
    const copies = Math.ceil((window.innerWidth + w) / w) + 1;
    for (let i = 0; i < copies; i++) track.appendChild(seg.cloneNode(true));
    tween = gsap.to(track, {
      x: -w, ease: 'none', repeat: -1,
      duration: w / CONFIG.marquee.pxPerSec,
    });
  };
  build();
  let rid;
  window.addEventListener('resize', () => { clearTimeout(rid); rid = setTimeout(build, 300); });

  // Lenis velocity → timeScale, softly (lerp) and clamped (gentle)
  let ts = 1;
  gsap.ticker.add(() => {
    if (!tween) return;
    const target = gsap.utils.clamp(
      -CONFIG.marquee.maxBoost, CONFIG.marquee.maxBoost,
      1 + velocity * CONFIG.marquee.velocityGain,
    );
    ts += (target - ts) * 0.05;
    velocity *= 0.94; // decay so the ticker settles when scrolling stops
    tween.timeScale(ts);
  });
}

/* ============================================================
   3 · THE SCENT — pinned note pyramid over the flacon glow
   ------------------------------------------------------------
   The section pins for ~2.6 screens of scroll while a scrubbed
   timeline plays: each tier rises out of a blur; the previous
   tier recedes to 35 %; the shader's flacon glow climbs tier by
   tier (TÊTE → COEUR → FOND), then settles as scroll resumes.
   ============================================================ */
function scentPyramid() {
  const notes = $$('.note');
  const glowDiv = $('.scent__glow');
  const glow = { v: CONFIG.ink.glowIdle }; // proxy tweened into the shader

  gsap.set(notes, { autoAlpha: 0, y: 90, filter: 'blur(16px)' });
  gsap.set('#scent-kicker', { autoAlpha: 0 });

  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' }, // relative within the scrub; the weight comes from scrub lag
    scrollTrigger: {
      trigger: '#scent',
      start: 'top top',
      end: '+=260%',        // how long scroll stays "locked"
      pin: true,
      scrub: 1,             // 1s of lag = heavy, liquid
      anticipatePin: 1,
    },
    onUpdate: () => { if (ink) ink.setGlow(glow.v); },
  });

  tl.to('#scent-kicker', { autoAlpha: 1, duration: 0.6 }, 0)
    .to(glowDiv, { opacity: 1, duration: 3 }, 0);

  const glowSteps = [0.55, 0.85, CONFIG.ink.glowPeak]; // tête → cœur → fond
  notes.forEach((note, i) => {
    const at = 0.5 + i * 1.1;
    // the note rises out of a blur…
    tl.to(note, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.9 }, at);
    // …the previous tier recedes but stays legible
    if (i > 0) tl.to(notes[i - 1], { opacity: 0.35, duration: 0.6 }, at);
    // …and the flacon burns a little brighter
    tl.to(glow, { v: glowSteps[i], duration: 0.9 }, at);
  });

  // the glow settles, scroll resumes
  tl.to(glow, { v: CONFIG.ink.glowIdle * 1.4, duration: 0.9 }, '+=0.3')
    .to(glowDiv, { opacity: 0.4, duration: 0.9 }, '<')
    .to({}, { duration: 0.3 }); // a beat of stillness before release
}

/* ============================================================
   4 · MAISON NUMBERS — serif figures count up on enter
   ============================================================ */
function maisonNumbers(instant) {
  $$('.figure').forEach((fig, i) => {
    const val = $('.figure__value', fig);
    const target = parseInt(val.dataset.target, 10);
    if (instant) { val.textContent = target; return; }

    gsap.set(fig, { autoAlpha: 0, y: 50 });
    ScrollTrigger.create({
      trigger: fig, start: 'top 82%', once: true,
      onEnter: () => {
        gsap.to(fig, { autoAlpha: 1, y: 0, duration: 1.6, ease: CONFIG.ease, delay: i * 0.12 });
        const n = { v: 0 };
        gsap.to(n, {
          v: target, duration: CONFIG.counters.duration, ease: CONFIG.ease, delay: i * 0.12,
          onUpdate: () => (val.textContent = Math.round(n.v)),
        });
      },
    });
  });
}

/* ============================================================
   5 / 7 · EDITORIAL SPREADS — masked lines, clip-path plates,
   gentle two-speed parallax between image and text
   ============================================================ */
function editorials() {
  $$('.editorial').forEach((sec) => {
    const headline = $('.editorial__headline', sec);
    const body = $$('.editorial__body p, .editorial__kicker', sec);
    const media = $('.editorial__media', sec);
    const plate = $('.plate', media);
    const img = $('img', plate);
    const caption = $('figcaption', media);

    linesReveal(headline);

    gsap.set(body, { autoAlpha: 0, y: 40 });
    ScrollTrigger.create({
      trigger: sec, start: 'top 74%', once: true,
      onEnter: () => gsap.to(body, { autoAlpha: 1, y: 0, duration: 1.8, ease: CONFIG.ease, stagger: 0.15 }),
    });

    // the photo plate unmasks upward and settles from a slight zoom
    gsap.set(plate, { clipPath: 'inset(0% 0% 100% 0%)' });
    gsap.set(img, { scale: 1.18 });
    gsap.set(caption, { autoAlpha: 0 });
    ScrollTrigger.create({
      trigger: media, start: 'top 78%', once: true,
      onEnter: () => gsap.timeline()
        .to(plate, { clipPath: 'inset(0% 0% 0% 0%)', duration: 2.2, ease: CONFIG.ease })
        .to(img, { scale: 1, duration: 2.6, ease: CONFIG.ease }, '<')
        .to(caption, { autoAlpha: 1, duration: 1.2, ease: CONFIG.ease }, '-=1.4'),
    });

    // two-speed parallax: image drifts up faster than the text
    gsap.fromTo(img, { yPercent: 6 }, {
      yPercent: -6, ease: 'none',
      scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: 1 },
    });
    gsap.fromTo($('.editorial__text', sec), { yPercent: 3 }, {
      yPercent: -3, ease: 'none',
      scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: 1.4 },
    });
  });
}

/* ============================================================
   6 · LA MATIÈRE — pinned horizontal raw-materials gallery
   ------------------------------------------------------------
   Desktop: the section pins and vertical scroll pans the track
   sideways by exactly (trackWidth − viewport); end distance ==
   pan distance so finger-speed matches pan-speed 1:1, with a
   heavy scrub lag for weight. Cards fade in as the pan carries
   them in (containerAnimation). Mobile / reduced motion: the
   CSS stacks the cards vertically and we only fade them in.
   ============================================================ */
function horizontalGallery() {
  const mm = gsap.matchMedia();

  mm.add('(min-width: 769px)', () => {
    const track = $('#gallery-track');
    const pan = () => -(track.scrollWidth - window.innerWidth);

    const scrollTween = gsap.to(track, {
      x: pan, ease: 'none',
      scrollTrigger: {
        trigger: '#matiere',
        start: 'top top',
        end: () => '+=' + (track.scrollWidth - window.innerWidth),
        pin: true,
        scrub: CONFIG.gallery.scrubLag,
        invalidateOnRefresh: true,
        anticipatePin: 1,
      },
    });

    // each card breathes in as the pan brings it on stage
    $$('.card', track).forEach((card) => {
      gsap.from(card, {
        autoAlpha: 0, y: 60, duration: 1.4, ease: CONFIG.ease,
        scrollTrigger: {
          trigger: card, containerAnimation: scrollTween,
          start: 'left 92%', once: true,
        },
      });
    });
    return () => { /* matchMedia reverts the pin + tweens */ };
  });

  mm.add('(max-width: 768px)', () => {
    $$('#gallery-track .card').forEach((card) => {
      gsap.from(card, {
        autoAlpha: 0, y: 60, duration: 1.6, ease: CONFIG.ease,
        scrollTrigger: { trigger: card, start: 'top 85%', once: true },
      });
    });
  });

  linesReveal($('.gallery__title'));
}

/* ============================================================
   8 · CAMPAIGN — full-bleed clip-path reveal + rising caption
   ============================================================ */
function campaign() {
  // the framed plate opens to full bleed as it crosses the viewport
  gsap.fromTo('#campaign-plate',
    { clipPath: 'inset(14% 10% 14% 10%)' },
    {
      clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
      scrollTrigger: { trigger: '#campaign', start: 'top 85%', end: 'top 5%', scrub: 1 },
    });
  linesReveal($('.campaign__line'), { start: 'top 85%' });
  gsap.from('.campaign__credit', {
    autoAlpha: 0, y: 30, duration: 1.6, ease: CONFIG.ease,
    scrollTrigger: { trigger: '.campaign__caption', start: 'top 85%', once: true },
  });
}

/* ============================================================
   9 · PRESS — italic pull-quotes, line by line
   ============================================================ */
function press() {
  gsap.from('.press__kicker', {
    autoAlpha: 0, duration: 1.6, ease: CONFIG.ease,
    scrollTrigger: { trigger: '#press', start: 'top 80%', once: true },
  });
  $$('.quote').forEach((q) => {
    linesReveal($('.quote__text', q), { stagger: 0.22 });
    gsap.from($('.quote__source', q), {
      autoAlpha: 0, y: 20, duration: 1.6, ease: CONFIG.ease,
      scrollTrigger: { trigger: q, start: 'top 70%', once: true },
    });
  });
}

/* ============================================================
   VELOCITY SKEW — a whisper of weight on the photos (±3.5°)
   ============================================================ */
function velocitySkew() {
  const setters = $$('[data-skew]').map((el) => gsap.quickSetter(el, 'skewY', 'deg'));
  let skew = 0;
  gsap.ticker.add(() => {
    const target = gsap.utils.clamp(-CONFIG.skew.max, CONFIG.skew.max, velocity * CONFIG.skew.gain);
    skew += (target - skew) * 0.08;
    if (Math.abs(skew) < 0.01) skew = 0;
    setters.forEach((set) => set(skew));
  });
}

/* ============================================================
   INK CULLING — stop rendering once the shader is fully hidden
   (everything below the scent section has a solid ink ground)
   ============================================================ */
function inkCulling() {
  if (!ink) return;
  ScrollTrigger.create({
    trigger: '#numbers', start: 'top top',
    onEnter: () => (ink.active = false),
    onLeaveBack: () => (ink.active = true),
  });
}

/* ============================================================
   REDUCED MOTION BUILD — native scroll, no pins, fades only,
   a still shader frame (rendered once at init), frozen grain
   ============================================================ */
function buildReduced() {
  maisonNumbers(true);
  // every choreographed element simply fades in, once
  const targets = [
    '.note', '.figure', '.editorial__kicker', '.editorial__headline',
    '.editorial__body p', '.editorial__media', '.card', '.gallery__title',
    '.campaign__caption', '.quote', '.press__kicker', '.footer__kicker',
    '.magnetic', '.footer__colophon',
  ];
  gsap.set('.scent__glow', { opacity: 1 });
  $$(targets.join(',')).forEach((el) => {
    gsap.from(el, {
      autoAlpha: 0, duration: 1.2, ease: 'power1.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
}

/* ============================================================
   CHROME — progress meter, cursor ring, magnetic button
   ============================================================ */
function chrome() {
  /* --- gold scroll progress: hairline fill + readout --- */
  const fill = $('#progress-fill');
  const read = $('#progress-read');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => {
      fill.style.transform = `scaleY(${self.progress})`;
      read.textContent = String(Math.round(self.progress * 100)).padStart(2, '0');
    },
  });
  // the meter bows out over the footer
  gsap.to('#progress', {
    autoAlpha: 0, ease: 'none',
    scrollTrigger: { trigger: '#footer', start: 'top 75%', end: 'top 35%', scrub: true },
  });

  /* --- anchor scrolls ride Lenis, same weight as everything --- */
  $('#magnetic-btn').addEventListener('click', (e) => {
    e.preventDefault();
    if (lenis) lenis.scrollTo(0, { duration: 3 });
    else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  /* --- magnetic footer button (fine pointers only) --- */
  if (finePointer && !reduceMotion) {
    const btn = $('#magnetic-btn');
    const inner = $('.magnetic__inner', btn);
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.35;
      const y = (e.clientY - r.top - r.height / 2) * 0.35;
      gsap.to(btn, { x, y, duration: 1.2, ease: CONFIG.ease });
      gsap.to(inner, { x: x * 0.5, y: y * 0.5, duration: 1.2, ease: CONFIG.ease });
    });
    btn.addEventListener('pointerleave', () => {
      gsap.to([btn, inner], { x: 0, y: 0, duration: 1.6, ease: CONFIG.ease });
    });
  }

  /* --- cursor: a thin ring, gold over anything interactive --- */
  if (finePointer && !reduceMotion) {
    document.documentElement.classList.add('has-cursor');
    const cursor = $('#cursor');
    const cx = gsap.quickTo(cursor, 'x', { duration: 0.55, ease: 'power3.out' });
    const cy = gsap.quickTo(cursor, 'y', { duration: 0.55, ease: 'power3.out' });
    let shown = false;
    window.addEventListener('pointermove', (e) => {
      if (!shown) { gsap.to(cursor, { opacity: 1, duration: 0.6 }); shown = true; }
      cx(e.clientX); cy(e.clientY);
    });
    const HOT = 'a, button, .card, [data-cursor]';
    document.addEventListener('pointerover', (e) => {
      cursor.classList.toggle('is-active', !!e.target.closest(HOT));
    });
    document.addEventListener('pointerout', (e) => {
      if (e.target.closest(HOT)) cursor.classList.remove('is-active');
    });
  }
}
