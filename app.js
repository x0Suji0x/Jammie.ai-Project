// app.js (vibhor): the flow. screens, link packing, friend view.
// loads last. uses globals from the contract; every one has a safe fallback
// so this file works even before the others are merged.
(function () {
  'use strict';

  // ---------- safe wrappers around other people's globals ----------
  // test mode: open the site once with ?test=1 and every event (and every link we make)
  // is marked test, so our own phone tests can be left out of the real numbers
  var TEST = false;
  try {
    var qs = new URLSearchParams(location.search);
    if (qs.get('test') === '1') sessionStorage.setItem('adn_test', '1');
    TEST = sessionStorage.getItem('adn_test') === '1' || qs.get('test') === '1';
  } catch (e) { TEST = false; }
  // events only ever carry what we choose (channel, voice, round), never what people type
  var track = function (n, d) {
    try {
      var props = {};
      Object.keys(d || {}).forEach(function (k) { props[k] = d[k]; });
      if (TEST) props.test = 1;
      if (window.track) window.track(n, props);
    } catch (e) {}
  };
  // where a link was shared from: wa, li, copy, vote (old links say share)
  var REFS = ['wa', 'li', 'copy', 'vote', 'share'];
  function cleanRef(r) { return REFS.indexOf(r) >= 0 ? r : 'other'; }
  var blocked = function (t) { try { return window.isBlocked ? !!window.isBlocked(t) : false; } catch (e) { return false; } };

  var ORDER = ['bold', 'warm', 'clever'];
  var ERAS = {
    bold: { key: '1990s', format: 'tv break', tip: 'give it a line someone could repeat after the ad break.' },
    warm: { key: '2000s', format: 'teleshop', tip: 'show the product solving one problem in a quick demo.' },
    clever: { key: '2010s', format: 'internet ad', tip: 'give someone a specific friend to tag.' }
  };
  function cleanYear(value) { return /^(?:199[0-9]|20[01][0-9])$/.test(String(value)) ? Number(value) : null; }
  function eraForYear(year) { return ORDER[Math.floor((year - 1990) / 10)]; }
  function eraProps(year, voice, props) {
    if (!year) return props;
    var target = eraForYear(year);
    var data = { target_era: ERAS[target].key };
    if (voice) {
      data.ad_era = ERAS[voice] ? ERAS[voice].key : 'original';
      data.era_fit = voice === 'original' ? 'unrated' : voice === target ? 'matched' : 'mismatch';
    }
    return Object.assign(data, props);
  }
  function eraVerdict(year, voice) {
    var target = eraForYear(year);
    var format = ERAS[target].format;
    var read = voice === target ? 'fits a ' + format + ' in ' + year + '.' :
      voice === 'original' ? 'your own line in ' + year + ': try it as a ' + format + '.' :
      'feels more like a ' + ERAS[voice].key + ' ' + ERAS[voice].format + ' than a ' + year + ' ' + format + '.';
    return read + ' ' + ERAS[target].tip + ' style check only.';
  }
  function prioritizeYear(ads, year) {
    if (!year) return ads;
    var first = eraForYear(year);
    return ads.slice().sort(function (a, b) {
      return Number(b.voice === first) - Number(a.voice === first);
    });
  }
  var TIFFIN = {
    brand: 'tiffin club',
    product: 'crunchy masala bites',
    buyer: 'friends who traded snacks'
  };
  var TIFFIN_ADS = [
    { voice: 'warm', t: 0, text: 'the click of a steel tiffin. the masala crunch you never shared.' },
    { voice: 'bold', t: 0, text: 'crispy masala bites for your afternoon snack break.' }
  ];
  function inviteStyle(value) { return value === 'plain' ? 'plain' : 'memory'; }
  function challengeText(invite) {
    return invite === 'plain' ? 'which of these ads would you run?' :
      'you always asked for one bite. which ad would you pick?';
  }
  function tiffinLink(pick, invite) {
    var url = new URL(pageUrl());
    url.searchParams.set('duel', 'tiffin');
    url.searchParams.set('pick', pick);
    url.searchParams.set('invite', invite);
    return url.href;
  }
  function tiffinProps(invite, props) {
    return Object.assign({ duel: 'tiffin', invite: invite }, props);
  }
  var FALLBACK_VOICES = {
    bold: { name: 'the bold one', line: 'you say it straight and people listen.' },
    warm: { name: 'the warm one', line: 'you sell like you talk to a friend.' },
    clever: { name: 'the clever one', line: 'you win people with a wink.' },
    original: { name: 'the original', line: 'you wrote your own. that is rare.' }
  };
  function voices() { return window.VOICES || FALLBACK_VOICES; }
  function voiceName(v) { var x = voices()[v] || FALLBACK_VOICES[v]; return x ? x.name : 'the original'; }
  function voiceLine(v) { var x = voices()[v] || FALLBACK_VOICES[v]; return x ? x.line : ''; }

  // fake makeAds until sambhavi's templates.js lands
  function makeAds(input) {
    if (window.makeAds) {
      try {
        var res = window.makeAds(input);
        if (Array.isArray(res) && res.length === 3 && res.every(function (a) { return a && typeof a.text === 'string' && a.voice; })) {
          return res;
        }
      } catch (e) {}
    }
    return ORDER.map(function (v, i) {
      return { voice: v, t: 0, text: (input.brand + ', ' + input.product + ' for ' + input.buyer + ' (' + v + ' sample ' + (i + 1) + ')').toLowerCase() };
    });
  }
  function adFromTemplate(voice, t, input) {
    if (window.adFromTemplate) {
      try {
        var res = window.adFromTemplate(voice, t, input);
        if (res && typeof res.text === 'string') return res;
      } catch (e) {}
    }
    return { voice: voice, t: t, text: (input.brand + ', ' + input.product + ' for ' + input.buyer + ' (' + voice + ' sample)').toLowerCase() };
  }

  var DREAM_FALLBACK = [
    { brand: 'moon mango', product: 'frozen fruit bars', buyer: 'night owls' },
    { brand: 'loop socks', product: 'odd sock pairs', buyer: 'hostel roommates' },
    { brand: 'pocket pickles', product: 'mini pickle jars', buyer: 'hostel foodies' },
    { brand: 'desk dosa', product: 'ready dosa batter', buyer: 'busy students' }
  ];

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function show(id) {
    ['screen-input', 'screen-pick', 'screen-result', 'screen-friend'].forEach(function (s) {
      var el = $(s);
      if (el) el.hidden = (s !== id);
    });
    var old = $('app-msg');
    if (old) { old.textContent = ''; old.hidden = true; }
    if (id === 'screen-input') updateSample();
    window.scrollTo(0, 0);
  }
  // moves forward to a screen and adds a history entry, so the phone's back
  // button steps back through the screens instead of leaving the site
  function go(id) {
    show(id);
    try { history.pushState({ screen: id }, '', location.href); } catch (e) {}
  }
  function clean(s, max) {
    var norm = String(s || '').replace(/\s+/g, ' ').trim();
    return Array.from(norm).slice(0, max).join('');
  }

  // utf-8 safe, url safe base64
  function pack(obj) {
    var b = btoa(unescape(encodeURIComponent(JSON.stringify(obj))));
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unpack(s) {
    try {
      var b = String(s).replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      return JSON.parse(decodeURIComponent(escape(atob(b))));
    } catch (e) { return null; }
  }
  function pageUrl() { return location.href.split('?')[0].split('#')[0]; }

  // link data comes from a stranger, so check types and bounds before trusting it
  function validate(d) {
    if (!d || typeof d !== 'object') return null;
    if (typeof d.b !== 'string' || typeof d.p !== 'string' || typeof d.u !== 'string') return null;
    if (d.o !== undefined && d.o !== null && typeof d.o !== 'string') return null;
    if (typeof d.k !== 'number' && typeof d.k !== 'string') return null;
    var k = (d.k === 'own') ? 'own' : (/^[0-2]$/.test(String(d.k)) ? Number(d.k) : -1);
    var out = {
      b: clean(d.b, 24), p: clean(d.p, 30), u: clean(d.u, 30),
      t: Array.isArray(d.t) && d.t.length === 3 ? d.t.map(function (n) { return Math.max(0, parseInt(n, 10) || 0); }) : null,
      k: k,
      o: clean(d.o, 90),
      y: cleanYear(d.y)
    };
    if (!out.b || !out.p || !out.u || !out.t) return null;
    if (out.k !== 'own' && !(out.k >= 0 && out.k <= 2)) return null;
    if (out.k === 'own' && !out.o) return null;
    if (blocked(out.b + ' ' + out.p + ' ' + out.u + ' ' + out.o)) return null;
    return out;
  }

  // ---------- state ----------
  var S = { input: null, ads: [], pick: null, own: '', link: '', cardReady: false };

  // small inline message (no id in the contract, so we make and reposition one)
  function msg(text, afterEl) {
    var m = $('app-msg');
    if (!m) {
      m = document.createElement('p');
      m.id = 'app-msg';
      m.setAttribute('role', 'alert');
    }
    if (afterEl && afterEl.parentNode) {
      afterEl.parentNode.insertBefore(m, afterEl.nextSibling);
    }
    m.textContent = text || '';
    m.hidden = !text;
  }

  // ---------- screen 1: input ----------
  function inputError(text) {
    var box = $('input-error');
    if (box) box.textContent = text || '';
  }
  var FIELDS = ['in-brand', 'in-product', 'in-buyer'];
  // small note on the label line: "add this" when empty after a try, "that's the max" at the limit
  function fieldHint(id) {
    var input = $(id);
    var label = input.closest('label');
    var hint = '';
    if (input.getAttribute('aria-invalid') === 'true') hint = 'add this';
    else if (input.maxLength > 0 && input.value.length >= input.maxLength) hint = "that's the max";
    if (hint) label.setAttribute('data-hint', hint); else label.removeAttribute('data-hint');
  }
  // the example ad in the intro fills in with whatever they type
  function updateSample() {
    var box = $('sample-text');
    if (!box) return;
    var hasInput = FIELDS.some(function (id) { return $(id).value.trim(); });
    $('custom-sample').hidden = !hasInput;
    $('btn-tiffin').hidden = hasInput;
    if (!hasInput) return;
    var input = {
      brand: clean($('in-brand').value, 24) || 'chai lab',
      product: clean($('in-product').value, 30) || 'cold brew chai',
      buyer: clean($('in-buyer').value, 30) || 'college students'
    };
    var ad = adFromTemplate('warm', 2, input);
    if (ad && ad.text) box.textContent = ad.text.slice(-1) === '.' ? ad.text : ad.text + '.';
  }
  function wireInput() {
    $('btn-tiffin').addEventListener('click', function () {
      startPick(TIFFIN, inviteStyle(new URLSearchParams(location.search).get('invite')));
    });
    FIELDS.forEach(function (id, i) {
      $(id).addEventListener('input', function () {
        if ($(id).value.trim()) $(id).setAttribute('aria-invalid', 'false');
        fieldHint(id);
        if (!FIELDS.some(function (f) { return $(f).getAttribute('aria-invalid') === 'true'; })) inputError('');
        updateSample();
      });
      $(id).addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        $(FIELDS[i + 1] || 'in-year').focus();
      });
    });
    $('in-year').addEventListener('input', function () {
      $('in-year').setAttribute('aria-invalid', 'false');
      inputError('');
    });
    $('in-brand').maxLength = 24;
    $('in-product').maxLength = 30;
    $('in-buyer').maxLength = 30;
    $('own-text').maxLength = 90;

    $('brief').addEventListener('submit', function (e) {
      e.preventDefault();
      if ($('link-notice')) $('link-notice').hidden = true;
      var input = {
        brand: clean($('in-brand').value, 24),
        product: clean($('in-product').value, 30),
        buyer: clean($('in-buyer').value, 30) || 'curious shoppers',
        year: cleanYear($('in-year').value.trim())
      };
      var fields = [['in-brand', 'brand name', input.brand], ['in-product', 'what you sell', input.product]];
      var empty = fields.filter(function (f) { return !f[2]; });
      fields.forEach(function (f) { $(f[0]).setAttribute('aria-invalid', f[2] ? 'false' : 'true'); fieldHint(f[0]); });
      if (empty.length) {
        inputError('add ' + empty.map(function (f) { return f[1]; }).join(' and ') + '. short is fine.');
        $(empty[0][0]).focus();
        return;
      }
      if ($('in-year').value.trim() && !input.year) {
        $('in-year').setAttribute('aria-invalid', 'true');
        inputError('pick a year from 1990 to 2019.');
        $('in-year').focus();
        return;
      }
      if (blocked(input.brand + ' ' + input.product + ' ' + input.buyer)) {
        inputError('please change a word, that one is not allowed here.');
        return;
      }
      inputError('');
      startPick(input);
    });

    if ($('btn-random')) {
      $('btn-random').addEventListener('click', function (e) {
        e.preventDefault();
        var list = (window.DREAM_BRANDS && window.DREAM_BRANDS.length) ? window.DREAM_BRANDS : DREAM_FALLBACK;
        var d = list[Math.floor(Math.random() * list.length)];
        // only fill the empty boxes, never what they already typed
        var made = { 'in-brand': d.brand, 'in-product': d.product, 'in-buyer': d.buyer };
        var filled = FIELDS.filter(function (id) { return !$(id).value.trim(); });
        if (!filled.length) { inputError('all three are filled. tap make my ads.'); return; }
        filled.forEach(function (id) {
          $(id).value = made[id];
          $(id).setAttribute('aria-invalid', 'false');
          fieldHint(id);
          $(id).classList.remove('just-filled');
          void $(id).offsetWidth;
          $(id).classList.add('just-filled');
        });
        inputError('');
        updateSample();
        $('btn-make').focus();
      });
    }
  }

  // ---------- screen 2: pick ----------
  function startPick(input, tiffinInvite) {
    S.input = input;
    S.tiffinInvite = tiffinInvite || '';
    S.ads = S.tiffinInvite ? TIFFIN_ADS : prioritizeYear(makeAds(input), input.year);
    S.pick = null; S.own = ''; S.cardReady = false;
    S.seen = {};
    S.round = 1;
    showPickAds();
    $('own-text').value = '';
    $('own-ad').hidden = Boolean(S.tiffinInvite);
    $('pick-heading').textContent = S.tiffinInvite ? 'the tiffin duel' : 'ad or nah?';
    $('pick-guide').textContent = S.tiffinInvite ? 'two ads for the same masala snack. tap the one you’d run.' : 'swipe right to run it, left for nah.';
    $('pick-brief').textContent = S.tiffinInvite ? 'tiffin club · crunchy masala bites' :
      input.brand + ' · ' + input.product + (input.year ? ' · ' + input.year : '');
    $('btn-edit-brief').textContent = S.tiffinInvite ? 'back' : 'edit';
    go('screen-pick');
    if (S.tiffinInvite) $('options').querySelector('button').focus();
    track('ads_made', S.tiffinInvite ? tiffinProps(S.tiffinInvite) : eraProps(input.year));
  }

  // the pick screen is a swipe stack (deck.js): right picks, left is nah
  function showPickAds(again) {
    if (S.tiffinInvite) {
      renderOptions($('options'), S.ads, '', true);
      return;
    }
    if (!again) S.ads.forEach(function (a) { (S.seen[a.voice] = S.seen[a.voice] || []).push(a.t); });
    if (!window.makeDeck) { renderOptions($('options'), S.ads, ''); return; }
    window.makeDeck($('options'), S.ads, {
      brand: S.input.brand,
      voiceName: voiceName,
      onPick: function (i) {
        if (!S.ads[i]) return;
        msg('');
        S.pick = i; S.own = '';
        track('ad_swiped', { dir: 'run', voice: S.ads[i].voice, round: S.round });
        finishResult();
      },
      onNah: function (i) { track('ad_swiped', { dir: 'nah', voice: S.ads[i].voice, round: S.round }); },
      onMore: function () {
        S.ads = prioritizeYear(moreAds(S.input), S.input.year);
        S.round += 1;
        track('ads_remade', { round: S.round });
        showPickAds();
      }
    });
  }

  // three new ads, one per voice, from templates not shown yet (repeats once all are used)
  function moreAds(input) {
    return ORDER.map(function (v) {
      var seen = S.seen[v] || [];
      var fresh = [], all = [];
      for (var t = 0; t < 12; t++) {
        var ad = adFromTemplate(v, t, input);
        if (!ad || ad.t !== t) break; // past the end of this voice's list
        if (ad.text.length > 90) continue;
        all.push(ad);
        if (seen.indexOf(t) < 0) fresh.push(ad);
      }
      if (!fresh.length) {
        S.seen[v] = [];
        var last = seen[seen.length - 1];
        fresh = all.filter(function (a) { return a.t !== last; });
        if (!fresh.length) fresh = all;
      }
      return fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : adFromTemplate(v, 0, input);
    });
  }

  // shared by maker and friend. extraOwn = the maker's own line (friend view only)
  function renderOptions(box, ads, extraOwn, blind) {
    box.innerHTML = '';
    ads.forEach(function (ad, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.setAttribute('data-i', String(i));
      var tag = document.createElement('span');
      tag.className = 'opt-voice';
      tag.textContent = blind ? 'line ' + 'ab'[i] : voiceName(ad.voice);
      var txt = document.createElement('span');
      txt.className = 'opt-text';
      txt.textContent = ad.text;
      b.appendChild(tag); b.appendChild(txt);
      box.appendChild(b);
    });
    if (extraOwn) {
      var o = document.createElement('button');
      o.type = 'button'; o.className = 'opt'; o.setAttribute('data-i', 'own');
      var t1 = document.createElement('span'); t1.className = 'opt-voice'; t1.textContent = voiceName('original');
      var t2 = document.createElement('span'); t2.className = 'opt-text'; t2.textContent = extraOwn;
      o.appendChild(t1); o.appendChild(t2);
      box.appendChild(o);
    }
  }

  function wirePick() {
    $('options').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.opt') : null;
      if (!b || !$('screen-pick') || $('screen-pick').hidden) return;
      if (b.classList.contains('deck-card')) return; // the deck picks by swipe or its buttons
      var i = parseInt(b.getAttribute('data-i'), 10);
      if (!(i >= 0 && i <= 2) || !S.ads[i]) return;
      msg('');
      S.pick = i; S.own = '';
      finishResult();
    });
    $('btn-own').addEventListener('click', function () {
      var t = clean($('own-text').value, 90);
      var ownError = function (text) { if ($('own-error')) $('own-error').textContent = text; };
      if (!t) { ownError('write a line first, or swipe one above.'); $('own-text').focus(); return; }
      if (blocked(t)) { ownError('please change a word, that one is not allowed here.'); return; }
      ownError('');
      S.pick = 'own'; S.own = t;
      finishResult();
    });
    // back to the brief with what they typed still there
    $('btn-edit-brief').addEventListener('click', function () {
      go('screen-input');
      $('in-brand').focus();
    });
  }

  // ---------- screen 3: result ----------
  function currentAd() {
    if (S.pick === 'own') return { voice: 'original', text: S.own };
    return S.ads[S.pick];
  }
  function buildLink() {
    if (S.tiffinInvite) return tiffinLink(currentAd().voice, S.tiffinInvite);
    // normalize t and k by voice name in ORDER so makeAds() ordering never breaks friend links
    var byVoice = {};
    S.ads.forEach(function (a) { if (a && a.voice) byVoice[a.voice] = a.t; });
    var tOrdered = ORDER.map(function (v, i) {
      return (v in byVoice) ? byVoice[v] : (S.ads[i] ? S.ads[i].t : 0);
    });
    var kPacked = 'own';
    if (S.pick !== 'own') {
      var picked = S.ads[S.pick];
      var voiceIdx = picked ? ORDER.indexOf(picked.voice) : -1;
      kPacked = (voiceIdx >= 0) ? voiceIdx : S.pick;
    }
    return pageUrl() + '?v=' + pack({
      b: S.input.brand, p: S.input.product, u: S.input.buyer,
      t: tOrdered,
      k: kPacked, o: S.own, y: S.input.year || undefined
    });
  }
  // the same link marked with the channel it goes out on, so an opened link says where it came from
  function linkFor(ref) {
    // the kit wants every share link to end in ref=share; ch says which button it went out on
    return S.base + '&ch=' + ref + (TEST ? '&test=1' : '') + '&ref=share';
  }
  function showResultFallback(showFallback, ad) {
    var box = $('result-fallback');
    if (!showFallback) {
      if (box) box.hidden = true;
      return;
    }
    if (!box) {
      box = document.createElement('div');
      box.id = 'result-fallback';
      var card = $('card');
      if (card && card.parentNode) card.parentNode.insertBefore(box, card.nextSibling);
    }
    box.innerHTML = '';
    var v = document.createElement('p');
    v.textContent = S.tiffinInvite ? 'your tiffin pick' : 'your ad era: ' + voiceName(ad.voice);
    var t = document.createElement('p');
    t.textContent = ad.text;
    box.appendChild(v);
    box.appendChild(t);
    box.hidden = false;
  }
  // the card style in front of the stack (paper, ink or jam)
  function frontCard() { return (window.activeCard && window.activeCard()) || $('card'); }
  function finishResult() {
    var ad = currentAd();
    S.base = buildLink();
    S.link = linkFor('copy');
    $('link-box').value = S.link;
    if ($('link-box').tagName !== 'INPUT' && $('link-box').tagName !== 'TEXTAREA') $('link-box').textContent = S.link;
    go('screen-result');
    var canvas = $('card');
    var drew = false;
    try {
      if (window.drawCard) {
        window.drawCard(canvas, {
          brand: S.input.brand, ad: ad.text,
          voiceName: S.tiffinInvite ? (ad.voice === 'warm' ? 'line a' : 'line b') : voiceName(ad.voice),
          label: S.tiffinInvite ? 'tiffin pick' : 'ad era',
          question: S.tiffinInvite ? 'remember tiffin swaps?' :
            S.input.year ? 'would you run this in ' + S.input.year + '?' : 'which one would you run?'
        });
        drew = true;
      }
    } catch (e) { drew = false; }
    S.cardReady = drew;
    if (canvas && !drew) canvas.hidden = true;
    showResultFallback(!drew, ad);
    var vl = $('result-voice-line');
    if (vl) vl.textContent = S.tiffinInvite ? 'ask the friend who always wanted a bite.' :
      S.input.year ? eraVerdict(S.input.year, ad.voice) : voiceLine(ad.voice);
    $('result-label').textContent = S.tiffinInvite ? 'your tiffin pick' : 'your ad era';
    var wa = $('btn-wa');
    wa.textContent = S.tiffinInvite ? 'challenge a friend on whatsapp' : 'share on whatsapp';
    track('result_made', S.tiffinInvite ? tiffinProps(S.tiffinInvite, { choice: ad.voice }) :
      eraProps(S.input.year, ad.voice));
  }

  function wireShare() {
    function shareProps(channel) {
      var props = { channel: channel };
      return S.tiffinInvite ? tiffinProps(S.tiffinInvite, props) : eraProps(S.input.year, currentAd().voice, props);
    }
    function msgText() {
      return S.tiffinInvite ? challengeText(S.tiffinInvite) :
        S.input.year ? 'i took ' + S.input.brand + ' back to ' + S.input.year + '. which ad would you run?' :
        'i made 3 ads for ' + S.input.brand + ', in 3 eras of advertising. which one would you run?';
    }
    function legacyCopy() {
      var lb = $('link-box');
      if (lb && lb.select) lb.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      msg(ok ? 'link copied.' : 'tap the link box to copy.', $('btn-copy'));
    }
    function copyFallback() {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(S.link).then(function () {
          msg('link copied.', $('btn-copy'));
        }).catch(legacyCopy);
        return;
      }
      legacyCopy();
    }
    function share(channel) {
      // level 1: they tapped. linkedin gives no answer once the page opens, so we also
      // count that it opened; a friend opening the ref=li link is the real proof
      track('share_clicked', shareProps(channel));
      var link = linkFor('li');
      if (window.shareTo) { try { window.shareTo(channel, link, msgText()); track('share_opened', { channel: channel }); return; } catch (e) {} }
      // fallback so the buttons never go dead
      if (channel === 'linkedin') window.open('https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(link), '_blank', 'noopener,noreferrer');
      else copyFallback();
      track('share_opened', { channel: channel });
    }
    var whatsapp = $('btn-wa');
    whatsapp.addEventListener('click', async function () {
      var props = shareProps('whatsapp');
      track('share_clicked', props);
      var actions = whatsapp.parentNode;
      msg('', actions);
      if (S.tiffinInvite || S.input.year) {
        // WhatsApp's text link keeps the vote URL intact on the recipient's phone.
        window.shareTo('whatsapp', linkFor('wa'), msgText());
        track('share_opened', props);
        return;
      }
      if (!S.cardReady) {
        msg('card image is not ready yet.', actions);
        return;
      }

      whatsapp.disabled = true;
      try {
        // card and message with the link together, where the browser can share files
        if (await window.shareCardImage(frontCard(), msgText() + ' ' + linkFor('wa'))) {
          // level 2: the phone's share sheet finished
          track('share_done', { channel: 'whatsapp', how: 'sheet' });
          msg('sent. if your friends only got the picture, tap copy link and paste it in the chat.', actions);
          return;
        }
      } catch (error) {
        if (error.name === 'AbortError') { track('share_cancelled', { channel: 'whatsapp' }); return; }
      } finally {
        whatsapp.disabled = false;
      }
      // can't share files here (desktop, some in-app browsers): send the link by whatsapp
      // instead, and point to save card for the picture
      if (window.shareTo) { try { window.shareTo('whatsapp', linkFor('wa'), msgText()); track('share_opened', { channel: 'whatsapp' }); } catch (e) {} }
      msg('opening whatsapp with your link. tap save card to attach the picture.', actions);
    });
    $('btn-li').addEventListener('click', function () { share('linkedin'); });
    $('btn-copy').addEventListener('click', function () {
      track('share_clicked', shareProps('copy'));
      var done = window.shareTo ? window.shareTo('copy', S.link, msgText()) : false;
      Promise.resolve(done).then(function (ok) {
        if (ok) { track('share_done', { channel: 'copy', how: 'clipboard' }); return; }
        var box = $('link-box');
        if (box && box.select) box.select();
        msg('press and hold the link to copy it.', box);
      });
    });
    $('btn-restart').addEventListener('click', function () {
      $('in-brand').value = ''; $('in-product').value = ''; $('in-buyer').value = '';
      $('in-year').value = ''; $('in-year').setAttribute('aria-invalid', 'false');
      go('screen-input');
      $('in-brand').focus();
    });
    $('btn-save').addEventListener('click', function () {
      track('share_clicked', shareProps('save'));
      if (window.saveCard) {
        try { if (window.saveCard(frontCard()) !== false) track('share_done', { channel: 'save', how: 'download' }); return; } catch (e) {}
      }
      var c = frontCard();
      if (S.cardReady && c && c.toDataURL) {
        try {
          var slug = (S.input && S.input.brand ? S.input.brand.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '') : '') || 'pick-my-ad';
          var a = document.createElement('a');
          a.download = slug + '.png';
          a.href = c.toDataURL('image/png');
          a.click();
          return;
        } catch (e) {}
      }
      msg('card image is not ready yet.', $('btn-save'));
    });
  }

  // ---------- friend view ----------
  var F = null; // validated link data
  function ensureFriendBox() {
    var screen = $('screen-friend');
    var box = $('friend-options');
    if (!box) {
      box = document.createElement('div');
      box.id = 'friend-options';
      var anchor = $('btn-vote-back');
      if (anchor && anchor.parentNode === screen) screen.insertBefore(box, anchor);
      else screen.appendChild(box);
    }
    return box;
  }
  function startFriend(d) {
    F = d;
    var screen = $('screen-friend');
    screen.classList.toggle('tiffin-friend', Boolean(d.tiffinInvite));
    $('btn-vote-back').classList.toggle('button-jam', !d.tiffinInvite);
    $('btn-vote-back').classList.toggle('button-outline', Boolean(d.tiffinInvite));
    var input = { brand: d.b, product: d.p, buyer: d.u };
    var ads = d.tiffinInvite ? TIFFIN_ADS :
      ORDER.map(function (v, i) { return adFromTemplate(v, d.t[i], input); });
    var box = ensureFriendBox();
    $('friend-heading').textContent = d.tiffinInvite ? 'the tiffin duel' :
      d.y ? 'which ad works in ' + d.y + '?' : 'which era would you run?';
    $('friend-brand').textContent = d.tiffinInvite ? 'a friend picked a side. tap the masala snack ad you’d run.' :
      'a friend made these for ' + d.b + ', one per era. tap the one you would run.';
    renderOptions(box, ads, d.k === 'own' ? d.o : '', Boolean(d.tiffinInvite));
    F.ads = ads;
    var res = $('friend-result');
    if (res) res.textContent = '';
    if ($('btn-vote-back')) $('btn-vote-back').hidden = true;
    $('btn-pass-duel').hidden = true;
    if ($('btn-own-brand')) $('btn-own-brand').hidden = true;
    show('screen-friend');
    // level 3: a friend opened the link, and which channel it came from
    var qs2 = new URLSearchParams(location.search);
    F.ref = cleanRef(qs2.get('ch') || qs2.get('ref'));
    track('friend_opened', F.tiffinInvite ? tiffinProps(F.tiffinInvite, { ref: F.ref }) :
      eraProps(F.y, F.k === 'own' ? 'original' : ORDER[F.k], { ref: F.ref }));
  }

  function friendVoted(vote, raw) {
    var makerVoice = F.tiffinInvite ? F.makerVoice : (F.k === 'own') ? 'original' : ORDER[F.k];
    var matched = vote === makerVoice;
    // the payoff goes right above the buttons, where the friend is looking
    var res = $('friend-result');
    var screen = $('screen-friend');
    var actions = $('btn-vote-back') && $('btn-vote-back').closest('.actions');
    if (!res) {
      res = document.createElement('p');
      res.id = 'friend-result';
      res.setAttribute('role', 'status');
    }
    if (actions && actions.parentNode === screen) screen.insertBefore(res, actions);
    else if (res.parentNode !== screen) screen.appendChild(res);
    res.textContent = F.tiffinInvite ? (matched ? 'same pick. you two still get each other.' :
      'different picks. time to settle this in the chat.') : matched
      ? 'you both picked ' + voiceName(vote) + '.'
      : 'you went with ' + voiceName(vote) + '. they picked ' + voiceName(makerVoice) + '.';
    res.classList.toggle('is-match', matched);
    var firstVote = !F.vote;
    F.vote = vote;
    Array.prototype.forEach.call(document.querySelectorAll('#friend-options .opt'), function (b) {
      b.classList.toggle('picked', b.getAttribute('data-i') === raw);
    });
    if ($('btn-vote-back')) $('btn-vote-back').hidden = false;
    $('btn-pass-duel').hidden = !F.tiffinInvite;
    if ($('btn-own-brand')) $('btn-own-brand').hidden = false;
    if (res.scrollIntoView) res.scrollIntoView({ block: 'center', behavior: 'smooth' });
    var props = { ref: F.ref, matched: matched ? 1 : 0 };
    if (firstVote || (!F.tiffinInvite && !F.y)) {
      track('friend_voted', F.tiffinInvite ? tiffinProps(F.tiffinInvite, props) : eraProps(F.y, vote, props));
    }
  }

  function wireFriend() {
    var box = ensureFriendBox();
    box.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.opt') : null;
      if (!b || !F) return;
      var raw = b.getAttribute('data-i');
      var vote = (raw === 'own') ? 'original' : (F.ads[parseInt(raw, 10)] || {}).voice;
      if (!vote) return;
      friendVoted(vote, raw);
    });
    $('btn-vote-back').addEventListener('click', function () {
      if (!F || !F.vote) return;
      var picked = F.vote === 'original' ? F.o : ((F.ads.filter(function (a) { return a && a.voice === F.vote; })[0] || {}).text || '');
      var voteLabel = F.tiffinInvite ? (F.vote === 'warm' ? 'line a' : 'line b') : voiceName(F.vote);
      var text = "i'd run " + voteLabel + ' for ' + F.b + (picked ? ': "' + picked.replace(/[.\s]+$/, '') + '"' : '');
      var back = location.href.split('#')[0].replace(/[?&](ref|ch|test)=[^&]*/g, '');
      back += '&ch=vote' + (TEST ? '&test=1' : '') + '&ref=share';
      track('vote_sent', { voice: F.vote });
      if (window.shareTo) { try { window.shareTo('whatsapp', back, text); return; } catch (e) {} }
      window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + back), '_blank', 'noopener,noreferrer');
    });
    $('btn-pass-duel').addEventListener('click', function () {
      if (!F || !F.vote || !F.tiffinInvite) return;
      var link = tiffinLink(F.vote, F.tiffinInvite) + '&ch=wa' + (TEST ? '&test=1' : '') + '&ref=share';
      var props = tiffinProps(F.tiffinInvite, { channel: 'whatsapp', stage: 'friend' });
      track('share_clicked', props);
      window.shareTo('whatsapp', link, challengeText(F.tiffinInvite));
      track('share_opened', props);
    });
    $('btn-own-brand').addEventListener('click', function () {
      track('loop_started', { ref: F ? F.ref : 'other' });
      F = null;
      try { history.replaceState({ screen: 'screen-input' }, '', pageUrl()); } catch (e) {}
      $('in-brand').value = ''; $('in-product').value = ''; $('in-buyer').value = '';
      $('in-year').value = ''; $('in-year').setAttribute('aria-invalid', 'false');
      msg('');
      show('screen-input');
    });
  }

  // ---------- waitlist ----------
  function wireWaitlist() {
    var list = document.querySelectorAll('#waitlist, .jm-badge a');
    Array.prototype.forEach.call(list, function (w) {
      var href = w.getAttribute('href');
      if (window.WAITLIST && (!href || href === '#' || w.id === 'waitlist')) {
        w.href = window.WAITLIST;
      }
      w.addEventListener('click', function (e) {
        track('waitlist_clicked');
        var cur = w.getAttribute('href');
        if (!cur || cur === '#') {
          e.preventDefault();
          if (w.id === 'waitlist') msg('waitlist link is not ready yet.', w);
        }
      });
    });
  }

  // ---------- start ----------
  function init() {
    wireInput(); wirePick(); wireShare(); wireFriend(); wireWaitlist();
    // friends start hidden until they vote
    if ($('btn-vote-back')) $('btn-vote-back').hidden = true;
    if ($('btn-own-brand')) $('btn-own-brand').hidden = true;

    window.addEventListener('popstate', function (e) {
      var id = e.state && e.state.screen;
      if (id === 'screen-pick' && S.ads.length) { showPickAds(true); show(id); }
      else if (id === 'screen-result' && S.input && S.pick !== null) show(id);
      else if (id === 'screen-friend' && F) show(id);
      else show('screen-input');
    });

    var params = new URLSearchParams(location.search);
    if (params.get('duel') === 'tiffin') {
      var invite = inviteStyle(params.get('invite'));
      var pickedVoice = params.get('pick');
      if (TIFFIN_ADS.some(function (ad) { return ad.voice === pickedVoice; })) {
        startFriend({ b: TIFFIN.brand, p: TIFFIN.product, u: TIFFIN.buyer, makerVoice: pickedVoice, tiffinInvite: invite });
        history.replaceState({ screen: 'screen-friend' }, '', location.href);
      } else {
        history.replaceState({ screen: 'screen-input' }, '', location.href);
        startPick(TIFFIN, invite);
      }
      return;
    }
    var v = params.get('v');
    if (v) {
      var d = validate(unpack(v));
      if (d) { startFriend(d); history.replaceState({ screen: 'screen-friend' }, '', location.href); return; }
      // a friend with a broken link: say so first, calmly, and clean the address
      var notice = $('link-notice');
      if (notice) {
        notice.textContent = "this link got cut off, so we couldn't open your friend's ads. ask them to send it again, or make your own here.";
        notice.hidden = false;
      }
      try { history.replaceState({ screen: 'screen-input' }, '', pageUrl()); } catch (e) {}
    }
    try { history.replaceState({ screen: 'screen-input' }, '', location.href); } catch (e) {}
    show('screen-input');
  }
  init();
})();
