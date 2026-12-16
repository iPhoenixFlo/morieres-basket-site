/* ============================================================
   MBC - BANDEAU "BOUTIQUE DU CLUB" DE LA PAGE D'ACCUEIL
   ------------------------------------------------------------
   À coller dans un widget HTML Elementor de l'accueil :

     <link rel="stylesheet" href="https://api.morieres-basket.club/assets/bandeau-boutique.css">
     <div class="mbc-bandeau-boutique"></div>
     <script src="https://api.morieres-basket.club/assets/bandeau-boutique.js" defer></script>

   Attributs facultatifs :
     data-lien      page boutique du site (défaut : /boutique/)
     data-produits  codes des 3 produits à montrer (défaut : "001,050,091",
                    t-shirt, sweat, veste Teddy). Un code absent du
                    catalogue est remplacé par le produit suivant.

   Le texte s'affiche tout de suite ; les visuels, le nombre
   d'articles et le prix d'entrée arrivent du catalogue en direct.
   ============================================================ */

(function () {
  "use strict";

  var BASE = (function () {
    try { return new URL(document.currentScript.src).origin; }
    catch (e) { return "https://api.morieres-basket.club"; }
  })();

  var ICONES = {
    euro: '<svg viewBox="0 0 24 24"><path d="M15 4a8 8 0 016 2.7l-1.5 1.4A6 6 0 0010.3 10H16v2H10a6 6 0 000 0v0h6v2h-5.7a6 6 0 009.2 1.9L21 17.3A8 8 0 018.2 14H5v-2h3a8 8 0 010 0V12H5v-2h3.2A8 8 0 0115 4z"/></svg>',
    flocage: '<svg viewBox="0 0 24 24"><path d="M9 2l3 2 3-2 6 3-2 5-2-1v13H7V9L5 10 3 5l6-3z"/></svg>',
    sac: '<svg viewBox="0 0 24 24"><path d="M7 7V6a5 5 0 0110 0v1h3l1 15H3L4 7h3zm2 0h6V6a3 3 0 00-6 0v1z"/></svg>',
    fleche: '<svg viewBox="0 0 24 24"><path d="M13.2 5.3l1.4-1.4L22.7 12l-8.1 8.1-1.4-1.4 5.7-5.7H2v-2h16.9z"/></svg>'
  };

  function txt(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function prix(v) {
    return (Math.round(v * 100) % 100 === 0 ? String(Math.round(v)) : v.toFixed(2).replace(".", ",")) + " €";
  }

  function monter(racine) {
    var lien = racine.getAttribute("data-lien") || "/boutique/";
    var voulus = (racine.getAttribute("data-produits") || "001,050,091").split(",")
      .map(function (s) { return s.trim(); }).filter(Boolean);

    racine.innerHTML =
      '<section class="mbcbq" aria-label="La boutique du club"><div class="mbcbq-wrap">' +
        '<div class="mbcbq-txt">' +
          '<span class="mbcbq-sur">La boutique du club</span>' +
          '<h2 class="mbcbq-t">Porte les <span>couleurs</span></h2>' +
          '<p class="mbcbq-p">T-shirts, sweats, vestes et sacs aux couleurs du MBC, pour les joueurs, ' +
            "les parents et tous les supporters. Floqués à ton nom et ton numéro si tu le souhaites.</p>" +
          '<ul class="mbcbq-points">' +
            '<li class="mbcbq-dès" hidden>' + ICONES.euro + "<span></span></li>" +
            "<li>" + ICONES.flocage + "Flocage nom + n°</li>" +
            '<li class="mbcbq-nb" hidden>' + ICONES.sac + "<span></span></li>" +
          "</ul>" +
          '<div class="mbcbq-boutons">' +
            '<a class="mbcbq-btn" href="' + txt(lien) + '">Voir la boutique ' + ICONES.fleche + "</a>" +
            '<span class="mbcbq-note">Commande en ligne chez notre partenaire</span>' +
          "</div>" +
        "</div>" +
        '<a class="mbcbq-vitrine" href="' + txt(lien) + '" aria-label="Voir la boutique" hidden></a>' +
      "</div></section>";

    fetch(BASE + "/api/boutique")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var produits = (d.produits || []).filter(function (p) { return p.image && p.famille !== "Cadeau"; });
        if (!produits.length) return;

        var min = Math.min.apply(null, produits.map(function (p) { return p.prixMin; }).filter(function (v) { return v != null; }));
        if (isFinite(min)) {
          var des = racine.querySelector(".mbcbq-dès");
          des.querySelector("span").textContent = "Dès " + prix(min);
          des.hidden = false;
        }
        var nb = racine.querySelector(".mbcbq-nb");
        nb.querySelector("span").textContent = (d.produits || []).length + " articles";
        nb.hidden = false;

        /* Les produits demandés, complétés si l'un d'eux a disparu. */
        var choix = voulus.map(function (c) {
          return produits.filter(function (p) { return p.code === c; })[0];
        }).filter(Boolean);
        produits.forEach(function (p) { if (choix.length < 3 && choix.indexOf(p) === -1) choix.push(p); });
        /* Le produit du milieu est le plus en avant : on y met le premier. */
        var ordre = [choix[1], choix[0], choix[2]].filter(Boolean);

        var vitrine = racine.querySelector(".mbcbq-vitrine");
        vitrine.innerHTML = ordre.map(function (p) {
          return '<span class="mbcbq-prod"><img src="' + txt(p.image) + '" alt="' + txt(p.nom) + '" loading="lazy">' +
            (p.prixMin != null ? '<span class="mbcbq-prix">' + prix(p.prixMin) + "</span>" : "") + "</span>";
        }).join("");
        vitrine.hidden = false;
      })
      .catch(function () { /* le bandeau reste valable sans visuels */ });
  }

  function demarrer() {
    document.querySelectorAll(".mbc-bandeau-boutique").forEach(monter);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
