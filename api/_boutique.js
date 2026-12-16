/**
 * api/_boutique.js
 * ---------------------------------------------------------------
 * Catalogue de la boutique du club, lu chez notre partenaire
 * Ma Boutique De Club (WordPress + WooCommerce).
 *
 * La page "Boutique du club" du site affiche les visuels et les prix,
 * et chaque produit renvoie vers sa fiche chez le partenaire, qui
 * gère la commande, les tailles, le paiement et la livraison.
 *
 * Aucune saisie manuelle : on lit l'API publique de la boutique
 * (Store API de WooCommerce, en lecture seule, sans clé). Un produit
 * ajouté, retiré ou dont le prix change chez le partenaire apparaît
 * tel quel sur notre site au plus tard 6 h après.
 *
 * Appels :
 *   /api/boutique              -> le catalogue, allégé
 *   /api/boutique?debug=1      -> ajoute l'adresse interrogée
 *
 * Servi par api/instagram.js via une réécriture (vercel.json) :
 * l'offre gratuite de Vercel limite le site à 12 fonctions.
 *
 * Si la boutique partenaire ne répond pas, on sert la dernière copie
 * connue (mémoire de la fonction puis cache du CDN) plutôt qu'une
 * page vide.
 * ---------------------------------------------------------------
 */

const BOUTIQUE = process.env.BOUTIQUE_URL || "https://www.maboutiquedeclub.com";
const CATEGORIE = process.env.BOUTIQUE_CATEGORIE || "morieres-basket-club";
const VITRINE = `${BOUTIQUE}/categorie-produit/boutique-de-club/${CATEGORIE}/`;

const CACHE_CDN = 21600;     // 6 h
const CACHE_PERIME = 604800; // 7 j de copie périmée si le partenaire tombe

let memoire = null; // { quand, produits }

/* WooCommerce renvoie des noms avec entités HTML (&#8211;, &amp;...). */
function decoder(s) {
  return String(s || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .trim();
}

/* "001 – T-shirt Morieres Basket Club" -> code "001", nom "T-shirt".
   Le nom du club est retiré : sur notre propre site, il est implicite. */
function nettoyerNom(brut) {
  const nom = decoder(brut);
  const m = nom.match(/^(\d{2,4})\s*[-–—]\s*(.+)$/);
  const code = m ? m[1] : "";
  let court = (m ? m[2] : nom)
    .replace(/\s*(Morieres|Morières)\s*(Basket\s*(Club|club)?|BC)\s*$/i, "")
    .replace(/\s*MBC\s*$/i, "")
    .trim();
  if (!court) court = nom;
  return { code, nom: court, nomComplet: nom };
}

/* Rangement en familles, pour les filtres de la page. Déduit du nom :
   le partenaire ne range pas nos produits en sous-catégories. */
function famille(nom) {
  const n = nom.toLowerCase();
  if (/ch[eè]que|cadeau/.test(n)) return "Cadeau";
  if (/veste|coupe-vent|doudoune|parka/.test(n)) return "Vestes";
  if (/sweat|pull|hoodie/.test(n)) return "Sweats";
  if (/short|pantalon|jogging|legging/.test(n)) return "Bas";
  if (/sac|gourde|bonnet|casquette|serviette|chaussette/.test(n)) return "Accessoires";
  return "Hauts";
}

function euros(centimes, unite) {
  const v = Number(centimes);
  if (!Number.isFinite(v)) return null;
  return v / Math.pow(10, Number.isFinite(unite) ? unite : 2);
}

/* Couleurs : WooCommerce ne transmet que le nom du terme, pas sa
   teinte. On la déduit du nom, avec un gris neutre pour l'inconnu. */
const TEINTES = {
  blanc: "#FFFFFF", noir: "#17181A", rouge: "#BA2A2F", bleu: "#1F4FA3",
  marine: "#1B2A4A", "bleu-marine": "#1B2A4A", gris: "#9A9EA5", "gris-chine": "#B4B7BC",
  vert: "#1D7A55", jaune: "#F2C230", orange: "#E8742A", rose: "#E58BB0", violet: "#6B3FA0",
  bordeaux: "#6E1423", beige: "#D9C7A7", kaki: "#6B6B3A",
};

function sansAccents(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function teinte(terme) {
  const cle = sansAccents(terme.slug || terme.name).replace(/\s+/g, "-");
  return TEINTES[cle] || TEINTES[cle.split("-")[0]] || "#C9CCD1";
}

/* Tailles rangées dans l'ordre d'un vestiaire, pas dans l'ordre alphabétique. */
const RANG_TAILLES = ["4 ans", "6 ans", "8 ans", "10 ans", "12 ans", "14 ans", "16 ans",
  "XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];

function rangTaille(t) {
  const i = RANG_TAILLES.findIndex((x) => sansAccents(x) === sansAccents(t));
  return i === -1 ? 99 : i;
}

function attribut(p, motif) {
  return (p.attributes || []).find((a) => motif.test(sansAccents(a.name || a.taxonomy)));
}

/* Le flocage est une option du partenaire (extension de personnalisation)
   que l'API ne détaille pas : on la repère dans la description du produit. */
function flocage(p) {
  const texte = sansAccents(decoder(`${p.short_description || ""} ${p.description || ""}`.replace(/<[^>]+>/g, " ")));
  if (!/personnalis|flocage|floque|au dos/.test(texte)) return null;
  const nom = /\bnom\b/.test(texte);
  const numero = /numero/.test(texte);
  return nom || numero ? { nom, numero } : null;
}

function alleger(p) {
  const pr = p.prices || {};
  const unite = Number(pr.currency_minor_unit);
  const min = euros(pr.price_range?.min_amount ?? pr.price, unite);
  const max = euros(pr.price_range?.max_amount ?? pr.price, unite);
  const img = (p.images || [])[0] || {};
  const { code, nom, nomComplet } = nettoyerNom(p.name);
  return {
    id: p.id,
    code,
    nom,
    nomComplet,
    famille: famille(nom),
    url: p.permalink,
    image: img.thumbnail || img.src || null,
    imageGrande: img.src || null,
    alt: decoder(img.alt) || nomComplet,
    prixMin: min,
    prixMax: max,
    promo: !!p.on_sale,
    disponible: p.is_in_stock !== false && p.is_purchasable !== false,
    couleurs: (attribut(p, /couleur|color/)?.terms || []).map((t) => ({
      nom: decoder(t.name),
      teinte: teinte(t),
      /* WooCommerce présélectionne la couleur sur la fiche avec ce paramètre. */
      url: attribut(p, /couleur|color/).taxonomy
        ? `${p.permalink}?attribute_${attribut(p, /couleur|color/).taxonomy}=${encodeURIComponent(t.slug)}`
        : p.permalink,
    })),
    tailles: (attribut(p, /taille|size/)?.terms || [])
      .map((t) => decoder(t.name))
      .filter((t) => !/unique/i.test(t))
      .sort((a, b) => rangTaille(a) - rangTaille(b)),
    flocage: flocage(p),
  };
}

async function lireCatalogue() {
  const produits = [];
  for (let page = 1; page <= 5; page++) {
    const url = `${BOUTIQUE}/wp-json/wc/store/v1/products?category=${encodeURIComponent(CATEGORIE)}&per_page=100&page=${page}`;
    const r = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "MBC-site/1.0 (+https://morieres-basket.club)" },
    });
    if (!r.ok) throw new Error(`Boutique partenaire : HTTP ${r.status}`);
    const lot = await r.json();
    if (!Array.isArray(lot)) throw new Error("Boutique partenaire : réponse inattendue");
    produits.push(...lot);
    const pages = Number(r.headers.get("x-wp-totalpages")) || 1;
    if (page >= pages || lot.length < 100) break;
  }
  return produits
    .filter((p) => p && p.permalink && p.name)
    .map(alleger)
    /* Ordre des codes du partenaire (001 t-shirt, 049 pantalon...),
       le chèque cadeau en dernier : ce n'est pas un vêtement. */
    .sort((a, b) =>
      (a.famille === "Cadeau") - (b.famille === "Cadeau") ||
      (a.code || "999").localeCompare(b.code || "999") ||
      a.nom.localeCompare(b.nom, "fr"));
}

export default async function boutique(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const debug = req.query?.debug === "1";

  try {
    const produits = await lireCatalogue();
    memoire = { quand: new Date().toISOString(), produits };
    res.setHeader("Cache-Control", `public, s-maxage=${CACHE_CDN}, stale-while-revalidate=${CACHE_PERIME}`);
    res.setHeader("X-MBC-Cache", "frais");
    return res.status(200).json({
      boutique: VITRINE,
      maj: memoire.quand,
      nombre: produits.length,
      produits,
      ...(debug ? { source: `${BOUTIQUE}/wp-json/wc/store/v1/products?category=${CATEGORIE}` } : {}),
    });
  } catch (e) {
    if (memoire) {
      res.setHeader("Cache-Control", "public, s-maxage=300");
      res.setHeader("X-MBC-Cache", "perime");
      return res.status(200).json({
        boutique: VITRINE, maj: memoire.quand, nombre: memoire.produits.length,
        produits: memoire.produits, perime: true,
        ...(debug ? { erreur: e.message } : {}),
      });
    }
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ boutique: VITRINE, produits: [], erreur: e.message });
  }
}
