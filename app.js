// app.js (vibhor): the flow. screens, link packing, friend view.
// loads last. uses globals from the contract; every one has a safe fallback
// so this file works even before the others are merged.
(function () {
  'use strict';

  // ---------- safe wrappers around other people's globals ----------
  var track = function (n, d) { try { if (window.track) window.track(n, d || {}); } catch (e) {} };
  var blocked = function (t) { try { return window.isBlocked ? !!window.isBlocked(t) : false; } catch (e) { return false; } };

  var ORDER = ['bold', 'warm', 'clever'];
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
    window.scrollTo(0, 0);
  }
  function clean(s, max) {
    var norm = String(s || '').replace(/\s+/g, ' ').trim();
    return Array.from(norm).slice(0, max).join('');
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
  function wireInput() {
    $('in-brand').maxLength = 24;
    $('in-product').maxLength = 30;
    $('in-buyer').maxLength = 30;
    $('own-text').maxLength = 90;

    $('btn-make').addEventListener('click', function () {
      var input = {
        brand: clean($('in-brand').value, 24),
        product: clean($('in-product').value, 30),
        buyer: clean($('in-buyer').value, 30)
      };
      if (!input.brand || !input.product || !input.buyer) {
        msg('fill all three boxes, short is fine.', $('btn-make'));
        return;
      }
      if (blocked(input.brand + ' ' + input.product + ' ' + input.buyer)) {
        msg('please change a word, that one is not allowed here.', $('btn-make'));
        return;
      }
      msg('');
      startPick(input);
    });

    if ($('btn-random')) {
      $('btn-random').addEventListener('click', function (e) {
        e.preventDefault();
        var list = (window.DREAM_BRANDS && window.DREAM_BRANDS.length) ? window.DREAM_BRANDS : DREAM_FALLBACK;
        var d = list[Math.floor(Math.random() * list.length)];
        $('in-brand').value = d.brand; $('in-product').value = d.product; $('in-buyer').value = d.buyer;
        msg('');
      });
    }
  }

  // ---------- screen 2: pick ----------
  function startPick(input) {
    S.input = input;
    S.ads = makeAds(input);
    S.pick = null; S.own = ''; S.cardReady = false;
    renderOptions($('options'), S.ads, '');
    $('own-text').value = '';
    show('screen-pick');
    track('ads_made');
  }

  // shared by maker and friend. extraOwn = the maker's own line (friend view only)
  function renderOptions(box, ads, extraOwn) {
    box.innerHTML = '';
    ads.forEach(function (ad, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.setAttribute('data-i', String(i));
      var tag = document.createElement('span');
      tag.className = 'opt-voice';
      tag.textContent = voiceName(ad.voice);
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
      var i = parseInt(b.getAttribute('data-i'), 10);
      if (!(i >= 0 && i <= 2) || !S.ads[i]) return;
      msg('');
      S.pick = i; S.own = '';
      finishResult();
    });
    $('btn-own').addEventListener('click', function () {
      var t = clean($('own-text').value, 90);
      if (!t) { msg('write a line first, or tap one above.', $('btn-own')); return; }
      if (blocked(t)) { msg('please change a word, that one is not allowed here.', $('btn-own')); return; }
      msg('');
      S.pick = 'own'; S.own = t;
      finishResult();
    });
  }

  function finishResult() {
    show('screen-result');
  }

  // ---------- start ----------
  function init() {
    wireInput(); wirePick();
    show('screen-input');
  }
  init();
})();
