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
    return String(name ?? "").replace(/^\s*brand voice:\s*/i, "").trim();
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

  function render(canvas, { brand, ad, voiceName, question }) {
    const context = canvas.getContext("2d");
    if (!context) return;

    const width = 1080;
    const height = 1350;
    const inset = 88;
    const usableWidth = width - inset * 2;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const style = getComputedStyle(canvas);
    const token = name => style.getPropertyValue(name).trim();
    const display = token("--font-display");
    const body = token("--font");
    const ink = token("--fg");

    context.fillStyle = token("--paper");
    context.fillRect(0, 0, width, height);
    context.textBaseline = "top";
    context.textAlign = "left";

    context.fillStyle = ink;
    drawLabel(context, { text: brand, left: inset, top: 96, width: usableWidth, size: 60, weight: 700, font: body });

    // voice pill: dark pill, a dot in the voice colour, then the voice
    const voice = `brand voice: ${voiceName}`;
    const pillTop = 178;
    const pillHeight = 68;
    context.font = `700 32px ${body}`;
    const pillText = Math.min(context.measureText(voice).width, usableWidth - 92);
    const pillWidth = pillText + 92;
    context.fillStyle = ink;
    context.beginPath();
    context.roundRect(inset, pillTop, pillWidth, pillHeight, pillHeight / 2);
    context.fill();
    context.fillStyle = token(VOICE_DOTS[voiceKey(voiceName)] || "--fg-4");
    context.beginPath();
    context.arc(inset + 38, pillTop + pillHeight / 2, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = token("--paper");
    context.textBaseline = "middle";
    context.fillText(voice, inset + 64, pillTop + pillHeight / 2 + 1, pillText);
    context.textBaseline = "top";

    // big quote mark, then the ad as the hero
    context.fillStyle = token("--marmalade");
    context.font = `700 260px ${body}`;
    context.fillText("“", inset - 10, 262);

    context.fillStyle = ink;
    drawAd(context, ad, { left: inset, width: usableWidth, top: 420, bottom: 910, font: display });

    context.fillStyle = token("--jam-ink");
    drawLabel(context, { text: question, left: inset, top: 963, width: usableWidth, size: 72, weight: 900, font: display });

    context.fillStyle = ink;
    context.fillRect(0, 1084, width, height - 1084);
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
    const preview = canvas.id === "card" && document.getElementById("card-image");
    if (preview) {
      preview.src = canvas.toDataURL("image/png");
      preview.alt = description;
      preview.hidden = false;
      canvas.hidden = true;
    }
  }

  window.drawCard = function drawCard(canvas, { brand, ad, voiceName: rawVoice, question = "which one would you run?" }) {
    const voiceName = cleanVoice(rawVoice);
    const data = { brand, ad, voiceName, question };
    latest.set(canvas, data);

    if (canvas.id === "card") {
      document.getElementById("result-heading").textContent = voiceName;
      const voice = Object.values(window.VOICES ?? {}).find(item => item.name === voiceName);
      document.getElementById("result-voice-line").textContent = voice?.line ?? "";
    }
    render(canvas, data);

    if (assetsReady) return ready;
    return ready.then(() => {
      if (latest.get(canvas) === data) render(canvas, data);
    });
  };
})();
