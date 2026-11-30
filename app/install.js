/* Tazzada Transport — application installable (PWA)
   - enregistre le service worker (rend l'app installable)
   - affiche un bandeau « Installer l'application » sur téléphone
   - Android/Chrome : bouton d'installation natif
   - iPhone/Safari : explications (Partager → Sur l'écran d'accueil) */
(function () {
  'use strict';

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      // Uniquement sur le site en ligne (l'app est servie sous /app/)
      if (location.pathname.indexOf('/app/') === 0) {
        navigator.serviceWorker.register('/app/sw.js', { scope: '/app/', updateViaCache: 'none' })
          .then(function (reg) { reg.update().catch(function () {}); })
          .catch(function () {});
        // Quand une nouvelle version prend le relais, on recharge une fois la page
        var reloaded = false;
        navigator.serviceWorker.addEventListener('controllerchange', function () {
          if (reloaded) return; reloaded = true; location.reload();
        });
      }
    });
  }

  var bar = document.getElementById('installBar');
  var btn = document.getElementById('installBtn');
  var closeBtn = document.getElementById('installClose');
  var dlg = document.getElementById('dlgInstall');
  var steps = document.getElementById('installSteps');
  if (!bar || !btn) return;

  var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) return; // déjà installée et ouverte comme une app

  var ua = navigator.userAgent || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isMobile = isIOS || /android|mobile/i.test(ua);
  var KEY = 'tazzada_install_ferme';
  var dismissedAt = 0;
  try { dismissedAt = +localStorage.getItem(KEY) || 0; } catch (e) {}
  var recentlyClosed = Date.now() - dismissedAt < 7 * 24 * 3600 * 1000; // 7 jours

  var deferred = null;

  function show() { if (!recentlyClosed) bar.hidden = false; }
  function hide() { bar.hidden = true; }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    show();
  });

  window.addEventListener('appinstalled', function () {
    hide();
    deferred = null;
  });

  // iPhone ou Android sans invite native : on montre quand même le bandeau
  if (isMobile) setTimeout(function () { if (!deferred) show(); }, 1500);

  btn.addEventListener('click', function () {
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.finally(function () { deferred = null; hide(); });
      return;
    }
    steps.innerHTML = isIOS
      ? '<ol><li>Ouvrez cette page dans <strong>Safari</strong>.</li>' +
        '<li>Touchez le bouton <strong>Partager</strong> (carré avec une flèche vers le haut), en bas de l\'écran.</li>' +
        '<li>Choisissez <strong>« Sur l\'écran d\'accueil »</strong>, puis <strong>Ajouter</strong>.</li></ol>' +
        '<p>L\'icône TAZZADA TRANSPORT apparaît sur votre écran d\'accueil.</p>'
      : '<ol><li>Ouvrez cette page dans <strong>Chrome</strong>.</li>' +
        '<li>Touchez le menu <strong>⋮</strong> en haut à droite.</li>' +
        '<li>Choisissez <strong>« Installer l\'application »</strong> ou <strong>« Ajouter à l\'écran d\'accueil »</strong>.</li></ol>' +
        '<p>L\'icône TAZZADA TRANSPORT apparaît sur votre écran d\'accueil.</p>';
    if (dlg && dlg.showModal) dlg.showModal();
  });

  closeBtn.addEventListener('click', function () {
    hide();
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  });
})();
