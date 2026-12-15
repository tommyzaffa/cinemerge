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
     --------------------------------------------------------- */
  const hero = $("[data-hero]");
  const H = hero && {
    sticky: $("[data-hero-sticky]"),
    room: $("[data-hero-room]"),
    photo: $("[data-hero-photo]"),
    film: $("[data-hero-film]"),
    inner: $("[data-hero-inner]"),
    reveal: $("[data-hero-reveal]"),
    fades: $$("[data-hero-fade]"),
    beam: $(".hero__beam"),
    shade: $(".hero__shade"),
    dust: $("[data-hero-dust]"),
    caption: $("[data-hero-caption]"),
    claimWords: [],
    facts: $$(".hero__facts li")
  };

  // area proiettata nella foto della sala (frazioni dell'immagine 4:3)
  const SCREEN = { x: 0.2917, y: 0.3196, w: 0.2861, h: 0.2230 };
  const PHOTO_RATIO = 4 / 3;
  const L = {}; // layout corrente

  function heroLayout() {
    if (!hero) return;
    const vw = H.sticky.clientWidth;
    const vh = H.sticky.clientHeight;
    // foto un po' più grande del "cover" per poter centrare lo schermo
    let iw = Math.max(vw * 1.16, vh * PHOTO_RATIO);
    let ih = iw / PHOTO_RATIO;
    const scx = (SCREEN.x + SCREEN.w / 2) * iw;
    const scy = (SCREEN.y + SCREEN.h / 2) * ih;
    const targetY = vw < 700 ? vh * 0.4 : vh * 0.42;
    const ox = clamp(vw / 2 - scx, vw - iw, 0);
    const oy = clamp(targetY - scy, vh - ih, 0);
    Object.assign(H.photo.style, { width: iw + "px", height: ih + "px", left: ox + "px", top: oy + "px" });

    const R = { x: ox + SCREEN.x * iw, y: oy + SCREEN.y * ih, w: SCREEN.w * iw, h: SCREEN.h * ih };
    const O = { x: R.x + R.w / 2, y: R.y + R.h / 2 };
    // scala iniziale: lo schermo copre tutto il viewport
    const S0 = Math.max((2 * Math.max(O.x, vw - O.x)) / R.w, (2 * Math.max(O.y, vh - O.y)) / R.h) * 1.02;
    H.room.style.transformOrigin = `${O.x}px ${O.y}px`;

    // larghezza del logo a schermo intero (per farlo stare nello schermo alla fine)
    const logoW = $(".film__logo", H.inner).getBoundingClientRect().width / (L.k || 1);
    Object.assign(L, { vw, vh, R, O, S0, logoW, dist: hero.offsetHeight - vh, top: hero.offsetTop });

    // polvere: canvas a risoluzione reale
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    H.dust.width = Math.round(iw * dpr * 0.5);
    H.dust.height = Math.round(ih * dpr * 0.5);
    L.dustScale = (dpr * 0.5);
    L.iw = iw; L.ih = ih;
  }

  // parole del claim
  if (hero) {
    const claim = $(".hero__claim", hero);
    claim.innerHTML = claim.innerHTML.replace(/(<span>.*?<\/span>)|([^\s<>]+)/g, (m, span, word) =>
      span ? span.replace(/<span>(.*?)<\/span>/, (_, t) => `<span>${t.split(" ").map((w) => `<i class="w">${w}</i>`).join(" ")}</span>`) : `<i class="w">${word}</i>`
    );
    H.claimWords = $$(".w", claim);
  }

  let heroP = -1;
  function heroUpdate(force) {
    if (!hero) return;
    const y = -hero.getBoundingClientRect().top;
    const p = reduceMotion ? 1 : clamp(y / (L.dist * 0.82));
    if (!force && Math.abs(p - heroP) < 0.0004) return;
    heroP = p;

    const z = easeInOut(range(p, 0.02, 0.78));
    const s = Math.pow(L.S0, 1 - z); // zoom "geometrico": fluido a ogni scala
    H.room.style.transform = `scale(${s})`;

    // rettangolo dello schermo in questo istante
    const w = L.R.w * s, h = L.R.h * s;
    const x = L.O.x - w / 2, yy = L.O.y - h / 2;
    const top = Math.max(0, yy), left = Math.max(0, x);
    const right = Math.max(0, L.vw - (x + w)), bottom = Math.max(0, L.vh - (yy + h));
    H.film.style.clipPath = `inset(${top}px ${right}px ${bottom}px ${left}px)`;

    // il contenuto del film si sposta e si rimpicciolisce dentro lo schermo
    const kEnd = Math.min(1, (w * 0.84) / L.logoW);
    const k = Math.min(1, kEnd);
    L.k = k;
    const tx = (L.O.x - L.vw / 2) * z;
    const ty = (L.O.y - L.vh / 2) * z;
    H.inner.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${k})`;

    const fade = 1 - range(p, 0.0, 0.16);
    H.fades.forEach((el) => (el.style.opacity = fade));
    H.reveal.style.opacity = 0.85 * (1 - range(p, 0.1, 0.45));

    const roomOn = range(p, 0.55, 0.9);
    H.beam.style.opacity = roomOn;
    H.shade.style.opacity = range(p, 0.35, 0.85);
    L.beamOn = roomOn;

    // claim parola per parola
    const cp = range(p, 0.72, 1);
    H.claimWords.forEach((el, i) => {
      const t = easeOut(range(cp, i * 0.08, i * 0.08 + 0.45));
      el.style.opacity = t;
      el.style.transform = `translateY(${(1 - t) * 0.5}em)`;
    });
    H.facts.forEach((el, i) => (el.style.opacity = easeOut(range(cp, 0.35 + i * 0.12, 0.75 + i * 0.12))));

    // nav: logo visibile quando il logo grande non c'è più
    nav.classList.toggle("show-logo", p > 0.5);
  }

  // luce che segue il cursore sul "film"
  const mouse = { x: 0.5, y: 0.45, tx: 0.5, ty: 0.45, auto: !finePointer };
  if (hero && finePointer) {
    H.sticky.addEventListener("pointermove", (e) => {
      const r = H.sticky.getBoundingClientRect();
      mouse.tx = (e.clientX - r.left) / r.width;
      mouse.ty = (e.clientY - r.top) / r.height;
      mouse.auto = false;
    });
    H.sticky.addEventListener("pointerleave", () => (mouse.auto = true));
  }

  // polvere nel fascio del proiettore
  const dust = [];
  const BEAM = [[0.616, 0.141], [0.628, 0.152], [0.578, 0.543], [0.292, 0.543], [0.292, 0.32]]; // in frazioni foto
  function inBeam(px, py) {
    let inside = false;
    for (let i = 0, j = BEAM.length - 1; i < BEAM.length; j = i++) {
      const [xi, yi] = BEAM[i], [xj, yj] = BEAM[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  for (let i = 0; i < 70; i++) {
    dust.push({ x: 0.3 + Math.random() * 0.32, y: 0.15 + Math.random() * 0.38, r: 0.4 + Math.random() * 1.4, vx: (Math.random() - 0.5) * 0.00012, vy: -0.00004 - Math.random() * 0.00012, ph: Math.random() * 6.28 });
  }
  const dctx = hero ? H.dust.getContext("2d") : null;
  function drawDust(t) {
    if (!dctx) return;
    const W = H.dust.width, Hh = H.dust.height;
    dctx.clearRect(0, 0, W, Hh);
    if (!L.beamOn) return;
    for (const d of dust) {
      d.x += d.vx; d.y += d.vy;
      if (d.y < 0.14 || d.x < 0.28 || d.x > 0.64) { d.x = 0.3 + Math.random() * 0.3; d.y = 0.53; }
      if (!inBeam(d.x, d.y)) continue;
      const a = (0.35 + 0.65 * Math.abs(Math.sin(t * 0.0012 + d.ph))) * L.beamOn * 0.8;
      dctx.beginPath();
      dctx.fillStyle = `rgba(255,244,210,${a})`;
      dctx.arc(d.x * W, d.y * Hh, d.r * L.dustScale * 2, 0, Math.PI * 2);
      dctx.fill();
    }
  }

  /* ---------------------------------------------------------
     Galleria orizzontale "Lo spazio"
     --------------------------------------------------------- */
  const space = $("[data-space]");
  const track = $("[data-space-track]");
  const spaceBar = $("[data-space-bar]");
  const G = { on: false, dist: 0, top: 0, shots: [] };
  const mqDesk = window.matchMedia("(min-width: 901px)");

  function spaceLayout() {
    if (!space || !track) return;
    G.on = mqDesk.matches && !reduceMotion;
    if (!G.on) {
      space.style.height = "";
      track.style.transform = "";
      return;
    }
    const vw = window.innerWidth;
    const vh = $("[data-space-sticky]").clientHeight;
    G.dist = Math.max(0, track.scrollWidth - vw);
    space.style.height = vh + G.dist + "px";
    G.top = space.offsetTop;
    G.vh = vh;
    G.shots = $$(".shot__frame img", track);
  }
  function spaceUpdate() {
    if (!G.on) return;
    const p = clamp(-space.getBoundingClientRect().top / Math.max(1, G.dist));
    const x = -G.dist * p;
    track.style.transform = `translate3d(${x}px,0,0)`;
    if (spaceBar) spaceBar.style.transform = `scaleX(${p})`;
    // leggera parallasse dentro le foto
    const vw = window.innerWidth;
    G.shots.forEach((img) => {
      const r = img.parentElement.getBoundingClientRect();
      const c = (r.left + r.width / 2 - vw / 2) / vw; // -1..1
      img.style.setProperty("--px", `${c * -4}%`);
    });
  }

  /* ---------------------------------------------------------
     Anteprima locandina che segue il cursore (programma)
     --------------------------------------------------------- */
  const preview = $("[data-prog-preview]");
  const P = { x: 0, y: 0, tx: 0, ty: 0, on: false, rot: 0 };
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
     Nav: sfondo pieno dopo l'hero
     --------------------------------------------------------- */
  let lastY = window.scrollY;
  function navUpdate() {
    const y = window.scrollY;
    const heroEnd = hero ? hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.6 : 0;
    nav.classList.toggle("is-solid", y > heroEnd);
    // si nasconde scendendo, ricompare salendo (solo dopo l'hero)
    if (!nav.classList.contains("menu-open")) {
      nav.classList.toggle("is-hidden", y > heroEnd + 200 && y > lastY + 2);
      if (y < lastY - 2) nav.classList.remove("is-hidden");
    }
    lastY = y;
  }

  /* ---------------------------------------------------------
     Ciclo principale
     --------------------------------------------------------- */
  let heroVisible = true;
  if (hero) {
    new IntersectionObserver(([en]) => (heroVisible = en.isIntersecting)).observe(hero);
  }

  function frame(t) {
    if (hero && heroVisible) {
      heroUpdate();
      // luce del cursore
      if (mouse.auto) {
        mouse.tx = 0.5 + Math.sin(t * 0.00031) * 0.32;
        mouse.ty = 0.48 + Math.sin(t * 0.00047 + 1.3) * 0.22;
      }
      mouse.x = lerp(mouse.x, mouse.tx, 0.07);
      mouse.y = lerp(mouse.y, mouse.ty, 0.07);
      H.reveal.style.setProperty("--mx", `${mouse.x * 100}%`);
      H.reveal.style.setProperty("--my", `${mouse.y * 100}%`);
      drawDust(t);
    }
    spaceUpdate();
    if (preview && (P.on || preview.classList.contains("is-on"))) {
      const dx = P.tx - P.x;
      P.x = lerp(P.x, P.tx, 0.16);
      P.y = lerp(P.y, P.ty, 0.16);
      P.rot = lerp(P.rot, clamp(dx * 0.08, -12, 12), 0.12);
      preview.style.transform = `translate3d(${P.x}px, ${P.y}px, 0) translate(-50%, -50%) rotate(${P.rot}deg) scale(${P.on ? 1 : 0.6})`;
    }
    requestAnimationFrame(frame);
  }

  function layoutAll() {
    tickerLayout();
    heroLayout();
    spaceLayout();
    heroUpdate(true);
    spaceUpdate();
    navUpdate();
  }

  window.addEventListener("scroll", navUpdate, { passive: true });
  let rt;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(layoutAll, 120);
  });
  mqDesk.addEventListener && mqDesk.addEventListener("change", layoutAll);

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
    requestAnimationFrame(frame);
  };
  const ready = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve();
  ready.then(() => requestAnimationFrame(start));
  window.addEventListener("load", layoutAll);
})();
