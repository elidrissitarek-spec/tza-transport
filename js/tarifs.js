/* Tazzada Transport — simulateur de tarif
   ⚙️ PARAMÈTRES MODIFIABLES : ajustez ces valeurs si vos prix changent. */
(function () {
  'use strict';

  var CONFIG = {
    agenceDhParKg: 18,        // Affaires personnelles vers nos agences (DH/kg)
    agenceMinimumDh: 180,     // Tarif minimum vers nos agences (jusqu'à 10 kg)
    eurVersDh: 10.8,          // Taux de conversion € -> DH utilisé pour l'estimation
    delaiAgence: '6 à 8 jours après le départ du camion',   // Délai affiché pour un retrait en agence
    delaiRelais: '10 à 15 jours après le départ du camion', // Délai affiché pour une livraison en point relais
    tvaBoxtal: 1,             // Coefficient appliqué aux grilles (1 = sans TVA ; mettre 1.20 pour ajouter 20 %)
    poidsMaxRelais: 20,       // 20 kg max par colis en point relais
    fraisTransfertDh: 300,    // Frais fixes point relais par défaut (DH), pour les pays non listés ci-dessous
    forfaitMinimumDh: 700,    // Autres pays de l'UE : prix tout compris minimum PAR ENVOI (jusqu'à 10 kg inclus)
    forfaitDhParKg: 70        // Autres pays de l'UE : DH/kg au-delà de 10 kg (tout compris)
  };

  // Pays qui conservent le calcul détaillé (agence + grille point relais + frais du pays).
  // Allemagne, Belgique (autres villes) et Luxembourg : même tarif que l'Espagne et l'Italie (calcul détaillé, frais du pays 100 DH, même grille).
  // TOUS les autres pays proposés (y compris « Autre pays de l'UE ») : forfait tout compris max(700 ; kg × 70).
  var PAYS_CALCUL_DETAILLE = { france: true, belgique: true, paysbas: true, espagne: true, italie: true, allemagne: true, luxembourg: true };

  // Forfaits tout compris propres à un pays (remplacent le forfait 700 / 70 ci-dessus).
  // Portugal : 50 DH/kg, minimum 500 DH par envoi (jusqu'à 10 kg inclus).
  var FORFAIT_PAYS = { portugal: { minimumDh: 500, dhParKg: 50 } };

  // Frais fixes point relais par pays (DH, par colis). Les pays absents utilisent fraisTransfertDh (300 DH).
  var FRAIS_PAYS = {
    france: 100, espagne: 100, italie: 100, paysbas: 100,
    allemagne: 100, belgique: 100, luxembourg: 100, portugal: 200
  };

  // Grilles point relais (€ HT, départ France)
  // Pour ajouter un pays : copier un bloc, changer le nom, l'offre, le délai et les prix.
  var DESTINATIONS_RELAIS = {
    france: {
      nom: 'une ville de France',
      delai: '2 jours environ',
      grille: [
        { max: 0.25, prix: 2.99 }, { max: 0.5, prix: 3.10 }, { max: 1, prix: 3.66 },
        { max: 2, prix: 4.63 },   { max: 3, prix: 5.10 },   { max: 5, prix: 6.44 },
        { max: 7, prix: 7.85 },   { max: 10, prix: 9.14 },  { max: 15, prix: 11.07 },
        { max: 20, prix: 14.29 }
      ]
    },
    allemagne: {
      nom: "l'Allemagne",
      delai: '4 jours environ',
      // Même grille que l'Espagne et l'Italie
      grille: [
        { max: 0.25, prix: 5.79 }, { max: 0.5, prix: 5.79 }, { max: 1, prix: 6.05 },
        { max: 2, prix: 6.42 },   { max: 3, prix: 9.29 },   { max: 5, prix: 10.04 },
        { max: 7, prix: 11.56 },  { max: 10, prix: 13.07 }, { max: 15, prix: 15.33 },
        { max: 20, prix: 19.11 }
      ]
    },
    autriche: {
      nom: "l'Autriche",
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 5.79 }, { max: 0.5, prix: 5.79 }, { max: 1, prix: 6.05 },
        { max: 2, prix: 6.42 },   { max: 3, prix: 9.29 },   { max: 5, prix: 10.04 },
        { max: 7, prix: 11.56 },  { max: 10, prix: 13.07 }, { max: 15, prix: 15.33 },
        { max: 20, prix: 19.11 }
      ]
    },
    belgique: {
      nom: 'une autre ville de Belgique',
      delai: '4 jours environ',
      // Même grille que l'Espagne et l'Italie
      grille: [
        { max: 0.25, prix: 5.79 }, { max: 0.5, prix: 5.79 }, { max: 1, prix: 6.05 },
        { max: 2, prix: 6.42 },   { max: 3, prix: 9.29 },   { max: 5, prix: 10.04 },
        { max: 7, prix: 11.56 },  { max: 10, prix: 13.07 }, { max: 15, prix: 15.33 },
        { max: 20, prix: 19.11 }
      ]
    },
    croatie: {
      nom: 'la Croatie',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 13.35 }, { max: 0.5, prix: 13.35 }, { max: 1, prix: 13.60 },
        { max: 2, prix: 13.99 },   { max: 3, prix: 16.88 },   { max: 5, prix: 17.64 },
        { max: 7, prix: 19.16 },   { max: 10, prix: 20.69 },  { max: 15, prix: 22.98 },
        { max: 20, prix: 26.79 }
      ]
    },
    danemark: {
      nom: 'le Danemark',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 9.53 }, { max: 0.5, prix: 9.53 }, { max: 1, prix: 9.79 },
        { max: 2, prix: 10.17 },  { max: 3, prix: 13.06 }, { max: 5, prix: 13.83 },
        { max: 7, prix: 15.35 },  { max: 10, prix: 16.88 }, { max: 15, prix: 19.16 },
        { max: 20, prix: 22.98 }
      ]
    },
    espagne: {
      nom: "l'Espagne",
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 5.79 }, { max: 0.5, prix: 5.79 }, { max: 1, prix: 6.05 },
        { max: 2, prix: 6.42 },   { max: 3, prix: 9.29 },   { max: 5, prix: 10.04 },
        { max: 7, prix: 11.56 },  { max: 10, prix: 13.07 }, { max: 15, prix: 15.33 },
        { max: 20, prix: 19.11 }
      ]
    },
    estonie: {
      nom: "l'Estonie",
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 13.35 }, { max: 0.5, prix: 13.35 }, { max: 1, prix: 13.60 },
        { max: 2, prix: 13.99 },   { max: 3, prix: 16.88 },   { max: 5, prix: 17.64 },
        { max: 7, prix: 19.16 },   { max: 10, prix: 20.69 },  { max: 15, prix: 22.98 },
        { max: 20, prix: 26.79 }
      ]
    },
    finlande: {
      nom: 'la Finlande',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 13.35 }, { max: 0.5, prix: 13.35 }, { max: 1, prix: 13.60 },
        { max: 2, prix: 13.99 },   { max: 3, prix: 16.88 },   { max: 5, prix: 17.64 },
        { max: 7, prix: 19.16 },   { max: 10, prix: 20.69 },  { max: 15, prix: 22.98 },
        { max: 20, prix: 26.79 }
      ]
    },
    hongrie: {
      nom: 'la Hongrie',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 8.30 }, { max: 0.5, prix: 8.30 }, { max: 1, prix: 8.56 },
        { max: 2, prix: 8.94 },   { max: 3, prix: 11.83 }, { max: 5, prix: 12.60 },
        { max: 7, prix: 14.12 },  { max: 10, prix: 15.65 }, { max: 15, prix: 17.93 },
        { max: 20, prix: 21.75 }
      ]
    },
    irlande: {
      nom: "l'Irlande",
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 9.53 }, { max: 0.5, prix: 9.53 }, { max: 1, prix: 9.79 },
        { max: 2, prix: 10.17 },  { max: 3, prix: 13.06 }, { max: 5, prix: 13.83 },
        { max: 7, prix: 15.35 },  { max: 10, prix: 16.88 }, { max: 15, prix: 23.59 },
        { max: 20, prix: 27.40 }
      ]
    },
    italie: {
      nom: "l'Italie",
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 5.79 }, { max: 0.5, prix: 5.79 }, { max: 1, prix: 6.05 },
        { max: 2, prix: 6.42 },   { max: 3, prix: 9.29 },   { max: 5, prix: 10.04 },
        { max: 7, prix: 11.56 },  { max: 10, prix: 13.07 }, { max: 15, prix: 15.33 },
        { max: 20, prix: 19.11 }
      ]
    },
    lettonie: {
      nom: 'la Lettonie',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 13.35 }, { max: 0.5, prix: 13.35 }, { max: 1, prix: 13.60 },
        { max: 2, prix: 13.99 },   { max: 3, prix: 16.88 },   { max: 5, prix: 17.64 },
        { max: 7, prix: 19.16 },   { max: 10, prix: 20.69 },  { max: 15, prix: 22.98 },
        { max: 20, prix: 26.79 }
      ]
    },
    lituanie: {
      nom: 'la Lituanie',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 10.52 }, { max: 0.5, prix: 10.52 }, { max: 1, prix: 10.77 },
        { max: 2, prix: 11.16 },   { max: 3, prix: 14.05 },   { max: 5, prix: 14.81 },
        { max: 7, prix: 16.33 },   { max: 10, prix: 17.86 },  { max: 15, prix: 20.15 },
        { max: 20, prix: 23.96 }
      ]
    },
    luxembourg: {
      nom: 'le Luxembourg',
      delai: '4 jours environ',
      // Même grille que l'Espagne et l'Italie
      grille: [
        { max: 0.25, prix: 5.79 }, { max: 0.5, prix: 5.79 }, { max: 1, prix: 6.05 },
        { max: 2, prix: 6.42 },   { max: 3, prix: 9.29 },   { max: 5, prix: 10.04 },
        { max: 7, prix: 11.56 },  { max: 10, prix: 13.07 }, { max: 15, prix: 15.33 },
        { max: 20, prix: 19.11 }
      ]
    },
    paysbas: {
      nom: 'une autre ville des Pays-Bas',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 4.60 }, { max: 0.5, prix: 4.60 }, { max: 1, prix: 4.86 },
        { max: 2, prix: 5.24 },   { max: 3, prix: 8.13 },   { max: 5, prix: 8.89 },
        { max: 7, prix: 10.42 },  { max: 10, prix: 11.94 }, { max: 15, prix: 14.23 },
        { max: 20, prix: 18.04 }
      ]
    },
    pologne: {
      nom: 'la Pologne',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 8.30 }, { max: 0.5, prix: 8.30 }, { max: 1, prix: 8.56 },
        { max: 2, prix: 8.94 },   { max: 3, prix: 11.83 }, { max: 5, prix: 12.60 },
        { max: 7, prix: 14.12 },  { max: 10, prix: 15.65 }, { max: 15, prix: 17.93 },
        { max: 20, prix: 21.75 }
      ]
    },
    portugal: {
      nom: 'le Portugal',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 5.79 }, { max: 0.5, prix: 5.79 }, { max: 1, prix: 6.05 },
        { max: 2, prix: 6.42 },   { max: 3, prix: 9.29 },   { max: 5, prix: 10.04 },
        { max: 7, prix: 11.56 },  { max: 10, prix: 13.07 }, { max: 15, prix: 15.33 },
        { max: 20, prix: 19.11 }
      ]
    },
    tchequie: {
      nom: 'la République tchèque',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 8.30 }, { max: 0.5, prix: 8.30 }, { max: 1, prix: 8.56 },
        { max: 2, prix: 8.94 },   { max: 3, prix: 11.83 }, { max: 5, prix: 12.60 },
        { max: 7, prix: 14.12 },  { max: 10, prix: 15.65 }, { max: 15, prix: 17.93 },
        { max: 20, prix: 21.75 }
      ]
    },
    slovaquie: {
      nom: 'la Slovaquie',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 9.53 }, { max: 0.5, prix: 9.53 }, { max: 1, prix: 9.79 },
        { max: 2, prix: 10.17 },  { max: 3, prix: 13.06 }, { max: 5, prix: 13.83 },
        { max: 7, prix: 15.35 },  { max: 10, prix: 16.88 }, { max: 15, prix: 19.16 },
        { max: 20, prix: 22.98 }
      ]
    },
    slovenie: {
      nom: 'la Slovénie',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 9.53 }, { max: 0.5, prix: 9.53 }, { max: 1, prix: 9.79 },
        { max: 2, prix: 10.17 },  { max: 3, prix: 13.06 }, { max: 5, prix: 13.83 },
        { max: 7, prix: 15.35 },  { max: 10, prix: 16.88 }, { max: 15, prix: 19.16 },
        { max: 20, prix: 22.98 }
      ]
    },
    suede: {
      nom: 'la Suède',
      delai: '4 jours environ',
      grille: [
        { max: 0.25, prix: 10.52 }, { max: 0.5, prix: 10.52 }, { max: 1, prix: 10.77 },
        { max: 2, prix: 11.16 },   { max: 3, prix: 14.05 },   { max: 5, prix: 14.81 },
        { max: 7, prix: 16.33 },   { max: 10, prix: 17.86 },  { max: 15, prix: 20.15 },
        { max: 20, prix: 23.96 }
      ]
    }
  };

  var AGENCES = {
    'France': ['Marseille', 'Toulon', 'Nîmes', 'Avignon', 'Montpellier', 'Lyon', 'Saint-Étienne', 'Mâcon', 'Dijon', 'Metz', 'Nancy', 'Strasbourg', 'Mulhouse', 'Clichy', 'Lille'],
    'Belgique': ['Bruxelles', 'Anvers', 'Liège'],
    'Pays-Bas': ['Amsterdam', 'Rotterdam', 'Utrecht']
  };

  var form = document.getElementById('simulateur-form');
  if (!form) return;
  var destSelect = document.getElementById('sim-destination');
  var poidsInput = document.getElementById('sim-poids');
  var result = document.getElementById('sim-resultat');

  // Construction de la liste des destinations
  Object.keys(AGENCES).forEach(function (pays) {
    var group = document.createElement('optgroup');
    group.label = 'Agence Tazzada — ' + pays;
    AGENCES[pays].forEach(function (ville) {
      var o = document.createElement('option');
      o.value = 'agence|' + ville + ' (' + pays + ')';
      o.textContent = ville;
      group.appendChild(o);
    });
    destSelect.appendChild(group);
  });
  var autres = document.createElement('optgroup');
  autres.label = 'Autres destinations (point relais)';
  [['france', 'Autre ville en France'], ['allemagne', 'Allemagne'], ['autriche', 'Autriche'], ['belgique', 'Autre ville en Belgique'], ['croatie', 'Croatie'], ['danemark', 'Danemark'], ['espagne', 'Espagne'], ['estonie', 'Estonie'], ['finlande', 'Finlande'], ['hongrie', 'Hongrie'], ['irlande', 'Irlande'], ['italie', 'Italie'], ['lettonie', 'Lettonie'], ['lituanie', 'Lituanie'], ['luxembourg', 'Luxembourg'], ['paysbas', 'Autre ville aux Pays-Bas'], ['pologne', 'Pologne'], ['portugal', 'Portugal'], ['tchequie', 'République tchèque'], ['slovaquie', 'Slovaquie'], ['slovenie', 'Slovénie'], ['suede', 'Suède'], ['ue', "Autre pays de l'Union européenne"]].forEach(function (d) {
    var o = document.createElement('option');
    o.value = d[0];
    o.textContent = d[1];
    autres.appendChild(o);
  });
  destSelect.appendChild(autres);

  function dh(n) { return Math.ceil(n).toLocaleString('fr-FR') + ' DH'; }
  function prixBoxtal(grille, kg) {
    for (var i = 0; i < grille.length; i++) if (kg <= grille[i].max) return grille[i].prix;
    return null;
  }
  function lienTexte(dest, kg, estim) {
    return 'je souhaite réserver l\'envoi de ' + kg + ' kg vers ' + dest + (estim ? ', estimation ' + estim : '') + '.';
  }
  function lienReservation(dest, kg, estim) {
    var msg = 'Demande depuis le simulateur : ' + kg + ' kg vers ' + dest + (estim ? ' — estimation ' + estim : '') + '.';
    return 'contact.html?service=colis-europe&msg=' + encodeURIComponent(msg) + '#devis-form';
  }
  function afficher(html) {
    result.innerHTML = html;
    result.hidden = false;
    // Fait défiler jusqu'au résultat pour qu'il soit toujours visible (surtout sur mobile)
    if (result.scrollIntoView) result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  var ACTIONS = function (dest, kg, estim) {
    return '<div class="btn-group sim-actions">' +
      '<a class="btn btn--primary" href="tel:+212707222105">Réserver : 07 07 22 21 05</a>' +
      '<a class="btn btn--primary" href="tel:+212605528279">Ou : 06 05 52 82 79</a>' +
      '<a class="btn btn--whatsapp" target="_blank" rel="noopener" href="https://wa.me/212707222105?text=' + encodeURIComponent('Bonjour Tazzada Transport, ' + lienTexte(dest, kg, estim)) + '">Réserver sur WhatsApp</a>' +
      '<a class="btn btn--secondary" href="' + lienReservation(dest, kg, estim) + '">Envoyer ma demande</a></div>';
  };

  function calculer() {
    var dest = destSelect.value;
    var kg = parseFloat(String(poidsInput.value).replace(',', '.'));
    if (!dest || !kg || kg <= 0) {
      afficher('<p class="sim-erreur">Choisissez une destination et indiquez le poids en kg.</p>');
      return;
    }
    kg = Math.round(kg * 10) / 10;

    if (dest.indexOf('agence|') === 0) {
      var ville = dest.split('|')[1];
      var auKg = kg * CONFIG.agenceDhParKg;
      var total = Math.max(auKg, CONFIG.agenceMinimumDh);
      var detail = auKg < CONFIG.agenceMinimumDh
        ? 'Tarif minimum : ' + CONFIG.agenceMinimumDh + ' DH jusqu\'à 10 kg (au-delà : ' + CONFIG.agenceDhParKg + ' DH/kg)'
        : kg.toLocaleString('fr-FR') + ' kg × ' + CONFIG.agenceDhParKg + ' DH/kg';
      afficher(
        '<p class="sim-label">Estimation — retrait à l\'agence de ' + ville + '</p>' +
        '<p class="sim-total">' + dh(total) + '</p>' +
        '<p class="sim-detail">' + detail + '</p>' +
        '<p class="sim-note">Délai de livraison en agence : ' + CONFIG.delaiAgence + '.</p>' +
        ACTIONS('l\'agence de ' + ville, kg, dh(total))
      );
      return;
    }

    // Au-delà de 20 kg : l'envoi est réparti en colis de 20 kg + un colis pour le reste
    var colis = [];
    var reste = kg;
    while (reste > CONFIG.poidsMaxRelais) { colis.push(CONFIG.poidsMaxRelais); reste = Math.round((reste - CONFIG.poidsMaxRelais) * 10) / 10; }
    if (reste > 0) colis.push(reste);
    var nbColis = colis.length;
    var repartition = nbColis > 1
      ? '<p class="sim-detail">Votre envoi est réparti en ' + nbColis + ' colis : ' +
        colis.map(function (p) { return p.toLocaleString('fr-FR') + ' kg'; }).join(' + ') + '.</p>'
      : '';

    var relais = PAYS_CALCUL_DETAILLE.hasOwnProperty(dest) ? DESTINATIONS_RELAIS[dest] : null;
    if (relais) {
      var libelle = relais.nom + ' (point relais' + (nbColis > 1 ? ', ' + nbColis + ' colis' : '') + ')';
      // Chaque colis est calculé séparément :
      // (18 DH/kg, minimum 180 DH) + prix Boxtal × 10,8 + frais du pays (100 / 200 / 300 DH)
      var frais = FRAIS_PAYS.hasOwnProperty(dest) ? FRAIS_PAYS[dest] : CONFIG.fraisTransfertDh;
      var totalRelais = 0;
      colis.forEach(function (p) {
        var partAgence = Math.max(p * CONFIG.agenceDhParKg, CONFIG.agenceMinimumDh);
        var partRelais = prixBoxtal(relais.grille, p) * CONFIG.tvaBoxtal * CONFIG.eurVersDh;
        totalRelais += partAgence + partRelais + frais;
      });
      afficher(
        '<p class="sim-label">Estimation — livraison en point relais vers ' + relais.nom + '</p>' +
        '<p class="sim-total">' + dh(totalRelais) + '</p>' +
        '<p class="sim-detail">Prix tout compris jusqu\'au point relais de votre destinataire.</p>' + repartition +
        '<p class="sim-note">Délai de livraison en point relais : ' + CONFIG.delaiRelais + '. Maximum ' + CONFIG.poidsMaxRelais + ' kg par colis.</p>' +
        ACTIONS(libelle, kg, dh(totalRelais))
      );
      return;
    }

    // Tous les autres pays (y compris « Autre pays de l'UE ») : prix TOUT COMPRIS, minimum PAR ENVOI.
    // max(700 ; kg × 70) — le poids ayant 1 décimale, kg × 70 = (kg × 10) × 7 (calcul entier, sans erreur d'arrondi).
    var nomPays = DESTINATIONS_RELAIS[dest] ? DESTINATIONS_RELAIS[dest].nom : "un autre pays de l'Union européenne";
    var forfait = FORFAIT_PAYS.hasOwnProperty(dest) ? FORFAIT_PAYS[dest] : { minimumDh: CONFIG.forfaitMinimumDh, dhParKg: CONFIG.forfaitDhParKg };
    var auKgUe = Math.round(kg * 10) * forfait.dhParKg / 10;
    var totalUe = Math.max(forfait.minimumDh, auKgUe);
    var detailUe = auKgUe <= forfait.minimumDh
      ? 'Tarif minimum : ' + forfait.minimumDh + ' DH jusqu\'à 10 kg (au-delà : ' + forfait.dhParKg + ' DH/kg).'
      : kg.toLocaleString('fr-FR') + ' kg × ' + forfait.dhParKg + ' DH/kg.';
    var libelleUe = nomPays + ' (point relais' + (nbColis > 1 ? ', ' + nbColis + ' colis' : '') + ')';
    afficher(
      '<p class="sim-label">Estimation — livraison en point relais vers ' + nomPays + '</p>' +
      '<p class="sim-total">' + dh(totalUe) + '</p>' +
      '<p class="sim-detail">Prix tout compris jusqu\'au point relais de votre destinataire. ' + detailUe + '</p>' + repartition +
      '<p class="sim-note">Délai de livraison en point relais : ' + CONFIG.delaiRelais + '. Maximum ' + CONFIG.poidsMaxRelais + ' kg par colis.</p>' +
      ACTIONS(libelleUe, kg, dh(totalUe))
    );
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); calculer(); });
})();
