/* ============================================================
   MBC - PAGE BOUTIQUE DU CLUB
   ------------------------------------------------------------
   La page WordPress ne contient que ceci (widget HTML Elementor) :

     <link rel="stylesheet" href="https://api.morieres-basket.club/assets/boutique.css">
     <div class="mbc-boutique"></div>
     <script src="https://api.morieres-basket.club/assets/boutique.js" defer></script>

   Attributs facultatifs du conteneur :
     data-titre     titre du bandeau (défaut : "La boutique du club")
     data-intro     phrase sous le titre
     data-exclure   codes produits à masquer, séparés par des virgules ("000,215")
     data-sans-entete  présent = pas de bandeau rouge (si la page a déjà un titre)

   Les produits, visuels et prix viennent de /api/boutique, qui lit
   la boutique partenaire. Rien à mettre à jour à la main : un
   produit ajouté chez le partenaire apparaît ici tout seul.
   ============================================================ */

(function () {
  "use strict";

  /* Le catalogue est lu sur le serveur qui sert ce fichier : en
     production api.morieres-basket.club, sur un aperçu Vercel l'adresse
     de l'aperçu. Une correction se teste donc avant d'être en ligne. */
  var BASE = (function () {
    try { return new URL(document.currentScript.src).origin; }
    catch (e) { return "https://api.morieres-basket.club"; }
  })();
  var LOGO = "https://morieres-basket.club/wp-content/uploads/2025/04/morieres-bc.png";
  var MEDIAS = "https://morieres-basket.club/wp-content/uploads/2026/09/";
  var VITRINE = "https://www.maboutiquedeclub.com/categorie-produit/boutique-de-club/morieres-basket-club/";
  var ORDRE_FAMILLES = ["Hauts", "Sweats", "Vestes", "Bas", "Accessoires", "Cadeau"];
  var FLECHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7h-2V6.41l-9.29 9.3-1.42-1.42 9.3-9.29H14V3zM5 5h6v2H7v10h10v-4h2v6H5V5z"/></svg>';

  function txt(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function prix(v) {
    if (v == null) return "";
    return (Math.round(v * 100) % 100 === 0 ? String(Math.round(v)) : v.toFixed(2).replace(".", ",")) + " €";
  }

  function blocPrix(p) {
    if (p.prixMin == null) return "";
    if (p.prixMax != null && p.prixMax > p.prixMin) {
      return '<p class="mbc-bq-prix"><small>dès</small>' + prix(p.prixMin) + "</p>";
    }
    return '<p class="mbc-bq-prix">' + prix(p.prixMin) + "</p>";
  }

  /* "6 ans à 3XL", ou la taille seule s'il n'y en a qu'une. */
  function blocTailles(t) {
    if (!t || !t.length) return "";
    var plage = t.length === 1 ? t[0] : t[0] + " à " + t[t.length - 1];
    return '<p class="mbc-bq-tailles">Tailles ' + txt(plage) + "</p>";
  }

  function blocCouleurs(p) {
    var c = p.couleurs || [];
    if (c.length < 1) return "";
    return '<div class="mbc-bq-couleurs">' + c.map(function (x) {
      return '<a class="mbc-bq-pastille" href="' + txt(x.url) + '" target="_blank" rel="noopener"' +
        ' title="' + txt(x.nom) + '" aria-label="' + txt(p.nom + " " + x.nom) + '"' +
        ' style="background:' + txt(x.teinte) + '"></a>';
    }).join("") +
    (c.length > 1 ? '<span class="mbc-bq-nbcoul">' + c.length + " coloris</span>" : '<span class="mbc-bq-nbcoul">' + txt(c[0].nom) + "</span>") +
    "</div>";
  }

  function badgeFlocage(f) {
    if (!f) return "";
    var quoi = f.nom && f.numero ? "nom + n°" : f.nom ? "nom" : "n°";
    return '<span class="mbc-bq-flocage" title="Nom et numéro au dos en option, à choisir sur la fiche">Flocage ' + quoi + "</span>";
  }

  function carte(p) {
    var indispo = !p.disponible;
    var lien = ' href="' + txt(p.url) + '" target="_blank" rel="noopener"';
    return (
      '<article class="mbc-bq-carte' + (indispo ? " mbc-bq-indispo" : "") + '" data-famille="' + txt(p.famille) + '">' +
        '<a class="mbc-bq-visuel"' + lien + ' tabindex="-1" aria-hidden="true">' +
          (p.image ? '<img src="' + txt(p.image) + '" alt="" loading="lazy" width="300" height="300">' : "") +
          badgeFlocage(p.flocage) +
        "</a>" +
        '<div class="mbc-bq-corps">' +
          '<h3 class="mbc-bq-nom"><a' + lien + ">" + txt(p.nom) + "</a></h3>" +
          '<span class="mbc-bq-fam">' + txt(p.famille) + "</span>" +
          blocCouleurs(p) +
          blocTailles(p.tailles) +
          blocPrix(p) +
          '<a class="mbc-bq-btn"' + lien + ">" + (indispo ? "Indisponible" : "Commander " + FLECHE) + "</a>" +
        "</div>" +
      "</article>"
    );
  }

  /* ---------- briques des pages équipe (mêmes classes, même rendu) ---------- */

  var ICONES = {
    sac: '<svg viewBox="0 0 24 24"><path d="M7 7V6a5 5 0 0110 0v1h3l1 15H3L4 7h3zm2 0h6V6a3 3 0 00-6 0v1z"/></svg>',
    flocage: '<svg viewBox="0 0 24 24"><path d="M9 2l3 2 3-2 6 3-2 5-2-1v13H7V9L5 10 3 5l6-3z"/></svg>',
    maj: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 017.75 6h-2.1A6 6 0 106 13H9l-4 4-4-4h3a8 8 0 018-9zm8 7l4 4h-3a8 8 0 01-15.75 2h2.1A6 6 0 0018 15h-3l4-4z"/></svg>'
  };

  function bloc(titre, accent, soustitre, corps, alt, sticker) {
    return '<section class="mbc-section' + (alt ? " mbc-section--alt" : "") + '">' +
      '<div class="mbc-wrap">' +
        '<div class="mbc-head">' +
          "<div>" +
            '<h2 class="mbc-titre">' + txt(titre) + " <span>" + txt(accent) + "</span></h2>" +
            (soustitre ? '<p class="mbc-soustitre">' + txt(soustitre) + "</p>" : "") +
          "</div>" +
          (sticker ? '<img class="mbc-sticker-titre" src="' + txt(MEDIAS + sticker) +
            '" alt="" loading="lazy" aria-hidden="true">' : "") +
        "</div>" + corps +
      "</div></section>";
  }

  function entete(titre, intro) {
    return '<header class="mbc-entete"><div class="mbc-wrap">' +
      '<div class="mbc-entete-haut">' +
        '<img src="' + txt(LOGO) + '" alt="Morières Basket Club">' +
        "<div><h1>" + txt(titre) + "</h1>" +
        '<p class="mbc-entete-comp">' + txt(intro) + "</p></div>" +
        '<span class="mbc-entete-saison mbc-bq-compte" hidden></span>' +
      "</div>" +
      '<div class="mbc-entete-bas">' +
        "<span>" + ICONES.sac + "Commande chez notre partenaire Ma Boutique De Club</span>" +
        "<span>" + ICONES.flocage + "Flocage nom et numéro en option</span>" +
        "<span>" + ICONES.maj + "Prix et articles mis à jour automatiquement</span>" +
      "</div></div></header>";
  }

  /* Les trois étapes, en cartes façon "staff". */
  function etapes(vitrine) {
    var e = [
      ["1. Choisis", "Ton article", "Clique sur un produit, ou sur une pastille pour ouvrir directement le bon coloris."],
      ["2. Personnalise", "Taille et flocage", "Sur la fiche du produit : taille, coloris, et si tu veux ton nom et ton numéro au dos."],
      ["3. Commande", "Chez le partenaire", "Paiement et livraison sont gérés par Ma Boutique De Club. Chaque achat soutient le club."]
    ];
    return '<div class="mbc-staff">' + e.map(function (x) {
      return '<div class="mbc-coach"><div class="mbc-coach-n">' + txt(x[0]) + "</div>" +
        '<div class="mbc-coach-r">' + txt(x[1]) + "</div>" +
        '<p class="mbc-coach-x">' + txt(x[2]) + "</p></div>";
    }).join("") + "</div>" +
    '<div class="mbc-boutons mbc-bq-cta">' +
      '<a class="mbc-btn" href="' + txt(vitrine) + '" target="_blank" rel="noopener">' +
        "Toute la boutique " + FLECHE + "</a>" +
    "</div>";
  }

  function attente(titre, detail) {
    return '<div class="mbc-attente">' +
      '<img class="mbc-sticker" src="' + txt(MEDIAS + "sticker-perplexe.png") + '" alt="La mascotte du club" loading="lazy">' +
      '<div class="mbc-attente-txt"><div class="mbc-attente-t">' + txt(titre) + "</div>" +
      "<p>" + txt(detail) + "</p></div></div>";
  }

  function monter(racine) {
    var titre = racine.getAttribute("data-titre") || "Boutique du club";
    var intro = racine.getAttribute("data-intro") ||
      "Tenues et accessoires aux couleurs du MBC, pour les licenciés, les parents et tous les supporters";
    var exclure = (racine.getAttribute("data-exclure") || "").split(",")
      .map(function (s) { return s.trim(); }).filter(Boolean);
    var avecEntete = !racine.hasAttribute("data-sans-entete");

    racine.classList.add("mbc-root");
    racine.innerHTML =
      (avecEntete ? entete(titre, intro) : "") +
      bloc("Nos", "tenues", "Visuels et prix en direct de la boutique partenaire",
        '<div class="mbc-bq-filtres" hidden></div>' +
        '<div class="mbc-bq-grille" aria-busy="true">' +
          new Array(9).join('<div class="mbc-bq-squelette"></div>') +
        "</div>", false, "sticker-fier.png") +
      bloc("Comment", "commander", "Trois étapes, et tu portes les couleurs du club", etapes(VITRINE), true);

    var grille = racine.querySelector(".mbc-bq-grille");
    var filtres = racine.querySelector(".mbc-bq-filtres");
    var compte = racine.querySelector(".mbc-bq-compte");

    fetch(BASE + "/api/boutique")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var produits = (d.produits || []).filter(function (p) { return exclure.indexOf(p.code) === -1; });
        if (!produits.length) throw new Error("vide");

        grille.removeAttribute("aria-busy");
        grille.innerHTML = produits.map(carte).join("");
        if (compte) { compte.textContent = produits.length + " articles"; compte.hidden = false; }

        var presentes = ORDRE_FAMILLES.filter(function (f) {
          return produits.some(function (p) { return p.famille === f; });
        });
        if (presentes.length < 2) return;

        filtres.hidden = false;
        filtres.innerHTML = ["Tout"].concat(presentes).map(function (f, i) {
          return '<button type="button" class="mbc-bq-filtre" aria-pressed="' + (i === 0) + '" data-f="' + txt(f) + '">' + txt(f) + "</button>";
        }).join("");
        filtres.addEventListener("click", function (e) {
          var b = e.target.closest(".mbc-bq-filtre");
          if (!b) return;
          var f = b.getAttribute("data-f");
          filtres.querySelectorAll(".mbc-bq-filtre").forEach(function (x) {
            x.setAttribute("aria-pressed", String(x === b));
          });
          grille.querySelectorAll(".mbc-bq-carte").forEach(function (c) {
            c.hidden = f !== "Tout" && c.getAttribute("data-famille") !== f;
          });
        });
      })
      .catch(function () {
        grille.outerHTML = attente("Catalogue momentanément indisponible",
          "Tous les produits restent disponibles directement chez notre partenaire, avec le bouton ci-dessous.");
      });
  }

  function demarrer() {
    document.querySelectorAll(".mbc-boutique").forEach(monter);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
