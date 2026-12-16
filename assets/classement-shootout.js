/* ============================================================
   MBC - CLASSEMENT DU MBC SHOOTOUT
   ------------------------------------------------------------
   À coller dans un widget HTML Elementor (accueil ou autre page) :

     <link rel="stylesheet" href="https://api.morieres-basket.club/assets/classement-shootout.css">
     <div class="mbc-classement-shootout"></div>
     <script src="https://api.morieres-basket.club/assets/classement-shootout.js" defer></script>

   Attributs facultatifs :
     data-max     nombre de lignes affichées (défaut 8, 20 au plus)
     data-onglet  onglet ouvert au chargement : records, jour ou categories

   Les données sont lues en direct dans la base du jeu (Supabase),
   par les mêmes fonctions publiques que le jeu lui-même : lecture
   seule, aucune fonction Vercel consommée. Si la base ne répond
   pas, le contenu d'origine du conteneur reste affiché.
   ============================================================ */

(function () {
  "use strict";

  // Mêmes valeurs que dans le jeu (mbc-jam/index.html). Clé publique,
  // faite pour être dans le navigateur : elle ne donne accès qu'aux
  // fonctions shootout_* ouvertes au public.
  var SUPABASE_URL = "https://phggheeycveofdexsbjk.supabase.co";
  var SUPABASE_KEY = "sb_publishable_lbuXRt065EnZd62dbYJepw_C0fZNxYE";

  var CATEGORIES = { u9: "U9", u11: "U11", u13: "U13", u15: "U15", u18: "U18",
    seniors: "Seniors", loisirs: "Loisirs", parents: "Parents", coachs: "Coachs" };

  var ONGLETS = [
    { id: "records", nom: "Records" },
    { id: "jour", nom: "Défi du jour" },
    { id: "categories", nom: "Catégories" }
  ];

  function txt(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // Le défi du jour suit le jour de la France, quel que soit l'appareil.
  function aujourdhui() {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    } catch (e) {
      var d = new Date();
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
  }

  function rpc(fn, args) {
    var ctl = window.AbortController ? new AbortController() : null;
    var minuteur = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
    return fetch(SUPABASE_URL + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
      body: JSON.stringify(args || {}),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      clearTimeout(minuteur);
      return r.ok ? r.json() : Promise.reject(r.status);
    }, function (e) { clearTimeout(minuteur); throw e; });
  }

  function lignesJoueurs(rows, max) {
    return rows.slice(0, max).map(function (r, i) {
      var cat = CATEGORIES[r.category];
      return '<li class="mbcsh-ligne mbcsh-ligne--' + (i + 1) + '">' +
        '<span class="mbcsh-rang">' + (i + 1) + "</span>" +
        '<span class="mbcsh-nom">' + txt(r.pseudo) + "</span>" +
        (cat ? '<span class="mbcsh-cat">' + txt(cat) + "</span>" : "") +
        '<span class="mbcsh-score">' + txt(r.best) + "</span>" +
      "</li>";
    }).join("");
  }

  function lignesCategories(rows, max) {
    return rows.slice(0, max).map(function (r, i) {
      var n = Number(r.players) || 0;
      return '<li class="mbcsh-ligne mbcsh-ligne--' + (i + 1) + '">' +
        '<span class="mbcsh-rang">' + (i + 1) + "</span>" +
        '<span class="mbcsh-nom">' + txt(CATEGORIES[r.category] || r.category) +
          '<span class="mbcsh-detail">' + n + (n > 1 ? " joueurs" : " joueur") +
          (r.top_pseudo ? ", record " + txt(r.top) + " par " + txt(r.top_pseudo) : "") + "</span></span>" +
        '<span class="mbcsh-score">' + txt(r.score) + "<small>moy.</small></span>" +
      "</li>";
    }).join("");
  }

  var VIDES = {
    records: ["Aucun score pour l'instant", "Lance une partie et inscris le premier record du club."],
    jour: ["Personne n'a encore joué aujourd'hui", "Le premier score du jour prend la tête du défi."],
    categories: ["Pas encore de catégorie classée", "Choisis ta catégorie dans le jeu pour défendre ton équipe."]
  };

  function monter(racine) {
    var secours = racine.innerHTML;
    var max = Math.min(Math.max(parseInt(racine.getAttribute("data-max"), 10) || 8, 3), 20);
    var actif = racine.getAttribute("data-onglet");
    if (!ONGLETS.some(function (o) { return o.id === actif; })) actif = "records";
    var cache = {}, dejaReussi = false;

    racine.innerHTML =
      '<div class="mbcsh">' +
        '<div class="mbcsh-tete"><h3 class="mbcsh-t">Le classement</h3><span class="mbcsh-direct">En direct</span></div>' +
        '<div class="mbcsh-onglets" role="tablist" aria-label="Choisir un classement">' +
          ONGLETS.map(function (o) {
            return '<button type="button" class="mbcsh-onglet" role="tab" data-id="' + o.id + '" aria-selected="' + (o.id === actif) + '">' + o.nom + "</button>";
          }).join("") +
        "</div>" +
        '<ul class="mbcsh-liste" role="tabpanel" aria-live="polite"></ul>' +
      "</div>";

    var liste = racine.querySelector(".mbcsh-liste");
    var boutons = racine.querySelectorAll(".mbcsh-onglet");

    function squelette() {
      var h = "";
      for (var i = 0; i < Math.min(max, 6); i++) h += '<li class="mbcsh-squelette"></li>';
      liste.innerHTML = h;
    }

    function afficher(id, rows) {
      if (id !== actif) return;
      if (!rows || !rows.length) {
        liste.innerHTML = '<li class="mbcsh-vide"><strong>' + VIDES[id][0] + "</strong>" + VIDES[id][1] + "</li>";
        return;
      }
      liste.innerHTML = id === "categories" ? lignesCategories(rows, max) : lignesJoueurs(rows, max);
    }

    function charger(id, discret) {
      if (!discret) { if (cache[id]) afficher(id, cache[id]); else squelette(); }
      var appel = id === "jour" ? rpc("shootout_daily_board", { p_day: aujourdhui(), p_limit: max })
        : id === "categories" ? rpc("shootout_categories", {})
        : rpc("shootout_leaderboard", { p_limit: max });
      appel.then(function (rows) {
        dejaReussi = true;
        cache[id] = Array.isArray(rows) ? rows : [];
        afficher(id, cache[id]);
      }).catch(function (e) {
        if (window.console) console.warn("MBC : classement Shootout indisponible", e);
        if (!dejaReussi) { racine.innerHTML = secours; arreter(); }
        else if (!discret && id === actif && !cache[id]) {
          liste.innerHTML = '<li class="mbcsh-vide"><strong>Classement indisponible</strong>Réessaie dans un instant.</li>';
        }
      });
    }

    function choisir(id) {
      actif = id;
      for (var i = 0; i < boutons.length; i++) {
        boutons[i].setAttribute("aria-selected", String(boutons[i].getAttribute("data-id") === id));
      }
      charger(id);
    }

    for (var i = 0; i < boutons.length; i++) {
      boutons[i].addEventListener("click", function () { choisir(this.getAttribute("data-id")); });
      boutons[i].addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        var ids = ONGLETS.map(function (o) { return o.id; });
        var n = (ids.indexOf(actif) + (e.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length;
        choisir(ids[n]);
        boutons[n].focus();
      });
    }

    // Rafraîchi toutes les 2 minutes, seulement si l'onglet du navigateur est visible.
    function rafraichir() {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      charger(actif, true);
    }
    var minuteur = setInterval(rafraichir, 120000);
    document.addEventListener("visibilitychange", rafraichir);
    function arreter() {
      clearInterval(minuteur);
      document.removeEventListener("visibilitychange", rafraichir);
    }

    charger(actif);
  }

  function demarrer() {
    var zones = document.querySelectorAll(".mbc-classement-shootout");
    for (var i = 0; i < zones.length; i++) {
      if (zones[i].getAttribute("data-monte")) continue;
      zones[i].setAttribute("data-monte", "1");
      monter(zones[i]);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
