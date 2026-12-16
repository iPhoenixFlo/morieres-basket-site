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
          '<p class="mbc-bq-fam">' + txt(p.famille) + "</p>" +
          '<h3 class="mbc-bq-nom"><a' + lien + ">" + txt(p.nom) + "</a></h3>" +
          blocCouleurs(p) +
          blocTailles(p.tailles) +
          blocPrix(p) +
          '<a class="mbc-bq-btn"' + lien + ">" + (indispo ? "Indisponible" : "Commander " + FLECHE) + "</a>" +
        "</div>" +
      "</article>"
    );
  }

  function pied(vitrine) {
    return (
      '<div class="mbc-bq-pied">' +
        "<p>Tailles, commande, paiement et livraison se font chez notre partenaire <strong>Ma Boutique De Club</strong>." +
        " Chaque achat soutient le club.</p>" +
        '<a class="mbc-bq-lien" href="' + txt(vitrine) + '" target="_blank" rel="noopener">Toute la boutique</a>' +
      "</div>"
    );
  }

  function monter(racine) {
    var titre = racine.getAttribute("data-titre") || "La boutique du club";
    var intro = racine.getAttribute("data-intro") ||
      "Tenues et accessoires aux couleurs du MBC, pour les licenciés, les parents et tous les supporters.";
    var exclure = (racine.getAttribute("data-exclure") || "").split(",")
      .map(function (s) { return s.trim(); }).filter(Boolean);
    var avecEntete = !racine.hasAttribute("data-sans-entete");

    racine.classList.add("mbc-root");
    racine.innerHTML =
      (avecEntete
        ? '<div class="mbc-bq-entete"><div class="mbc-wrap"><h2>' + txt(titre) + "</h2><p>" + txt(intro) + "</p></div></div>"
        : "") +
      '<div class="mbc-wrap"><div class="mbc-bq-filtres" hidden></div>' +
      '<div class="mbc-bq-grille" aria-busy="true">' +
        new Array(9).join('<div class="mbc-bq-squelette"></div>') +
      "</div>" + pied(VITRINE) + "</div>";

    var grille = racine.querySelector(".mbc-bq-grille");
    var filtres = racine.querySelector(".mbc-bq-filtres");

    fetch(BASE + "/api/boutique")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var produits = (d.produits || []).filter(function (p) { return exclure.indexOf(p.code) === -1; });
        if (!produits.length) throw new Error("vide");

        grille.removeAttribute("aria-busy");
        grille.innerHTML = produits.map(carte).join("");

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
        grille.removeAttribute("aria-busy");
        grille.outerHTML =
          '<div class="mbc-bq-attente">Le catalogue est momentanément indisponible. ' +
          "Retrouvez tous les produits directement chez notre partenaire.</div>";
      });
  }

  function demarrer() {
    document.querySelectorAll(".mbc-boutique").forEach(monter);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
