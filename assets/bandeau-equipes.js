/* ============================================================
   MBC - BANDEAU DÉFILANT DES ÉQUIPES
   ------------------------------------------------------------
   À coller tout en haut du widget HTML de l'accueil, juste sous
   le header :

     <link rel="stylesheet" href="https://api.morieres-basket.club/assets/bandeau-equipes.css">
     <div class="mbc-bandeau-equipes"></div>
     <script src="https://api.morieres-basket.club/assets/bandeau-equipes.js" defer></script>

   Une ligne par équipe engagée en championnat : place au classement,
   dernier score, prochain match. Les données viennent de
   /api/resultats (champ "equipes"), donc du collecteur FFBB.
   Sans données, le bandeau ne s'affiche pas du tout.
   Pause au survol. Sans défilement si le visiteur a demandé à
   réduire les animations.
   ============================================================ */

(function () {
  "use strict";

  var BASE = (function () {
    try { return new URL(document.currentScript.src).origin; }
    catch (e) { return "https://api.morieres-basket.club"; }
  })();
  var SITE = "https://morieres-basket.club";
  var VITESSE = 55; // pixels par seconde

  // Ordre d'affichage : du plus haut niveau au mini-basket
  var ORDRE = ["seniors", "u18", "u17", "u15", "u13", "u11", "u9"];

  function txt(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function sansAccents(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  // "U13-1 Masculins" -> "U13-1", "Séniors Masculins" -> "Séniors"
  function nomEquipe(libelle) {
    return String(libelle || "").replace(/\s+(masculins?|f[ée]minines?)$/i, "").trim();
  }
  // Pages équipe : /equipes/u13-1, /equipes/seniors, /equipes/u11-1...
  function lienEquipe(libelle) {
    var slug = sansAccents(nomEquipe(libelle)).toLowerCase().replace(/\s+/g, "-");
    if (slug === "u11") slug = "u11-1";
    return SITE + "/equipes/" + slug;
  }
  function rang(libelle) {
    var s = sansAccents(libelle).toLowerCase();
    for (var i = 0; i < ORDRE.length; i++) if (s.indexOf(ORDRE[i]) === 0) return i;
    return ORDRE.length;
  }
  // Noms FFBB longs : "BASKET CLUB DE SORGUES (BCS) - 2" -> "BCS"
  function adversaire(nom) {
    var n = String(nom || "");
    var p = n.match(/\(([^)]{2,18})\)/);
    n = (p ? p[1] : n).replace(/\s*-\s*\d+\s*$/, "").replace(/\s+/g, " ").trim();
    if (n.length > 24) {
      var mots = n.split(" "), out = "";
      for (var i = 0; i < mots.length && (out + " " + mots[i]).trim().length <= 24; i++) out = (out + " " + mots[i]).trim();
      n = out || n.slice(0, 24);
    }
    // Les noms FFBB sont en capitales : on adoucit
    if (n === n.toUpperCase() && n.length > 4) {
      // les sigles courts (BC, AS, USAP...) restent en capitales
      n = n.split(" ").map(function (w) {
        if (/^(DE|DU|LA|LE|LES|ET|DES|SUR|EN)$/.test(w)) return w.toLowerCase();
        return w.length <= 3 ? w : w.charAt(0) + w.slice(1).toLowerCase();
      }).join(" ");
    }
    return n;
  }
  function lieu(m) {
    return (m.domicile ? "contre " : "à ") + adversaire(m.adversaire);
  }

  function item(e) {
    var h = '<a class="mbcbe-item" href="' + txt(lienEquipe(e.equipe)) + '">' +
      '<span class="mbcbe-eq">' + txt(nomEquipe(e.equipe)) + "</span>";
    if (e.position) {
      h += '<span class="mbcbe-pos">' + e.position + (e.position === 1 ? "er" : "e") +
        (e.equipesDansLaPoule ? "<small>/" + e.equipesDansLaPoule + "</small>" : "") + "</span>";
    }
    if (e.dernier && e.dernier.score) {
      var r = e.dernier.resultat === "V" ? "V" : e.dernier.resultat === "D" ? "D" : "N";
      h += '<span class="mbcbe-res mbcbe-res--' + r + '">' + r + "</span>" +
        '<span class="mbcbe-score">' + txt(e.dernier.score) + "</span>" +
        '<span class="mbcbe-doux">' + txt(lieu(e.dernier)) + "</span>";
    }
    if (e.prochain && e.prochain.date) {
      var d = e.prochain.date;
      h += '<span class="mbcbe-doux">· Prochain : ' + txt(d.jour + " " + d.num + " " + d.mois) +
        (d.heure ? " " + txt(d.heure) : "") + " " + txt(lieu(e.prochain)) + "</span>";
    }
    return h + "</a>";
  }

  function monter(racine) {
    fetch(BASE + "/api/resultats")
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (d) {
        var eqs = (d && Array.isArray(d.equipes) ? d.equipes : [])
          .filter(function (e) { return e && (e.position || (e.dernier && e.dernier.score) || e.prochain); })
          .sort(function (a, b) { return rang(a.equipe) - rang(b.equipe) || String(a.equipe).localeCompare(b.equipe); });
        if (!eqs.length) { racine.style.display = "none"; return; }

        var lot = eqs.map(item).join("");
        racine.innerHTML =
          '<div class="mbcbe" role="region" aria-label="Les équipes du club en un coup d\'œil">' +
            '<div class="mbcbe-tag"><span class="mbcbe-point"></span><span>Le club<span class="mbcbe-tag-long"> en direct</span></span></div>' +
            '<div class="mbcbe-rail"><div class="mbcbe-piste">' +
              "<div>" + lot + "</div>" +
              '<div class="mbcbe-copie" aria-hidden="true">' + lot.replace(/<a /g, '<a tabindex="-1" ') + "</div>" +
            "</div></div>" +
          "</div>";

        // La piste contient deux copies : elle défile de la moitié de sa
        // largeur, puis repart sans à-coup. Vitesse constante, quelle que
        // soit la longueur du contenu.
        var piste = racine.querySelector(".mbcbe-piste");
        var regler = function () {
          var moitie = piste.scrollWidth / 2;
          if (moitie > 0) piste.style.setProperty("--duree", Math.round(moitie / VITESSE) + "s");
        };
        regler();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(regler);
      })
      .catch(function (e) { racine.style.display = "none"; if (window.console) console.warn("MBC : bandeau des équipes indisponible", e); });
  }

  function demarrer() {
    var zones = document.querySelectorAll(".mbc-bandeau-equipes");
    for (var i = 0; i < zones.length; i++) {
      if (zones[i].getAttribute("data-monte")) continue;
      zones[i].setAttribute("data-monte", "1");
      monter(zones[i]);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
