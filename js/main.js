/* Tazzada Transport — scripts du site (léger, sans dépendance) */
(function () {
  'use strict';

  // ---- Menu mobile ----
  var toggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }


  // ---- Suivi des conversions Google Ads ----
  function gadsConv(sendTo) {
    if (typeof window.gtag === 'function') window.gtag('event', 'conversion', { send_to: sendTo });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.indexOf('wa.me/') !== -1 || href.indexOf('api.whatsapp.com') !== -1) gadsConv('AW-18517532761/kKBQCI6P_64dENnA7P1E');
    else if (href.indexOf('tel:') === 0) gadsConv('AW-18517532761/6AXVCNSs4K8dENnA7P1E');
  }, true);

  // ---- Bandeau « Pas d'envoi national » (toutes les pages) ----
  if (!document.getElementById('tza-no-national')) {
    var bn = document.createElement('div');
    bn.id = 'tza-no-national';
    bn.setAttribute('role', 'note');
    bn.innerHTML = '\u26A0\uFE0F <strong>Nous ne faisons pas d\'envoi national au Maroc.</strong> Uniquement de Casablanca vers l\'Europe (France, Belgique, Pays-Bas, point relais UE). <span lang="ar" dir="rtl">\u0644\u0627 \u0646\u0642\u0648\u0645 \u0628\u0627\u0644\u0625\u0631\u0633\u0627\u0644 \u062F\u0627\u062E\u0644 \u0627\u0644\u0645\u063A\u0631\u0628</span>';
    bn.style.cssText = 'background:#fff3cd;color:#664d03;border-bottom:2px solid #ffda6a;padding:10px 16px;text-align:center;font-size:15px;line-height:1.4;';
    document.body.insertBefore(bn, document.body.firstChild);
  }

  // ---- Bouton WhatsApp flottant (toutes les pages) ----
  // Numéro WhatsApp au format international, sans + ni espaces
  var WHATSAPP_NUMERO = '212707222105';
  var waMsg = encodeURIComponent('Bonjour, je souhaite envoyer depuis Casablanca vers : [PAYS + VILLE en Europe]. Type : [colis / bagages / déménagement]. Poids approximatif : [ ] kg.');
  var wa = document.createElement('a');
  wa.className = 'whatsapp-float';
  wa.href = 'https://wa.me/' + WHATSAPP_NUMERO + '?text=' + waMsg;
  wa.target = '_blank';
  wa.rel = 'noopener';
  wa.setAttribute('aria-label', 'Nous écrire sur WhatsApp');
  wa.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.9-1.6l-.4-.3-3.8 1.2 1.2-3.7-.3-.4a10.4 10.4 0 01-1.7-5.8C5.1 10 10 5.3 16 5.3S26.9 10 26.9 15.8 22 26.4 16 26.4zm6-7.8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6.3-.5c.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.2 1.4 3.4c.2.2 2.4 3.6 5.8 5 .8.4 1.4.6 1.9.7.8.3 1.5.2 2.1.1.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.1-.3-.2-.6-.3z"/></svg><span>WhatsApp</span>';
  document.body.appendChild(wa);

  // Sur mobile, le bouton WhatsApp rond est écrit directement dans la barre du bas (HTML).

  // ---- Année du pied de page ----
  var year = document.getElementById('footer-year');
  if (year) year.textContent = new Date().getFullYear();

  // ---- Pré-sélection du type de prestation via ?service= ----
  var select = document.getElementById('devis-type');
  if (select) {
    var param = new URLSearchParams(window.location.search).get('service');
    var map = {
      international: "Envoi de colis vers l'Europe",
      'colis-europe': "Envoi de colis vers l'Europe",
      bagages: "Envoi de bagages vers l'Europe",
      'demenagement-international': 'Déménagement Maroc – Europe',
      autre: 'Autre'
    };
    if (param && map[param]) select.value = map[param];
    var msgParam = new URLSearchParams(window.location.search).get('msg');
    var msgField = document.getElementById('devis-message');
    if (msgParam && msgField) msgField.value = msgParam.slice(0, 500);
  }

  // ---- Suivi Analytics des contacts (téléphone, WhatsApp) ----
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || typeof gtag !== 'function') return;
    var h = a.getAttribute('href') || '';
    if (h.indexOf('tel:') === 0) gtag('event', 'contact_telephone', { page: location.pathname });
    else if (h.indexOf('wa.me/') !== -1 || h.indexOf('api.whatsapp.com') !== -1) gtag('event', 'contact_whatsapp', { page: location.pathname });
  });

  // ---- Formulaire de devis ----
  var form = document.getElementById('devis-form');
  if (!form) return;
  var status = document.getElementById('form-status');
  var submitBtn = document.getElementById('devis-submit');

  function showStatus(type, msg) {
    status.className = 'form-status ' + (type === 'ok' ? 'is-success' : 'is-error');
    status.textContent = msg;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = {
      nom: form.nom.value.trim(),
      telephone: form.telephone.value.trim(),
      type_prestation: form.type_prestation.value,
      destination: form.destination ? form.destination.value : '',
      message: form.message.value.trim(),
      statut: 'Nouveau'
    };
    if (!data.nom || !data.telephone || !data.type_prestation || (form.destination && !data.destination)) {
      showStatus('err', 'Merci de renseigner votre nom, votre téléphone, le type de prestation et le pays de destination en Europe.');
      return;
    }
    if (!/^[+0-9 ().-]{8,20}$/.test(data.telephone)) {
      showStatus('err', 'Le numéro de téléphone semble invalide. Exemple : 06 12 34 56 78');
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Envoi en cours…';

    var lignes = [
      'Demande de devis — tza-transport.com',
      'Nom : ' + data.nom,
      'Téléphone : ' + data.telephone,
      'Prestation : ' + data.type_prestation
    ];
    if (data.destination) lignes.push('Destination : ' + data.destination);
    if (data.message) lignes.push('Message : ' + data.message);
    var texte = lignes.join('\n');
    var waUrl = 'https://wa.me/212707222105?text=' + encodeURIComponent(texte);

    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        access_key: '93704d5b-a114-4665-8dd9-2e72cbf6fd23',
        subject: 'Demande de devis — ' + data.nom,
        from_name: 'Site tza-transport.com',
        nom: data.nom,
        telephone: data.telephone,
        type_prestation: data.type_prestation,
        destination: data.destination,
        message: data.message,
        botcheck: ''
      })
    }).then(function (r) {
      return r.json();
    }).then(function (res) {
      if (!res || res.success !== true) throw new Error('refus');
      if (typeof gtag === 'function') gtag('event', 'generate_lead', { form: 'devis', page: location.pathname });
      gadsConv('AW-18517532761/3xbzCL2U_64dENnA7P1E');
      form.reset();
      showStatus('ok', 'Merci ! Votre demande de devis a bien été envoyée. Nous vous rappelons rapidement (Lun–Sam, 9h–19h). Pour une réponse immédiate : 07 07 22 21 05 ou 06 05 52 82 79.');
    }).catch(function () {
      if (typeof gtag === 'function') gtag('event', 'whatsapp_fallback', { form: 'devis', page: location.pathname });
      window.open(waUrl, '_blank');
      showStatus('ok', 'Votre demande est prête dans WhatsApp : appuyez sur Envoyer. Si WhatsApp ne s\'ouvre pas, appelez le 07 07 22 21 05.');
    }).finally(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Envoyer ma demande de devis';
    });

  });
})();
