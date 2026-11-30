/* Tazzada Transport — Pixel Meta + API Conversions, avec consentement cookies */
(function () {
  'use strict';
  var PIXEL_ID = '1635645148062969';
  var CAPI_URL = 'https://abnpivhq.gensparkclaw.com/capi/event';
  var KEY = 'tza_consent_v1'; // 'oui' | 'non'

  function getConsent() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setConsent(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function uid() { return 'tza-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }
  function cookie(n) { var m = document.cookie.match('(?:^|; )' + n + '=([^;]*)'); return m ? decodeURIComponent(m[1]) : ''; }

  var ready = false;
  function loadPixel() {
    if (ready) return; ready = true;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', PIXEL_ID);
    track('PageView');
  }

  // Envoie l'événement au navigateur (Pixel) ET au serveur (API Conversions), avec le même identifiant pour éviter les doublons
  function track(name, label) {
    if (!ready) return;
    var id = uid();
    var params = label ? { content_name: label } : {};
    window.fbq('track', name, params, { eventID: id });
    setTimeout(function () {
      try {
        var body = JSON.stringify({ event_name: name, event_id: id, url: location.href, fbp: cookie('_fbp'), fbc: cookie('_fbc') || fbcFromUrl(), content_name: label || '' });
        if (navigator.sendBeacon) navigator.sendBeacon(CAPI_URL, new Blob([body], { type: 'text/plain' }));
        else fetch(CAPI_URL, { method: 'POST', body: body, keepalive: true, mode: 'cors' });
      } catch (e) {}
    }, 400);
  }
  function fbcFromUrl() { var c = new URLSearchParams(location.search).get('fbclid'); return c ? 'fb.1.' + Date.now() + '.' + c : ''; }
  window.tzaTrack = track;

  // Clics WhatsApp et téléphone = Contact
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (h.indexOf('wa.me/') !== -1 || h.indexOf('api.whatsapp.com') !== -1) track('Contact', 'WhatsApp');
    else if (h.indexOf('tel:') === 0) track('Contact', 'Appel');
  }, true);

  // Demande de devis envoyée = Lead (détectée quand le message de succès s'affiche)
  var st = document.getElementById('form-status');
  if (st && window.MutationObserver) {
    new MutationObserver(function () { if (st.classList.contains('is-success')) track('Lead', 'Demande de devis'); })
      .observe(st, { attributes: true, attributeFilter: ['class'] });
  }

  // Bandeau cookies
  function banner() {
    var b = document.createElement('div');
    b.id = 'tza-cookies';
    b.setAttribute('role', 'dialog');
    b.setAttribute('aria-label', 'Cookies');
    var mb = document.querySelector('.mobile-call-bar'); var off = (mb && mb.offsetHeight) ? mb.offsetHeight + 10 : 12;
    b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:' + off + 'px;z-index:9999;max-width:560px;margin:0 auto;background:#1B2A4A;color:#fff;border-radius:10px;padding:14px 16px;box-shadow:0 6px 24px rgba(0,0,0,.25);font-size:14px;line-height:1.45;';
    b.innerHTML = 'Nous utilisons des cookies pour mesurer l\'efficacité de nos publicités Facebook, Instagram et Google. ' +
      '<a href="politique-de-confidentialite.html" style="color:#ffd27a;text-decoration:underline">En savoir plus</a>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">' +
      '<button type="button" data-c="non" style="background:transparent;color:#fff;border:1px solid rgba(255,255,255,.6);border-radius:6px;padding:8px 14px;cursor:pointer;font:inherit">Refuser</button>' +
      '<button type="button" data-c="oui" style="background:#F28C28;color:#fff;border:0;border-radius:6px;padding:8px 14px;cursor:pointer;font:inherit;font-weight:600">Accepter</button></div>';
    b.addEventListener('click', function (e) {
      var v = e.target.getAttribute && e.target.getAttribute('data-c');
      if (!v) return;
      setConsent(v); b.remove();
      if (v === 'oui') loadPixel();
    });
    document.body.appendChild(b);
  }

  var c = getConsent();
  if (c === 'oui') loadPixel();
  else if (c !== 'non') banner();

  // Lien « Gérer les cookies » (pied de page / politique) : <a href="#cookies" data-tza-cookies>
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('[data-tza-cookies]') : null;
    if (!a) return; e.preventDefault();
    try { localStorage.removeItem(KEY); } catch (x) {}
    if (!document.getElementById('tza-cookies')) banner();
  });
})();
