// templates.js: the ad hooks, eras and dream brands for "ad or nah: rewind".
// owner: sambhavi. contract: makeAds, adFromTemplate, VOICES (see round2-mvp-workflow.md).
// every hook must read well with any brand, product and buyer.
// buyer is written as a group of people ("college students"), product as a thing ("cold brew chai").
(function () {
  var MAX = 90;

  // ad or nah: rewind. the three voices are now three eras of ads.
  // the keys stay bold / warm / clever so app.js, card.js and old friend links keep working:
  //   bold = 90s tv break, warm = 2000s teleshopping, clever = 2010s internet ad.
  // the joke is the era's ad habits, never a real brand, jingle or person.
  var TEMPLATES = {
    bold: [
      "new on your screen: {brand} {product}. a little line that sticks.",
      "hear the tune? that's {brand} {product}, back for another ad break.",
      "one name to remember after the credits: {brand} {product}.",
      "made for {buyer}, with the volume turned up: {brand} {product}.",
      "this ad break has a star: {brand} {product}.",
      "see {brand} {product}. say it twice. try not to hum it all day.",
      "the whole ad break, in one line: {brand} {product}.",
      "the little line you'll repeat on the way home: {brand} {product}."
    ],
    warm: [
      "but wait, the demo gets better. meet {brand} {product}.",
      "up next: {brand} {product}, in a very serious product demo.",
      "turn the telly up. the {brand} {product} demo starts now.",
      "one product. three steps. a very long demo: {brand} {product}.",
      "call your friend in. it's time for the {brand} {product} demo.",
      "zoom in. turn it over. meet {brand} {product}, up close.",
      "the remote's in your hand. the next demo: {brand} {product}.",
      "but wait, there's more screen time for {brand} {product}."
    ],
    clever: [
      "pov: your group chat just met {brand} {product}.",
      "tag the friend who'd make {brand} {product} their whole thing.",
      "one unboxing, twelve opinions. {brand} {product}. your turn.",
      "caption this: {brand} {product}. the comments are yours.",
      "send this to the friend who'd try {brand} {product} first.",
      "if this hit your feed, would you stop scrolling? {brand} {product}.",
      "tap, share, debate: would your group chat keep {brand} {product}?",
      "{brand} {product}. link in bio. your group chat has thoughts."
    ]
  };

  var VOICES = {
    bold: {
      name: "the 90s tv break",
      line: "a sunday tv break voice. give people a line they can repeat."
    },
    warm: {
      name: "the 2000s teleshop",
      line: "a late night teleshop voice. show the product doing its thing."
    },
    clever: {
      name: "the 2010s internet ad",
      line: "a 2010s internet ad voice. give someone a specific friend to tag."
    },
    original: {
      name: "the original",
      line: "you wrote your own. that's a founder move."
    }
  };

  // made up brands for the "no brand? make one up" button.
  // all invented for the toy. each name was searched on 5 dec 2026 and no brand uses it.
  var DREAM_BRANDS = [
    { brand: "steam and saunter", product: "cold brew chai", buyer: "college students" },
    { brand: "odd sock club", product: "mismatched socks", buyer: "people missing a sock" },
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
      .replace(/\{buyer\}/g, clean(input.buyer) || "you")
      .replace(/\{tag\}/g, clean(input.brand).replace(/[^a-z0-9]/g, "") || "ad")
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

  // takes {brand, product, buyer}, returns 3 ads: 90s (bold), 2000s (warm), 2010s (clever).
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
