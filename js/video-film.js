/* ==========================================================
   Visite guidée filmée du site Tazzada Transport
   Page : video.html · styles : css/video-film.css

   Principe :
   - les vraies pages du site sont chargées dans des iframes
     de 1440 px de large, SANS les balises Google Ads / Meta
     (le film ne fausse pas les statistiques publicitaires) ;
   - une caméra virtuelle (centre x/y + zoom) filme la page :
     travelling, zoom avant, gros plan, zoom arrière ;
   - un curseur clique, choisit, tape dans les champs ;
   - le formulaire de devis est rempli mais JAMAIS envoyé ;
   - voix off : le texte de chaque scène est fourni (scénario
     Tazzada) ; les fichiers audio (voix Charon, générés hors du
     site) se chargent depuis l'appareil. Avec un fichier par
     scène, chaque phrase démarre au début de sa scène et le
     film attend la fin de la phrase si elle est plus longue.

   Tout le temps est piloté par une horloge unique (pause,
   reprise et recommencer restent synchronisés).

   Paramètres de vérification (facultatifs) :
   ?pause=<repère>  arrêt sur image à un plan précis
   ?speed=<1-8>     lecture accélérée
   ========================================================== */
(function () {
  'use strict';

  var W = 1440;   // largeur logique de la scène
  var H = 810;    // hauteur logique (16:9)
  var LT_H = 250; // hauteur réservée au bandeau de texte en bas de l'image

  var params = (function () {
    try { return new URLSearchParams(window.location.search); } catch (e) { return null; }
  })();
  var PAUSE_AT = params ? (params.get('pause') || '') : '';
  var SPEED = (function () {
    var s = params ? parseFloat(params.get('speed')) : 1;
    return (isFinite(s) && s >= 1 && s <= 8) ? s : 1;
  })();

  var PAGES = {
    accueil:      { url: 'index.html', path: '/' },
    services:     { url: 'services.html', path: '/services.html' },
    tarifs:       { url: 'tarifs.html', path: '/tarifs.html' },
    destinations: { url: 'zone-desservie.html', path: '/zone-desservie.html' },
    demenagement: { url: 'demenagement.html', path: '/demenagement.html' },
    contact:      { url: 'contact.html', path: '/contact.html' }
  };

  /* Texte de la voix off : scénario fourni par Tazzada Transport, mot pour mot. */
  var VOICE = [
    {
      label: 'Accueil', file: '1-accueil',
      text: "Bienvenue sur le site de Tazzada Transport, spécialiste de l'envoi de colis, de bagages et du déménagement de Casablanca vers toute l'Europe. Dès l'accueil, vous retrouvez l'essentiel : 21 agences en France, en Belgique et aux Pays-Bas, un tarif de 18 dirhams le kilo, et une note de 4,4 sur 5 sur Google."
    },
    {
      label: 'Services', file: '2-services',
      text: "La page Services présente nos prestations : envoi de colis, petits et gros volumes, envoi de bagages et d'effets personnels, déménagement, et livraison en point relais dans le reste de l'Union européenne."
    },
    {
      label: 'Tarifs', file: '3-tarifs',
      text: "Sur la page Tarifs, calculez votre prix en quelques secondes avec le simulateur. Vers nos agences : 18 dirhams le kilo, minimum 180 dirhams, avec un retrait 6 à 8 jours après le départ du camion. Pour les autres villes et pays d'Europe, la livraison se fait en point relais."
    },
    {
      label: 'Destinations', file: '4-destinations',
      text: "La page Destinations liste nos 21 points de retrait : 15 en France, de Marseille à Lille, 3 en Belgique et 3 aux Pays-Bas, au même tarif partout."
    },
    {
      label: 'Déménagement', file: '5-demenagement',
      text: "Vous partez vivre en Europe ? La page Déménagement explique tout en quatre étapes : devis gratuit, emballage et chargement, transport par camion, puis retrait en Europe. Vous y trouverez aussi les réponses aux questions fréquentes."
    },
    {
      label: 'Contact', file: '6-contact',
      text: "Pour un devis gratuit, rendez-vous sur la page Contact : appelez-nous au 07 07 22 21 05, écrivez-nous sur WhatsApp ou remplissez le formulaire. Notre agence de Hay Osra à Casablanca vous accueille du lundi au samedi, de 9h à 19h. Tazzada Transport : vos affaires protégées, de Casablanca vers toute l'Europe."
    }
  ];

  /* Voix off Charon intégrée au site (un fichier par scène, même ordre que VOICE).
     Durées mesurées, utilisées seulement si le navigateur ne fournit pas la durée. */
  var VOICE_DIR = 'audio/voix-charon/';
  var VOICE_FILES = ['1-accueil.mp3', '2-services.mp3', '3-tarifs.mp3', '4-destinations.mp3', '5-demenagement.mp3', '6-contact.mp3'];
  var VOICE_DUR = [18528, 13080, 16080, 9984, 13272, 22296];

  // lancement automatique sans clic (uniquement pour les vérifications : le son reste bloqué par le navigateur)
  var AUTOSTART = !!PAUSE_AT || (params ? params.get('autoplay') === '1' : false);

  function byId(id) { return document.getElementById(id); }

  var stage = byId('stage');
  var startOverlay = byId('startOverlay');
  var viewport = byId('viewport');
  var framesEl = byId('frames');
  var cursorEl = byId('cursor');
  var rippleEl = byId('ripple');
  var dipEl = byId('dip');
  var urlPill = byId('urlPill');
  var urlText = byId('urlText');
  var lt = byId('lowerThird');
  var ltScrim = byId('ltScrim');
  var ltKicker = byId('ltKicker');
  var ltTitle = byId('ltTitle');
  var ltText = byId('ltText');
  var tcIntro = byId('tcIntro');
  var tcEnd = byId('tcEnd');
  var loadingEl = byId('loading');
  var loadingText = byId('loadingText');
  var bar = byId('bar');
  var timeEl = byId('time');
  var btnPlay = byId('play');
  var btnRestart = byId('restart');
  var btnFull = byId('full');
  var btnVoice = byId('voiceBtn');
  var voFile = byId('voFile');
  var audioNote = byId('audioNote');
  var chaptersEl = byId('chapters');
  var btnCopy = byId('copyScript');
  var copyState = byId('copyState');
  var btnRec = byId('recBtn');
  var recExit = byId('recExit');
  var recCount = byId('recCount');
  var recNum = byId('recNum');
  var REC_PARAM = params ? params.get('rec') === '1' : false;
  var recMode = false;
  var recUiTimer = null;
  var countTimer = null;
  var pendingCountdown = false;   // mode enregistrement demandé avant la fin du chargement
  var btnDl = byId('dlBtn');
  var dlState = byId('dlState');
  var dl = { rec: null, stream: null, chunks: [], active: false, saved: false, endTimer: null, clean: false };
  var onFilmEnd = null;           // appelé quand le film arrive au carton final

  if (!stage || !viewport || !framesEl || !cursorEl || !loadingText) return;

  if (!window.fetch || !window.Promise || !window.DOMParser) {
    loadingText.textContent = 'Votre navigateur est trop ancien pour lire ce film. Utilisez Chrome, Edge, Firefox ou Safari récent.';
    return;
  }

  var ABORT = { abort: true };

  /* ==========================================================
     Utilitaires
     ========================================================== */
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp01(p) { return p < 0 ? 0 : (p > 1 ? 1 : p); }
  function easeInOut(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function fmt(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(s / 60);
    s = s % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  /* ==========================================================
     Horloge et animations (toutes suspendues pendant la pause)
     ========================================================== */
  var playTime = 0;
  var playing = false;
  var ended = false;
  var ready = false;
  var total = 0;
  var runId = 0;
  var lastTs = 0;
  var tweens = [];

  function addTween(dur, fn) {
    return new Promise(function (resolve) {
      if (fn) fn(0);
      tweens.push({ start: playTime, dur: Math.max(1, dur), fn: fn, resolve: resolve });
    });
  }

  function stepTweens() {
    var keep = [];
    var done = [];
    for (var i = 0; i < tweens.length; i++) {
      var tw = tweens[i];
      var p = clamp01((playTime - tw.start) / tw.dur);
      if (tw.fn) tw.fn(p);
      if (p >= 1) { done.push(tw); } else { keep.push(tw); }
    }
    tweens = keep;
    for (var j = 0; j < done.length; j++) done[j].resolve();
  }

  /* fondu d'opacité avec jeton : un nouveau fondu annule l'ancien */
  function fade(el, to, dur, dy) {
    el._fid = (el._fid || 0) + 1;
    var id = el._fid;
    var from = parseFloat(el.style.opacity);
    if (!isFinite(from)) from = 0;
    return addTween(dur, function (p) {
      if (el._fid !== id) return;
      var o = lerp(from, to, easeOut(p));
      el.style.opacity = o.toFixed(3);
      if (dy) el.style.transform = 'translateY(' + ((1 - o) * dy).toFixed(1) + 'px)';
    });
  }

  /* ==========================================================
     Pages (iframes)
     ========================================================== */
  var pages = {};
  var active = null;

  /* retire Google Ads / Meta, désactive le chargement différé,
     ajoute <base> pour résoudre les chemins relatifs */
  function cleanHtml(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');

    Array.prototype.slice.call(doc.querySelectorAll('script')).forEach(function (s) {
      var src = s.getAttribute('src') || '';
      var txt = s.textContent || '';
      if (/googletagmanager|tza-meta|fbevents|facebook/i.test(src) || /gtag\s*\(|fbq\s*\(|dataLayer/.test(txt)) {
        s.parentNode.removeChild(s);
      }
    });

    Array.prototype.slice.call(doc.querySelectorAll('[loading="lazy"]')).forEach(function (el) {
      el.removeAttribute('loading');
    });

    var head = doc.head || doc.documentElement;
    var base = doc.createElement('base');
    base.setAttribute('href', new URL('./', window.location.href).href);
    head.insertBefore(base, head.firstChild);

    var style = doc.createElement('style');
    style.textContent = 'html,body{overflow:hidden!important;scroll-behavior:auto!important}*{cursor:none!important}';
    head.appendChild(style);

    return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
  }

  function refreshHeight(pg) {
    if (!pg || !pg.doc) return;
    var d = pg.doc;
    var h = Math.max(
      d.documentElement ? d.documentElement.scrollHeight : 0,
      d.body ? d.body.scrollHeight : 0,
      H
    );
    if (h !== pg.h) {
      pg.h = h;
      pg.frame.style.height = h + 'px';
    }
  }

  function loadPage(name) {
    var def = PAGES[name];
    var pg = { name: name, path: def.path, frame: null, doc: null, win: null, h: 0 };
    pages[name] = pg;

    return fetch(def.url, { credentials: 'same-origin', cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error(def.url + ' (HTTP ' + res.status + ')');
        return res.text();
      })
      .then(function (html) {
        return new Promise(function (resolve) {
          var frame = document.createElement('iframe');
          frame.setAttribute('title', 'Page ' + def.path + ' du site (film)');
          frame.setAttribute('tabindex', '-1');
          frame.setAttribute('aria-hidden', 'true');
          frame.setAttribute('scrolling', 'no');
          frame.style.height = H + 'px';
          var timer = setTimeout(resolve, 15000);
          frame.addEventListener('load', function () {
            var d = frame.contentDocument;
            if (d && d.URL && d.URL !== 'about:srcdoc') return;   // ignore un about:blank initial
            clearTimeout(timer);
            resolve();
          });
          frame.srcdoc = cleanHtml(html);
          framesEl.appendChild(frame);
          pg.frame = frame;
        });
      })
      .then(function () {
        pg.win = pg.frame.contentWindow;
        pg.doc = pg.frame.contentDocument;
        if (!pg.doc || !pg.doc.body) throw new Error(def.url + ' : page inaccessible');
        var fonts = (pg.doc.fonts && pg.doc.fonts.ready) ? pg.doc.fonts.ready : Promise.resolve();
        return Promise.race([fonts, sleep(4000)]);
      })
      .then(function () {
        refreshHeight(pg);
        return pg;
      });
  }

  function q(sel) {
    return (active && active.doc) ? active.doc.querySelector(sel) : null;
  }

  function unionRect(pg, sels) {
    var r = null;
    var sx = (pg.win && pg.win.scrollX) || 0;
    var sy = (pg.win && pg.win.scrollY) || 0;
    sels.forEach(function (sel) {
      var el = pg.doc.querySelector(sel);
      if (!el) return;
      var b = el.getBoundingClientRect();
      if (!b.width && !b.height) return;
      var x1 = b.left + sx, y1 = b.top + sy, x2 = b.right + sx, y2 = b.bottom + sy;
      if (!r) { r = { x1: x1, y1: y1, x2: x2, y2: y2 }; }
      else {
        r.x1 = Math.min(r.x1, x1); r.y1 = Math.min(r.y1, y1);
        r.x2 = Math.max(r.x2, x2); r.y2 = Math.max(r.y2, y2);
      }
    });
    return r ? { x: r.x1, y: r.y1, w: r.x2 - r.x1, h: r.y2 - r.y1 } : null;
  }

  /* ==========================================================
     Caméra
     ========================================================== */
  var cam = { x: W / 2, y: H / 2, z: 1 };
  var camAnim = null;
  var view = { tx: 0, ty: 0, z: 1 };

  function clampCam(c, pageH) {
    var z = Math.max(1, Math.min(4, c.z));
    var vw = W / z;
    var vh = H / z;
    var x = Math.min(Math.max(c.x, vw / 2), W - vw / 2);
    var y = pageH <= vh ? pageH / 2 : Math.min(Math.max(c.y, vh / 2), pageH - vh / 2);
    return { x: x, y: y, z: z };
  }

  /* cible de cadrage : { sel } ou { els: [...] } (+ pad, zmax, lt) ou { x, y, z } */
  function resolveTarget(t) {
    var pg = active;
    if (!pg) return cam;
    refreshHeight(pg);
    if (t.sel || t.els) {
      var r = unionRect(pg, t.els || [t.sel]);
      if (!r) return clampCam(cam, pg.h);
      var pad = t.pad == null ? 40 : t.pad;
      // lt : un bandeau occupe le bas de l'image -> le sujet est cadré au-dessus
      var availH = t.lt ? H - LT_H : H;
      var z = Math.min(W / (r.w + pad * 2), availH / (r.h + pad * 2));
      z = Math.max(t.zmin || 1, Math.min(t.zmax || 2.4, z));
      var c = null;
      for (var k = 0; k < 40; k++) {
        var cy = r.y + r.h / 2 + (t.lt ? (LT_H / 2) / z : 0);
        c = clampCam({ x: r.x + r.w / 2, y: cy, z: z }, pg.h);
        if (!t.lt) break;
        // en haut de page la caméra est bloquée : on vérifie que le sujet reste visible
        var vTop = c.y - (H / c.z) / 2;
        var ltTop = vTop + (H - LT_H) / c.z;
        var vLeft = c.x - (W / c.z) / 2;
        var vRight = c.x + (W / c.z) / 2;
        var fits = r.y + r.h + pad / 2 <= ltTop && r.y - pad / 2 >= vTop &&
                   r.x - pad / 2 >= vLeft && r.x + r.w + pad / 2 <= vRight;
        if (fits || z <= 1.001) break;
        z = Math.max(1, z - 0.05);
      }
      return c;
    }
    return clampCam({
      x: t.x != null ? t.x : cam.x,
      y: t.y != null ? t.y : cam.y,
      z: t.z != null ? t.z : cam.z
    }, pg.h);
  }

  function startCam(target, dur) {
    var to = resolveTarget(target);
    if (camAnim) { var prev = camAnim.resolve; camAnim = null; prev(); }
    return new Promise(function (resolve) {
      camAnim = { from: { x: cam.x, y: cam.y, z: cam.z }, to: to, start: playTime, dur: Math.max(1, dur), resolve: resolve };
    });
  }

  function stepCam() {
    if (!camAnim) return;
    var p = clamp01((playTime - camAnim.start) / camAnim.dur);
    var e = easeInOut(p);
    var f = camAnim.from;
    var t = camAnim.to;
    cam = {
      x: lerp(f.x, t.x, e),
      y: lerp(f.y, t.y, e),
      z: Math.exp(lerp(Math.log(f.z), Math.log(t.z), e))
    };
    if (p >= 1) { var r = camAnim.resolve; camAnim = null; r(); }
  }

  /* ==========================================================
     Curseur
     ========================================================== */
  var cur = { x: 980, y: 520, o: 0, s: 1, fid: 0 };

  function pointOf(t, opt) {
    if (t == null) return null;
    if (typeof t === 'string') t = { sel: t };
    if (t.x != null && t.y != null) return { x: t.x, y: t.y };
    if (!active || !t.sel) return null;
    var r = unionRect(active, [t.sel]);
    if (!r) return null;
    var left = opt && opt.left;
    return {
      x: left ? r.x + Math.min(34, r.w * 0.25) : r.x + r.w / 2,
      y: r.y + r.h / 2
    };
  }

  function fadeCursor(to, dur) {
    cur.fid++;
    var id = cur.fid;
    var from = cur.o;
    return addTween(dur, function (p) {
      if (cur.fid !== id) return;
      cur.o = lerp(from, to, easeOut(p));
    });
  }

  function showCursor(pt) {
    var p = pointOf(pt);
    if (p) { cur.x = p.x; cur.y = p.y; }
    return fadeCursor(1, 260);
  }

  function hideCursor() { return fadeCursor(0, 260); }

  function moveCursor(target, dur, opt) {
    var to = pointOf(target, opt);
    if (!to) return addTween(dur);
    var fx = cur.x;
    var fy = cur.y;
    var dist = Math.sqrt((to.x - fx) * (to.x - fx) + (to.y - fy) * (to.y - fy));
    var arc = Math.min(70, dist * 0.15);
    return addTween(dur, function (p) {
      var e = easeInOut(p);
      cur.x = lerp(fx, to.x, e);
      cur.y = lerp(fy, to.y, e) - Math.sin(Math.PI * e) * arc;
    });
  }

  /* effet de clic : uniquement visuel, aucun clic réel n'est envoyé à la page */
  function clickFx(dur) {
    var sx = cur.x * view.z + view.tx;
    var sy = cur.y * view.z + view.ty;
    return addTween(dur, function (p) {
      rippleEl.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) scale(' + (0.35 + p * 1.25).toFixed(3) + ')';
      rippleEl.style.opacity = ((1 - p) * 0.95).toFixed(3);
      cur.s = p < 0.35 ? 1 - 0.18 * (p / 0.35) : 0.82 + 0.18 * ((p - 0.35) / 0.65);
    });
  }

  /* ==========================================================
     Actions sur les pages (sans aucun envoi de données)
     ========================================================== */
  var marked = null;

  function unmark() {
    if (!marked) return;
    marked.style.outline = '';
    marked.style.outlineOffset = '';
    marked = null;
  }

  function mark(el) {
    unmark();
    el.style.outline = '3px solid rgba(255,122,0,.65)';
    el.style.outlineOffset = '2px';
    marked = el;
  }

  function typeInto(sel, text, dur) {
    var el = q(sel);
    if (!el) return addTween(dur);
    mark(el);
    el.value = '';
    return addTween(dur, function (p) {
      var n = Math.ceil(p * text.length);
      if (el.value.length !== n) el.value = text.slice(0, n);
    });
  }

  function chooseValue(sel, value) {
    var el = q(sel);
    if (!el) return;
    mark(el);
    el.value = value;
    try { el.dispatchEvent(new active.win.Event('change', { bubbles: true })); } catch (e) { /* ignoré */ }
  }

  function submitSimulator() {
    var form = q('#simulateur-form');
    var res = q('#sim-resultat');
    if (!form) return;
    // le simulateur fait défiler la page jusqu'au résultat : on l'évite (c'est la caméra qui bouge)
    if (res) res.scrollIntoView = function () {};
    unmark();
    try {
      form.dispatchEvent(new active.win.Event('submit', { bubbles: true, cancelable: true }));
    } catch (e) { /* ignoré */ }
  }

  /* ==========================================================
     Habillage : page active, titres, bandeaux
     ========================================================== */
  function showPageNow(name) {
    var pg = pages[name];
    if (!pg || !pg.frame) return;
    if (active && active !== pg) {
      active.frame.style.visibility = 'hidden';
      active.frame.style.opacity = '0';
    }
    active = pg;
    refreshHeight(pg);
    try { pg.win.scrollTo(0, 0); } catch (e) { /* ignoré */ }
    pg.frame.style.visibility = 'visible';
    pg.frame.style.opacity = '1';
    if (camAnim) { var r = camAnim.resolve; camAnim = null; r(); }
    cam = clampCam({ x: W / 2, y: H / 2, z: 1 }, pg.h);
    if (urlText) urlText.textContent = 'tza-transport.com' + pg.path;
  }

  function switchPage(name) {
    return fade(dipEl, 1, 320, 0).then(function () {
      showPageNow(name);
      return fade(dipEl, 0, 420, 0);
    });
  }

  function showLower(k, t, x, side) {
    ltKicker.textContent = k || '';
    ltTitle.textContent = t || '';
    ltText.textContent = x || '';
    ltText.hidden = !x;
    lt.classList.toggle('lower-third--right', side === 'right');
    if (ltScrim) fade(ltScrim, 1, 450, 0);
    fade(lt, 1, 450, 18);
  }

  function hideLower() {
    if (ltScrim) fade(ltScrim, 0, 350, 0);
    fade(lt, 0, 350, 10);
  }

  function titleEl(id) { return id === 'tcEnd' ? tcEnd : tcIntro; }

  function setTitle(id, on) {
    var el = titleEl(id);
    el._fid = (el._fid || 0) + 1;
    el.style.visibility = on ? 'visible' : 'hidden';
    el.style.opacity = on ? '1' : '0';
  }

  function fadeTitle(id, to, dur) {
    var el = titleEl(id);
    el.style.visibility = 'visible';
    return fade(el, to, dur, 0).then(function () {
      if (to === 0) el.style.visibility = 'hidden';
    });
  }

  function setMark(name) { stage.setAttribute('data-step', name); }

  /* ==========================================================
     Voix off (fichiers audio chargés depuis l'appareil)
     mode 'single' : un seul fichier pour tout le film
     mode 'scenes' : un fichier par scène, synchronisé scène par scène
     ========================================================== */
  var voice = { mode: 'none', single: null, singleDur: 0, clips: [], cur: -1, urls: [] };

  function setAudioNote(msg) { if (audioNote) audioNote.textContent = msg; }

  function allAudios() {
    var list = [];
    if (voice.single) list.push(voice.single);
    voice.clips.forEach(function (c) { if (c) list.push(c.a); });
    return list;
  }

  function stopAllAudio() {
    allAudios().forEach(function (a) {
      try { a.pause(); a.currentTime = 0; } catch (e) { /* ignoré */ }
    });
    voice.cur = -1;
  }

  function tryPlay(a) {
    try {
      var p = a.play();
      if (p && p.catch) {
        p.catch(function (err) {
          if (err && err.name === 'AbortError') return;
          setAudioNote('Le navigateur a bloqué le son : cliquez sur « Lecture » ou « Recommencer ».');
        });
      }
    } catch (e) { /* ignoré */ }
  }

  /* À appeler pendant un clic : Safari et iOS n'autorisent ensuite la
     lecture différée que des fichiers déjà « débloqués » par un geste. */
  function unlockAudio() {
    voice.clips.forEach(function (c, i) {
      if (!c || c.unlocked) return;
      c.unlocked = true;
      var a = c.a;
      a.muted = true;
      var restore = function () {
        // on ne coupe que les voix qui ne doivent pas être en train de parler
        if (voice.cur !== i || !playing) {
          a.pause();
          try { a.currentTime = 0; } catch (e) { /* ignoré */ }
        }
        a.muted = false;
      };
      try {
        var p = a.play();
        if (p && p.then) { p.then(restore, function () { a.muted = false; c.unlocked = false; }); }
        else { restore(); }
      } catch (e) {
        a.muted = false;
        c.unlocked = false;
      }
    });
  }

  function clipDur(i) {
    if (voice.mode !== 'scenes') return 0;
    var c = voice.clips[i];
    return c ? c.dur : 0;
  }

  function startClip(i) {
    if (voice.mode !== 'scenes') return;
    voice.clips.forEach(function (c, k) { if (c && k !== i) c.a.pause(); });
    voice.cur = i;
    var c = voice.clips[i];
    if (!c) return;
    c.a.muted = false;
    try { c.a.currentTime = 0; } catch (e) { /* ignoré */ }
    if (playing) tryPlay(c.a);
  }

  function syncAudio() {
    var a = null;
    if (voice.mode === 'single') a = voice.single;
    else if (voice.mode === 'scenes' && voice.cur >= 0 && voice.clips[voice.cur]) a = voice.clips[voice.cur].a;
    if (!a) return;
    if (playing && !a.ended) tryPlay(a); else a.pause();
  }

  /* Charge la voix Charon intégrée (audio/voix-charon/). */
  function loadBuiltinVoice() {
    var loaders = VOICE_FILES.map(function (name, i) {
      var a = new Audio();
      a.preload = 'auto';
      a.src = VOICE_DIR + name;
      return new Promise(function (resolve) {
        var done = false;
        var finish = function (ok) {
          if (done) return;
          done = true;
          var d = (isFinite(a.duration) && a.duration > 0) ? Math.round(a.duration * 1000) : VOICE_DUR[i];
          resolve({ a: a, dur: d, ok: ok });
        };
        a.addEventListener('loadedmetadata', function () { finish(true); });
        a.addEventListener('error', function () { finish(false); });
        setTimeout(function () { finish(true); }, 6000);   // réseau lent : durée mesurée par défaut
      });
    });
    return Promise.all(loaders).then(function (list) {
      if (voice.mode !== 'none') return;   // une autre voix a déjà été chargée
      var okCount = list.filter(function (x) { return x.ok; }).length;
      if (!okCount) {
        setAudioNote('La voix off n’a pas pu être chargée : le film est muet. Rechargez la page.');
        return;
      }
      voice.mode = 'scenes';
      voice.builtin = true;
      voice.clips = list.map(function (x) { return x.ok ? { a: x.a, dur: x.dur, unlocked: false } : null; });
      setAudioNote('Voix off Charon intégrée (sans musique). Lancez le film avec le bouton ▶ sur l’image, son de l’appareil activé.' +
        (okCount < list.length ? ' Attention : ' + (list.length - okCount) + ' fichier(s) de voix illisible(s).' : ''));
    });
  }

  function showStart() { if (startOverlay) startOverlay.hidden = false; }
  function hideStart() { if (startOverlay) startOverlay.hidden = true; }

  function clearVoice() {
    stopAllAudio();
    voice.urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) { /* ignoré */ } });
    voice = { mode: 'none', single: null, singleDur: 0, clips: [], cur: -1, urls: [] };
  }

  function loadVoiceFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    if (files.length !== 1 && files.length !== VOICE.length) {
      setAudioNote('Choisissez ' + VOICE.length + ' fichiers (un par scène, numérotés 1 à ' + VOICE.length + ') ou 1 seul fichier pour tout le film. Vous en avez choisi ' + files.length + '.');
      return;
    }
    files.sort(function (a, b) { return a.name.localeCompare(b.name, 'fr', { numeric: true, sensitivity: 'base' }); });

    clearVoice();
    setAudioNote('Chargement de la voix off…');

    var loaders = files.map(function (f) {
      var url = URL.createObjectURL(f);
      voice.urls.push(url);
      var a = new Audio();
      a.preload = 'auto';
      a.src = url;
      return new Promise(function (resolve) {
        var done = false;
        var finish = function () {
          if (done) return;
          done = true;
          var d = (isFinite(a.duration) && a.duration > 0) ? Math.round(a.duration * 1000) : 0;
          resolve({ a: a, dur: d, name: f.name });
        };
        a.addEventListener('loadedmetadata', finish);
        a.addEventListener('error', finish);
        setTimeout(finish, 8000);
      });
    });

    Promise.all(loaders).then(function (list) {
      var bad = list.filter(function (x) { return !x.dur; }).map(function (x) { return x.name; });
      if (bad.length === list.length) {
        clearVoice();
        setAudioNote('Fichier audio illisible (' + bad.join(', ') + '). Utilisez du MP3, du WAV ou du M4A.');
        return;
      }

      if (list.length === 1) {
        voice.mode = 'single';
        voice.single = list[0].a;
        voice.singleDur = list[0].dur;
      } else {
        voice.mode = 'scenes';
        voice.clips = list.map(function (x) { return x.dur ? { a: x.a, dur: x.dur, unlocked: false } : null; });
      }

      if (btnVoice) {
        btnVoice.textContent = list.length === 1
          ? 'Voix off : ' + (list[0].name.length > 22 ? list[0].name.slice(0, 20) + '…' : list[0].name)
          : 'Voix off : ' + list.length + ' fichiers';
      }

      recompute().then(function () {
        restart(false);
        var msg = list.length === 1
          ? 'Voix off chargée (un seul fichier : la synchronisation scène par scène n\'est pas garantie, préférez ' + VOICE.length + ' fichiers).'
          : 'Voix off chargée : ' + list.map(function (x, i) { return (i + 1) + ' = ' + x.name; }).join(' · ') + '.';
        if (bad.length) msg += ' Illisible : ' + bad.join(', ') + '.';
        msg += ' Cliquez sur « Lecture » pour lancer le film avec la voix. Les fichiers restent sur votre appareil.';
        setAudioNote(msg);
      });
    });
  }

  /* ==========================================================
     Metteur en scène
     dry = true : calcule la durée totale et le minutage des
     scènes sans rien animer.
     ========================================================== */
  function director(dry, token) {
    var acc = 0;
    var chapters = [];
    var vStart = {};

    function guard(p) {
      return p.then(function () { if (token !== runId) throw ABORT; });
    }
    function block(ms, fn) {
      if (dry) { acc += ms; return Promise.resolve(); }
      return guard(fn());
    }
    function fire(fn) {
      if (!dry && token === runId) fn();
    }

    return {
      /* début de la scène i : lance sa voix off */
      voice: function (i) {
        if (dry) { vStart[i] = acc; chapters.push({ t: acc, i: i }); return; }
        if (token !== runId) return;
        vStart[i] = playTime;
        startClip(i);
      },
      /* attend la fin de la voix off de la scène i si elle dure plus longtemps que prévu */
      holdVoice: function (i) {
        var d = clipDur(i);
        if (!d || vStart[i] == null) return Promise.resolve();
        if (dry) { acc += Math.max(0, d + 250 - (acc - vStart[i])); return Promise.resolve(); }
        return guard(addTween(Math.max(0, d + 250 - (playTime - vStart[i]))));
      },
      /* un seul fichier : le carton final reste affiché jusqu'à la fin de l'audio */
      holdSingle: function () {
        if (voice.mode !== 'single' || !voice.singleDur) return Promise.resolve();
        if (dry) { acc = Math.max(acc, voice.singleDur + 300); return Promise.resolve(); }
        return guard(addTween(Math.max(0, voice.singleDur + 300 - playTime)));
      },
      mark: function (name) {
        fire(function () {
          setMark(name);
          if (PAUSE_AT && PAUSE_AT === name) {
            playing = false;
            setPlayLabel();
            syncAudio();
          }
        });
      },
      wait: function (ms) { return block(ms, function () { return addTween(ms); }); },
      show: function (name) { fire(function () { showPageNow(name); }); },
      go: function (name) { return block(740, function () { return switchPage(name); }); },
      cam: function (target, ms) { return block(ms, function () { return startCam(target, ms); }); },
      camBg: function (target, ms) { fire(function () { startCam(target, ms); }); },
      cursorShow: function (pt) { fire(function () { showCursor(pt); }); },
      cursorHide: function () { fire(hideCursor); },
      cursorTo: function (target, ms, opt) { return block(ms, function () { return moveCursor(target, ms, opt); }); },
      click: function (ms) { return block(ms, function () { return clickFx(ms); }); },
      type: function (sel, text, ms) { return block(ms, function () { return typeInto(sel, text, ms); }); },
      choose: function (sel, value) { fire(function () { chooseValue(sel, value); }); },
      submitSim: function () { fire(submitSimulator); },
      lower: function (k, t, x, side) { fire(function () { showLower(k, t, x, side); }); },
      lowerHide: function () { fire(hideLower); },
      urlIn: function () { fire(function () { fade(urlPill, 1, 400, 0); }); },
      titleNow: function (id) { fire(function () { setTitle(id, true); }); },
      titleIn: function (id, ms) { return block(ms, function () { return fadeTitle(id, 1, ms); }); },
      titleOut: function (id, ms) { return block(ms, function () { return fadeTitle(id, 0, ms); }); },
      total: function () { return acc; },
      chapters: chapters
    };
  }

  /* ==========================================================
     LE FILM — scénario de visite guidée (6 scènes)
     ========================================================== */
  var TOP = { x: W / 2, y: H / 2, z: 1 };

  async function film(S) {
    /* ---------- 1. Accueil ---------- */
    S.show('accueil');
    S.titleNow('tcIntro');
    S.mark('ouverture');
    S.voice(0);
    await S.wait(2400);
    S.camBg({ z: 1.06 }, 4000);
    await S.titleOut('tcIntro', 700);
    S.urlIn();
    await S.cam({ sel: '.hero-photo', pad: 30, zmax: 1.8 }, 1800);           // bannière avec le camion
    await S.wait(600);
    S.mark('accueil-camion');
    await S.wait(1200);
    await S.cam({ sel: '.hero-lead', pad: 30, zmax: 2.3 }, 1400);            // 21 agences
    await S.wait(600);
    S.mark('accueil-agences');
    await S.wait(1300);
    await S.cam({ sel: '.hero-price', pad: 24, zmax: 2.6 }, 1200);           // 18 DH/kg
    await S.wait(600);
    S.mark('accueil-prix');
    await S.wait(1100);
    await S.cam({ sel: '.rating-badge', pad: 24, zmax: 2.6 }, 1200);         // 4,4/5 sur Google
    await S.wait(600);
    S.mark('accueil-note');
    await S.wait(1100);
    await S.cam({ els: ['#atouts-section .section-head', '#atouts-section .grid'], pad: 40, zmax: 1.5 }, 2400); // « Pourquoi choisir »
    await S.wait(600);
    S.mark('accueil-atouts');
    await S.wait(1000);
    await S.holdVoice(0);
    await S.cam(TOP, 1400);
    S.cursorShow({ x: 980, y: 560 });
    await S.cursorTo('.hero-link', 900);                                      // « Découvrir nos services »
    await S.click(420);
    await S.go('services');

    /* ---------- 2. Services ---------- */
    S.voice(1);
    S.cursorHide();
    await S.cam({ els: ['.page-banner h1', '.page-banner p'], pad: 60, zmax: 1.8, lt: true }, 1400);
    S.lower('Services', 'Nos prestations', 'Colis · bagages · déménagement · point relais');
    await S.wait(600);
    S.mark('services-intro');
    await S.wait(1300);
    S.lowerHide();
    await S.cam({ sel: '#international .check-list', pad: 30, zmax: 2.1 }, 1600);
    await S.wait(600);
    S.mark('services-liste');
    await S.wait(2400);
    await S.cam({ els: ['#services-list .section-head', '#services-list .grid'], pad: 40, zmax: 1.5 }, 2400);
    await S.wait(600);
    S.mark('services-cartes');
    await S.wait(1600);
    await S.holdVoice(1);
    await S.cam(TOP, 1300);
    S.cursorShow({ x: 1000, y: 470 });
    await S.cursorTo('#main-nav a[href="tarifs.html"]', 1000);
    await S.click(420);
    await S.go('tarifs');

    /* ---------- 3. Tarifs ---------- */
    S.voice(2);
    S.cursorHide();
    S.lower('Tarifs', 'Le simulateur de prix', 'Votre prix en quelques secondes');
    await S.cam({ sel: '.sim-card', pad: 36, zmax: 1.5 }, 1500);
    S.cursorShow({ sel: '.sim-card h2' });
    await S.cursorTo('#sim-destination', 900, { left: true });
    await S.click(360);
    S.choose('#sim-destination', 'agence|Marseille (France)');
    await S.wait(500);
    S.lowerHide();
    await S.cursorTo('#sim-poids', 700, { left: true });
    await S.click(330);
    await S.type('#sim-poids', '20', 450);
    await S.wait(250);
    await S.cursorTo('#simulateur-form button[type="submit"]', 750);
    await S.click(400);
    S.submitSim();
    await S.wait(400);
    S.cursorHide();
    await S.cam({ els: ['#sim-resultat .sim-label', '#sim-resultat .sim-total', '#sim-resultat .sim-detail'], pad: 36, zmax: 2.3, lt: true }, 1500);
    S.lower('Exemple', '20 kg vers Marseille : 360 DH', 'Retrait en agence · 6 à 8 jours');
    await S.wait(700);
    S.mark('tarifs-resultat');
    await S.wait(2600);
    S.lowerHide();
    await S.cam({ els: ['.sim-grid .tarif-card:nth-of-type(2)', '.sim-grid .tarif-card:nth-of-type(3) h2'], pad: 36, zmax: 1.9, lt: true }, 1600);
    S.lower('Point relais', 'Autres villes et pays d’Europe', 'Livraison en point relais');
    await S.wait(700);
    S.mark('tarifs-relais');
    await S.wait(2800);
    await S.holdVoice(2);
    S.lowerHide();
    await S.cam(TOP, 1300);
    S.cursorShow({ x: 1000, y: 470 });
    await S.cursorTo('#main-nav a[href="zone-desservie.html"]', 1000);
    await S.click(420);
    await S.go('destinations');

    /* ---------- 4. Destinations ---------- */
    S.voice(3);
    S.cursorHide();
    await S.cam({ els: ['#europe-section .section-head', '#europe-section .price-box'], pad: 40, zmax: 1.6, lt: true }, 1600);
    S.lower('Destinations', '21 points de retrait', '15 en France · 3 en Belgique · 3 aux Pays-Bas');
    await S.wait(700);
    S.mark('agences-intro');
    await S.wait(1500);
    S.lowerHide();
    await S.cam({ sel: '#europe-section .agencies > .country-card .city-list', pad: 30, zmax: 2.2 }, 1500);
    await S.wait(700);
    S.mark('agences-france');
    await S.wait(1700);
    await S.cam({ sel: '#europe-section .agencies .grid--2', pad: 36, zmax: 1.9 }, 1400);
    await S.wait(700);
    S.mark('agences-be-nl');
    await S.wait(1300);
    await S.holdVoice(3);
    await S.go('demenagement');   // la page Déménagement n'est pas dans le menu : transition directe

    /* ---------- 5. Déménagement ---------- */
    S.voice(4);
    await S.cam({ els: ['.page-banner h1', '.page-banner p'], pad: 60, zmax: 1.8, lt: true }, 1300);
    S.lower('Déménagement', 'Vous partez vivre en Europe ?', 'Tout est expliqué en 4 étapes');
    await S.wait(700);
    S.mark('demenagement-intro');
    await S.wait(1500);
    S.lowerHide();
    await S.cam({ els: ['main .section--gray .section-head', 'main .section--gray .grid--2'], pad: 40, zmax: 1.6 }, 2000);
    await S.wait(700);
    S.mark('demenagement-etapes');
    await S.wait(3000);
    await S.cam({ els: ['main > section:nth-of-type(5) .section-head', 'main > section:nth-of-type(5) .grid--2'], pad: 40, zmax: 1.5 }, 2400);
    await S.wait(700);
    S.mark('demenagement-faq');
    await S.wait(1700);
    await S.holdVoice(4);
    await S.cam(TOP, 1300);
    S.cursorShow({ x: 1000, y: 470 });
    await S.cursorTo('#main-nav a[href="contact.html"]', 1000);
    await S.click(420);
    await S.go('contact');

    /* ---------- 6. Contact ---------- */
    S.voice(5);
    S.cursorHide();
    await S.cam({ els: ['.phone-box', '.phone-box--second'], pad: 30, zmax: 2.0, lt: true }, 1500);
    S.lower('Devis gratuit', '07 07 22 21 05', 'Lundi au samedi · 9h – 19h');
    await S.wait(700);
    S.mark('contact-tel');
    await S.wait(2600);
    S.lowerHide();
    await S.cam({ sel: '.phone-box--whatsapp', pad: 30, zmax: 2.4 }, 1100);
    S.cursorShow({ sel: '.phone-box--whatsapp span' });
    await S.cursorTo('.phone-box--whatsapp strong', 600);
    await S.click(380);
    S.mark('contact-whatsapp');
    await S.wait(500);
    S.cursorHide();
    await S.cam({ els: ['.form-card h2', '#devis-destination'], pad: 44, zmax: 1.6 }, 1300);
    S.cursorShow({ sel: '.form-card h2' });
    await S.cursorTo('#devis-nom', 600, { left: true });
    await S.click(300);
    await S.type('#devis-nom', 'Karim B.', 700);
    await S.cursorTo('#devis-tel', 500, { left: true });
    await S.click(300);
    await S.type('#devis-tel', '06 12 34 56 78', 900);
    await S.wait(300);
    S.mark('contact-formulaire');
    await S.wait(300);
    S.cursorHide();
    await S.cam({ els: ['#notre-agence h2', '#notre-agence .info-list', '#notre-agence .btn'], pad: 36, zmax: 1.8, lt: true }, 1500);
    S.lower('Notre agence', 'Hay Osra, Casablanca', 'Lundi au samedi · 9h – 19h');
    S.cursorShow({ sel: '#notre-agence h2' });
    await S.cursorTo('#notre-agence .btn', 900);                              // bouton « Itinéraire »
    await S.click(400);
    await S.wait(300);
    S.mark('contact-agence');
    await S.wait(1300);
    S.lowerHide();
    S.cursorHide();
    S.camBg({ z: 1 }, 2500);
    await S.titleIn('tcEnd', 800);                                            // « vos affaires protégées »
    await S.wait(500);
    S.mark('fin');
    await S.holdVoice(5);
    await S.holdSingle();
    await S.wait(3000);
  }

  /* ==========================================================
     Rendu
     ========================================================== */
  function fit() {
    var w = stage.clientWidth;
    var h = stage.clientHeight;
    if (!w || !h) return;
    var s = Math.min(w / W, h / H);
    var ox = (w - W * s) / 2;
    var oy = (h - H * s) / 2;
    viewport.style.transform = 'translate(' + ox.toFixed(2) + 'px,' + oy.toFixed(2) + 'px) scale(' + s.toFixed(5) + ')';
  }

  function render() {
    if (active && active.frame) {
      var c = clampCam(cam, active.h || H);
      view.z = c.z;
      view.tx = W / 2 - c.x * c.z;
      view.ty = H / 2 - c.y * c.z;
      active.frame.style.transform = 'translate(' + view.tx.toFixed(2) + 'px,' + view.ty.toFixed(2) + 'px) scale(' + view.z.toFixed(4) + ')';
    }
    var sx = cur.x * view.z + view.tx;
    var sy = cur.y * view.z + view.ty;
    cursorEl.style.opacity = cur.o.toFixed(3);
    cursorEl.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) scale(' + cur.s.toFixed(3) + ')';

    if (total > 0) {
      var t = Math.min(playTime, total);
      bar.style.width = (t / total * 100).toFixed(2) + '%';
      timeEl.textContent = fmt(t) + ' / ' + fmt(total);
    }
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    var dt = ts - lastTs;
    lastTs = ts;
    if (dt > 100) dt = 100;   // onglet en arrière-plan : pas de saut
    if (ready && playing) {
      playTime += dt * SPEED;
      stepTweens();
      stepCam();
    }
    render();
    requestAnimationFrame(loop);
  }

  /* ==========================================================
     Lecture
     ========================================================== */
  function setPlayLabel() {
    if (!btnPlay) return;
    btnPlay.textContent = ended ? 'Revoir' : (playing ? 'Pause' : 'Lecture');
  }

  function resetOverlays() {
    [lt, ltScrim, urlPill, dipEl, rippleEl].forEach(function (el) {
      if (!el) return;
      el._fid = (el._fid || 0) + 1;
      el.style.opacity = '0';
      el.style.transform = '';
    });
    setTitle('tcIntro', false);
    setTitle('tcEnd', false);
    cur.fid++;
    cur.o = 0;
    cur.s = 1;
    cur.x = 980;
    cur.y = 520;
  }

  function resetPages() {
    unmark();
    var t = pages.tarifs;
    if (t && t.doc) {
      var f = t.doc.getElementById('simulateur-form');
      if (f) f.reset();
      var r = t.doc.getElementById('sim-resultat');
      if (r) { r.hidden = true; r.innerHTML = ''; }
    }
    var c = pages.contact;
    if (c && c.doc) {
      var f2 = c.doc.getElementById('devis-form');
      if (f2) f2.reset();
      var st = c.doc.getElementById('form-status');
      if (st) { st.textContent = ''; st.className = 'form-status'; }
    }
    Object.keys(pages).forEach(function (k) {
      var pg = pages[k];
      if (!pg.frame) return;
      pg.frame.style.visibility = 'hidden';
      pg.frame.style.opacity = '0';
      pg.frame.style.height = H + 'px';
      pg.h = 0;
    });
    active = null;
  }

  /* autoplay = false : le film est prêt au début mais en pause */
  function restart(autoplay) {
    if (!ready) return;
    runId++;
    var token = runId;
    tweens = [];
    camAnim = null;
    playTime = 0;
    ended = false;
    playing = autoplay !== false;
    if (playing) hideStart();
    stopAllAudio();
    resetOverlays();
    resetPages();
    cam = { x: W / 2, y: H / 2, z: 1 };
    stage.setAttribute('data-step', 'debut');
    setPlayLabel();
    if (playing) unlockAudio();
    if (playing && voice.mode === 'single' && voice.single) tryPlay(voice.single);
    film(director(false, token)).then(function () {
      if (token !== runId) return;
      ended = true;
      playing = false;
      setPlayLabel();
      if (onFilmEnd) onFilmEnd();
    }).catch(function (err) {
      if (err !== ABORT && window.console) console.error(err);
    });
  }

  function togglePlay() {
    if (!ready) return;
    hideStart();
    if (ended) { restart(true); return; }
    playing = !playing;
    setPlayLabel();
    if (playing) unlockAudio();
    syncAudio();
  }

  function toggleFull() {
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (!fsEl) {
      if (stage.requestFullscreen) stage.requestFullscreen().catch(function () { /* refusé */ });
      else if (stage.webkitRequestFullscreen) stage.webkitRequestFullscreen();
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
  }

  /* ==========================================================
     Panneau « voix off » : texte par scène, minuté sur le film
     ========================================================== */
  var scriptAll = '';

  function copyText(text, done) {
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      done(ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else {
      fallback();
    }
  }

  function renderChapters(list) {
    if (!chaptersEl) return;
    chaptersEl.innerHTML = '';
    var all = [];
    list.forEach(function (c) {
      var v = VOICE[c.i];
      if (!v) return;
      var li = document.createElement('li');

      var row = document.createElement('div');
      row.className = 'vo-row';

      var tm = document.createElement('span');
      tm.className = 'vo-t';
      tm.textContent = fmt(c.t);

      var lb = document.createElement('strong');
      lb.textContent = (c.i + 1) + '. ' + v.label;

      var fl = document.createElement('span');
      fl.className = 'vo-file';
      fl.textContent = 'fichier : ' + v.file;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vo-copy';
      btn.textContent = 'Copier';
      btn.setAttribute('aria-label', 'Copier le texte de la scène ' + (c.i + 1));
      btn.addEventListener('click', function () {
        copyText(v.text, function (ok) {
          btn.textContent = ok ? 'Copié ✓' : 'Copie impossible';
          setTimeout(function () { btn.textContent = 'Copier'; }, 1800);
        });
      });

      row.appendChild(tm);
      row.appendChild(lb);
      row.appendChild(fl);
      row.appendChild(btn);

      var tx = document.createElement('p');
      tx.className = 'vo-x';
      tx.textContent = v.text;

      li.appendChild(row);
      li.appendChild(tx);
      chaptersEl.appendChild(li);
      all.push('Scène ' + (c.i + 1) + ' — ' + v.label + ' (' + fmt(c.t) + ')\n' + v.text);
    });
    scriptAll = all.join('\n\n');
  }

  function recompute() {
    var d = director(true, 0);
    return film(d).then(function () {
      total = d.total();
      renderChapters(d.chapters);
    });
  }

  /* ==========================================================
     Mode enregistrement (téléphone)
     Le film occupe tout l'écran, sans boutons ni texte autour.
     Sur iPhone l'API plein écran n'existe pas pour une page :
     le mode est donc réalisé en CSS (position fixe), avec le
     vrai plein écran en plus quand le navigateur l'autorise.
     ========================================================== */
  function showRecUi() {
    stage.classList.add('rec-ui');
    clearTimeout(recUiTimer);
    recUiTimer = setTimeout(function () { stage.classList.remove('rec-ui'); }, 2500);
  }

  function primeAudio() {
    unlockAudio();
    if (voice.single) {
      var a = voice.single;
      a.muted = true;
      var back = function () {
        a.pause();
        try { a.currentTime = 0; } catch (e) { /* ignoré */ }
        a.muted = false;
      };
      try {
        var p = a.play();
        if (p && p.then) { p.then(back, function () { a.muted = false; }); } else { back(); }
      } catch (e) { a.muted = false; }
    }
  }

  function runCountdown(done) {
    var n = 3;
    clearInterval(countTimer);
    if (recCount) recCount.hidden = false;
    if (recNum) recNum.textContent = n;
    countTimer = setInterval(function () {
      n--;
      if (n <= 0) {
        clearInterval(countTimer);
        countTimer = null;
        if (recCount) recCount.hidden = true;
        done();
        return;
      }
      if (recNum) recNum.textContent = n;
    }, 1000);
  }

  function enterRec(fromGesture) {
    if (recMode) return;
    recMode = true;
    document.body.classList.add('rec-mode');
    if (fromGesture) {
      var root = document.documentElement;
      var req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req) {
        try {
          var p = req.call(root);
          if (p && p.then) {
            p.then(function () {
              if (window.screen && screen.orientation && screen.orientation.lock) {
                screen.orientation.lock('landscape').catch(function () { /* non pris en charge */ });
              }
            }).catch(function () { /* refusé : le mode CSS suffit */ });
          }
        } catch (e) { /* ignoré */ }
      }
    }
    fit();
    if (fromGesture) primeAudio();
    // sans clic (lien ?rec=1) le son serait bloqué : on attend le bouton ▶
    if (!fromGesture) { if (ready) { restart(false); showStart(); } return; }
    if (!ready) { pendingCountdown = true; return; }   // le compte à rebours démarrera après le chargement
    startRecCountdown();
  }

  function startRecCountdown() {
    pendingCountdown = false;
    hideStart();
    restart(false);
    stage.setAttribute('data-step', 'compte-a-rebours');
    runCountdown(function () { if (recMode && ready) restart(true); });
  }

  function exitRec() {
    if (!recMode) return;
    recMode = false;
    pendingCountdown = false;
    clearInterval(countTimer);
    countTimer = null;
    if (recCount) recCount.hidden = true;
    document.body.classList.remove('rec-mode');
    stage.classList.remove('rec-ui');
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) {
      try {
        var ex = document.exitFullscreen || document.webkitExitFullscreen;
        var r = ex.call(document);
        if (r && r.catch) r.catch(function () { /* ignoré */ });
      } catch (e) { /* ignoré */ }
    }
    if (window.screen && screen.orientation && screen.orientation.unlock) {
      try { screen.orientation.unlock(); } catch (e) { /* ignoré */ }
    }
    if (playing) {
      playing = false;
      setPlayLabel();
      syncAudio();
    }
    fit();
  }

  /* ==========================================================
     Télécharger la vidéo (ordinateur)
     Le navigateur enregistre l'onglet (et sa voix off si l'audio
     de l'onglet est partagé) pendant que le film tourne, puis
     télécharge un fichier WebM. Rien n'est envoyé sur internet.
     Chrome / Edge : l'image est recadrée sur le film seul
     (Region Capture). Autres navigateurs : le film passe en
     plein écran dans la page pendant l'enregistrement.
     ========================================================== */
  function setDl(msg) { if (dlState) dlState.textContent = msg; }

  function isMobileDevice() {
    var ua = navigator.userAgent || '';
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
      (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));   // iPad en mode ordinateur
  }

  function dlSupported() {
    var md = navigator.mediaDevices;
    return !!(md && md.getDisplayMedia && window.MediaRecorder);
  }

  function pickMime() {
    var list = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    for (var i = 0; i < list.length; i++) {
      try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) { /* ignoré */ }
    }
    return '';
  }

  function stopDlTracks() {
    if (dl.stream) {
      dl.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { /* ignoré */ } });
    }
    dl.stream = null;
  }

  function resetDlUi() {
    if (btnDl) btnDl.textContent = 'Télécharger la vidéo';
    if (dl.clean) {
      document.body.classList.remove('dl-clean');
      dl.clean = false;
      fit();
    }
  }

  function saveDl() {
    if (dl.saved) return;
    dl.saved = true;
    stopDlTracks();
    resetDlUi();
    if (!dl.chunks.length) {
      setDl('Aucune image enregistrée. Réessayez en choisissant « Cet onglet » dans la fenêtre de partage.');
      return;
    }
    var type = (dl.chunks[0] && dl.chunks[0].type) || 'video/webm';
    var blob = new Blob(dl.chunks, { type: type });
    dl.chunks = [];
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'tazzada-transport-visite-guidee.webm';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
    var mo = (blob.size / 1048576).toFixed(1).replace('.', ',');
    setDl('Vidéo téléchargée : tazzada-transport-visite-guidee.webm (' + mo + ' Mo), dans votre dossier Téléchargements. ' +
      'Pour WhatsApp ou Instagram, convertissez-la en MP4 (par exemple avec CapCut).');
  }

  function finishDl() {
    if (!dl.active) return;
    dl.active = false;
    onFilmEnd = null;
    clearTimeout(dl.endTimer);
    if (dl.rec && dl.rec.state !== 'inactive') {
      try { dl.rec.stop(); } catch (e) { saveDl(); }   // onstop → saveDl
    } else {
      saveDl();
    }
  }

  function startDl() {
    if (dl.active) { finishDl(); return; }              // 2e clic : arrêter et télécharger
    if (isMobileDevice()) {
      setDl('Le téléchargement ne fonctionne pas sur téléphone. Utilisez « Mode enregistrement » avec l’enregistreur d’écran du téléphone, ou un ordinateur (Chrome, Edge ou Firefox).');
      return;
    }
    if (!dlSupported()) {
      setDl('Votre navigateur ne permet pas d’enregistrer la vidéo. Utilisez Chrome, Edge ou Firefox récent sur ordinateur.');
      return;
    }
    if (!ready) { setDl('Patientez : le film est encore en chargement.'); return; }
    if (recMode) exitRec();
    hideStart();

    primeAudio();          // débloque la voix pendant le clic (nécessaire après la fenêtre de partage)
    restart(false);
    setDl('Dans la fenêtre qui s’ouvre, choisissez « Cet onglet » et cochez « Partager aussi l’audio de l’onglet » pour garder la voix, puis cliquez sur « Partager ».');

    var opts = {
      video: { frameRate: 30, displaySurface: 'browser' },
      audio: true,
      preferCurrentTab: true,
      selfBrowserSurface: 'include',
      surfaceSwitching: 'exclude',
      systemAudio: 'include'
    };

    navigator.mediaDevices.getDisplayMedia(opts).then(function (stream) {
      dl.stream = stream;
      var vt = stream.getVideoTracks()[0];
      var crop = Promise.resolve(false);
      if (vt && window.CropTarget && CropTarget.fromElement && vt.cropTo) {
        crop = CropTarget.fromElement(stage)
          .then(function (target) { return vt.cropTo(target).then(function () { return true; }); })
          .catch(function () { return false; });
      }
      return crop.then(function (cropped) {
        if (!cropped) {
          // pas de recadrage possible : le film occupe tout l'onglet pendant l'enregistrement
          document.body.classList.add('dl-clean');
          dl.clean = true;
          fit();
        }

        var mime = pickMime();
        var rec;
        try {
          rec = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 }) : new MediaRecorder(stream);
        } catch (e) {
          rec = new MediaRecorder(stream);
        }
        dl.rec = rec;
        dl.chunks = [];
        dl.saved = false;
        dl.active = true;

        rec.ondataavailable = function (e) { if (e.data && e.data.size) dl.chunks.push(e.data); };
        rec.onstop = saveDl;
        if (vt) vt.addEventListener('ended', function () { if (dl.active) finishDl(); });   // « Arrêter le partage »
        onFilmEnd = function () {
          clearTimeout(dl.endTimer);
          dl.endTimer = setTimeout(function () { if (dl.active) finishDl(); }, 900);
        };

        rec.start(1000);
        if (btnDl) btnDl.textContent = 'Arrêter et télécharger';
        var hasAudio = stream.getAudioTracks().length > 0;
        setDl('Enregistrement en cours (' + fmt(total) + ')… ' +
          (hasAudio ? 'Son inclus. ' : 'Sans son (l’audio de l’onglet n’a pas été partagé). ') +
          'Restez sur cet onglet jusqu’à la fin : le fichier se télécharge tout seul.' +
          (cropped ? '' : ' Pour arrêter avant la fin : touche Échap.'));
        setTimeout(function () { if (dl.active) restart(true); }, 700);
      });
    }).catch(function (err) {
      stopDlTracks();
      dl.active = false;
      resetDlUi();
      setDl(err && err.name === 'NotAllowedError'
        ? 'Enregistrement annulé : le partage de l’onglet a été refusé.'
        : 'Enregistrement impossible (' + (err && err.message ? err.message : 'erreur inconnue') + ').');
    });
  }

  /* ==========================================================
     Écouteurs
     ========================================================== */
  if (btnPlay) btnPlay.addEventListener('click', togglePlay);
  if (btnDl) btnDl.addEventListener('click', startDl);
  if (btnRestart) btnRestart.addEventListener('click', function () { restart(true); });
  if (btnFull) btnFull.addEventListener('click', toggleFull);
  if (btnRec) btnRec.addEventListener('click', function () { enterRec(true); });
  if (recExit) {
    recExit.addEventListener('click', function (e) {
      e.stopPropagation();
      exitRec();
    });
  }
  stage.addEventListener('click', function () {
    // en mode enregistrement, toucher l'écran affiche seulement le bouton ✕
    if (recMode) { showRecUi(); return; }
    togglePlay();
  });

  // bouton ▶ sur l'image : premier lancement (le clic autorise le son)
  if (startOverlay) {
    startOverlay.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!ready) return;
      hideStart();
      if (recMode) { primeAudio(); startRecCountdown(); }
      else { restart(true); }
    });
  }

  if (btnVoice && voFile) {
    btnVoice.addEventListener('click', function () { voFile.click(); });
    voFile.addEventListener('change', function () {
      loadVoiceFiles(voFile.files);
      voFile.value = '';
    });
  }

  if (btnCopy) {
    btnCopy.addEventListener('click', function () {
      if (!scriptAll) return;
      copyText(scriptAll, function (ok) {
        if (copyState) copyState.textContent = ok ? 'Texte copié.' : 'Copie impossible : sélectionnez le texte à la main.';
      });
    });
  }

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (e.key === 'Escape' && dl.active) { finishDl(); return; }
    if (e.key === 'Escape' && recMode) { exitRec(); return; }
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key === ' ' || e.code === 'Space') {
      if (tag === 'button') return;
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'r' || e.key === 'R') {
      restart(true);
    } else if (e.key === 'f' || e.key === 'F') {
      toggleFull();
    }
  });

  window.addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', fit);
  document.addEventListener('webkitfullscreenchange', fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);

  /* ==========================================================
     Démarrage
     ========================================================== */
  fit();
  requestAnimationFrame(loop);
  if (REC_PARAM) enterRec(false);

  var names = Object.keys(PAGES);
  var loaded = 0;
  loadingText.textContent = 'Chargement des pages du site… 0/' + names.length;
  var voiceReady = loadBuiltinVoice().catch(function () { /* film muet si la voix échoue */ });

  Promise.all(names.map(function (n) {
    return loadPage(n).then(function (pg) {
      loaded++;
      loadingText.textContent = 'Chargement des pages du site… ' + loaded + '/' + names.length;
      return pg;
    });
  }).concat([voiceReady]))
    .then(recompute)
    .then(function () {
      ready = true;
      loadingEl.classList.add('is-hidden');
      if (recMode && pendingCountdown) {
        startRecCountdown();          // mode enregistrement lancé par un clic pendant le chargement
      } else if (AUTOSTART) {
        restart(true);                // vérification (?pause=, ?autoplay=1)
      } else {
        restart(false);               // image de départ + bouton ▶ : le clic autorise la voix
        showStart();
      }
    })
    .catch(function (err) {
      var spin = loadingEl.querySelector('.spinner');
      if (spin) spin.style.display = 'none';
      loadingText.textContent = 'Impossible de charger le film (' + (err && err.message ? err.message : 'erreur inconnue') + '). Rechargez la page.';
    });
})();
