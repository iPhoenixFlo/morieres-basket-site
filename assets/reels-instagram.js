/* ============================================================
   MBC - SECTION « NOS REELS » DE L'ACCUEIL
   ------------------------------------------------------------
   À coller dans le widget HTML de l'accueil :

     <link rel="stylesheet" href="https://api.morieres-basket.club/assets/reels-instagram.css">
     <div class="mbc-reels"></div>
     <script src="https://api.morieres-basket.club/assets/reels-instagram.js" defer></script>

   Attribut facultatif : data-max (6 par défaut, 3 à 10).

   Seules les vignettes se chargent avec la page : aucune vidéo
   n'est téléchargée tant que le visiteur ne clique pas. Au clic,
   le reel s'ouvre dans une fenêtre avec le lecteur d'Instagram
   (les vidéos d'Instagram ne peuvent pas être lues ailleurs que
   dans leur lecteur). Sans reel disponible, la section n'apparaît pas.
   ============================================================ */

(function () {
  "use strict";

  var BASE = (function () {
    try { return new URL(document.currentScript.src).origin; }
    catch (e) { return "https://api.morieres-basket.club"; }
  })();

  var PICTO_IG = '<svg viewBox="0 0 24 24"><path d="M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.17 8.8 2.16 12 2.16zm0 5.68a4.16 4.16 0 100 8.32 4.16 4.16 0 000-8.32zm0 6.86a2.7 2.7 0 110-5.4 2.7 2.7 0 010 5.4zm5.29-6.98a.97.97 0 11-1.94 0 .97.97 0 011.94 0z"/></svg>';
  var PICTO_LECTURE = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';

  function txt(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // Adresse du lecteur intégrable d'Instagram, tirée du lien du reel
  function lecteur(lien) {
    var m = String(lien || "").match(/instagram\.com\/(reels?|p|tv)\/([A-Za-z0-9_-]+)/);
    return m ? "https://www.instagram.com/" + (m[1] === "reels" ? "reel" : m[1]) + "/" + m[2] + "/embed/" : null;
  }

  var ouverte = null, retour = null;
  var fermer = function () {
    if (!ouverte) return;
    ouverte.remove(); ouverte = null;
    document.removeEventListener("keydown", clavier);
    document.documentElement.style.overflow = "";
    if (retour) retour.focus();
  };
  function clavier(e) { if (e.key === "Escape") fermer(); }
  function ouvrir(p, bouton) {
    var src = lecteur(p.lien);
    if (!src) { window.open(p.lien, "_blank", "noopener"); return; }
    retour = bouton;
    ouverte = document.createElement("div");
    ouverte.className = "mbcrl-fond";
    ouverte.setAttribute("role", "dialog");
    ouverte.setAttribute("aria-modal", "true");
    ouverte.setAttribute("aria-label", "Reel Instagram du club");
    ouverte.innerHTML =
      '<div class="mbcrl-boite">' +
        '<button type="button" class="mbcrl-fermer" aria-label="Fermer">&times;</button>' +
        '<iframe src="' + txt(src) + '" title="' + txt(p.titre || "Reel du club") + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>' +
      "</div>";
    ouverte.addEventListener("click", function (e) { if (e.target === ouverte) fermer(); });
    ouverte.querySelector(".mbcrl-fermer").addEventListener("click", fermer);
    document.addEventListener("keydown", clavier);
    document.documentElement.style.overflow = "hidden";
    document.body.appendChild(ouverte);
    ouverte.querySelector(".mbcrl-fermer").focus();
  }

  /* Lecteur de stories façon Instagram : barres de progression,
     5 secondes par photo, toucher à gauche ou à droite pour naviguer.
     Une story vidéo montre son image et renvoie vers Instagram. */
  function lireStories(st, compte, bouton) {
    var i = 0, minuteur = null;
    retour = bouton;
    ouverte = document.createElement("div");
    ouverte.className = "mbcrl-fond";
    ouverte.setAttribute("role", "dialog");
    ouverte.setAttribute("aria-modal", "true");
    ouverte.setAttribute("aria-label", "Stories Instagram du club");
    ouverte.innerHTML =
      '<div class="mbcrl-boite mbcrl-story">' +
        '<div class="mbcrl-barres">' + st.map(function () { return "<span><i></i></span>"; }).join("") + "</div>" +
        '<button type="button" class="mbcrl-fermer" aria-label="Fermer">&times;</button>' +
        '<img class="mbcrl-story-img" alt="Story du club">' +
        '<button type="button" class="mbcrl-zone mbcrl-zone--g" aria-label="Story précédente"></button>' +
        '<button type="button" class="mbcrl-zone mbcrl-zone--d" aria-label="Story suivante"></button>' +
        '<a class="mbcrl-story-lien" target="_blank" rel="noopener">Voir sur Instagram</a>' +
      "</div>";
    var img = ouverte.querySelector(".mbcrl-story-img");
    var lien = ouverte.querySelector(".mbcrl-story-lien");
    var barres = ouverte.querySelectorAll(".mbcrl-barres i");
    function montrer(n) {
      clearTimeout(minuteur);
      if (n >= st.length) { fermer(); return; }
      i = Math.max(n, 0);
      for (var k = 0; k < barres.length; k++) {
        barres[k].style.transition = "none";
        barres[k].style.width = k < i ? "100%" : "0%";
      }
      img.src = BASE + st[i].image;
      lien.href = st[i].lien || compte;
      lien.textContent = st[i].video ? "Voir la vidéo sur Instagram" : "Voir sur Instagram";
      var b = barres[i];
      void b.offsetWidth;
      b.style.transition = "width 5s linear";
      b.style.width = "100%";
      minuteur = setTimeout(function () { montrer(i + 1); }, 5000);
    }
    var fermerAvant = fermer;
    fermer = function () { clearTimeout(minuteur); fermer = fermerAvant; fermerAvant(); };
    ouverte.addEventListener("click", function (e) { if (e.target === ouverte) fermer(); });
    ouverte.querySelector(".mbcrl-fermer").addEventListener("click", function () { fermer(); });
    ouverte.querySelector(".mbcrl-zone--g").addEventListener("click", function () { montrer(i - 1); });
    ouverte.querySelector(".mbcrl-zone--d").addEventListener("click", function () { montrer(i + 1); });
    document.addEventListener("keydown", clavier);
    document.documentElement.style.overflow = "hidden";
    document.body.appendChild(ouverte);
    ouverte.querySelector(".mbcrl-fermer").focus();
    montrer(0);
  }

  function monter(racine) {
    var max = Math.min(Math.max(parseInt(racine.getAttribute("data-max"), 10) || 6, 3), 10);
    var stories = fetch(BASE + "/api/instagram?type=stories")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { return d && Array.isArray(d.stories) ? d.stories : []; })
      .catch(function () { return []; });
    fetch(BASE + "/api/instagram?type=reels&n=" + max)
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (d) { return stories.then(function (st) { return [d, st]; }); })
      .then(function (paire) {
        var d = paire[0], st = paire[1];
        var posts = (d && d.posts || []).filter(function (p) { return p.video && p.image && p.lien; });
        if (!posts.length) return;
        var compte = d.compte && d.compte.lien ? d.compte.lien : "https://www.instagram.com/";
        var pseudo = d.compte && d.compte.pseudo ? "@" + d.compte.pseudo : "Instagram";

        racine.innerHTML =
          '<section class="mbcrl" aria-label="Les reels du club"><div class="mbcrl-wrap">' +
            '<div class="mbcrl-tete"><div>' +
              '<span class="mbcrl-sur">En vidéo</span>' +
              '<h2 class="mbcrl-t">Nos <span>reels</span></h2>' +
              '<p class="mbcrl-st">Les matchs, les stages et la vie du club, en quelques secondes</p>' +
            "</div>" +
            '<div class="mbcrl-actions">' +
              (st.length
                ? '<button type="button" class="mbcrl-bulle" aria-label="Voir les stories du moment">' +
                    '<span class="mbcrl-anneau"><img src="' + txt(BASE + st[0].image) + '" alt=""></span>' +
                    '<span class="mbcrl-bulle-t">En ce moment<br>sur Insta</span></button>'
                : "") +
              '<a class="mbcrl-btn" href="' + txt(compte) + '" target="_blank" rel="noopener">' + PICTO_IG + "Suivre " + txt(pseudo) + "</a>" +
            "</div></div>" +
            '<div class="mbcrl-rail">' +
              posts.map(function (p, i) {
                return '<button type="button" class="mbcrl-carte" data-i="' + i + '" aria-label="Lire le reel : ' + txt(p.titre || "vidéo du club") + '">' +
                  '<img src="' + txt(BASE + p.image) + '" alt="" loading="lazy">' +
                  '<span class="mbcrl-lecture">' + PICTO_LECTURE + "</span>" +
                  '<span class="mbcrl-legende"><span class="mbcrl-titre">' + txt(p.titre || "") + "</span>" +
                    (p.date && p.date.texte ? '<span class="mbcrl-date">' + txt(p.date.texte) + "</span>" : "") +
                  "</span></button>";
              }).join("") +
            "</div>" +
          "</div></section>";

        var bulle = racine.querySelector(".mbcrl-bulle");
        if (bulle) bulle.addEventListener("click", function () { lireStories(st, compte, this); });

        var cartes = racine.querySelectorAll(".mbcrl-carte");
        for (var i = 0; i < cartes.length; i++) {
          cartes[i].addEventListener("click", function () { ouvrir(posts[+this.getAttribute("data-i")], this); });
        }
      })
      .catch(function (e) { if (window.console) console.warn("MBC : reels indisponibles", e); });
  }

  function demarrer() {
    var zones = document.querySelectorAll(".mbc-reels");
    for (var i = 0; i < zones.length; i++) {
      if (zones[i].getAttribute("data-monte")) continue;
      zones[i].setAttribute("data-monte", "1");
      monter(zones[i]);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
