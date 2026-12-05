// templates.js: the ad hooks, voices and dream brands for "pick my ad".
// owner: sambhavi. contract: makeAds, adFromTemplate, VOICES (see round2-mvp-workflow.md).
// every hook must read well with any brand, product and buyer.
// buyer is written as a group of people ("college students"), product as a thing ("cold brew chai").
(function () {
  var MAX = 90;

  var TEMPLATES = {
    bold: [
      "{buyer}, stop settling. {product} from {brand}.",
      "{product}, done properly. {brand}, built for {buyer}.",
      "your search for {product} ends here. {brand}.",
      "{buyer} asked. {brand} made the {product} they wanted."
    ],
    warm: [
      "{buyer} deserve a little better. {brand}, {product}.",
      "{brand}: {product} for {buyer} who notice little things.",
      "{product} from {brand}, made with care for {buyer}.",
      "{buyer}, we've got you. {product} by {brand}."
    ],
    clever: [
      "{product}, but make it {buyer} approved. {brand}.",
      "plot twist: {buyer} have a new favourite {product}. {brand}.",
      "{brand}: the {product} your group chat will ask about.",
      "{buyer} called, they want better {product}. {brand} picked up."
    ]
  };

  var VOICES = {
    bold: {
      name: "the bold one",
      line: "you say it straight and you say it first. people remember that."
    },
    warm: {
      name: "the warm one",
      line: "you make people feel looked after before they buy anything."
    },
    clever: {
      name: "the clever one",
      line: "you make people smile first, then you make them curious."
    },
    original: {
      name: "the original",
      line: "you skipped all three and wrote your own. that's a founder move."
    }
  };

  // made up brands for the "no brand? make one up" button.
  // all invented for the toy. each name was searched on 5 dec 2026 and no brand uses it.
  var DREAM_BRANDS = [
    { brand: "steam and saunter", product: "cold brew chai", buyer: "college students" },
    { brand: "odd sock club", product: "mismatched socks", buyer: "anyone missing a sock" },
    { brand: "nap atlas", product: "travel neck pillows", buyer: "night bus riders" },
    { brand: "fernsworth", product: "hard to kill plants", buyer: "new plant parents" },
    { brand: "desk drawer co", product: "office snacks", buyer: "busy remote workers" },
    { brand: "pocket pages", product: "tiny notebooks", buyer: "list makers" },
    { brand: "slow spoon", product: "overnight oats", buyer: "breakfast skippers" },
    { brand: "loop and lace", product: "handmade keychains", buyer: "people who lose keys" },
    { brand: "monsoon mood", product: "scented candles", buyer: "rainy day lovers" },
    { brand: "bright side tees", product: "pun t-shirts", buyer: "dad joke fans" }
  ];

  function clean(s) {
    return String(s || "").replace(/\s+/g, " ").trim().replace(/[.\s]+$/, "").toLowerCase();
  }

  function fill(template, input) {
    return template
      .replace(/\{brand\}/g, clean(input.brand))
      .replace(/\{product\}/g, clean(input.product))
      .replace(/\{buyer\}/g, clean(input.buyer))
      .replace(/\s+/g, " ")
      .trim();
  }

  // rebuilds one ad from its voice and template number (used for the friend's link).
  function adFromTemplate(voice, t, input) {
    var list = TEMPLATES[voice];
    if (!list) return null;
    var i = Math.max(0, Math.min(list.length - 1, Number(t) || 0));
    return { voice: voice, text: fill(list[i], input), t: i };
  }

  // picks one random template per voice. prefers ones that stay under 90 characters,
  // and falls back to the shortest one if the inputs are very long.
  function pickFor(voice, input) {
    var list = TEMPLATES[voice];
    var fits = [];
    var shortest = 0;
    for (var i = 0; i < list.length; i++) {
      var len = fill(list[i], input).length;
      if (len <= MAX) fits.push(i);
      if (len < fill(list[shortest], input).length) shortest = i;
    }
    var t = fits.length ? fits[Math.floor(Math.random() * fits.length)] : shortest;
    return adFromTemplate(voice, t, input);
  }

  // takes {brand, product, buyer}, returns 3 ads: bold, warm, clever.
  function makeAds(input) {
    return ["bold", "warm", "clever"].map(function (voice) {
      return pickFor(voice, input);
    });
  }

  function randomDreamBrand() {
    var d = DREAM_BRANDS[Math.floor(Math.random() * DREAM_BRANDS.length)];
    return { brand: d.brand, product: d.product, buyer: d.buyer };
  }

  window.VOICES = VOICES;
  window.makeAds = makeAds;
  window.adFromTemplate = adFromTemplate;
  window.DREAM_BRANDS = DREAM_BRANDS;
  window.randomDreamBrand = randomDreamBrand;
})();
