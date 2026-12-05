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
  const ready = Promise.all([readyFonts, readyBadge]);
  const latest = new WeakMap();

  function fitLines(context, text, width, maxLines, preferredSize, weight, font) {
    let size = preferredSize;
    for (;;) {
      context.font = `${weight} ${size}px ${font}`;
      const lines = [];
      let line = "";

      for (const word of text.trim().split(/\s+/u)) {
        const next = line ? `${line} ${word}` : word;
        if (line && context.measureText(next).width > width) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      }

      lines.push(line);
      const fits = lines.length <= maxLines && lines.every(value => context.measureText(value).width <= width);
      if (fits || size <= 12) {
        return { lines, size };
      }
      size -= 2;
    }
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
    const muted = token("--fg-2");
    const line = token("--line");

    context.fillStyle = token("--paper");
    context.fillRect(0, 0, width, height);
    context.textBaseline = "top";
    context.textAlign = "left";

    context.fillStyle = ink;
    fitLines(context, brand, usableWidth, 1, 58, 700, body);
    context.fillText(brand, inset, 104, usableWidth);
    context.fillStyle = muted;
    const voice = `brand voice: ${voiceName}`;
    fitLines(context, voice, usableWidth, 1, 36, 400, body);
    context.fillText(voice, inset, 181, usableWidth);
    context.fillStyle = line;
    context.fillRect(inset, 261, usableWidth, 3);

    context.fillStyle = ink;
    const quote = fitLines(context, ad, usableWidth, 5, 146, 900, display);
    const leading = quote.size * .97;
    const quoteTop = 585 - quote.lines.length * leading / 2;
    quote.lines.forEach((lineText, index) => {
      context.fillText(lineText, inset, quoteTop + index * leading, usableWidth);
    });

    context.fillStyle = token("--jam-ink");
    fitLines(context, question, usableWidth, 1, 61, 900, display);
    context.fillText(question, inset, 973, usableWidth);
    context.fillStyle = line;
    context.fillRect(inset, 1081, usableWidth, 3);

    const hasBadge = badge?.complete && badge.naturalWidth > 0;
    if (hasBadge) context.drawImage(badge, inset, 1124, 94, 94);
    const bylineX = hasBadge ? inset + 116 : inset;
    context.fillStyle = muted;
    context.font = `400 31px ${body}`;
    context.fillText("made with jammie", bylineX, 1126);
    context.fillStyle = ink;
    context.font = `700 38px ${body}`;
    context.fillText("founder's office for marketing", bylineX, 1168);
    context.fillStyle = muted;
    context.font = `400 29px ${body}`;
    context.fillText("ads made by a template toy for fun", inset, 1264);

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

  window.drawCard = function drawCard(canvas, { brand, ad, voiceName, question = "which one would you run?" }) {
    const data = { brand, ad, voiceName, question };
    latest.set(canvas, data);

    if (canvas.id === "card") {
      document.getElementById("result-heading").textContent = voiceName;
      const voice = Object.values(window.VOICES ?? {}).find(item => item.name === voiceName);
      document.getElementById("result-voice-line").textContent = voice?.line ?? "";
    }
    render(canvas, data);

    return ready.then(() => {
      if (latest.get(canvas) === data) render(canvas, data);
    });
  };
})();
