// Régénère sitemap.xml à partir des pages et des actualités (js/news.js).
// Usage : node outils/sitemap.js
const fs = require("fs"), path = require("path");
const racine = path.join(__dirname, "..");
const SITE = "https://women-business971.fr/";
global.window = {};
require(path.join(racine, "js/news.js"));
const news = Object.values(window).find(Array.isArray) || [];
const auj = new Date().toISOString().slice(0, 10);
const pages = [
  ["", "1.0", "weekly"], ["agenda.html", "0.9", "weekly"], ["association.html", "0.8", "monthly"],
  ["adherer.html", "0.8", "monthly"], ["partenaires.html", "0.7", "monthly"],
  ["actualites.html", "0.7", "weekly"], ["contact.html", "0.5", "yearly"]
];
const url = (loc, mod, freq, prio) =>
  "  <url>\n    <loc>" + loc + "</loc>\n    <lastmod>" + mod + "</lastmod>\n    <changefreq>" + freq + "</changefreq>\n    <priority>" + prio + "</priority>\n  </url>";
const lignes = pages.map(([p, prio, freq]) => url(SITE + p, auj, freq, prio))
  .concat(news.map(n => url(SITE + "article.html?id=" + encodeURIComponent(n.id), n.date || auj, "monthly", "0.6")));
fs.writeFileSync(path.join(racine, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + lignes.join("\n") + "\n</urlset>\n");
console.log("sitemap.xml : " + lignes.length + " adresses");
