(() => {
  const badge = document.querySelector("#screen-result .jm-badge img");
  const readyFonts = document.fonts
    ? Promise.allSettled([
        document.fonts.load('900 96px "Sofia Sans Extra Condensed"'),
        document.fonts.load('700 38px "Hanken Grotesk"'),
        document.fonts.load('400 30px "Hanken Grotesk"'),
      ])
    : Promise.resolve();
  const readyBadge = badge?.decode().catch(() => {});
  let assetsReady = false;
  const ready = Promise.all([readyFonts, readyBadge]);
  ready.then(() => { assetsReady = true; });
  const latest = new WeakMap();
  const graphemes = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

  function wrapAd(context, text, width) {
    const lines = [];
    let line = "";

    for (const word of text.trim().split(/\s+/u)) {
      const next = line ? `${line} ${word}` : word;
      if (context.measureText(next).width <= width) {
        line = next;
        continue;
      }

      if (line) lines.push(line);
      line = "";
      if (context.measureText(word).width <= width) {
        line = word;
        continue;
      }

      const letters = graphemes
        ? Array.from(graphemes.segment(word), part => part.segment)
        : Array.from(word);
      for (const letter of letters) {
        if (line && context.measureText(line + letter).width > width) {
          lines.push(line);
          line = "";
        }
        line += letter;
      }
    }

    if (line) lines.push(line);
    if (lines.length > 1 && /^\S+$/u.test(lines.at(-1))) {
      const previousWords = lines.at(-2).split(" ");
      const lastLine = `${previousWords.at(-1)} ${lines.at(-1)}`;
      if (previousWords.length > 2 && context.measureText(lastLine).width <= width) {
        lines[lines.length - 2] = previousWords.slice(0, -1).join(" ");
        lines[lines.length - 1] = lastLine;
      }
    }
    return lines;
  }

  function drawAd(context, ad, { left, width, top, bottom, font }) {
    for (let size = 146; size >= 12; size -= 2) {
      context.font = `900 ${size}px ${font}`;
      const lines = wrapAd(context, ad, width);
      if (!lines.length) return;
      const leading = size * 1.06;
      const bounds = lines.map((line, index) => {
        const { actualBoundingBoxAscent, actualBoundingBoxDescent } = context.measureText(line);
        return {
          top: index * leading - actualBoundingBoxAscent,
          bottom: index * leading + actualBoundingBoxDescent,
        };
      });
      const firstPixel = Math.min(...bounds.map(line => line.top));
      const lastPixel = Math.max(...bounds.map(line => line.bottom));
      const height = lastPixel - firstPixel;

      if ((height <= bottom - top && lines.length <= 5) || size === 12) {
        const start = top + (bottom - top - height) / 2 - firstPixel;
        lines.forEach((line, index) => {
          context.fillText(line, left, start + index * leading, width);
        });
        return;
      }
    }
  }

  // dot colour per voice on the share card (same as the option cards)
  const VOICE_DOTS = { bold: "--marmalade", warm: "--berry-cream", clever: "--toast", original: "--fg-4" };
  function voiceKey(name) {
    const entry = Object.entries(window.VOICES ?? {}).find(([, item]) => item.name === name);
    return entry ? entry[0] : "";
  }
  // app.js may pass "brand voice: the warm one"; keep only the voice so it never doubles
  function cleanVoice(name) {
    return String(name ?? "").replace(/^\s*(brand voice|ad era):\s*/i, "").trim();
  }

  function drawLabel(context, { text, left, top, width, size, weight, font }) {
    context.font = `${weight} ${size}px ${font}`;
    const measured = context.measureText(text).width;
    if (measured > width) {
      const fittedSize = Math.floor(size * width / measured);
      context.font = `${weight} ${Math.max(12, fittedSize)}px ${font}`;
    }
    context.fillText(text, left, top, width);
  }

  // the same card in three looks; the visitor swipes to the one they like
  const THEMES = {
    paper: { bg: "--paper", text: "--fg", pill: "--fg", pillText: "--paper", quote: "--marmalade", question: "--jam-ink", rule: "" },
    ink: { bg: "--blackcurrant", text: "--paper", pill: "--paper", pillText: "--fg", quote: "--marmalade", question: "--berry-cream", rule: "" },
    // jam is the dark card with jam red only on the question (one red per card)
    jam: { bg: "--fg", text: "--paper", pill: "--paper", pillText: "--fg", quote: "--berry-cream", question: "--jam", rule: "--fg-2" },
  };
  const STYLE_ORDER = ["paper", "ink", "jam"];

  // ad or nah: rewind. the first card in the stack takes the look of the era of the ad.
  // bold = 90s tv break, warm = 2000s teleshop, clever = 2010s internet ad
  const ERA_THEMES = {
    bold:   { bg: "#F3E7CC", text: "--fg", pill: "--fg", pillText: "--paper", quote: "--marmalade", question: "--jam-ink", rule: "" },
    warm:   { bg: "#FFE14D", text: "--fg", pill: "--fg", pillText: "#FFE14D", quote: "--jam-ink", question: "--jam-ink", rule: "" },
    clever: { bg: "#FFFFFF", text: "--fg", pill: "--fg", pillText: "#FFFFFF", quote: "--jam", question: "--jam-ink", rule: "" },
  };

  function drawBurst(context, cx, cy, outer, inner, points) {
    context.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = (Math.PI * i) / points;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
    }
    context.closePath();
  }

  // before = under the text, after = over it (drawn after the question line, so qEnd is known)
  const ERA_DECO = {
    bold: {
      before(context, { width }) {
        // tv colour bars along the top
        ["#FFFFFF", "#FFEB3B", "#00BCD4", "#43A047", "#E91E63", "#F44336", "#3F51B5"].forEach((color, i) => {
          context.fillStyle = color;
          context.fillRect(Math.floor((width / 7) * i), 0, Math.ceil(width / 7), 64);
        });
      },
      after(context, { width }) {
        // faint scanlines over the picture
        context.fillStyle = "rgba(30, 20, 18, 0.06)";
        for (let y = 64; y < 1084; y += 6) context.fillRect(0, y, width, 2);
      },
    },
    warm: {
      before() {},
      after(context, { width, inset, body, display, qEnd }) {
        // a red-and-black ticker above the footer
        context.fillStyle = "#1E1412";
        context.fillRect(0, 1030, width, 54);
        context.save();
        context.beginPath();
        context.rect(0, 1030, width, 54);
        context.clip();
        context.fillStyle = "#FFE14D";
        context.font = `800 30px ${body}`;
        context.textBaseline = "middle";
        context.fillText("CALL NOW  \u2022  LINES OPEN 24x7  \u2022  LIMITED PERIOD OFFER  \u2022  CALL NOW  \u2022  LINES OPEN 24x7", 28, 1058);
        context.restore();
        // a starburst, if the question line leaves room for it
        const cx = width - inset - 90;
        if (qEnd < cx - 100) {
          context.save();
          context.translate(cx, 974);
          context.rotate((-10 * Math.PI) / 180);
          drawBurst(context, 0, 0, 92, 74, 16);
          context.fillStyle = "#D7192F";
          context.fill();
          context.lineWidth = 6;
          context.strokeStyle = "#1E1412";
          context.stroke();
          context.fillStyle = "#FFE14D";
          context.font = `900 66px ${display}`;
          context.textAlign = "center";
          context.textBaseline = "middle";
          context.fillText("FREE!", 0, 4);
          context.restore();
          context.textAlign = "left";
        }
        context.textBaseline = "top";
      },
    },
    clever: {
      before() {},
      after(context, { width, inset, body, qEnd }) {
        // a video progress bar above the footer
        context.fillStyle = "#D9D9D9";
        context.fillRect(0, 1070, width, 14);
        context.fillStyle = "#D7192F";
        context.fillRect(0, 1070, Math.round(width * 0.34), 14);
        // a "skip ad" button, if the question line leaves room for it
        const w = 262;
        const x = width - inset - w;
        if (qEnd < x - 30) {
          context.fillStyle = "rgba(20, 14, 12, 0.92)";
          context.beginPath();
          context.roundRect(x, 956, w, 82, 14);
          context.fill();
          context.fillStyle = "#FFFFFF";
          context.font = `700 36px ${body}`;
          context.textBaseline = "middle";
          context.fillText("Skip ad", x + 30, 998);
          // play-to-bar icon
          const ix = x + w - 62;
          context.beginPath();
          context.moveTo(ix, 982);
          context.lineTo(ix, 1014);
          context.lineTo(ix + 26, 998);
          context.closePath();
          context.fill();
          context.fillRect(ix + 32, 982, 6, 32);
          context.textBaseline = "top";
        }
      },
    },
  };

  function render(canvas, { brand, ad, voiceName, label, question }, themeName = "paper") {
    // the first card in the stack takes the look of the ad's era (not for an ad people wrote themselves)
    const eraKey = themeName === "paper" ? voiceKey(voiceName) : "";
    const era = ERA_THEMES[eraKey] ? eraKey : "";
    const theme = era ? ERA_THEMES[era] : THEMES[themeName] || THEMES.paper;
    const context = canvas.getContext("2d");
    if (!context) return;

    const width = 1080;
    const height = 1350;
    const inset = 88;
    const usableWidth = width - inset * 2;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const style = getComputedStyle(canvas);
    const token = name => (name.startsWith("--") ? style.getPropertyValue(name).trim() : name);
    const display = token("--font-display");
    const body = token("--font");
    const ink = token("--fg");
    const text = token(theme.text);

    context.fillStyle = token(theme.bg);
    context.fillRect(0, 0, width, height);
    context.textBaseline = "top";
    context.textAlign = "left";
    const deco = era ? ERA_DECO[era] : null;
    if (deco) deco.before(context, { width, inset, body, display });

    context.fillStyle = text;
    drawLabel(context, { text: brand, left: inset, top: 96, width: usableWidth, size: 60, weight: 700, font: body });

    // voice pill: dark pill, a dot in the voice colour, then the voice
    const voice = `${label}: ${voiceName}`;
    const pillTop = 178;
    const pillHeight = 68;
    context.font = `700 32px ${body}`;
    const pillText = Math.min(context.measureText(voice).width, usableWidth - 92);
    const pillWidth = pillText + 92;
    context.fillStyle = token(theme.pill);
    context.beginPath();
    context.roundRect(inset, pillTop, pillWidth, pillHeight, pillHeight / 2);
    context.fill();
    context.fillStyle = token(VOICE_DOTS[voiceKey(voiceName)] || "--fg-4");
    context.beginPath();
    context.arc(inset + 38, pillTop + pillHeight / 2, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = token(theme.pillText);
    context.textBaseline = "middle";
    context.fillText(voice, inset + 64, pillTop + pillHeight / 2 + 1, pillText);
    context.textBaseline = "top";

    // big quote mark, then the ad as the hero
    context.fillStyle = token(theme.quote);
    context.font = `700 260px ${body}`;
    context.fillText("“", inset - 10, 262);

    context.fillStyle = text;
    drawAd(context, ad, { left: inset, width: usableWidth, top: 420, bottom: 910, font: display });

    context.fillStyle = token(theme.question);
    drawLabel(context, { text: question, left: inset, top: 963, width: usableWidth, size: 72, weight: 900, font: display });
    if (deco) deco.after(context, { width, inset, body, display, qEnd: inset + context.measureText(question).width });

    context.fillStyle = ink;
    context.fillRect(0, 1084, width, height - 1084);
    if (theme.rule) {
      context.fillStyle = token(theme.rule);
      context.fillRect(0, 1084, width, 2);
    }
    const hasBadge = badge?.complete && badge.naturalWidth > 0;
    if (hasBadge) context.drawImage(badge, inset, 1133, 96, 96);
    const bylineX = hasBadge ? inset + 120 : inset;
    context.fillStyle = token("--fg-4");
    context.font = `400 31px ${body}`;
    context.fillText("made with jammie", bylineX, 1139);
    context.fillStyle = token("--s1");
    context.font = `700 38px ${body}`;
    context.fillText("founder's office for marketing", bylineX, 1181);
    context.fillStyle = token("--fg-4");
    context.font = `400 29px ${body}`;
    context.fillText("ads made by a template toy for fun", inset, 1272);

    const description = `${brand}. ${ad} ${voice}. ${question}`;
    canvas.setAttribute("aria-label", description);
    const preview = canvas.id === "card"
      ? document.getElementById("card-image")
      : canvas.closest(".card-slide")?.querySelector("img");
    if (preview) {
      preview.src = canvas.toDataURL("image/png");
      preview.alt = description;
      preview.hidden = false;
      canvas.hidden = true;
    }
  }

  window.drawCard = function drawCard(canvas, { brand, ad, voiceName: rawVoice, label = "ad era", question = "which one would you run?" }) {
    const voiceName = cleanVoice(rawVoice);
    const data = { brand, ad, voiceName, label, question };
    latest.set(canvas, data);
    if (canvas.id === "card") eraNow = Boolean(ERA_THEMES[voiceKey(voiceName)]);

    if (canvas.id === "card") {
      document.getElementById("result-heading").textContent = voiceName;
      const voice = Object.values(window.VOICES ?? {}).find(item => item.name === voiceName);
      document.getElementById("result-voice-line").textContent = voice?.line ?? "";
    }
    const drawAll = () => {
      render(canvas, data);
      if (canvas.id === "card") {
        styleCanvases().forEach(([name, other]) => render(other, data, name));
        syncCopies();
      }
    };
    drawAll();
    if (canvas.id === "card") updateStack();

    if (assetsReady) return ready;
    return ready.then(() => {
      if (latest.get(canvas) === data) drawAll();
    });
  };

  // ---- the swipeable stack of styles on the result screen ----
  // a copy of all three cards sits on each side of the real ones. when the
  // stack comes to rest on a copy it jumps, without moving, to the same real
  // card, so you can keep swiping either way forever.
  const track = document.getElementById("card-track");
  const dots = document.getElementById("card-dots");
  const styleName = document.getElementById("card-style-name");
  const COUNT = STYLE_ORDER.length;
  let eraNow = false; // is the first card an era card (not an ad people wrote themselves)
  let front = 0;      // which style is in front (0 paper, 1 ink, 2 jam)
  let current = COUNT; // which slide in the row is in front, copies included
  let placed = false;
  let touching = false;
  let settleTimer = 0;

  function slides() {
    return track ? Array.from(track.querySelectorAll(".card-slide")) : [];
  }

  function realSlide(name) {
    return track?.querySelector(`.card-slide[data-style="${name}"]:not([data-copy])`);
  }

  // makes the ink and jam slides next to the paper one, then the copies, once
  function styleCanvases() {
    if (!track) return [];
    const made = STYLE_ORDER.slice(1).map(name => {
      let slide = realSlide(name);
      if (!slide) {
        slide = document.createElement("figure");
        slide.className = "card-slide";
        slide.dataset.style = name;
        const other = document.createElement("canvas");
        other.width = 1080;
        other.height = 1350;
        other.setAttribute("role", "img");
        const image = document.createElement("img");
        image.width = 1080;
        image.height = 1350;
        image.alt = "";
        image.draggable = false;
        image.hidden = true;
        slide.append(other, image);
        track.append(slide);
      }
      return [name, slide.querySelector("canvas")];
    });
    if (!track.querySelector("[data-copy]")) {
      const copy = side => STYLE_ORDER.map(name => {
        const slide = document.createElement("figure");
        slide.className = "card-slide";
        slide.dataset.style = name;
        slide.dataset.copy = side;
        slide.setAttribute("aria-hidden", "true");
        const image = document.createElement("img");
        image.width = 1080;
        image.height = 1350;
        image.alt = "";
        image.draggable = false;
        slide.append(image);
        return slide;
      });
      track.prepend(...copy("before"));
      track.append(...copy("after"));
    }
    return made;
  }

  // copies show the same picture as their real card
  function syncCopies() {
    track?.querySelectorAll("[data-copy]").forEach(slide => {
      const real = realSlide(slide.dataset.style)?.querySelector("img");
      const image = slide.querySelector("img");
      if (real?.src && image.src !== real.src) image.src = real.src;
    });
  }

  function offsetFor(index) {
    const slide = slides()[index];
    return slide ? slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2 : 0;
  }

  // puts the cards off centre behind the front one, so the next look peeks out
  function updateStack() {
    const all = slides();
    if (!all.length || !track.clientWidth) return;
    if (!placed && all.length > COUNT) {
      placed = true;
      track.scrollLeft = offsetFor(COUNT + front);
    }
    const centre = track.scrollLeft + track.clientWidth / 2;
    let nearest = 0;
    let nearestGap = Infinity;
    all.forEach((slide, index) => {
      const size = slide.offsetWidth || 1;
      const d = (slide.offsetLeft + size / 2 - centre) / size;
      const away = Math.abs(d);
      if (away < nearestGap) { nearestGap = away; nearest = index; }
      const near = Math.min(away, 1);
      const far = Math.max(away - 1, 0);
      const seen = Math.sign(d) * (near * 0.2 + far * 0.05) * size;
      const scale = 1 - 0.12 * near - 0.04 * Math.min(far, 1);
      slide.style.setProperty("--stack", `translateX(${seen - d * size}px) scale(${scale}) rotate(${Math.max(-1, Math.min(1, d)) * 3}deg)`);
      slide.style.zIndex = String(100 - Math.round(away * 10));
      slide.style.opacity = String(Math.max(0, 1 - Math.max(away - 1.2, 0) * 2));
    });
    setFront(nearest);
  }

  function setFront(index) {
    const all = slides();
    current = index;
    front = Math.max(0, STYLE_ORDER.indexOf(all[index]?.dataset.style ?? "paper"));
    all.forEach((slide, i) => slide.classList.toggle("is-front", i === index));
    STYLE_ORDER.forEach((name, i) => {
      realSlide(name)?.setAttribute("aria-hidden", i === front ? "false" : "true");
    });
    if (styleName) styleName.textContent = `${STYLE_ORDER[front] === "paper" && eraNow ? "era card" : STYLE_ORDER[front]} · ${front + 1} of ${COUNT}`;
    if (dots) {
      if (dots.children.length !== COUNT) {
        dots.replaceChildren(...STYLE_ORDER.map(() => document.createElement("span")));
      }
      Array.from(dots.children).forEach((dot, i) => dot.classList.toggle("on", i === front));
    }
  }

  // once the stack is still on a copy, swap to the real card in the same spot
  function settle() {
    clearTimeout(settleTimer);
    if (touching) return;
    updateStack();
    if (!slides()[current]?.dataset.copy) return;
    const target = COUNT + front;
    const snap = track.style.scrollSnapType;
    track.style.scrollSnapType = "none";
    track.scrollLeft += offsetFor(target) - offsetFor(current);
    track.style.scrollSnapType = snap;
    updateStack();
  }

  function goTo(index) {
    if (!slides()[index]) return;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: offsetFor(index), behavior: smooth ? "smooth" : "auto" });
  }

  if (track) {
    let queued = false;
    track.addEventListener("scroll", () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 140);
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; updateStack(); });
    }, { passive: true });
    track.addEventListener("scrollend", settle);
    track.addEventListener("touchstart", () => { touching = true; }, { passive: true });
    const lift = () => {
      touching = false;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 140);
    };
    track.addEventListener("touchend", lift, { passive: true });
    track.addEventListener("touchcancel", lift, { passive: true });
    window.addEventListener("resize", () => { placed = false; updateStack(); });
    // on a computer a mouse can't scroll the row by itself, so a mouse drag
    // moves it by hand and then snaps to the next card in that direction
    let mouse = null;
    let dragged = false;
    track.addEventListener("dragstart", event => event.preventDefault());
    track.addEventListener("pointerdown", event => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      mouse = { x: event.clientX, left: track.scrollLeft, from: current, id: event.pointerId };
      dragged = false;
      touching = true;
    });
    track.addEventListener("pointermove", event => {
      if (!mouse || event.pointerId !== mouse.id) return;
      const dx = event.clientX - mouse.x;
      if (!dragged && Math.abs(dx) < 6) return;
      if (!dragged) {
        dragged = true;
        track.classList.add("is-dragging");
        try { track.setPointerCapture(event.pointerId); } catch (_) {}
      }
      track.scrollLeft = mouse.left - dx;
    });
    const drop = event => {
      if (!mouse || event.pointerId !== mouse.id) return;
      const dx = event.clientX - mouse.x;
      const from = mouse.from;
      mouse = null;
      touching = false;
      if (!dragged) return;
      track.classList.remove("is-dragging");
      const size = slides()[from]?.offsetWidth || 1;
      const step = Math.abs(dx) > size * 0.15 ? (dx < 0 ? 1 : -1) * Math.max(1, Math.round(Math.abs(dx) / size)) : 0;
      goTo(from + step);
    };
    track.addEventListener("pointerup", drop);
    track.addEventListener("pointercancel", drop);

    // tapping a card that peeks out brings it to the front
    track.addEventListener("click", event => {
      if (dragged) { dragged = false; return; } // the end of a drag is not a tap
      const index = slides().indexOf(event.target.closest(".card-slide"));
      if (index >= 0 && index !== current) goTo(index);
    });
    track.addEventListener("keydown", event => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      goTo(current + (event.key === "ArrowRight" ? 1 : -1));
    });
    // the result screen starts hidden, so lay the stack out once it shows
    new ResizeObserver(() => { placed = false; updateStack(); }).observe(track);
  }

  // the canvas of the card in front: save and share use this one
  window.activeCard = function activeCard() {
    return realSlide(STYLE_ORDER[front])?.querySelector("canvas") ?? document.getElementById("card");
  };
})();
