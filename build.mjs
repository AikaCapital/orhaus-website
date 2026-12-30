// Construit le site publié (dist/) à partir de src/index.html, qui contient le français et l'anglais côte à côte.
// Résultat : une page par langue ( / et /en/ ), le plan du site et robots.txt. Aucune dépendance : node build.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const SITE = 'https://solutionsorhaus.com';
const PAGES = {
  fr: {
    path: '/', locale: 'fr_CA', og: '/partage-fr.png',
    title: 'CRM pour agences de location et gestionnaires | Orhaus',
    description: 'Orhaus est le CRM des agences de location : annonces, prospects, visites, demandes, baux et commissions au même endroit. Essayez la démo sans inscription.',
    ogAlt: 'Orhaus, le CRM des agences de location',
  },
  en: {
    path: '/en/', locale: 'en_CA', og: '/partage-en.png',
    title: 'Leasing CRM for Rental Agencies & Property Managers | Orhaus',
    description: 'Orhaus is the leasing CRM for rental agencies: listings, leads, showings, applications, leases and commissions in one place. Try the demo, no sign-up.',
    ogAlt: 'Orhaus, the leasing CRM for rental agencies',
  },
};
// Attributs présents une seule fois en français dans la source.
const ATTR_EN = { 'aria-label="Du premier message au bail signé."': 'aria-label="From first message to signed lease."' };
// Prix affichés dans la section Tarifs (Orhaus Own, par employé et par mois). À changer en même temps que la page.
const PLANS = [
  { fr: 'Bureau', en: 'Office', price: 79 },
  { fr: 'Agence', en: 'Agency', price: 69 },
  { fr: 'Agence Plus', en: 'Agency Plus', price: 65 },
];

const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const fail = m => { throw new Error('build : ' + m); };

// Retire tous les <span class="{lang}" …>…</span>, en respectant les balises imbriquées.
function dropLang(html, lang) {
  const open = `<span class="${lang}" lang="${lang}">`;
  let out = '', at = 0;
  for (;;) {
    const i = html.indexOf(open, at);
    if (i < 0) return out + html.slice(at);
    out += html.slice(at, i);
    const tag = /<(\/?)span\b[^>]*>/g; tag.lastIndex = i;
    let depth = 0, m;
    while ((m = tag.exec(html))) { depth += m[1] ? -1 : 1; if (depth === 0) break; }
    if (!m) fail(`balise <span class="${lang}"> non fermée`);
    at = tag.lastIndex;
  }
}

const text = html => html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function jsonLd(lang, html) {
  const p = PAGES[lang], url = SITE + p.path;
  const faq = [...html.matchAll(/<details[^>]*><summary>(.*?)<\/summary>(.*?)<\/details>/gs)].map(m => ({
    '@type': 'Question', name: text(m[1]), acceptedAnswer: { '@type': 'Answer', text: text(m[2]) },
  }));
  if (!faq.length) fail('aucune question trouvée');
  const shown = text(html.replace(/></g, '> <'));
  for (const t of PLANS) if (!shown.includes(lang === 'fr' ? `${t.price} $ CA par employé, par mois` : `$${t.price} CA per employee, per month`)) fail(`le prix de ${t.price} $ par employé n'est pas dans la page (voir PLANS)`);
  const org = { '@id': SITE + '/#org' };
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', ...org, name: 'Orhaus', url: SITE + '/', logo: SITE + '/icon-512.png' },
    { '@type': 'WebSite', '@id': SITE + '/#site', name: 'Orhaus', url: SITE + '/', publisher: org, inLanguage: ['fr-CA', 'en-CA'] },
    { '@type': 'SoftwareApplication', '@id': SITE + '/#app', name: 'Orhaus', url, description: p.description, applicationCategory: 'BusinessApplication', operatingSystem: 'Web', publisher: org,
      offers: PLANS.map(t => ({ '@type': 'Offer', name: t[lang], url: url + '#tarifs', priceSpecification: { '@type': 'UnitPriceSpecification', price: t.price, priceCurrency: 'CAD', unitText: lang === 'fr' ? 'employé par mois' : 'employee per month' } })) },
    { '@type': 'FAQPage', '@id': url + '#questions', inLanguage: lang, mainEntity: faq },
  ] }).replace(/</g, '\\u003c');
}

const alternates = `<link rel="alternate" hreflang="fr" href="${SITE}/">
<link rel="alternate" hreflang="en" href="${SITE}/en/">
<link rel="alternate" hreflang="x-default" href="${SITE}/en/">`;

function head(lang, html) {
  const p = PAGES[lang], other = PAGES[lang === 'fr' ? 'en' : 'fr'], t = esc(p.title), d = esc(p.description), url = SITE + p.path;
  return `<title>${t}</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${url}">
${alternates}
<meta property="og:type" content="website"><meta property="og:site_name" content="Orhaus"><meta property="og:url" content="${url}">
<meta property="og:title" content="${t}"><meta property="og:description" content="${d}">
<meta property="og:image" content="${SITE}${p.og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(p.ogAlt)}">
<meta property="og:locale" content="${p.locale}"><meta property="og:locale:alternate" content="${other.locale}">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#12161A">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<script type="application/ld+json">${jsonLd(lang, html)}</script>`;
}

function page(src, lang) {
  const other = lang === 'fr' ? 'en' : 'fr';
  let h = dropLang(src, other);
  h = h.replace('<html lang="fr" data-lang="fr">', `<html lang="${lang}" data-lang="${lang}">`);
  h = h.replace(/<option\b[^>]*>[^<]*<\/option>/g, o => {
    const v = o.match(new RegExp(`data-${lang}="([^"]*)"`)); if (!v) return o;
    return o.replace(/ data-(?:fr|en)="[^"]*"/g, '').replace(/>[^<]*</, `>${v[1]}<`);
  });
  h = h.replace(/<(?:img|iframe)\b[^>]*>/g, t => {
    for (const a of ['alt', 'title']) {
      const v = t.match(new RegExp(` data-${a}-${lang}="([^"]*)"`));
      if (v) t = t.replace(new RegExp(` data-${a}-(?:fr|en)="[^"]*"`, 'g'), '').replace(new RegExp(` ${a}="[^"]*"`), ` ${a}="${v[1]}"`);
    }
    return t;
  });
  h = h.replace(`<a href="${PAGES[lang].path}" hreflang="${lang}"`, m => m + ' aria-current="page"');
  if (lang === 'en') {
    for (const [a, b] of Object.entries(ATTR_EN)) { if (!h.includes(a)) fail('attribut introuvable : ' + a); h = h.replace(a, b); }
    h = h.replace(/href="\/demo\//g, 'href="/demo/?lang=en').replace('id="d-lang" value="fr"', 'id="d-lang" value="en"');
  }
  if (!h.includes('<!--head-->')) fail('repère <!--head--> introuvable');
  h = h.replace('<!--head-->', () => head(lang, h));
  const body = h.slice(h.indexOf('<body>'), h.lastIndexOf('<script>'));
  if (body.includes(`class="${other}"`) || /data-(?:alt|title)-/.test(body)) fail(`il reste du texte « ${other} » dans la page ${lang}`);
  if ((body.match(/aria-current="page"/g) || []).length !== 1) fail('sélecteur de langue');
  return h;
}

const src = readFileSync('src/index.html', 'utf8');
rmSync('dist', { recursive: true, force: true });
cpSync('public', 'dist', { recursive: true });
mkdirSync('dist/en', { recursive: true });
writeFileSync('dist/index.html', page(src, 'fr'));
writeFileSync('dist/en/index.html', page(src, 'en'));

const xhtml = alternates.replace(/<link /g, '    <xhtml:link ').replace(/">/g, '"/>');
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${Object.values(PAGES).map(p => `  <url>\n    <loc>${SITE}${p.path}</loc>\n${xhtml}\n  </url>`).join('\n')}
</urlset>
`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('dist/ prêt : /, /en/, /demo/, sitemap.xml, robots.txt');
