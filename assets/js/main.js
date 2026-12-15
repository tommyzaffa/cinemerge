/* =========================================================
   CINEMERGE — interazioni
   ========================================================= */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const range = (v, a, b) => clamp((v - a) / (b - a));

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const root = document.documentElement;

  /* ---------------------------------------------------------
     Dati e date
     --------------------------------------------------------- */
  const DATA = window.CINEMERGE || { proiezioni: [] };
  const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
  const pad = (n) => String(n).padStart(2, "0");
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ?oggi=2027-01-19 per provare il sito come se fosse un altro giorno
  const oggiParam = new URLSearchParams(location.search).get("oggi");
  const NOW = oggiParam ? new Date(oggiParam + "T12:00:00") : new Date();

  const films = (DATA.proiezioni || [])
    .map((p) => {
      const [y, m, d] = p.data.split("-").map(Number);
      const [hh, mm] = (p.ora || "20:00").split(":").map(Number);
      return { ...p, start: new Date(y, m - 1, d, hh, mm), y, m, d };
    })
    .sort((a, b) => a.start - b.start);

  // una proiezione resta "prossima" fino a 3 ore dopo l'inizio
  const isOver = (f) => NOW - f.start > 3 * 3600 * 1000;
  const next = films.find((f) => !isOver(f)) || null;

  const dayDiff = (a, b) => {
    const A = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    const B = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((B - A) / 86400000);
  };
  const countdown = (f) => {
    const n = dayDiff(NOW, f.start);
    if (n <= 0) return "Stasera";
    if (n === 1) return "Domani sera";
    if (n < 7) return `Tra ${n} giorni`;
    return `Tra ${n} giorni`;
  };
  const short = (f) => `${pad(f.d)}.${pad(f.m)}`;
  const dow = (f) => GIORNI[f.start.getDay()];
  const durata = (f) => (f.durata ? `${f.durata}′` : "");

  /* ---------------------------------------------------------
     .ics (aggiungi al calendario)
     --------------------------------------------------------- */
  const icsEscape = (s = "") => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const icsStamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  function downloadIcs(f) {
    const end = new Date(f.start.getTime() + ((f.durata || 110) + 60) * 60000);
    const now = new Date();
    const utc = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
    const desc = `${f.titolo} (${f.regia}, ${f.anno}).\nDopo il film: ${f.dopo ? f.dopo.titolo : "aperitivo"}.\nEntrata libera · aperitivo dopo il film.\n${DATA.sito || ""}`;
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CINEMERGE//Programma//IT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VTIMEZONE", "TZID:Europe/Zurich",
      "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
      "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
      "END:VTIMEZONE",
      "BEGIN:VEVENT",
      `UID:${f.data}-${f.titolo.toLowerCase().replace(/[^a-z0-9]+/g, "-")}@cinemerge.mergefestival.ch`,
      `DTSTAMP:${utc}`,
      `DTSTART;TZID=Europe/Zurich:${icsStamp(f.start)}`,
      `DTEND;TZID=Europe/Zurich:${icsStamp(end)}`,
      `SUMMARY:${icsEscape("CINEMERGE · " + f.titolo)}`,
      `LOCATION:${icsEscape(DATA.luogo || "Cine…ma, Gordola")}`,
      `DESCRIPTION:${icsEscape(desc)}`,
      `URL:${DATA.sito || ""}`,
      "END:VEVENT", "END:VCALENDAR"
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cinemerge-${f.data}.ics`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------------------------------------------------------
     Render: prossimo film
     --------------------------------------------------------- */
  const nextEl = $("[data-next]");
  if (nextEl) {
    if (next) {
      const f = next;
      nextEl.innerHTML = `
        <div class="wrap next__grid">
          <header class="next__head" data-reveal>
            <h2 class="label" id="next-title">Prossima proiezione</h2>
            <p class="next__count"><b>${esc(countdown(f))}</b></p>
          </header>
          <figure class="next__poster" data-reveal>
            <div class="next__poster-card" data-tilt>
              <img src="${esc(f.locandina)}" alt="Locandina di ${esc(f.titolo)}" loading="lazy" decoding="async">
            </div>
            <div class="badge" aria-hidden="true">
              <svg viewBox="0 0 120 120">
                <defs><path id="badgeCircle" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0"/></defs>
                <circle class="badge__disc" cx="60" cy="60" r="58"/>
                <text><textPath href="#badgeCircle" textLength="272" lengthAdjust="spacing">Entrata libera • Aperitivo • Ogni lunedì •</textPath></text>
              </svg>
              <span class="badge__dot"></span>
            </div>
          </figure>
          <div class="next__body">
            <div class="next__when" data-reveal style="--d:1">
              <span class="next__day">${pad(f.d)}</span>
              <span class="next__when-meta">
                <span class="next__month">${MESI[f.m - 1]}</span>
                <span class="next__dow">${dow(f)} · ore ${esc(f.ora)}</span>
              </span>
            </div>
            <h3 class="next__title" data-reveal style="--d:2">${esc(f.titolo)}</h3>
            <p class="next__meta" data-reveal style="--d:3">
              <span>${esc(f.regia)}</span><span>${esc(f.paese || "")} ${f.anno}</span>${f.durata ? `<span>${durata(f)}</span>` : ""}
            </p>
            ${f.sinossi ? `<p class="next__syn" data-reveal style="--d:3">${esc(f.sinossi)}</p>` : ""}
            ${f.dopo ? `
            <div class="after" data-reveal style="--d:4">
              <div class="after__tag"><span class="label">Dopo il film</span><span class="label">${esc(f.dopo.tipo || "")}</span></div>
              <p class="after__title">${esc(f.dopo.titolo)}</p>
              ${f.dopo.testo ? `<p class="after__text">${esc(f.dopo.testo)}</p>` : ""}
            </div>` : ""}
            <div class="next__actions" data-reveal style="--d:5">
              <button class="btn btn--viola" type="button" data-ics="${esc(f.data)}">Aggiungi al calendario</button>
              <a class="btn btn--line" href="#dove">Come arrivare</a>
            </div>
            <ul class="next__facts" data-reveal style="--d:6">
              <li>Entrata libera</li><li>Aperitivo dopo il film</li><li>Cine…ma, Gordola</li>
            </ul>
          </div>
        </div>`;
    } else {
      nextEl.innerHTML = `
        <div class="wrap">
          <div class="next__empty" data-reveal>
            <h2 class="label" id="next-title">Prossima proiezione</h2>
            <p class="next__title">Il nuovo programma arriva presto.</p>
            <p>Nel frattempo scrivici a <a href="mailto:cinemerge@mergefestival.ch">cinemerge@mergefestival.ch</a>.</p>
          </div>
        </div>`;
    }
  }

  // link "prossimo film" in nav e hero
  if (next) {
    const nn = $("[data-nav-next]");
    if (nn) nn.textContent = `${dow(next).slice(0, 3)} ${short(next)} · ${next.titolo}`;
    const hn = $("[data-hero-next]");
    if (hn) hn.innerHTML = `Prossimo · ${dow(next)} ${short(next)}<b>${esc(next.titolo)}</b>`;
  }

  /* ---------------------------------------------------------
     Render: programma del mese
     --------------------------------------------------------- */
  const progEl = $("[data-prog]");
  if (progEl && films.length) {
    const ref = next || films[films.length - 1];
    const month = films.filter((f) => f.y === ref.y && f.m === ref.m);
    progEl.innerHTML = `
      <div class="wrap">
        <header class="prog__head">
          <p class="label" data-reveal>Programma del mese</p>
          <h2 class="prog__month" id="prog-title" data-reveal>${MESI[ref.m - 1]}<small>${ref.y}</small></h2>
          <p class="prog__note" data-reveal>Ogni lunedì un film e una serata diversa. Entrata libera, aperitivo sempre.</p>
        </header>
        <ol class="prog__list">
          ${month.map((f, i) => {
            const past = isOver(f);
            const isNext = next && f === next;
            const id = `film-${f.data}`;
            return `
            <li class="row${past ? " is-past" : ""}${isNext ? " is-next" : ""}" data-reveal style="--d:${i}" data-poster="${esc(f.locandina)}">
              <button class="row__btn" type="button" aria-expanded="false" aria-controls="${id}" ${past ? "disabled" : ""}>
                <span class="row__date"><span class="row__num">${pad(f.d)}</span><span class="row__dm"><span class="row__mon">${MESI[f.m - 1].slice(0, 3)}</span><span class="row__dow">${dow(f).slice(0, 3)} · ${esc(f.ora)}</span></span></span>
                <span class="row__film"><span class="row__title">${esc(f.titolo)}</span><span class="row__meta">${esc(f.regia)} · ${f.anno}${f.durata ? " · " + durata(f) : ""}</span></span>
                <span class="row__after">${f.dopo ? `<span class="label">Dopo il film</span>${esc(f.dopo.titolo)}` : `<span class="label">Dopo il film</span>Aperitivo`}</span>
                <span class="row__plus" aria-hidden="true"></span>
              </button>
              ${isNext ? `<span class="row__tag">Prossimo</span>` : past ? `<span class="row__tag">Proiettato</span>` : ""}
              <div class="row__panel" id="${id}" role="region" aria-label="${esc(f.titolo)}: dettagli">
                <div class="row__panel-in">
                  <div class="row__panel-grid">
                    <img class="row__panel-poster" src="${esc(f.locandina)}" alt="" loading="lazy" decoding="async">
                    <p class="row__panel-syn">${esc(f.sinossi || "")}</p>
                    <div class="row__panel-after">
                      ${f.dopo && f.dopo.testo ? `<p>${esc(f.dopo.testo)}</p>` : ""}
                      <button class="btn btn--viola" type="button" data-ics="${esc(f.data)}">Aggiungi al calendario</button>
                    </div>
                  </div>
                </div>
              </div>
            </li>`;
          }).join("")}
        </ol>
        <p class="prog__foot" data-reveal>Il programma può cambiare: in caso di dubbi scrivici a <a href="mailto:cinemerge@mergefestival.ch">cinemerge@mergefestival.ch</a>.</p>
      </div>`;

    // apri / chiudi dettagli
    $$(".row__btn", progEl).forEach((btn) => {
      btn.addEventListener("click", () => {
        const row = btn.closest(".row");
        const open = !row.classList.contains("is-open");
        row.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", String(open));
      });
    });
  }

  // pulsanti calendario
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ics]");
    if (!b) return;
    const f = films.find((x) => x.data === b.dataset.ics);
    if (f) downloadIcs(f);
  });

  /* ---------------------------------------------------------
     Testo di presentazione: parole che salgono
     --------------------------------------------------------- */
  const statement = $("[data-split]");
  if (statement) {
    const HL = "più piccolo";
    const text = statement.textContent.trim().replace(/\s+/g, " ");
    const parts = [];
    text.split(HL).forEach((chunk, ci, arr) => {
      chunk.split(" ").filter(Boolean).forEach((w) => parts.push({ w, hl: false }));
      if (ci < arr.length - 1) parts.push({ w: HL, hl: true });
    });
    statement.innerHTML = parts
      .map((p, i) => `<span class="w${p.hl ? " hl" : ""}" style="--i:${i}"><span>${esc(p.w)}</span></span>`)
      .join(" ");
  }

  /* ---------------------------------------------------------
     Nastro di esempi: copie sufficienti per un loop continuo
     --------------------------------------------------------- */
  const ticker = $("[data-ticker]");
  function tickerLayout() {
    if (!ticker) return;
    const first = $(".ticker__list", ticker);
    $$(".ticker__list", ticker).slice(1).forEach((n) => n.remove());
    const w = first.getBoundingClientRect().width;
    const copies = Math.max(1, Math.ceil((window.innerWidth * 1.5) / w));
    for (let i = 0; i < copies; i++) {
      const c = first.cloneNode(true);
      c.setAttribute("aria-hidden", "true");
      ticker.appendChild(c);
    }
    ticker.style.setProperty("--shift", w + "px");
    ticker.style.animationDuration = Math.round(w / 55) + "s";
  }

  /* ---------------------------------------------------------
     Comparse allo scroll
     --------------------------------------------------------- */
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        }
      });
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.01 }
  );
  $$("[data-reveal], [data-split], [data-foot-logo]").forEach((el) => io.observe(el));

  /* ---------------------------------------------------------
     NAV
     --------------------------------------------------------- */
  const nav = $("[data-nav]");
  const menu = $("[data-menu]");
  const toggle = $("[data-menu-toggle]");

  function setMenu(open) {
    if (!menu || !toggle) return;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.querySelector(".nav__toggle-label").textContent = open ? "Chiudi" : "Menu";
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add("is-open"));
      nav.classList.add("menu-open");
      document.body.style.overflow = "hidden";
    } else {
      menu.classList.remove("is-open");
      nav.classList.remove("menu-open");
      document.body.style.overflow = "";
      setTimeout(() => { if (!menu.classList.contains("is-open")) menu.hidden = true; }, 700);
    }
  }
  toggle && toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
  menu && $$("a", menu).forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

  // voce attiva
  const navLinks = $$(".nav__links a");
  const sections = navLinks.map((a) => $(a.getAttribute("href"))).filter(Boolean);
  const secIO = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        navLinks.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + en.target.id)));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  sections.forEach((s) => secIO.observe(s));

  /* ---------------------------------------------------------
     HERO
     Il "film" parte a schermo intero e, scorrendo, finisce proiettato
     sullo schermo vero della sala. Lo schermo è mappato con una
     prospettiva (matrix3d) sui 4 angoli misurati nella foto.

     Dove il browser lo permette (Chrome/Android, Safari 26+, Firefox 159+)
     l'animazione è una "scroll-driven animation" CSS: i fotogrammi chiave
     vengono calcolati qui una volta sola e poi il browser la lega allo
     scorrimento sul thread grafico, senza JavaScript ad ogni frame.
     Altrove la stessa animazione è applicata da JS (requestAnimationFrame).
     --------------------------------------------------------- */
  const hero = $("[data-hero]");
  const H = hero && {
    sticky: $("[data-hero-sticky]"),
    photo: $("[data-hero-photo]"),
    beam: $("[data-hero-beam]"),
    glow: $("[data-hero-glow]"),
    dust: $("[data-hero-dust]"),
    shade: $("[data-hero-shade]"),
    screen: $("[data-hero-screen]"),
    clip: $("[data-hero-clip]"),
    inner: $("[data-hero-inner]"),
    fx: $("[data-hero-fx]"),
    spotWrap: $("[data-hero-spotwrap]"),
    spot: $("[data-spot]"),
    spotImg: $("[data-spot-img]"),
    tag: $("[data-hero-tag]"),
    hud: $("[data-hero-hud]"),
    caption: $("[data-hero-caption]"),
    logo: $(".film__logo"),
    claimWords: [],
    facts: $$(".hero__facts li")
  };

  // animazioni legate allo scorrimento gestite dal browser? (?nosda per provare la versione JS)
  // Safari/WebKit (e ogni browser su iPhone) per ora usa la versione JS.
  const UA = navigator.userAgent;
  const WEBKIT = /iP(hone|ad|od)/.test(UA) || (/AppleWebKit/.test(UA) && !/Chrome\/|Chromium|Edg\//.test(UA)) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const SDA = !!hero && !reduceMotion && !WEBKIT && !/[?&]nosda\b/.test(location.search) && !!(window.CSS && CSS.supports &&
    CSS.supports("animation-timeline: --a") &&
    CSS.supports("view-timeline: --a block") &&
    CSS.supports("animation-range: contain 0% contain 82%") &&
    CSS.supports("animation-duration: auto") &&
    CSS.supports("view-timeline-inset: 0px"));
  if (SDA) root.classList.add("sda");

  // angoli dell'immagine proiettata nella foto (frazioni della foto 4:3): tl, tr, br, bl
  const QUAD = [[0.2911, 0.3195], [0.5781, 0.3341], [0.5781, 0.5412], [0.2914, 0.5426]];
  // rettangolo "medio" dello stesso schermo, usato quando lo schermo riempie la vista
  const RECT = { x: 0.29125, y: 0.3268, w: 0.5781 - 0.29125, h: 0.5419 - 0.3268 };
  // rettangolo inscritto: ritaglia grana e luce senza uscire dal telo
  const INSET = { x: 0.2914, y: 0.3341, w: 0.5781 - 0.2914, h: 0.5412 - 0.3341 };
  const PHOTO_RATIO = 4 / 3;
  const SPOT_RATIO = 1800 / 1350;
  const GRAIN = 220;
  const L = { ok: false, p: -1 };

  const n3 = (v) => Math.round(v * 1000) / 1000;
  const n5 = (v) => Math.round(v * 1e5) / 1e5;
  const n7 = (v) => +v.toPrecision(7);

  // parole del claim
  if (hero) {
    const claim = $(".hero__claim", hero);
    claim.innerHTML = claim.innerHTML.replace(/(<span>.*?<\/span>)|([^\s<>]+)/g, (m, span, word) =>
      span ? span.replace(/<span>(.*?)<\/span>/, (_, t) => `<span>${t.split(" ").map((w) => `<i class="w">${w}</i>`).join(" ")}</span>`) : `<i class="w">${word}</i>`
    );
    H.claimWords = $$(".w", claim);
    H.claimWords.forEach((el, i) => { el.dataset.w = i; el.dataset.sd = ""; });
    H.facts.forEach((el, i) => { el.dataset.f = i; el.dataset.sd = ""; });
  }

  function heroLayout() {
    if (!hero) return;
    const vw = H.sticky.clientWidth;
    const vh = H.sticky.clientHeight;
    // foto un po' più grande del "cover" per poter centrare lo schermo
    const iw = Math.max(vw * 1.16, vh * PHOTO_RATIO);
    const ih = iw / PHOTO_RATIO;
    const scx = (RECT.x + RECT.w / 2) * iw;
    const scy = (RECT.y + RECT.h / 2) * ih;
    const targetY = vh * (vw < 700 ? 0.4 : 0.42);
    const ox = clamp(vw / 2 - scx, vw - iw, 0);
    const oy = clamp(targetY - scy, vh - ih, 0);

    const R = { x: ox + RECT.x * iw, y: oy + RECT.y * ih, w: RECT.w * iw, h: RECT.h * ih };
    const O = { x: R.x + R.w / 2, y: R.y + R.h / 2 };
    const Q = QUAD.map(([x, y]) => [ox + x * iw, oy + y * ih]);
    const RQ = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]];
    const I = { x: ox + INSET.x * iw, y: oy + INSET.y * ih, w: INSET.w * iw, h: INSET.h * ih };
    // scala iniziale: anche il rettangolo inscritto copre tutta la vista
    const S0 = Math.max(
      Math.max(O.x - I.x, I.x + I.w - O.x) > 0 ? Math.max(O.x / (O.x - I.x), (vw - O.x) / (I.x + I.w - O.x)) : 1,
      Math.max(O.y / (O.y - I.y), (vh - O.y) / (I.y + I.h - O.y))
    ) * 1.03;

    const px = (el, w, h) => { el.style.width = w + "px"; el.style.height = h + "px"; };
    px(H.photo, iw, ih);
    px(H.beam, iw, ih);
    px(H.dust, iw, ih);
    const gw = R.w * 2.4, gh = R.h * 3.1;
    px(H.glow, gw, gh);
    px(H.screen, R.w, R.h);
    px(H.fx, R.w, R.h);
    px(H.clip, I.w, I.h);
    px(H.inner, vw, vh);

    // grana e luce del cursore vivono "dentro il film": misure nello spazio
    // del ritaglio, che a inizio scorrimento è ingrandito di S0
    const D = Math.round(Math.max(200, Math.min(vw, vh) * (finePointer ? 0.62 : 0.7)));
    const sc = Math.max(vw / SPOT_RATIO, vh);
    const sw = sc * SPOT_RATIO, sh = sc;
    // dalla vista (a scorrimento zero) alle coordinate del ritaglio
    const toClipX = (v) => O.x + (v - O.x) / S0 - I.x;
    const toClipY = (v) => O.y + (v - O.y) / S0 - I.y;
    px(H.spot, D / S0, D / S0);
    px(H.spotImg, sw / S0, sh / S0);
    H.clip.style.setProperty("--grain", n3(GRAIN / S0) + "px");

    Object.assign(L, {
      ok: true, vw, vh, iw, ih, ox, oy, R, O, I, Q, RQ, S0, D,
      Dl: D / S0,
      imgX: toClipX((vw - sw) / 2), imgY: toClipY((vh - sh) / 2),
      toClipX, toClipY,
      gx: O.x - gw / 2, gy: O.y - gh / 2,
      logoW: H.logo.offsetWidth || vw * 0.9,
      logoH: H.logo.offsetHeight || vw * 0.1,
      top: hero.offsetTop,
      dist: Math.max(1, hero.offsetHeight - vh)
    });

    // polvere: canvas a risoluzione ridotta (è comunque sfocata)
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    L.dustScale = finePointer ? dpr * 0.5 : 0.6;
    H.dust.width = Math.round(iw * L.dustScale);
    H.dust.height = Math.round(ih * L.dustScale);
    // su telefono la polvere è un fotogramma fisso: niente ridisegno continuo
    if (!finePointer) drawDust(0, true);

    heroCSS();
  }

  // omografia: rettangolo w×h -> quadrilatero (tl, tr, br, bl)
  function quadCoef(q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1;
    const tiny = (v) => (Math.abs(v) < 1e-9 ? 0 : v); // resta 2D quando non c'è prospettiva
    const g = den ? tiny((dx3 * dy2 - dx2 * dy3) / den) : 0;
    const k = den ? tiny((dx1 * dy3 - dx3 * dy1) / den) : 0;
    return { g, k, x0, y0, a: x1 - x0 + g * x1, b: x3 - x0 + k * x3, d: y1 - y0 + g * y1, e: y3 - y0 + k * y3 };
  }
  // come matrix3d CSS (per il telo e la luce)
  function quadMatrix(w, h, q) {
    const { a, b, d, e, g, k, x0, y0 } = quadCoef(q);
    return `matrix3d(${n7(a / w)},${n7(d / w)},0,${n7(g / w)},${n7(b / h)},${n7(e / h)},0,${n7(k / h)},0,0,1,0,${n7(x0)},${n7(y0)},0,1)`;
  }
  // la stessa omografia resa piana (affine) sull'area del logo, ai minimi quadrati.
  // Su un livello con prospettiva il browser lascia righe sottili tra i
  // "tasselli" in cui lo disegna; così il logo resta pulito e segue
  // comunque l'inclinazione dello schermo (scarto di 1-2 px ai bordi).
  function quadAffine(w, h, q, u, v, bw, bh) {
    const { a, b, d, e, g, k, x0, y0 } = quadCoef(q);
    const Hq = (uu, vv) => {
      const U = uu / w, V = vv / h, W = g * U + k * V + 1;
      return [(a * U + b * V + x0) / W, (d * U + e * V + y0) / W];
    };
    // griglia simmetrica attorno a (u, v): le medie cadono in (u, v)
    const pts = [];
    for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) {
      const uu = u + (bw / 6) * i, vv = v + (bh / 2) * j;
      pts.push([uu - u, vv - v, Hq(uu, vv)]);
    }
    const m = (f) => pts.reduce((acc, p) => acc + f(p), 0) / pts.length;
    const mx = m((p) => p[2][0]), my = m((p) => p[2][1]);
    const Suu = m((p) => p[0] * p[0]), Svv = m((p) => p[1] * p[1]) || 1;
    const xu = m((p) => p[0] * (p[2][0] - mx)) / Suu, xv = m((p) => p[1] * (p[2][0] - mx)) / Svv;
    const yu = m((p) => p[0] * (p[2][1] - my)) / Suu, yv = m((p) => p[1] * (p[2][1] - my)) / Svv;
    return `matrix(${n7(xu)},${n7(yu)},${n7(xv)},${n7(yv)},${n7(mx - xu * u - xv * v)},${n7(my - yu * u - yv * v)})`;
  }

  // avanzamento p (0..1) -> zoom: z va da 0 (film a schermo intero) a 1 (sala)
  const heroZ = (p) => easeInOut(range(p, 0.02, 0.78));
  // l'inverso, per campionare l'animazione a passi di zoom regolari
  const heroPofZ = (z) => 0.02 + 0.76 * (z < 0.5 ? Math.cbrt(z / 4) : 1 - Math.cbrt(2 * (1 - z)) / 2);

  // tutte le trasformazioni dell'hero per un dato avanzamento
  function heroT(p) {
    const z = heroZ(p);
    const s = Math.pow(L.S0, 1 - z); // zoom "geometrico": fluido a ogni scala
    const { O, R, I, vw, vh } = L;
    const room = (bx, by) => `translate3d(${n3(O.x + (bx - O.x) * s)}px,${n3(O.y + (by - O.y) * s)}px,0) scale(${n5(s)})`;
    // lo schermo: da rettangolo a quadrilatero reale, poi ingrandito attorno a O come la sala
    const q = L.RQ.map(([rx, ry], i) => [lerp(rx, L.Q[i][0], z), lerp(ry, L.Q[i][1], z)]);
    const S = `translate3d(${n3(O.x * (1 - s))}px,${n3(O.y * (1 - s))}px,0) scale(${n5(s)})`;
    // contenuto del film: dal centro della vista al centro dello schermo
    const Vx = lerp(vw / 2, O.x, z), Vy = lerp(vh / 2, O.y, z);
    const cx = (Vx - O.x) / s + O.x - R.x;
    const cy = (Vy - O.y) / s + O.y - R.y;
    const P = Math.min(1, (R.w * s * 0.84) / L.logoW); // scala percepita del logo
    const k = P / s;
    return {
      z, s,
      room: room(L.ox, L.oy),
      glow: room(L.gx, L.gy),
      clip: room(I.x, I.y),
      screen: `${S} ${quadMatrix(R.w, R.h, q)}`,
      inner: `${S} ${quadAffine(R.w, R.h, q, cx, cy, L.logoW * k, L.logoH * k)} translate3d(${n3(cx - (vw / 2) * k)}px,${n3(cy - (vh / 2) * k)}px,0) scale(${n5(k)})`
    };
  }
  const heroO = {
    fade: (p) => 1 - range(p, 0, 0.16),
    spot: (p) => 0.85 * (1 - range(p, 0.06, 0.4)),
    fx: (p) => 0.35 + 0.65 * range(heroZ(p), 0, 0.75),
    beam: (p) => range(p, 0.5, 0.88),
    glow: (p) => range(p, 0.3, 0.82),
    shade: (p) => range(p, 0.35, 0.85),
    word: (p, i) => easeOut(range(range(p, 0.72, 1), i * 0.08, i * 0.08 + 0.45)),
    fact: (p, i) => easeOut(range(range(p, 0.72, 1), 0.35 + i * 0.12, 0.75 + i * 0.12))
  };
  const heroProgress = () => (reduceMotion ? 1 : clamp((window.scrollY - L.top) / (L.dist * 0.82)));

  // fotogrammi chiave calcolati sulla misura attuale dello schermo
  let heroStyle = null;
  function heroCSS() {
    let css = "";
    const pct = (p) => `${n3(p * 100)}%`;
    const kf = (name, pts, fn) => {
      const list = [...new Set(pts.map((p) => n5(clamp(p))))].sort((a, b) => a - b);
      css += `@keyframes ${name}{${list.map((p) => `${pct(p)}{${fn(p)}}`).join("")}}`;
    };
    const lin = (...pts) => [0, ...pts, 1];
    const span = (a, b, n = 10) => [0, ...Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), 1];

    if (SDA) {
      // campioni a passi di zoom regolari: tra uno e l'altro il browser interpola
      // (più qualche campione a passi regolari di scorrimento, per le code dell'easing)
      const PZ = [0, ...Array.from({ length: 41 }, (_, i) => heroPofZ(i / 40)), ...Array.from({ length: 20 }, (_, i) => 0.02 + (0.76 * (i + 0.5)) / 20), 1];
      const T = new Map(PZ.map((p) => [n5(clamp(p)), heroT(p)]));
      const t = (p) => T.get(p) || heroT(p);
      kf("h-room", PZ, (p) => `transform:${t(p).room}`);
      kf("h-glow", PZ, (p) => `transform:${t(p).glow}`);
      kf("h-clip", PZ, (p) => `transform:${t(p).clip}`);
      kf("h-screen", PZ, (p) => `transform:${t(p).screen}`);
      kf("h-inner", PZ, (p) => `transform:${t(p).inner}`);
      kf("h-fx", PZ, (p) => `opacity:${n3(heroO.fx(p))}`);
      kf("h-fade", lin(0.16), (p) => `opacity:${n3(heroO.fade(p))}`);
      kf("h-spot", lin(0.06, 0.4), (p) => `opacity:${n3(heroO.spot(p))}`);
      kf("h-beam", lin(0.5, 0.88), (p) => `opacity:${n3(heroO.beam(p))}`);
      kf("h-glow-o", lin(0.3, 0.82), (p) => `opacity:${n3(heroO.glow(p))}`);
      kf("h-shade", lin(0.35, 0.85), (p) => `opacity:${n3(heroO.shade(p))}`);
      const cp = (c) => 0.72 + 0.28 * c;
      H.claimWords.forEach((_, i) =>
        kf(`h-w${i}`, span(cp(i * 0.08), cp(i * 0.08 + 0.45)), (p) => {
          const o = heroO.word(p, i);
          return `opacity:${n3(o)};transform:translate3d(0,${n3((1 - o) * 0.5)}em,0)`;
        })
      );
      H.facts.forEach((_, i) => kf(`h-f${i}`, span(cp(0.35 + i * 0.12), cp(0.75 + i * 0.12), 6), (p) => `opacity:${n3(heroO.fact(p, i))}`));

      const on = (sel, names) => `.sda ${sel}{animation-name:${names}}`;
      css +=
        // inset 0: altrimenti lo scroll-padding della pagina sposta l'inizio
        ".sda .hero{view-timeline:--hero block;view-timeline-inset:0px}" +
        ".sda .hero [data-sd]{animation-duration:auto;animation-timing-function:linear;animation-fill-mode:both;" +
        "animation-timeline:--hero;animation-range:contain 0% contain 82%}" +
        on("[data-hero-photo]", "h-room") +
        on("[data-hero-beam],.sda [data-hero-dust]", "h-room,h-beam") +
        on("[data-hero-glow]", "h-glow,h-glow-o") +
        on("[data-hero-shade]", "h-shade") +
        on("[data-hero-screen]", "h-screen") +
        on("[data-hero-fx]", "h-screen,h-fx") +
        on("[data-hero-inner]", "h-inner") +
        on("[data-hero-clip]", "h-clip") +
        on("[data-hero-tag],.sda [data-hero-hud]", "h-fade") +
        on("[data-hero-spotwrap]", "h-spot") +
        H.claimWords.map((_, i) => on(`[data-w="${i}"]`, `h-w${i}`)).join("") +
        H.facts.map((_, i) => on(`[data-f="${i}"]`, `h-f${i}`)).join("");
    }

    // su telefono la luce vaga da sola: animazione CSS (va sul thread grafico).
    // x con la proprietà translate, y con transform: due ritmi diversi.
    if (!finePointer) {
      const X = [0.2, 0.8].map((m) => L.toClipX(m * L.vw - L.D / 2));
      const Y = [0.3, 0.66].map((m) => L.toClipY(m * L.vh - L.D / 2));
      css +=
        `@keyframes h-sx{from{translate:${n3(X[0])}px 0}to{translate:${n3(X[1])}px 0}}` +
        `@keyframes h-sy{from{transform:translate3d(0,${n3(Y[0])}px,0)}to{transform:translate3d(0,${n3(Y[1])}px,0)}}` +
        `@keyframes h-six{from{translate:${n3(L.imgX - X[0])}px 0}to{translate:${n3(L.imgX - X[1])}px 0}}` +
        `@keyframes h-siy{from{transform:translate3d(0,${n3(L.imgY - Y[0])}px,0)}to{transform:translate3d(0,${n3(L.imgY - Y[1])}px,0)}}` +
        ".spot{animation:h-sx 9.5s ease-in-out -4.75s infinite alternate,h-sy 6.3s ease-in-out -1.6s infinite alternate}" +
        ".spot__img{animation:h-six 9.5s ease-in-out -4.75s infinite alternate,h-siy 6.3s ease-in-out -1.6s infinite alternate}" +
        ".is-paused .spot,.is-paused .spot__img{animation-play-state:paused}";
    }

    if (!heroStyle) {
      heroStyle = document.createElement("style");
      heroStyle.id = "hero-anim";
      document.head.appendChild(heroStyle);
    }
    heroStyle.textContent = css;
  }

  // versione JS (browser senza scroll-driven animations)
  function heroUpdate(force) {
    if (!hero || !L.ok) return;
    const p = heroProgress();
    if (!force && Math.abs(p - L.p) < 0.00002) return;
    L.p = p;
    L.spotOn = heroO.spot(p);
    L.beamOn = heroO.beam(p);
    if (SDA && !force) {
      // ci pensa il browser: qui serve solo la scala, per la luce del cursore
      L.s = Math.pow(L.S0, 1 - heroZ(p));
      return;
    }
    const T = heroT(p);
    L.s = T.s;

    H.photo.style.transform = T.room;
    H.beam.style.transform = T.room;
    H.dust.style.transform = T.room;
    H.glow.style.transform = T.glow;
    H.screen.style.transform = T.screen;
    H.fx.style.transform = T.screen;
    H.inner.style.transform = T.inner;
    H.clip.style.transform = T.clip;

    const fade = heroO.fade(p);
    H.tag.style.opacity = fade;
    H.hud.style.opacity = fade;
    H.spotWrap.style.opacity = L.spotOn;
    H.fx.style.opacity = heroO.fx(p);
    H.beam.style.opacity = L.beamOn;
    H.dust.style.opacity = L.beamOn;
    H.glow.style.opacity = heroO.glow(p);
    H.shade.style.opacity = heroO.shade(p);
    H.claimWords.forEach((el, i) => {
      const o = heroO.word(p, i);
      el.style.opacity = o;
      el.style.transform = `translate3d(0,${(1 - o) * 0.5}em,0)`;
    });
    H.facts.forEach((el, i) => (el.style.opacity = heroO.fact(p, i)));
  }

  // livelli spenti quando sono invisibili (meno lavoro per la scheda grafica)
  // e logo nella nav: cambia solo quando si supera una soglia
  const heroVis = new Map();
  function heroFlags() {
    if (!hero || !L.ok) return;
    const p = heroProgress();
    const vis = (el, on) => {
      if (!el || heroVis.get(el) === on) return;
      heroVis.set(el, on);
      el.style.visibility = on ? "" : "hidden";
    };
    vis(H.tag, p < 0.17);
    vis(H.hud, p < 0.17);
    vis(H.spotWrap, p < 0.41);
    vis(H.beam, p > 0.49);
    vis(H.dust, p > 0.49);
    vis(H.glow, p > 0.29);
    vis(H.shade, p > 0.34);
    vis(H.caption, p > 0.71);
    nav.classList.toggle("show-logo", p > 0.5);
  }

  // luce che segue il cursore (su computer; su telefono è un'animazione CSS)
  const mouse = { x: 0.5, y: 0.45, tx: 0.5, ty: 0.45, auto: true };
  if (hero && finePointer) {
    H.sticky.addEventListener("pointermove", (e) => {
      mouse.tx = e.clientX / L.vw;
      mouse.ty = e.clientY / L.vh;
      mouse.auto = false;
    });
    H.sticky.addEventListener("pointerleave", () => (mouse.auto = true));
  }
  function spotUpdate(t) {
    if (mouse.auto) {
      mouse.tx = 0.5 + Math.sin(t * 0.00031) * 0.3;
      mouse.ty = 0.48 + Math.sin(t * 0.00047 + 1.3) * 0.2;
    }
    mouse.x = lerp(mouse.x, mouse.tx, 0.08);
    mouse.y = lerp(mouse.y, mouse.ty, 0.08);
    // dal punto nella vista alle coordinate del ritaglio (ingrandito di s attorno a O)
    const { O, I, s = L.S0 } = L;
    const x = (mouse.x * L.vw - O.x) / s + O.x - I.x - L.Dl / 2;
    const y = (mouse.y * L.vh - O.y) / s + O.y - I.y - L.Dl / 2;
    H.spot.style.transform = `translate3d(${x}px,${y}px,0)`;
    H.spotImg.style.transform = `translate3d(${L.imgX - x}px,${L.imgY - y}px,0)`;
  }

  // polvere nel fascio del proiettore
  const dust = [];
  const BEAM = [[0.606, 0.15], [0.62, 0.153], [0.5781, 0.5412], [0.2914, 0.5426], [0.2911, 0.3195]]; // frazioni foto
  function inBeam(px, py) {
    let inside = false;
    for (let i = 0, j = BEAM.length - 1; i < BEAM.length; j = i++) {
      const [xi, yi] = BEAM[i], [xj, yj] = BEAM[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  for (let i = 0, n = finePointer ? 64 : 30; i < n; i++) {
    dust.push({ x: 0.3 + Math.random() * 0.32, y: 0.15 + Math.random() * 0.38, r: 0.5 + Math.random() * 1.3, vx: (Math.random() - 0.5) * 0.00012, vy: -0.00004 - Math.random() * 0.00012, ph: Math.random() * 6.28 });
  }
  const dctx = hero ? H.dust.getContext("2d") : null;
  let dustDirty = false;
  function drawDust(t, still) {
    if (!dctx) return;
    const W = H.dust.width, Hh = H.dust.height;
    if (!still && !L.beamOn) {
      if (dustDirty) { dctx.clearRect(0, 0, W, Hh); dustDirty = false; }
      return;
    }
    dctx.clearRect(0, 0, W, Hh);
    dctx.fillStyle = "#fff4d2";
    for (const d of dust) {
      if (!still) {
        d.x += d.vx; d.y += d.vy;
        if (d.y < 0.14 || d.x < 0.28 || d.x > 0.64) { d.x = 0.3 + Math.random() * 0.3; d.y = 0.53; }
      }
      if (!inBeam(d.x, d.y)) continue;
      dctx.globalAlpha = (0.3 + 0.7 * Math.abs(Math.sin(t * 0.0012 + d.ph))) * 0.75;
      dctx.beginPath();
      dctx.arc(d.x * W, d.y * Hh, d.r * L.dustScale * (finePointer ? 1.5 : 1.1), 0, Math.PI * 2);
      dctx.fill();
    }
    dctx.globalAlpha = 1;
    dustDirty = true;
  }

  // il ciclo dell'hero gira solo quando l'hero è visibile, e su telefono
  // (con le animazioni CSS legate allo scorrimento) non serve proprio
  let heroVisible = false;
  let heroRaf = 0;
  const heroNeedsLoop = !SDA || finePointer;
  function heroFrame(t) {
    heroRaf = 0;
    if (!heroVisible || !L.ok) return;
    heroUpdate();
    if (finePointer) {
      if (L.spotOn > 0.001) spotUpdate(t);
      drawDust(t);
    }
    heroRaf = requestAnimationFrame(heroFrame);
  }
  const heroLoop = () => { if (heroNeedsLoop && !heroRaf && heroVisible) heroRaf = requestAnimationFrame(heroFrame); };
  if (hero) {
    new IntersectionObserver(([en]) => {
      heroVisible = en.isIntersecting;
      hero.classList.toggle("is-paused", !heroVisible);
      heroLoop();
    }).observe(hero);
  }

  /* ---------------------------------------------------------
     Galleria "Lo spazio": scorrimento orizzontale nativo
     (trackpad, swipe, frecce, trascinamento col mouse);
     la rotella verticale continua a scorrere la pagina.
     --------------------------------------------------------- */
  const strip = $("[data-space-strip]");
  const spaceBar = $("[data-space-bar]");
  const prevBtn = $("[data-space-prev]");
  const nextBtn = $("[data-space-next]");
  if (strip) {
    const shots = $$(".shot", strip);
    const maxS = () => Math.max(0, strip.scrollWidth - strip.clientWidth);
    const points = () => {
      const pad0 = parseFloat(getComputedStyle(strip).paddingLeft) || 0;
      return shots.map((s) => clamp(s.offsetLeft - pad0, 0, maxS()));
    };
    let ticking = false;
    const sync = () => {
      ticking = false;
      const m = maxS();
      const x = strip.scrollLeft;
      if (spaceBar) spaceBar.style.transform = `scaleX(${m ? clamp(x / m) : 1})`;
      if (prevBtn) prevBtn.disabled = x < 4;
      if (nextBtn) nextBtn.disabled = x > m - 4;
    };
    strip.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(sync); } }, { passive: true });
    window.addEventListener("load", sync);
    sync();

    const go = (dir) => {
      const pts = points();
      const x = strip.scrollLeft;
      let target = dir > 0 ? pts.find((v) => v > x + 8) : [...pts].reverse().find((v) => v < x - 8);
      if (target === undefined) target = dir > 0 ? maxS() : 0;
      strip.scrollTo({ left: target, behavior: reduceMotion ? "auto" : "smooth" });
    };
    prevBtn && prevBtn.addEventListener("click", () => go(-1));
    nextBtn && nextBtn.addEventListener("click", () => go(1));

    // trascinamento col mouse (su touch e trackpad lo scroll è già nativo)
    let drag = null;
    let dragTimer;
    strip.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      drag = { x0: e.clientX, sl: strip.scrollLeft, moved: false, lx: e.clientX, lt: performance.now(), v: 0 };
    });
    window.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x0;
      if (!drag.moved) {
        if (Math.abs(dx) < 6) return;
        drag.moved = true;
        clearTimeout(dragTimer);
        strip.classList.add("is-dragging");
      }
      const now = performance.now();
      drag.v = lerp(drag.v, (e.clientX - drag.lx) / Math.max(1, now - drag.lt), 0.5);
      drag.lx = e.clientX;
      drag.lt = now;
      strip.scrollLeft = drag.sl - dx;
    });
    const endDrag = () => {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (!d.moved) return;
      const pts = points();
      const want = strip.scrollLeft - d.v * 260; // un po' di inerzia
      const target = pts.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), pts[0]);
      strip.scrollTo({ left: target, behavior: "smooth" });
      dragTimer = setTimeout(() => strip.classList.remove("is-dragging"), 700);
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  }

  /* ---------------------------------------------------------
     Anteprima locandina che segue il cursore (programma)
     --------------------------------------------------------- */
  const preview = $("[data-prog-preview]");
  const P = { x: 0, y: 0, tx: 0, ty: 0, on: false, rot: 0, raf: 0 };
  function previewFrame() {
    P.raf = 0;
    const dx = P.tx - P.x;
    P.x = lerp(P.x, P.tx, 0.16);
    P.y = lerp(P.y, P.ty, 0.16);
    P.rot = lerp(P.rot, clamp(dx * 0.08, -12, 12), 0.12);
    preview.style.transform = `translate3d(${P.x}px, ${P.y}px, 0) translate(-50%, -50%) rotate(${P.rot}deg) scale(${P.on ? 1 : 0.6})`;
    if (Math.abs(P.tx - P.x) + Math.abs(P.ty - P.y) + Math.abs(P.rot) > 0.3) P.raf = requestAnimationFrame(previewFrame);
  }
  const previewLoop = () => { if (!P.raf) P.raf = requestAnimationFrame(previewFrame); };
  if (preview && finePointer && progEl) {
    const pimg = $("img", preview);
    progEl.addEventListener("pointermove", (e) => {
      P.tx = e.clientX; P.ty = e.clientY;
      const row = e.target.closest(".row");
      const want = row && !row.classList.contains("is-open") ? row.dataset.poster : null;
      if (want) {
        if (!pimg.src.endsWith(want)) pimg.src = want;
        if (!P.on) { P.x = P.tx; P.y = P.ty; }
        P.on = true;
      } else P.on = false;
      preview.classList.toggle("is-on", P.on);
      previewLoop();
    });
    progEl.addEventListener("pointerleave", () => { P.on = false; preview.classList.remove("is-on"); });
  }

  /* ---------------------------------------------------------
     Locandina "prossimo film": inclinazione 3D
     --------------------------------------------------------- */
  const tilt = $("[data-tilt]");
  if (tilt && finePointer && !reduceMotion) {
    const box = tilt.parentElement;
    box.addEventListener("pointermove", (e) => {
      const r = box.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.setProperty("--ry", `${x * 10}deg`);
      tilt.style.setProperty("--rx", `${-y * 10}deg`);
      tilt.style.setProperty("--gx", `${(x + 0.5) * 100}%`);
      tilt.style.setProperty("--gy", `${(y + 0.5) * 100}%`);
    });
    box.addEventListener("pointerleave", () => {
      tilt.style.setProperty("--ry", "0deg");
      tilt.style.setProperty("--rx", "0deg");
    });
  }

  /* ---------------------------------------------------------
     Nav: sfondo pieno dopo l'hero; sparisce scendendo e
     ricompare solo salendo (con una soglia, così non tremola)
     --------------------------------------------------------- */
  const NAV = { lastY: Math.max(0, window.scrollY), acc: 0, hidden: false, heroEnd: 0, max: 0, tick: false };
  function navMeasure() {
    NAV.heroEnd = hero ? hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.6 : 0;
    NAV.max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }
  function setNavHidden(h) {
    if (h === NAV.hidden) return;
    NAV.hidden = h;
    nav.classList.toggle("is-hidden", h);
  }
  function navUpdate() {
    NAV.tick = false;
    // niente valori fuori scala (rimbalzo elastico su iOS)
    const y = clamp(window.scrollY, 0, NAV.max || Infinity);
    const dy = y - NAV.lastY;
    NAV.lastY = y;
    nav.classList.toggle("is-solid", y > NAV.heroEnd);
    heroFlags();
    if (nav.classList.contains("menu-open") || y < 80) {
      NAV.acc = 0;
      setNavHidden(false);
      return;
    }
    if (!dy) return;
    // accumula lo scorrimento nella stessa direzione; azzera solo a un
    // cambio di direzione netto (i micro-sobbalzi di 1-2px non contano)
    if (Math.abs(dy) >= 3 && (dy > 0) !== (NAV.acc > 0)) NAV.acc = 0;
    NAV.acc += dy;
    if (NAV.acc > 18) setNavHidden(true);
    else if (NAV.acc < -28) setNavHidden(false);
  }
  const onScroll = () => {
    if (!NAV.tick) { NAV.tick = true; requestAnimationFrame(navUpdate); }
    heroLoop();
  };

  function layoutAll() {
    tickerLayout();
    heroLayout();
    heroUpdate(true);
    heroFlags();
    if (L.ok && finePointer && L.spotOn > 0.001) spotUpdate(0);
    navMeasure();
    navUpdate();
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  // su telefono la barra degli indirizzi cambia l'altezza mentre si scorre:
  // si ricalcola solo se cambia la larghezza o l'altezza in modo netto
  let rt;
  let lastW = window.innerWidth, lastH = window.innerHeight;
  window.addEventListener("resize", () => {
    const w = window.innerWidth, h = window.innerHeight;
    if (!finePointer && w === lastW && Math.abs(h - lastH) < 160) { navMeasure(); return; }
    lastW = w; lastH = h;
    clearTimeout(rt);
    rt = setTimeout(layoutAll, 150);
  });

  // anno nel footer
  const yr = $("[data-year]");
  if (yr) yr.textContent = String(Math.max(2027, new Date().getFullYear()));

  // avvio
  root.classList.remove("no-js");
  if (!reduceMotion) root.classList.add("is-loading");
  const start = () => {
    layoutAll();
    if (!reduceMotion) {
      root.classList.remove("is-loading");
      root.classList.add("is-intro");
      setTimeout(() => root.classList.remove("is-intro"), 2600);
    }
    heroLoop();
  };
  const ready = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve();
  ready.then(() => requestAnimationFrame(start));
  window.addEventListener("load", layoutAll);
})();
