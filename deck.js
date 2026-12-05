// deck.js: the "ad or nah?" swipe stack on the pick screen.
// swipe a card right (or tap "run it") to pick it, left (or tap "nah") to see the next.
// contract: window.makeDeck(box, ads, { voiceName, onPick(i), onNah(i), onEmpty(), onMore() })
(function () {
  var THRESHOLD = 90; // px of drag that counts as a swipe

  function reduced() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  window.makeDeck = function makeDeck(box, ads, opts) {
    opts = opts || {};
    var voiceName = opts.voiceName || function (v) { return v; };
    var top = 0;
    var busy = false;

    box.innerHTML = "";
    box.classList.add("deck-wrap");

    var stack = el("div", "deck");
    stack.setAttribute("aria-live", "polite");
    var cards = ads.map(function (ad, i) {
      var card = el("div", "opt deck-card");
      card.setAttribute("data-i", String(i));
      // looks like the share card: brand, voice pill, quote mark, the ad, a dark footer strip
      if (opts.brand) card.appendChild(el("span", "deck-brand", opts.brand));
      var voice = el("span", "opt-voice");
      voice.setAttribute("aria-hidden", "true");
      card.appendChild(voice);
      card.appendChild(el("span", "deck-quote", "\u201C"));
      card.appendChild(el("span", "opt-text", ad.text));
      card.appendChild(el("span", "deck-foot"));
      var run = el("span", "deck-stamp deck-stamp-run", "run it");
      var nah = el("span", "deck-stamp deck-stamp-nah", "nah");
      run.setAttribute("aria-hidden", "true");
      nah.setAttribute("aria-hidden", "true");
      card.appendChild(run);
      card.appendChild(nah);
      stack.appendChild(card);
      return card;
    });

    var empty = el("div", "deck-empty");
    empty.appendChild(el("p", "deck-empty-title", "nah to all three?"));
    empty.appendChild(el("p", "", "we'll write you three new ones."));
    var more = el("button", "button button-ink", "make 3 more");
    more.type = "button";
    empty.appendChild(more);
    empty.hidden = true;
    stack.appendChild(empty);

    var controls = el("div", "deck-controls");
    var nahBtn = el("button", "button button-outline", "nah");
    nahBtn.type = "button";
    var count = el("span", "deck-count");
    var runBtn = el("button", "button button-ink", "run it");
    runBtn.type = "button";
    controls.appendChild(nahBtn);
    controls.appendChild(count);
    controls.appendChild(runBtn);

    // always there, so nobody has to say nah three times to get new ads
    var reroll = el("button", "button button-quiet deck-more", "make 3 more");
    reroll.type = "button";

    box.appendChild(stack);
    box.appendChild(controls);
    box.appendChild(reroll);

    function layout() {
      cards.forEach(function (card, i) {
        var depth = i - top;
        card.hidden = depth < 0;
        card.classList.toggle("is-top", depth === 0);
        card.style.setProperty("--depth", String(Math.max(0, Math.min(depth, 2))));
        card.style.zIndex = String(10 - depth);
        card.setAttribute("aria-hidden", depth === 0 ? "false" : "true");
      });
      var done = top >= cards.length;
      empty.hidden = !done;
      controls.hidden = done;
      reroll.hidden = done; // the empty card has its own big button
      count.textContent = done ? "" : (top + 1) + " of " + cards.length;
      if (done && opts.onEmpty) opts.onEmpty();
    }

    function drag(card, dx) {
      card.style.transform = dx ? "translateX(" + dx + "px) rotate(" + dx / 18 + "deg)" : "";
      var run = card.querySelector(".deck-stamp-run");
      var nah = card.querySelector(".deck-stamp-nah");
      run.style.opacity = String(Math.max(0, Math.min(1, dx / THRESHOLD)));
      nah.style.opacity = String(Math.max(0, Math.min(1, -dx / THRESHOLD)));
    }

    // throws the top card off to one side, then picks it or moves on
    function decide(dir) {
      if (busy || top >= cards.length) return;
      busy = true;
      var card = cards[top];
      var i = top;
      card.classList.add("is-leaving");
      drag(card, dir * THRESHOLD); // shows the stamp
      card.style.transform = "translateX(" + dir * 140 + "%) rotate(" + dir * 18 + "deg)";
      setTimeout(function () {
        busy = false;
        card.classList.remove("is-leaving");
        if (dir > 0) {
          if (opts.onPick) opts.onPick(i);
          return;
        }
        top += 1;
        if (opts.onNah) opts.onNah(i);
        layout();
      }, reduced() ? 0 : 220);
    }

    // finger or mouse drag on the top card
    var start = null;
    stack.addEventListener("pointerdown", function (e) {
      var card = e.target.closest(".deck-card.is-top");
      if (!card || busy) return;
      start = { x: e.clientX, y: e.clientY, card: card, dx: 0, id: e.pointerId };
      card.classList.add("is-dragging");
    });
    stack.addEventListener("pointermove", function (e) {
      if (!start || e.pointerId !== start.id) return;
      start.dx = e.clientX - start.x;
      // wait until the move is clearly sideways, so page scrolling still works
      if (!start.captured && Math.abs(start.dx) > 8 && Math.abs(start.dx) > Math.abs(e.clientY - start.y)) {
        start.captured = true;
        try { start.card.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (start.captured) drag(start.card, start.dx);
    });
    function release(e) {
      if (!start || (e && e.pointerId !== start.id)) return;
      var s = start;
      start = null;
      s.card.classList.remove("is-dragging");
      if (s.captured && Math.abs(s.dx) >= THRESHOLD) {
        decide(s.dx > 0 ? 1 : -1);
      } else {
        drag(s.card, 0);
      }
    }
    stack.addEventListener("pointerup", release);
    stack.addEventListener("pointercancel", release);

    nahBtn.addEventListener("click", function () { decide(-1); });
    runBtn.addEventListener("click", function () { decide(1); });
    more.addEventListener("click", function () { if (opts.onMore) opts.onMore(); });
    reroll.addEventListener("click", function () { if (!busy && opts.onMore) opts.onMore(); });

    layout();
    return { nah: function () { decide(-1); }, run: function () { decide(1); } };
  };
})();
