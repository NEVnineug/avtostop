// Static site generator for the AvtoStop redesign.
//   node src/build.mjs   → writes HTML into ./site
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJSON, setPage, ctx, u, asset, esc, attr, img, imgUrl, hasImg, icon, fmtPrice, fmtNum, priceNum, minPrice, fixName, sentence, fmtDate, strip, clip, rewriteLinks } from './lib.mjs';
import { shell, leadForm, messengerButtons, telLink } from './layout.mjs';
import * as D from './data.mjs';

const OUT = path.join(ROOT, 'site');
const { pages: P, priceBlocks } = readJSON('content/pages.json');
const NEWS = (() => { const seen = new Set(); return readJSON('content/news.json').filter((n) => !seen.has(n.slug) && seen.add(n.slug)); })();
const POSTS = readJSON('content/posts.json');
const V = Date.now().toString(36);

// ============================================================ registry
const svc = {}; // slug → {slug,title,desc,cat,from,parent}
for (const c of D.categories) {
  for (const [slug, title, desc] of c.services) {
    const p = P[slug];
    svc[slug] = { slug, title, desc, cat: c, from: minPrice(p?.prices), page: p };
  }
}
for (const [slug, [parent, title]] of Object.entries(D.subServices)) {
  const p = P[slug];
  const par = svc[parent];
  svc[slug] = { slug, title, desc: clip(strip(p.body), 150), cat: par.cat, parent, from: minPrice(p.prices), page: p, sub: true };
}
// Operation (micro) pages: everything else that is a plain text page except special pages
const SPECIAL = new Set(['pro-nas', 'privacy-policy', 'public-offer', 'kontakty']);
const ops = {};
const parentOf = {};
for (const s of Object.values(svc)) for (const r of s.page?.related || []) parentOf[r.href.replace(/^\/|\/$/g, '')] = s.slug;
const KEYWORD_PARENT = [
  [/galm|suport|kolod/, 'remont-galmivnoyi-systemy'], [/zcheplenn|kpp|transm/, 'diagnostyka-ta-remont-transmisiyi'],
  [/kondycz|freon/, 'obslugovuvannya-kondyczionera'], [/farbuv/, 'profesijne-farbuvannya-v-speczializovanij-kameri'],
  [/generator|starter|elektro|sygnal|svich|ksenon|svitla|torpedo|konsol|kerma|sydinn|karty-dverej|zamka|akkumul|pichky|otoplyuv/, 'poslugy-avtoelektryka'],
  [/grm|dvyg|gbcz|klapan|kompres|kolenval|pryvod|rolyk/, 'remont-dvyguna'],
  [/olyv|filtr|oglyad|ridyn|tehnichne/, 'planove-tehnichne-obslugovuvannya'],
  [/rychag|sajlent|amort|pruzh|stup|poluos|pivos|balk|tyag|kardan|pidshyp|rulov|shrus|kermov|rozval|stabil|opor|vidbij|pidramn/, 'remont-hodovoyi-chastyny'],
  [/kuzov/, 'zamina-ta-ryhtuvannya-detalej-kuzova-avto'],
];
for (const [slug, p] of Object.entries(P)) {
  if (p.kind !== 'text' || SPECIAL.has(slug) || svc[slug]) continue;
  let parent = parentOf[slug];
  if (!parent) for (const [re, par] of KEYWORD_PARENT) if (re.test(slug)) { parent = par; break; }
  ops[slug] = { slug, page: p, parent: parent || 'diagnostyka-avtomobilya', title: cleanOpTitle(p.h1) };
}
function cleanOpTitle(h) {
  return sentence(h).replace(/\s+в\s+(СТО|сто)\s+(AvtoStop|АвтоСтоп|Автостоп)\.?$/i, '').replace(/\s+в\s+СТО$/i, '').replace(/\.$/, '').trim();
}

// All valid internal slugs (for link rewriting)
const KNOWN = new Set(['', 'poslugi', 'price', 'kuzovnyi-remont', 'pro-nas', 'kontakty', 'korporatyvnym-klientam', 'novini-ta-akcziyi', 'blog', 'privacy-policy', 'public-offer', 'thank-you', ...Object.keys(svc), ...Object.keys(ops), ...POSTS.map((p) => p.slug), ...Object.keys(D.redirects)]);

// Flat price index for op pages: normalized name → price
const priceIndex = new Map();
const norm = (s) => fixName(s).toLowerCase().replace(/[’'`ʼ().,]/g, '').replace(/\s+/g, ' ').trim();
for (const b of priceBlocks) for (const g of b.groups) for (const [n, p] of g.items) if (!priceIndex.has(norm(n))) priceIndex.set(norm(n), p);
for (const s of Object.values(svc)) for (const g of s.page?.prices || []) for (const [n, p] of g.items) if (!priceIndex.has(norm(n))) priceIndex.set(norm(n), p);

const catsWithPrices = D.categories.map((c) => ({ ...c, items: c.services.map(([slug, title]) => ({ slug, title, from: svc[slug].from })) }));
const serviceOptions = [...new Set(D.categories.flatMap((c) => c.services.map((s) => s[1])))];

// ============================================================ shared blocks
const reveal = (d = 0) => `reveal${d ? ' reveal-d' + d : ''}`;
const fromLabel = (n) => (n ? `<small>від</small> ${fmtNum(n)} грн` : '');

function breadcrumbs(items) {
  // items: [[title, slug|null]]
  const all = [['Головна', ''], ...items];
  const html = `<nav aria-label="Навігаційний ланцюжок"><ol class="crumbs">${all.map(([t, s], i) => i === all.length - 1 ? `<li><span aria-current="page">${esc(t)}</span></li>` : `<li><a href="${u(s)}">${esc(t)}</a></li>`).join('')}</ol></nav>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: all.map(([t, s], i) => ({ '@type': 'ListItem', position: i + 1, name: t, ...(i < all.length - 1 || true ? { item: D.SITE_URL + '/' + (s ? s.replace(/#.*/, '') + '/' : '') } : {}) })) };
  return { html, ld };
}

function pageHero({ crumbs, eyebrow, h1, lead, actions = true, media = '', mediaAlt = '', price = '', chips = [], simple = false, service = '' }) {
  return `<section class="phero${simple ? ' phero--simple' : ''}">
  <div class="phero__deco" aria-hidden="true"></div>
  <div class="container phero__inner">
    <div>
      ${crumbs || ''}
      ${eyebrow ? `<p class="eyebrow"><span class="slashes"></span>${esc(eyebrow)}</p>` : ''}
      <h1>${h1}</h1>
      ${lead ? `<p class="phero__lead">${lead}</p>` : ''}
      ${actions ? `<div class="btn-row"><button class="btn" type="button" data-book${service ? ` data-service="${attr(service)}"` : ''}>Записатися на сервіс ${icon('arrow', 'ico--arrow')}</button><a class="btn btn--ghost" href="tel:${D.phones.service.tel}">${icon('phone')} ${D.phones.service.display}</a></div>` : ''}
      ${chips.length ? `<ul class="chips">${chips.map((c) => `<li>${icon('check')}${c}</li>`).join('')}</ul>` : ''}
    </div>
    ${media ? `<div class="phero__media">${img(media, { alt: mediaAlt, eager: true, priority: true, sizes: '(max-width: 1100px) 100vw, 40vw' })}${price ? `<div class="phero__price"><small>Вартість</small><b>${price}</b></div>` : ''}</div>` : ''}
  </div>
</section>`;
}

function srows(list, { numbered = true, desc = true } = {}) {
  return `<ul class="sindex">${list.map((s, i) => `<li><a class="srow" href="${u(s.slug)}">
    ${numbered ? `<span class="srow__n">${String(i + 1).padStart(2, '0')}</span>` : '<span class="srow__n"></span>'}
    <span><span class="srow__t">${esc(s.title)}</span>${desc && s.desc ? `<span class="srow__d">${esc(s.desc)}</span>` : ''}</span>
    <span class="srow__p">${s.from ? `<small>від</small>${fmtNum(s.from)} грн` : '<small>ціна</small>за оглядом'}</span>
    ${icon('arrow')}</a></li>`).join('')}</ul>`;
}

function priceTable(group, { limit = 0, service = '', caption = '' } = {}) {
  const rows = group.items.map(([n, p]) => {
    const name = fixName(n);
    return `<tr data-svc="${attr(name)}"><td>${esc(name)}</td><td class="p">${/^\d/.test(p) ? '<small>від</small>' : ''}${esc(fmtPrice(p))}</td><td class="a"><button class="book" type="button" tabindex="0">Записатися</button></td></tr>`;
  }).join('');
  return `<div${limit ? ` data-ptable-limit="${limit}"` : ''}><table class="ptable">${caption ? `<caption class="sr-only">${esc(caption)}</caption>` : ''}<thead><tr><th scope="col">Послуга</th><th scope="col">Ціна</th><th scope="col"><span class="sr-only">Дія</span></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function gallery(names, title, alt) {
  const list = names.filter(hasImg);
  if (!list.length) return '';
  return `<section class="section--tight" aria-labelledby="gal-h">
  <div class="shead"><h2 id="gal-h">${esc(title)}</h2><p>${list.length} фото з нашого автосервісу</p></div>
  <div class="gallery">${list.map((n, i) => `<a href="${imgUrl(n)}" data-lightbox="g" aria-label="Відкрити фото ${i + 1}"${i > 12 ? ' class="is-extra"' : ''}${i === 12 && list.length > 13 ? ` data-more="+${list.length - 13}"` : ''}>${img(n, { alt: `${alt} — фото ${i + 1}`, sizes: i === 0 ? '(max-width: 860px) 100vw, 40vw' : '(max-width: 860px) 50vw, 20vw' })}</a>`).join('')}</div>
</section>`;
}

function ctaBand({ title = 'Запишіться на сервіс сьогодні', text = 'Залиште заявку або зателефонуйте — менеджер запропонує зручний час, а ваше авто приймуть без черги.', service = '' } = {}) {
  return `<section class="section yellow cta" aria-label="Запис на сервіс">
  <div class="cta-deco" aria-hidden="true"></div>
  <div class="container cta__inner">
    <div class="${reveal()}">
      <p class="eyebrow"><span class="slashes"></span>Попередній запис</p>
      <h2>${esc(title)}</h2>
      <p style="max-width:48ch;font-size:var(--fs-lead)">${esc(text)}</p>
      <div class="cta__phones">
        <a href="tel:${D.phones.service.tel}"><span class="ico-wrap">${icon('phone')}</span><span><b>${D.phones.service.display}</b><span>Слюсарний ремонт</span></span></a>
        <a href="tel:${D.phones.body.tel}"><span class="ico-wrap">${icon('phone')}</span><span><b>${D.phones.body.display}</b><span>Кузовний ремонт</span></span></a>
      </div>
    </div>
    <div class="quick ${reveal(1)}" style="box-shadow:0 24px 60px rgba(32,28,29,.25)">
      <h2>Запис онлайн</h2>
      <p>Відповімо в робочий час і підберемо зручний слот.</p>
      ${leadForm({ id: 'cta', service, withName: true, serviceOptions, button: 'Записатися на сервіс' })}
    </div>
  </div>
</section>`;
}

function branchesSection({ heading = true } = {}) {
  return `<section class="section light" id="kontakty" aria-labelledby="br-h">
  <div class="container">
    ${heading ? `<div class="shead ${reveal()}"><div><p class="eyebrow"><span class="slashes"></span>Дві філії на Кільцевій</p><h2 id="br-h">Приїжджайте до найближчого АвтоСтоп</h2></div><p>Зручно дістатися із Солом’янського та Голосіївського районів, Борщагівки, Вишневого і передмістя Києва.</p></div>` : `<h2 id="br-h" class="sr-only">Філії</h2>`}
    <div class="branches">
      ${D.branches.map((b, i) => {
        const week = b.hours[0][1].split('–'), sun = b.hours[1] ? b.hours[1][1].split('–') : null;
        return `<article class="branch ${reveal(i)}">
        <div class="branch__map">${img(b.image, { alt: `${b.title}, ${b.address}`, sizes: '(max-width: 860px) 100vw, 50vw' })}<button class="btn btn--dark btn--sm" type="button" data-map="${attr(b.map)}" data-title="${attr(b.title + ' на мапі')}">${icon('pin')} Показати на мапі</button></div>
        <div class="branch__body">
          <div class="branch__name"><h3>${esc(b.name)}</h3><span class="pill" data-hours='${JSON.stringify({ week, sun })}' hidden></span></div>
          <dl>
            <dt>Адреса</dt><dd>${esc(b.address)}<small>${esc(b.district)}</small></dd>
            <dt>Графік</dt><dd>${b.hours.map(([d, h]) => `${d}: ${h}`).join('<br>')}</dd>
            <dt>Телефон</dt><dd>${b.phones.map((k) => `<a href="tel:${D.phones[k].tel}">${D.phones[k].display}</a><small>${D.phones[k].label}</small>`).join('')}</dd>
          </dl>
          <ul class="branch__features">${b.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
          <div class="branch__actions">
            <button class="btn btn--sm" type="button" data-book data-branch="${b.id === 'zhulyany' ? 'Жуляни' : 'Зодчих'}">Записатися в цю філію</button>
            <a class="btn btn--sm btn--ghost" href="${b.mapLink}" target="_blank" rel="noopener">${icon('pin')} Маршрут</a>
          </div>
        </div>
      </article>`;
      }).join('')}
    </div>
  </div>
</section>`;
}

function faqSection(items = D.faq, title = 'Часті запитання') {
  return `<section class="section white" aria-labelledby="faq-h">
  <div class="container faq">
    <div class="${reveal()}"><p class="eyebrow"><span class="slashes"></span>FAQ</p><h2 id="faq-h">${esc(title)}</h2><p class="muted">Не знайшли відповідь? Зателефонуйте ${telLink('service')} — підкажемо.</p></div>
    <div class="acc ${reveal(1)}">${items.map((f, i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(f.q)}<span class="pm" aria-hidden="true"></span></summary><div class="acc__a"><p>${esc(f.a)}</p></div></details>`).join('')}</div>
  </div>
</section>`;
}

function sidebar(service) {
  const z = D.branches[0];
  return `<aside class="sidebar" aria-label="Запис на послугу">
  <div class="card">
    <h2>Записатися${service ? '' : ' на сервіс'}</h2>
    <p class="muted" style="font-size:.92rem">${service ? `Послуга: <b style="color:var(--ink)">${esc(service)}</b>. ` : ''}Менеджер передзвонить і запропонує зручний час.</p>
    ${leadForm({ id: 'side', service, compact: true, withName: true, serviceOptions })}
  </div>
  <div class="card card--dark">
    <ul class="side-contacts">
      <li><a href="tel:${D.phones.service.tel}">${D.phones.service.display} <span>Слюсарний</span></a></li>
      <li><a href="tel:${D.phones.body.tel}">${D.phones.body.display} <span>Кузовний</span></a></li>
      <li><a href="tel:${D.phones.zodchih.tel}">${D.phones.zodchih.display} <span>Зодчих</span></a></li>
    </ul>
    <p class="side-hours">Жуляни: ${z.hours.map(([d, h]) => `${d} ${h}`).join(', ')}<br>Зодчих: Пн–Сб 09:00–19:00</p>
    <div style="display:flex;gap:8px;margin-top:14px">${messengerButtons()}</div>
  </div>
</aside>`;
}

// ============================================================ JSON-LD
function orgLD() {
  return {
    '@context': 'https://schema.org', '@type': 'Organization', '@id': D.SITE_URL + '/#organization', name: 'СТО АвтоСтоп', alternateName: 'AvtoStop', url: D.SITE_URL + '/',
    logo: D.SITE_URL + '/assets/brand/logo.png', email: D.company.email, sameAs: D.company.socials.map((s) => s.href), foundingDate: '2014',
    taxID: D.company.edrpou, legalName: D.company.legal,
  };
}
function localLD() {
  return D.branches.map((b) => ({
    '@context': 'https://schema.org', '@type': 'AutoRepair', '@id': D.SITE_URL + '/#' + b.id, name: b.title, url: D.SITE_URL + '/', image: D.SITE_URL + '/assets/img/' + b.image + '-1280.webp',
    telephone: D.phones[b.phones[0]].tel, email: D.company.email, priceRange: '$$', hasMap: b.mapLink,
    address: { '@type': 'PostalAddress', streetAddress: b.street, addressLocality: 'Київ', postalCode: b.address.match(/\d{5}/)[0], addressCountry: 'UA' },
    geo: { '@type': 'GeoCoordinates', latitude: b.geo[0], longitude: b.geo[1] }, openingHours: b.hoursSchema, parentOrganization: { '@id': D.SITE_URL + '/#organization' },
  }));
}
function faqLD(items) {
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
}

// ============================================================ writer
const written = [];
function write(slug, page, body) {
  setPage(slug);
  const html = shell({ ...page, slug, v: V }, typeof body === 'function' ? body() : body, catsWithPrices, serviceOptions);
  const file = slug ? path.join(OUT, slug, 'index.html') : path.join(OUT, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  if (!page.noindex && !page.redirect) written.push({ slug, priority: page.priority || 0.6 });
}
const metaTitle = (p, fallback) => ((p?.metaTitle || '').replace(/\s*\|\s*Avtostop\s*$/i, '').trim() || fallback) + ' | СТО АвтоСтоп Київ';

// ============================================================ HOME
function homePage() {
  setPage('');
  const home = P.home;
  const popular = D.popularPrices.map(([label, group, startsWith]) => {
    for (const b of priceBlocks) for (const g of b.groups) if (g.title === group) { const it = g.items.find(([n]) => n.startsWith(startsWith)); if (it) return [label, it[1]]; }
    return null;
  }).filter(Boolean);
  const totalItems = priceBlocks.reduce((a, b) => a + b.groups.reduce((x, g) => x + g.items.length, 0), 0);
  const works = [
    ['home-work-1', 'Фарбувальна камера АвтоСтоп'], ['home-work-3', 'Відновлення авто після ДТП на стапелі'], ['home-work-5', 'Пости слюсарного ремонту з підйомниками'],
    ['home-work-9', 'Ремонт Tesla Model 3'], ['home-work-2', 'Авто на ремонті в АвтоСтоп'], ['home-work-4', 'Підготовка кузовної деталі до фарбування'],
    ['home-work-10', 'Ремонт двигуна'], ['home-work-6', 'Будівля автосервісу на Жулянах'], ['home-work-8', 'Ресепшн і магазин автохімії АвтоСтоп'], ['home-work-7', 'Зона очікування для клієнтів'],
  ];
  const svcTabs = D.categories.filter((c) => c.id !== 'tesla');
  const body = `
<section class="hero" aria-labelledby="hero-h">
  <div class="hero__media">${img('og-remont', { alt: 'Mercedes-Benz на обслуговуванні в СТО АвтоСтоп', eager: true, priority: true, sizes: '(max-width: 1100px) 100vw, 56vw' })}</div>
  <div class="hero__stripe" aria-hidden="true"></div>
  <div class="container hero__inner">
    <div class="hero__content">
      <p class="eyebrow"><span class="slashes"></span>СТО повного циклу · Київ</p>
      <h1 id="hero-h">Автосервіс повного циклу <span class="hl">на Кільцевій</span></h1>
      <p class="hero__lead">Діагностика, ТО і ремонт будь-якої складності, кузовний центр із фарбувальною камерою, детейлінг, шиномонтаж і Tesla Service. Всі роботи — за офіційними стандартами виробників, а вартість ми озвучуємо до початку ремонту.</p>
      <div class="btn-row">
        <button class="btn" type="button" data-book>Записатися на сервіс ${icon('arrow', 'ico--arrow')}</button>
        <a class="btn btn--ghost" href="${u('price')}">Ціни на послуги</a>
      </div>
      <div class="hero__meta">
        <span>${icon('pin')}Жуляни · вул. Садова, 56</span>
        <span>${icon('pin')}Борщагівка · вул. Зодчих, 5а</span>
        <span>${icon('clock')}Пн–Сб з 08:30</span>
      </div>
    </div>
    <div class="hero__aside">
      <div class="quick">
        <h2>Швидкий запис</h2>
        <p>Залиште номер — менеджер передзвонить і запропонує зручний час без черги.</p>
        ${leadForm({ id: 'hero', withName: false, serviceOptions, button: 'Записатися' })}
      </div>
    </div>
  </div>
</section>
<section class="facts" aria-label="Автосервіс у цифрах">
  <div class="container"><ul class="facts__list">${D.facts.map((f, i) => `<li class="facts__item ${reveal(i)}"><span class="facts__value">${i === 0 ? 'з ' : ''}${esc(f.value)}</span><span class="facts__label">${esc(f.label)}</span></li>`).join('')}</ul></div>
</section>

<section class="section light" aria-labelledby="dir-h">
  <div class="container">
    <div class="shead ${reveal()}"><div><p class="eyebrow"><span class="slashes"></span>Все для авто в одному місці</p><h2 id="dir-h">Повний цикл — одна команда</h2></div><p>Працюємо з легковими авто і комерційним транспортом. Обирайте напрям або одразу залиште заявку.</p></div>
    <div class="directions">
      <a class="dir dir--lg ${reveal()}" href="${u('poslugi')}">${img('home-work-5', { alt: 'Пости слюсарного ремонту АвтоСтоп', sizes: '(max-width: 1100px) 100vw, 42vw' })}<span class="dir__tag">13 послуг</span><h3>Автосервіс повного циклу</h3><p>${esc(D.categories[0].lead)}</p><span class="dir__more">Усі послуги ${icon('arrow')}</span></a>
      <a class="dir ${reveal(1)}" href="${u('kuzovnyi-remont')}">${img('vidnovlennya-geometriyi-kuzova-avto-na-stapeli-avtostop-kiev-5', { alt: 'Відновлення геометрії кузова на стапелі', sizes: '(max-width: 1100px) 50vw, 28vw' })}<h3>Кузовний ремонт</h3><p>Стапелі, фарбувальна камера, власний підбір фарби.</p><span class="dir__more">Детальніше ${icon('arrow')}</span></a>
      <a class="dir ${reveal(2)}" href="${u('detailing')}">${img('avtomijka-himchistka-salonu-kiyiv-avtostop-1', { alt: 'Детейлінг і хімчистка салону', sizes: '(max-width: 1100px) 50vw, 28vw' })}<h3>Детейлінг студія</h3><p>Мийка, хімчистка, полірування, кераміка.</p><span class="dir__more">Детальніше ${icon('arrow')}</span></a>
      <a class="dir ${reveal(1)}" href="${u('tehnichne-obslugovuvannya-ta-remont-tesla')}">${img('diagnostika-i-remont-tesla-kiev-avtostop-4', { alt: 'Ремонт Tesla в АвтоСтоп', sizes: '(max-width: 1100px) 50vw, 28vw' })}<span class="dir__tag">Tesla Toolbox 3</span><h3>Tesla Service</h3><p>Діагностика, батарея, кузов, адаптація.</p><span class="dir__more">Детальніше ${icon('arrow')}</span></a>
      <a class="dir ${reveal(2)}" href="${u('shynomontazh')}">${img('shynomontazh-sto-avtostop', { alt: 'Шиномонтаж АвтоСтоп', sizes: '(max-width: 1100px) 50vw, 28vw' })}<h3>Шиномонтаж</h3><p>Рихтування дисків, ремонт шин, зберігання.</p><span class="dir__more">Детальніше ${icon('arrow')}</span></a>
    </div>
  </div>
</section>

<section class="section white" aria-labelledby="svc-h">
  <div class="container">
    <div class="shead ${reveal()}"><div><p class="eyebrow"><span class="slashes"></span>Послуги і ціни</p><h2 id="svc-h">Що ми робимо і скільки це коштує</h2></div><p>Ціни вказані «від» — точну вартість для вашого авто менеджер озвучить до початку робіт.</p></div>
    <div class="tabs ${reveal()}" role="tablist" aria-label="Напрями послуг">
      ${svcTabs.map((c, i) => `<button class="tab" type="button" role="tab" id="tab-${c.id}" aria-controls="panel-${c.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(c.short)}<span class="count">${c.services.length}</span></button>`).join('')}
    </div>
    ${svcTabs.map((c, i) => `<div role="tabpanel" id="panel-${c.id}" aria-labelledby="tab-${c.id}"${i ? ' hidden' : ''}>${srows(c.services.map(([s]) => svc[s]))}</div>`).join('')}
    <div class="sindex-foot ${reveal()}"><a class="link-arrow" href="${u('price')}">Повний прайс — ${totalItems} позицій ${icon('arrow')}</a><button class="btn btn--dark" type="button" data-book>Не знаєте, що потрібно? Запишіться на діагностику</button></div>
  </div>
</section>

<section class="section dark" aria-labelledby="why-h">
  <div class="container why">
    <div class="why__intro ${reveal()}">
      <p class="eyebrow"><span class="slashes"></span>Чому АвтоСтоп</p>
      <h2 id="why-h">Надійний партнер для тисяч водіїв Києва</h2>
      <blockquote class="quote">${esc(D.company.slogan)}</blockquote>
      <p class="muted">Комфортна зона очікування з кавою та Wi-Fi, зручна парковка. Ви можете обговорити будь-які питання безпосередньо з керівником компанії.</p>
      <div class="brands" aria-label="Обладнання">${['Andrmax', 'Launch', 'Hofmann', 'Trommelberg', 'Autel', 'Tesla Toolbox 3'].map((b) => `<span>${b}</span>`).join('')}</div>
    </div>
    <ol class="blist">${D.benefits.map((b, i) => `<li class="${reveal(i % 3)}"><div><h3>${esc(b.title)}</h3><p>${esc(b.text)}</p></div></li>`).join('')}</ol>
  </div>
</section>

<section class="section light" aria-labelledby="steps-h">
  <div class="container">
    <div class="shead ${reveal()}"><div><p class="eyebrow"><span class="slashes"></span>Як ми працюємо</p><h2 id="steps-h">Від заявки до готового авто</h2></div><button class="btn" type="button" data-book>Залишити заявку ${icon('arrow', 'ico--arrow')}</button></div>
    <ol class="steps">${D.steps.map((s, i) => `<li class="${reveal(i)}"><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>
  </div>
</section>

<section class="section white" aria-labelledby="pp-h">
  <div class="container ptease">
    <div class="${reveal()}">
      <p class="eyebrow"><span class="slashes"></span>Прозоре ціноутворення</p>
      <h2 id="pp-h">Популярні послуги</h2>
      <p class="muted" style="font-size:var(--fs-lead)">Лояльне ціноутворення та регулярні акції. Повний прайс із пошуком — ${totalItems} позицій для слюсарного, кузовного ремонту, мийки й шиномонтажу.</p>
      <div class="btn-row" style="margin-top:24px"><a class="btn btn--dark" href="${u('price')}">Відкрити прайс ${icon('arrow', 'ico--arrow')}</a></div>
    </div>
    <ul class="plist ${reveal(1)}">${popular.map(([l, p]) => `<li><span>${esc(l)}</span><span class="dots" aria-hidden="true"></span><b><small>від</small> ${esc(fmtPrice(p))}</b></li>`).join('')}</ul>
  </div>
</section>

<section class="section dark-2" aria-labelledby="tesla-h">
  <div class="container split">
    <div class="split__media ${reveal()}">${img('diagnostika-i-remont-tesla-kiev-avtostop-1', { alt: 'Діагностика Tesla в АвтоСтоп', sizes: '(max-width: 1100px) 100vw, 50vw' })}<span class="badge">Tesla Toolbox 3</span></div>
    <div class="${reveal(1)}">
      <p class="eyebrow"><span class="slashes"></span>Tesla Service · Жуляни</p>
      <h2 id="tesla-h">Сервіс і ремонт Tesla Model 3 / Y</h2>
      <p class="muted">Понад 8 років тому ми починали з доставки Tesla з аукціонів США, згодом почали виконувати ремонт і адаптацію на власному автосервісі. Кузовний ремонт — на весь модельний ряд Tesla.</p>
      <ul class="checks">
        <li>Діагностика ліцензійним сканером Tesla Toolbox 3</li>
        <li>Ремонт батареї: заміна і балансування модулів</li>
        <li>Адаптація авто зі США, оновлення ПЗ, програмування ключа</li>
        <li>Кузовний ремонт сталевих і алюмінієвих деталей</li>
      </ul>
      <div class="btn-row"><a class="btn" href="${u('tehnichne-obslugovuvannya-ta-remont-tesla')}">Tesla Service ${icon('arrow', 'ico--arrow')}</a><button class="btn btn--ghost" type="button" data-book data-service="Tesla Service" data-branch="Жуляни">Записатися</button></div>
    </div>
  </div>
</section>

<section class="section light" aria-labelledby="works-h">
  <div class="container">
    <div class="shead ${reveal()}"><div><p class="eyebrow"><span class="slashes"></span>Фото з автосервісу</p><h2 id="works-h">Наші роботи і простір</h2></div><div class="strip-nav" data-strip-nav="works"><button class="icon-btn" type="button" aria-label="Гортати назад">${icon('left')}</button><button class="icon-btn" type="button" data-next aria-label="Гортати вперед">${icon('right')}</button></div></div>
  </div>
  <div class="container"><div class="strip" id="works" tabindex="0" aria-label="Галерея робіт">${works.map(([n, a]) => `<a href="${imgUrl(n)}" data-lightbox="works">${img(n, { alt: a, sizes: '420px' })}</a>`).join('')}</div></div>
</section>

<section class="section white" aria-labelledby="corp-h">
  <div class="container split">
    <div class="${reveal()}">
      <p class="eyebrow"><span class="slashes"></span>Корпоративним клієнтам</p>
      <h2 id="corp-h">Обслуговування автопарків і бізнесу</h2>
      <p class="muted">${esc(D.corporate.lead)}</p>
      <ul class="checks">${D.corporate.services.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <div class="btn-row"><a class="btn btn--dark" href="${u('korporatyvnym-klientam')}">Умови для компаній ${icon('arrow', 'ico--arrow')}</a><button class="btn btn--ghost" type="button" data-call>Обговорити співпрацю</button></div>
    </div>
    <div class="split__media ${reveal(1)}">${img('home-work-11', { alt: 'Обслуговування авто компанії в АвтоСтоп', sizes: '(max-width: 1100px) 100vw, 50vw' })}<span class="badge">Відтермінування оплати до 2 тижнів</span></div>
  </div>
</section>

${branchesSection()}
${faqSection()}
${ctaBand()}

<section class="section--tight light" aria-labelledby="seo-h">
  <div class="container">
    <div class="prose" data-collapsible>
      <h2 id="seo-h">СТО АвтоСтоп, м. Київ</h2>
      <p>СТО АвтоСтоп — це сучасний автосервіс повного циклу в Києві, де дбають не лише про автомобілі, а й про безпеку їх власників. Працюємо з легковими авто і комерційним транспортом. Ми надаємо повний комплекс послуг з ремонту та обслуговування авто — від заміни оливи і фільтрів до складного ремонту двигуна чи електрики. Сучасне обладнання та запчастини від перевірених постачальників гарантують якісний ремонт і вашу впевненість на дорозі. Всі роботи виконуються за офіційними стандартами виробників. А наш центр кузовного ремонту легко відновить авто з Америки або відполірує кузов. На автосервісі працює шиномонтаж зі зберіганням шин, комплексна мийка і детейлінг.</p>
      <h3>Найближчий автосервіс на Кільцевій</h3>
      <p>Мережа СТО АвтоСтоп має зручне розташування: обидві філії знаходяться на Кільцевій дорозі. Вам близько приїхати із Солом’янського і Голосіївського районів Києва, а також із Борщагівки і Вишневого. Також до нас швидко дістатися з передмістя Києва.</p>
      <ul><li>Філія в Південній Борщагівці — вул. Зодчих, 5а.</li><li>Філія в районі Жуляни — вул. Садова, 56. Тут є кузовний ремонт, власний детейлінг-центр і шиномонтаж — зважайте на це при виборі автосервісу.</li></ul>
      <h3>Чому обирають СТО АвтоСтоп</h3>
      <p>Ми працюємо з 2014 року як мультибрендовий автосервіс і за цей час стали надійним партнером для тисяч водіїв у Києві. Наша команда постійно вдосконалює навички та розширює перелік послуг, щоб ви могли отримати все необхідне для вашого авто в одному місці.</p>
      <p>Наші переваги — професійний підхід та прозорість у роботі. Ми завжди відкрито озвучуємо вартість до початку ремонту, пояснюємо зрозумілою мовою та залишаємо за клієнтом право вибору. У нас є зручна парковка і комфортна зона очікування з кавою та Wi-Fi — ви можете спокійно відпочивати, поки ваше авто в надійних руках.</p>
      <p>Щоб записатися на автосервіс, залиште заявку на сайті або зателефонуйте.</p>
    </div>
  </div>
</section>`;
  write('', {
    title: 'СТО АвтоСтоп Київ — автосервіс повного циклу на Кільцевій',
    description: home.metaDesc,
    ogImage: 'og-remont', priority: 1,
    preloadImage: imgUrl('og-remont'),
    jsonld: [orgLD(), ...localLD(), faqLD(D.faq)],
  }, body);
}

// ============================================================ SERVICES HUB
function servicesHub() {
  setPage('poslugi');
  const bc = breadcrumbs([['Послуги', null]]);
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: 'Мультибрендове СТО', h1: 'Послуги СТО АвтоСтоп', lead: 'Мультибрендове СТО АвтоСтоп надає широкий комплекс послуг для вашого авто: всі види діагностики і ремонту для сучасних автомобілів, кузовний центр, детейлінг і Tesla Service.', media: 'avtostop-avtoservice-6-scaled', mediaAlt: 'Автосервіс АвтоСтоп', chips: ['Всі марки авто', 'Ціна до початку ремонту', 'Гарантія на запчастини і встановлення'] })}
${D.categories.map((c, i) => `<section class="section ${i % 2 ? 'white' : 'light'}" id="${c.id}" aria-labelledby="h-${c.id}">
  <div class="container">
    <div class="shead ${reveal()}"><div><p class="eyebrow"><span class="slashes"></span>${String(i + 1).padStart(2, '0')} / ${D.categories.length}</p><h2 id="h-${c.id}">${esc(c.title)}</h2></div><p>${esc(c.lead)}</p></div>
    ${srows(c.services.map(([s]) => svc[s]))}
    ${c.id === 'kuzov' ? `<div class="sindex-foot"><a class="link-arrow" href="${u('kuzovnyi-remont')}">Центр кузовного ремонту ${icon('arrow')}</a></div>` : ''}
  </div>
</section>`).join('')}
<section class="section dark" aria-labelledby="more-h"><div class="container">
  <div class="shead"><h2 id="more-h">Окремі роботи</h2><p>Детальні сторінки популярних робіт із нашого прайсу.</p></div>
  <ul class="links-grid on-dark" style="border-color:rgba(255,255,255,.1)">${Object.values(ops).sort((a, b) => a.title.localeCompare(b.title, 'uk')).map((o) => `<li style="border-color:rgba(255,255,255,.1)"><a href="${u(o.slug)}">${esc(o.title)} ${icon('arrow')}</a></li>`).join('')}</ul>
</div></section>
${ctaBand()}`;
  write('poslugi', { title: 'Послуги автосервісу в Києві — ремонт, ТО, кузов, детейлінг | СТО АвтоСтоп', description: 'Послуги мультибрендового СТО АвтоСтоп у Києві: діагностика, ТО, ремонт ходової, двигуна, гальм, автоелектрик, кузовний ремонт, фарбування, детейлінг, шиномонтаж, Tesla Service.', active: 'poslugi', priority: 0.9, jsonld: [bc.ld] }, body);
}

// ============================================================ BODY-SHOP LANDING
function bodyLanding() {
  setPage('kuzovnyi-remont');
  const c = D.categories[1];
  const bc = breadcrumbs([['Послуги', 'poslugi'], ['Кузовний ремонт', null]]);
  const paint = svc['profesijne-farbuvannya-v-speczializovanij-kameri'];
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: 'Центр кузовного ремонту · Жуляни', h1: 'Кузовний ремонт і фарбування авто', lead: 'Два стапелі, власна фарбувальна камера, колорист і досвідчені майстри. Відновлюємо авто після ДТП і авто з Америки — від подряпини на бампері до повного відновлення. Вартість оцінюємо після огляду та озвучуємо до початку робіт.', media: 'profesijne-farbuvannya-avto-pidbir-koloru-kiyiv2', mediaAlt: 'Фарбувальна камера АвтоСтоп', price: paint.from ? 'від ' + fmtNum(paint.from) + ' грн' : '', chips: ['Стапель Trommelberg', 'Фарби Glasurit, Baslac, 3M', 'Співпраця зі страховими'], service: 'Кузовний ремонт' })}
<section class="section light"><div class="container">
  <div class="shead ${reveal()}"><div><p class="eyebrow"><span class="slashes"></span>Кузовні роботи</p><h2>Що ми робимо</h2></div><p>Кузовний ремонт — за телефоном ${telLink('body')}.</p></div>
  <div class="cards3">${c.services.map(([s, t, d], i) => { const x = svc[s]; const g = x.page?.gallery?.[0]; return `<a class="scard ${reveal(i % 3)}" href="${u(s)}"><div class="scard__img">${g ? img(g, { alt: t, sizes: '(max-width: 860px) 100vw, 33vw' }) : ''}</div><div class="scard__body"><h3>${esc(t)}</h3><p>${esc(d)}</p><div class="scard__foot"><span>${x.from ? fromLabel(x.from) : '<small>ціна</small> за оглядом'}</span>${icon('arrow')}</div></div></a>`; }).join('')}</div>
</div></section>
<section class="section white"><div class="container">
  <div class="shead"><div><p class="eyebrow"><span class="slashes"></span>Ціни</p><h2>Фарбування деталей</h2></div><a class="link-arrow" href="${u('price')}#price-kuzov">Усі ціни на кузовний ремонт ${icon('arrow')}</a></div>
  ${paint.page.prices.map((g) => priceTable(g, { caption: 'Ціни на фарбування' })).join('')}
</div></section>
<section class="section dark-2"><div class="container split">
  <div class="split__media">${img('vidnovlennya-geometriyi-kuzova-avto-na-stapeli-avtostop-kiev-7', { alt: 'Авто на стапелі в АвтоСтоп', sizes: '(max-width: 1100px) 100vw, 50vw' })}</div>
  <div>
    <p class="eyebrow"><span class="slashes"></span>Для авто з США і страхових випадків</p>
    <h2>Відновлення авто з Америки</h2>
    <p class="muted">Центр кузовного ремонту відновить авто з Америки або відполірує кузов. Для авто із США є можливість замовляти оригінальні деталі із заводів Європи або США. Співпрацюємо зі страховими компаніями, а виробничі приміщення вміщують габаритні транспортні засоби.</p>
    <div class="btn-row"><button class="btn" type="button" data-book data-service="Кузовний ремонт" data-branch="Жуляни">Записатися на огляд ${icon('arrow', 'ico--arrow')}</button><a class="btn btn--ghost" href="tel:${D.phones.body.tel}">${icon('phone')} ${D.phones.body.display}</a></div>
  </div>
</div></section>
${branchesSection()}
${ctaBand({ title: 'Оцінимо ремонт вашого авто', service: 'Кузовний ремонт' })}`;
  write('kuzovnyi-remont', { title: 'Кузовний ремонт і фарбування авто в Києві | СТО АвтоСтоп Жуляни', description: 'Кузовний ремонт у Києві: відновлення після ДТП, геометрія кузова на стапелі, рихтування, фарбування в камері, підбір фарби, PDR, заміна скла. СТО АвтоСтоп, Жуляни.', active: 'poslugi', priority: 0.9, jsonld: [bc.ld] }, body);
}

// ============================================================ SERVICE PAGE
function servicePage(s) {
  setPage(s.slug);
  const p = s.page;
  const parent = s.parent ? svc[s.parent] : null;
  const crumbsArr = [['Послуги', 'poslugi']];
  if (s.cat.id === 'kuzov') crumbsArr.push(['Кузовний ремонт', 'kuzovnyi-remont']);
  if (parent) crumbsArr.push([parent.title, parent.slug]);
  crumbsArr.push([s.title, null]);
  const bc = breadcrumbs(crumbsArr);
  const heroImg = (p.gallery || []).find(hasImg) || s.cat.image;
  const isTesla = s.slug === 'tehnichne-obslugovuvannya-ta-remont-tesla';
  const bodyHtml = rewriteLinks(p.body, KNOWN);
  const siblings = s.cat.services.map(([x]) => svc[x]).filter((x) => x.slug !== s.slug && x.slug !== s.parent);
  const children = Object.values(svc).filter((x) => x.parent === s.slug);
  const related = [...children.map((x) => ({ slug: x.slug, title: x.title, from: x.from })),
    ...(p.related || []).map((r) => r.href.replace(/^\/|\/$/g, '')).filter((r) => ops[r] || (svc[r] && r !== s.slug)).filter((r) => !children.some((c) => c.slug === r)).map((r) => ops[r] ? { slug: r, title: ops[r].title } : { slug: r, title: svc[r].title, from: svc[r].from }),
    ...Object.values(ops).filter((o) => o.parent === s.slug && !(p.related || []).some((r) => r.href.includes(o.slug))).map((o) => ({ slug: o.slug, title: o.title }))];
  const price = s.from ? 'від ' + fmtNum(s.from) + ' грн' : '';
  const branchNote = ['kuzov', 'detailing', 'tesla'].includes(s.cat.id) || s.slug === 'shynomontazh' ? 'Жуляни' : '';
  const teslaContacts = isTesla ? `<div class="card" style="margin-top:32px"><h3>Контакти Tesla Service</h3><p class="muted" style="margin:0">Слюсарні роботи: ${telLink('service')}<br>Кузовні роботи: <a href="tel:+380636925597">+38 063 692 55 97</a></p></div>` : '';
  const noPriceNote = !p.prices.length ? `<div class="card" style="margin-bottom:40px;border-left:4px solid var(--yellow)"><h2 style="font-size:1.2rem">Вартість — після огляду авто</h2><p class="muted" style="margin:0 0 16px">Кожен ремонт індивідуальний: майстри оцінять обсяг робіт і озвучать вартість до їх початку.</p><button class="btn btn--sm" type="button" data-book data-service="${attr(s.title)}"${branchNote ? ` data-branch="${branchNote}"` : ''}>Записатися на огляд</button></div>` : '';
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: s.cat.title, h1: esc(s.title), lead: esc(s.desc), media: heroImg, mediaAlt: `${s.title} — СТО АвтоСтоп`, price, chips: isTesla ? ['Model 3 / Y усіх років', 'Tesla Toolbox 3', 'Кузов: сталь і алюміній'] : ['Ціна до початку робіт', 'Гарантія на запчастини і встановлення', branchNote ? 'Філія Жуляни' : 'Дві філії на Кільцевій'], service: s.title })}
<section class="section light">
  <div class="container layout">
    <div>
      ${p.prices.map((g, i) => `<div class="ptable-wrap ${reveal()}"><div class="ptable-head"><h2>${esc(sentence(g.title) || 'Ціни на ' + s.title.toLowerCase())}</h2><a class="link-arrow" href="${u('price')}">Повний прайс ${icon('arrow')}</a></div>${priceTable(g, { limit: 12, caption: s.title })}<p class="ptable-note">Ціни на роботи вказані «від» у гривнях. Точну вартість для вашого авто менеджер озвучить до початку робіт.</p></div>`).join('')}
      ${noPriceNote}
      <article class="prose" data-collapsible>${bodyHtml}</article>
      ${teslaContacts}
    </div>
    ${sidebar(s.title)}
  </div>
</section>
${p.gallery.length ? `<section class="white"><div class="container">${gallery(p.gallery, 'Фото робіт', s.title)}</div></section>` : ''}
${related.length ? `<section class="section--tight light"><div class="container"><div class="shead"><h2>${esc(p.relatedTitle ? sentence(p.relatedTitle) : 'Пов’язані роботи')}</h2></div><ul class="links-grid">${related.map((r) => `<li><a href="${u(r.slug)}">${esc(r.title)} ${r.from ? `<small>від ${fmtNum(r.from)} грн</small>` : icon('arrow')}</a></li>`).join('')}</ul></div></section>` : ''}
${siblings.length ? `<section class="section white"><div class="container"><div class="shead"><div><p class="eyebrow"><span class="slashes"></span>${esc(s.cat.title)}</p><h2>Інші послуги напряму</h2></div><a class="link-arrow" href="${u('poslugi')}">Усі послуги ${icon('arrow')}</a></div>${srows(siblings, { numbered: false })}</div></section>` : ''}
${ctaBand({ title: `Запис: ${s.title.toLowerCase().startsWith('tesla') ? s.title : s.title.charAt(0).toLowerCase() + s.title.slice(1)}`, service: s.title })}`;
  const serviceLD = { '@context': 'https://schema.org', '@type': 'Service', name: s.title, serviceType: s.title, description: p.metaDesc || s.desc, areaServed: 'Київ', provider: { '@id': D.SITE_URL + '/#organization' }, ...(s.from ? { offers: { '@type': 'Offer', priceCurrency: 'UAH', price: s.from, priceSpecification: { '@type': 'PriceSpecification', minPrice: s.from, priceCurrency: 'UAH' } } } : {}) };
  write(s.slug, { title: metaTitle(p, s.title), description: p.metaDesc || s.desc, ogImage: heroImg, active: isTesla ? s.slug : 'poslugi', priority: s.sub ? 0.7 : 0.8, jsonld: [bc.ld, serviceLD] }, body);
}

// ============================================================ OPERATION (micro) PAGE
function opPage(o) {
  setPage(o.slug);
  const p = o.page; const parent = svc[o.parent];
  const bc = breadcrumbs([['Послуги', 'poslugi'], [parent.title, parent.slug], [o.title, null]]);
  let price = priceIndex.get(norm(o.title));
  if (!price) for (const [k, v] of priceIndex) if (k.startsWith(norm(o.title)) || norm(o.title).startsWith(k) && k.length > 12) { price = v; break; }
  const siblings = Object.values(ops).filter((x) => x.parent === o.parent && x.slug !== o.slug).slice(0, 12);
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: parent.title, h1: esc(o.title), lead: '', simple: true, service: o.title, chips: price ? [`Вартість роботи від ${esc(fmtPrice(price))}`] : ['Ціна — до початку робіт'] })}
<section class="section light"><div class="container layout">
  <div>
    ${price ? `<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:40px;border-left:4px solid var(--yellow)"><div><div class="muted" style="font-size:.85rem">Вартість роботи</div><div style="font-family:var(--font-display);font-size:1.6rem;font-weight:700">від ${esc(fmtPrice(price))}</div></div><button class="btn btn--sm" type="button" data-book data-service="${attr(o.title)}">Записатися</button></div>` : ''}
    <article class="prose">${rewriteLinks(p.body, KNOWN)}</article>
    ${p.gallery.length ? gallery(p.gallery, 'Фото', o.title) : ''}
    <p style="margin-top:32px"><a class="link-arrow" href="${u(parent.slug)}">${esc(parent.title)}: усі роботи і ціни ${icon('arrow')}</a></p>
  </div>
  ${sidebar(o.title)}
</div></section>
${siblings.length ? `<section class="section--tight white"><div class="container"><div class="shead"><h2>Інші роботи: ${esc(parent.title.toLowerCase())}</h2></div><ul class="links-grid">${siblings.map((r) => `<li><a href="${u(r.slug)}">${esc(r.title)} ${icon('arrow')}</a></li>`).join('')}</ul></div></section>` : ''}
${ctaBand({ service: o.title })}`;
  write(o.slug, { title: metaTitle(p, o.title), description: p.metaDesc || clip(strip(p.body), 155), active: 'poslugi', priority: 0.5, jsonld: [bc.ld] }, body);
}

// ============================================================ PRICE PAGE
function pricePage() {
  setPage('price');
  const bc = breadcrumbs([['Ціни', null]]);
  const blockIds = ['servis', 'kuzov', 'myjka', 'shyny'];
  const groupLink = (title) => {
    const t = title.toUpperCase();
    for (const s of Object.values(svc)) if (!s.sub && s.page?.h1 && (t.includes(s.page.h1.toUpperCase().slice(0, 18)) || s.title.toUpperCase() === t)) return s.slug;
    const m = { 'ДІАГНОСТИКА АВТОМОБІЛЯ': 'diagnostyka-avtomobilya', 'ТЕХНІЧНЕ ОБСЛУГОВУВАННЯ АВТОМОБІЛЯ': 'planove-tehnichne-obslugovuvannya', 'РЕМОНТ ХОДОВОЇ ЧАСТИНИ': 'remont-hodovoyi-chastyny', 'РЕМОНТ ПАЛИВНОЇ СИСТЕМИ': 'remont-palyvnoyi-systemy', 'РЕМОНТ ГАЛЬМІВНОЇ СИСТЕМИ': 'remont-galmivnoyi-systemy', 'РЕМОНТ СИСТЕМИ ОХОЛОДЖЕННЯ': 'remont-systemy-oholodzhennya', 'РЕМОНТ ДВИГУНА': 'remont-dvyguna', 'ДИЗЕЛЬ-СЕРВІС': 'dyzel-servis', 'ОБСЛУГОВУВАННЯ ТА РЕМОНТ АВТОКОНДИЦІОНЕРА': 'obslugovuvannya-kondyczionera', 'РЕМОНТ ЕЛЕКТРООБЛАДНАННЯ': 'poslugy-avtoelektryka', '3D РЕГУЛЮВАННЯ КУТІВ РОЗВАЛУ ТА СХОДЖЕННЯ КОЛІС': '3d-regulyuvannya-kutiv-rozvalu-i-shodzhennya-kolis', 'ДІАГНОСТИКА ТА РЕМОНТ ТРАНСМІСІЇ': 'diagnostyka-ta-remont-transmisiyi', 'ПРОФЕСІЙНЕ ФАРБУВАННЯ АВТО В СПЕЦІАЛІЗОВАНІЙ КАМЕРІ': 'profesijne-farbuvannya-v-speczializovanij-kameri', 'ПІДБІР ФАРБИ ДЛЯ НАШИХ КЛІЄНТІВ': 'pidbir-farby', 'ПОЛІРУВАННЯ ФАР З НАНЕСЕННЯМ ЗАХИСНОГО ЛАКУ': 'poliruvannya-far', 'КОМПЛЕКСНА МИЙКА': 'kompleksna-myjka', 'ХІМЧИСТКА САЛОНУ': 'himchystka-salonu', 'ПОЛІРУВАННЯ АВТО': 'dodatkovi-poslugy' };
    return m[t] || (/шиномонтаж|диск|шин|вулкан|колес/i.test(title) ? 'shynomontazh' : '');
  };
  const blocks = priceBlocks.map((b, bi) => ({ ...b, id: 'price-' + blockIds[bi], groups: b.groups.filter((g) => g.items.length).map((g, gi) => ({ ...g, id: `p-${bi}-${gi}` })) }));
  const total = blocks.reduce((a, b) => a + b.groups.reduce((x, g) => x + g.items.length, 0), 0);
  const blockTitle = ['Слюсарний ремонт і обслуговування', 'Центр кузовного ремонту', 'Автомийка і детейлінг', 'Шиномонтаж'];
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: 'Прозорі ціни', h1: 'Ціни на послуги СТО АвтоСтоп', lead: `${total} позицій прайсу для слюсарного і кузовного ремонту, мийки та шиномонтажу. Ціни вказані «від» — точну вартість для вашого авто менеджер озвучить до початку робіт.`, simple: true })}
<div class="ptools">
  <div class="container ptools__inner">
    <div class="search">${icon('search')}<label class="sr-only" for="price-search">Пошук послуги</label><input class="input" id="price-search" type="search" placeholder="Знайти послугу: колодки, олива, R16…" autocomplete="off"><span class="search__count" id="price-count" aria-live="polite"></span></div>
    <nav class="catnav" aria-label="Категорії прайсу">${blocks.flatMap((b) => b.groups.map((g) => `<a href="#${g.id}">${esc(sentence(g.title))}</a>`)).join('')}</nav>
  </div>
</div>
<section class="section light" style="padding-top:48px"><div class="container layout">
  <div>
    ${blocks.map((b, bi) => `<section class="pblock" id="${b.id}" data-pblock aria-labelledby="${b.id}-h"><h2 id="${b.id}-h"><span class="slashes"></span>${esc(blockTitle[bi] || sentence(b.title))}</h2>
      ${b.groups.map((g) => { const l = groupLink(g.title); return `<div class="pgroup" id="${g.id}" data-pgroup><h3><span>${esc(sentence(g.title))}</span>${l ? `<a href="${u(l)}">Про послугу →</a>` : ''}</h3>${priceTable(g, { caption: sentence(g.title) })}</div>`; }).join('')}
    </section>`).join('')}
    <div class="empty-state" id="price-empty" hidden><h3>Нічого не знайдено</h3><p class="muted">Спробуйте інше слово або запитайте менеджера — підкажемо вартість.</p><button class="btn btn--sm" type="button" data-call>Замовити дзвінок</button></div>
    <p class="ptable-note">Остаточна ціна залежить від моделі авто, використаних запчастин і специфіки ремонту. Майстри завжди попередньо узгоджують вартість робіт із клієнтом, тому ви точно знаєте, за що платите.</p>
  </div>
  ${sidebar('')}
</div></section>
${ctaBand()}`;
  write('price', { title: metaTitle(P.price, 'Ціни СТО'), description: P.price.metaDesc || 'Ціни на послуги СТО АвтоСтоп Київ.', active: 'price', priority: 0.9, jsonld: [bc.ld] }, body);
}

// ============================================================ ABOUT
function aboutPage() {
  setPage('pro-nas');
  const p = P['pro-nas'];
  const bc = breadcrumbs([['Про нас', null]]);
  const timeline = [
    ['2014', 'Невеликий мультибрендовий автосервіс на вул. Зодчих.'],
    ['2018', 'Друга філія на Жулянах: повноцінний кузовний ремонт, два стапелі, фарбувальна камера, 12 підйомників, автомийка і зона очікування.'],
    ['2024', 'Почали виконувати ремонт і відновлення Tesla.'],
    ['2025', 'На Жулянах додався шиномонтаж і зберігання шин.'],
    ['2026', 'Відкриваємо детейлінг-центр.'],
  ];
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: 'Про компанію', h1: 'Мережа автосервісів АвтоСтоп', lead: 'Комфорт і безпека клієнта — на першому місці. Наша місія — будувати з клієнтом прозорі відносини і якісно виконувати свої обов’язки.', media: '1-pro-avtoservis-avtosop-u-kiyevi-5-scaled', mediaAlt: 'Ресепшн автосервісу АвтоСтоп' })}
<section class="section light"><div class="container">
  <div class="shead ${reveal()}"><div><p class="eyebrow"><span class="slashes"></span>Історія</p><h2>Від невеликого сервісу до мережі повного циклу</h2></div></div>
  <ol class="timeline">${timeline.map(([y, t], i) => `<li class="${reveal(i % 4)}"><b>${y}</b><p>${esc(t)}</p></li>`).join('')}</ol>
</div></section>
<section class="section white"><div class="container layout">
  <article class="prose">${rewriteLinks(p.body, KNOWN)}</article>
  ${sidebar('')}
</div></section>
${p.gallery.length ? `<section class="light"><div class="container">${gallery(p.gallery, 'Наш автосервіс', 'Автосервіс АвтоСтоп')}</div></section>` : ''}
${branchesSection()}
${ctaBand()}`;
  write('pro-nas', { title: metaTitle(p, 'Про компанію'), description: p.metaDesc || 'Історія та переваги мережі автосервісів АвтоСтоп у Києві.', active: 'pro-nas', priority: 0.7, jsonld: [bc.ld, orgLD()] }, body);
}

// ============================================================ CONTACTS (new page; original used #footer)
function contactsPage() {
  setPage('kontakty');
  const bc = breadcrumbs([['Контакти', null]]);
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: 'Контакти', h1: 'Контакти СТО АвтоСтоп', lead: `Дві філії на Кільцевій дорозі. Пишіть на <a href="mailto:${D.company.email}" style="color:var(--yellow)">${D.company.email}</a> або телефонуйте — на сервісі діє попередній запис.`, simple: true, actions: false })}
<section class="section--tight dark-2" style="padding-top:0"><div class="container">
  <div class="phone-cards">
    ${['service', 'body', 'zodchih'].map((k) => `<a href="tel:${D.phones[k].tel}" class="card card--dark" style="text-decoration:none;border:1px solid rgba(255,255,255,.08)"><span class="muted" style="font-size:.85rem">${D.phones[k].label}${k !== 'zodchih' ? ' · Жуляни' : ''}</span><b style="display:block;font-family:var(--font-display);font-size:1.35rem;margin-top:6px">${D.phones[k].display}</b></a>`).join('')}
  </div>
  <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:20px" class="on-dark"><span class="muted">Месенджери (кузовний ремонт):</span>${messengerButtons()}</div>
</div></section>
${branchesSection({ heading: false })}
<section class="section white"><div class="container split">
  <div>
    <h2>Реквізити</h2>
    <dl class="prose" style="display:grid;grid-template-columns:auto 1fr;gap:8px 24px;margin:0">
      <dt class="muted">Компанія</dt><dd style="margin:0">${esc(D.company.legal)}</dd>
      <dt class="muted">ЄДРПОУ</dt><dd style="margin:0">${D.company.edrpou}</dd>
      <dt class="muted">IBAN</dt><dd style="margin:0">${D.company.iban}</dd>
      <dt class="muted">E-mail</dt><dd style="margin:0"><a href="mailto:${D.company.email}">${D.company.email}</a></dd>
    </dl>
  </div>
  <div class="card"><h2>Напишіть нам</h2>${leadForm({ id: 'contact', withName: true, serviceOptions, formName: 'Повідомлення з контактів', button: 'Надіслати' })}</div>
</div></section>`;
  write('kontakty', { title: 'Контакти СТО АвтоСтоп — Жуляни, Борщагівка | Київ', description: 'Контакти автосервісу АвтоСтоп у Києві: вул. Садова, 56 (Жуляни) і вул. Зодчих, 5а (Борщагівка). Телефони, графік роботи, мапа.', active: 'kontakty', priority: 0.8, jsonld: [bc.ld, ...localLD()] }, body);
}

// ============================================================ CORPORATE (new page from home content)
function corporatePage() {
  setPage('korporatyvnym-klientam');
  const bc = breadcrumbs([['Корпоративним клієнтам', null]]);
  const C = D.corporate;
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: 'Для бізнесу', h1: 'Обслуговування автопарків і корпоративних авто', lead: esc(C.lead), media: 'avtostop-avtoservice-5-scaled', mediaAlt: 'Сервісна зона АвтоСтоп', chips: ['Окремий менеджер', 'Безготівковий розрахунок', 'Відтермінування до 2 тижнів'], service: 'Обслуговування автопарку' })}
<section class="section light"><div class="container split" style="align-items:start">
  <div><p class="eyebrow"><span class="slashes"></span>Що пропонуємо</p><h2>Послуги для компаній</h2><ul class="checks">${C.services.map((s) => `<li>${esc(s)}</li>`).join('')}</ul><p class="muted">${esc(C.note)}</p><p><b>${esc(C.partners)}</b></p></div>
  <div><p class="eyebrow"><span class="slashes"></span>Умови співпраці</p><h2>Зручно для бухгалтерії і логістики</h2><div class="terms" style="grid-template-columns:1fr">${C.terms.map((t) => `<div class="term"><h3>${esc(t.title)}</h3><p>${esc(t.text)}</p></div>`).join('')}</div></div>
</div></section>
${ctaBand({ title: 'Обговоримо обслуговування вашого автопарку', text: 'Залиште контакти — менеджер зв’яжеться з вами, щоб обговорити умови співпраці.', service: 'Обслуговування автопарку' })}
${branchesSection()}`;
  write('korporatyvnym-klientam', { title: 'Обслуговування автопарків і корпоративних авто в Києві | СТО АвтоСтоп', description: 'СТО АвтоСтоп для бізнесу: обслуговування автопарку легкових авто, мікроавтобусів і вантажних до 3,5 т, окремий менеджер, безготівковий розрахунок, відтермінування оплати.', active: 'korporatyvnym-klientam', priority: 0.7, jsonld: [bc.ld] }, body);
}

// ============================================================ NEWS & PROMOS
/** "Акція діє до 15.04.2026" → Date, if the text states an end date. */
function promoEnd(html) {
  const m = strip(html || '').match(/до\s+(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1], 23, 59) : null;
}
const BUILD_DATE = new Date();
const endedNote = (end) => `<p class="promo-ended">Акція завершилась ${String(end.getDate()).padStart(2, '0')}.${String(end.getMonth() + 1).padStart(2, '0')}.${end.getFullYear()}. Актуальні пропозиції уточнюйте в менеджера.</p>`;

function newsPage() {
  setPage('novini-ta-akcziyi');
  const bc = breadcrumbs([['Новини та акції', null]]);
  const date = Object.fromEntries(POSTS.map((p) => [p.slug, p.date]));
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: 'Новини та акції', h1: 'Новини та акції АвтоСтоп', lead: 'Сезонні пропозиції та новини мережі. Умови і терміни акцій уточнюйте в менеджера.', simple: true })}
<section class="section light"><div class="container">
  ${NEWS.map((n, i) => { const end = promoEnd(n.body); const ended = end && end < BUILD_DATE; return `<article class="promo ${reveal()}${ended ? ' promo--ended' : ''}" id="${n.slug}">${n.cover && hasImg(n.cover) ? `<a href="${u(n.slug)}" tabindex="-1" aria-hidden="true">${img(n.cover, { alt: n.title, sizes: '(max-width: 1100px) 100vw, 420px' })}</a>` : '<div></div>'}<div>${date[n.slug] ? `<time datetime="${date[n.slug]}" class="muted" style="font-size:.85rem;font-weight:600">${fmtDate(date[n.slug])}</time>` : ''}<h2><a href="${u(n.slug)}" style="text-decoration:none">${esc(sentence(n.title))}</a></h2>${ended ? '<span class="pill pill--muted">Завершена</span>' : ''}<div class="prose">${rewriteLinks(n.body, KNOWN)}</div>${ended ? endedNote(end) : ''}<div class="btn-row" style="margin-top:16px"><button class="btn btn--sm${ended ? ' btn--ghost' : ''}" type="button" data-book>Записатися на сервіс</button><a class="btn btn--sm btn--ghost" href="${u(n.slug)}">Детальніше</a></div></div></article>`; }).join('')}
</div></section>
${ctaBand()}`;
  write('novini-ta-akcziyi', { title: 'Новини та акції СТО АвтоСтоп Київ', description: 'Акції та новини автосервісу АвтоСтоп у Києві: сезонні пропозиції, знижки, новини філій.', active: 'novini-ta-akcziyi', priority: 0.6, jsonld: [bc.ld] }, body);
}

function blogPage() {
  setPage('blog');
  const bc = breadcrumbs([['Блог', null]]);
  const list = POSTS.filter((p) => p.cats.includes(7));
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: 'Блог', h1: 'Корисне для автовласників', lead: 'Поради майстрів АвтоСтоп про обслуговування авто та новини мережі.', simple: true })}
<section class="section light"><div class="container"><div class="posts">
  ${list.map((p) => { const pg = P[p.slug]; const cover = pg?.cover && hasImg(pg.cover) ? pg.cover : (pg?.gallery || []).find(hasImg); return `<a class="post-card ${reveal()}" href="${u(p.slug)}"><div class="post-card__img">${cover ? img(cover, { alt: p.title, sizes: '(max-width: 640px) 100vw, 33vw' }) : ''}</div><div class="post-card__body"><time datetime="${p.date}">${fmtDate(p.date)}</time><h2>${esc(sentence(p.title))}</h2><p>${esc(clip(strip(pg?.body || ''), 140))}</p></div></a>`; }).join('')}
</div></div></section>
${ctaBand()}`;
  write('blog', { title: 'Блог СТО АвтоСтоп — поради з обслуговування авто', description: 'Блог автосервісу АвтоСтоп: як часто міняти оливу, яку оливу обрати, підготовка авто до зими, історія автокондиціонера.', active: 'blog', priority: 0.5, jsonld: [bc.ld] }, body);
}

function postPage(meta) {
  setPage(meta.slug);
  const pg = P[meta.slug];
  const isBlog = meta.cats.includes(7);
  const news = NEWS.find((n) => n.slug === meta.slug);
  const bodyHtml = rewriteLinks((news && strip(news.body).length > strip(pg?.body || '').length ? news.body : pg?.body) || '', KNOWN);
  let cover = (pg?.cover && hasImg(pg.cover) && pg.cover) || (news?.cover && hasImg(news.cover) && news.cover) || '';
  /* WordPress often stores a cropped copy as the featured image ("name-1"): prefer the full original from the gallery */
  const origCover = cover;
  const base = (n) => n.replace(/-\d{6}$/, '').replace(/-\d+$/, '');
  const full = (pg?.gallery || []).find((g) => cover && g === base(cover) && hasImg(g));
  if (full) cover = full;
  const bc = breadcrumbs([[isBlog ? 'Блог' : 'Новини та акції', isBlog ? 'blog' : 'novini-ta-akcziyi'], [sentence(meta.title), null]]);
  const gal = (pg?.gallery || []).filter((g) => g !== cover && g !== origCover);
  const body = `
${pageHero({ crumbs: bc.html, eyebrow: fmtDate(meta.date), h1: esc(sentence(meta.title)), simple: true, actions: false })}
<section class="section light"><div class="container article">
  <article>
    ${cover ? img(cover, { alt: meta.title, cls: 'article__cover', eager: true, sizes: '(max-width: 1100px) 100vw, 60vw' }) : ''}
    <div class="prose">${bodyHtml}</div>
    ${(() => { const end = promoEnd(bodyHtml); return end && end < BUILD_DATE ? endedNote(end) : ''; })()}
    ${gal.length ? gallery(gal, 'Фото', meta.title) : ''}
    <p style="margin-top:32px"><a class="link-arrow" href="${u(isBlog ? 'blog' : 'novini-ta-akcziyi')}">${icon('left')} ${isBlog ? 'Усі статті' : 'Усі новини та акції'}</a></p>
  </article>
  ${sidebar('')}
</div></section>
${ctaBand()}`;
  const ld = { '@context': 'https://schema.org', '@type': isBlog ? 'BlogPosting' : 'NewsArticle', headline: meta.title, datePublished: meta.date, publisher: { '@id': D.SITE_URL + '/#organization' }, ...(cover ? { image: D.SITE_URL + '/assets/img/' + cover + '-1280.webp' } : {}) };
  write(meta.slug, { title: metaTitle(pg, meta.title), description: pg?.metaDesc || clip(strip(bodyHtml), 155), ogImage: cover, ogType: 'article', active: isBlog ? 'blog' : 'novini-ta-akcziyi', priority: 0.4, jsonld: [bc.ld, ld] }, body);
}

// ============================================================ LEGAL / THANK YOU / 404 / REDIRECTS
function legalPage(slug) {
  setPage(slug);
  const p = P[slug];
  const bc = breadcrumbs([[p.h1, null]]);
  write(slug, { title: metaTitle(p, p.h1), description: p.metaDesc || p.h1 + ' — СТО АвтоСтоп', priority: 0.2, jsonld: [bc.ld] }, `
${pageHero({ crumbs: bc.html, eyebrow: 'Документи', h1: esc(p.h1), simple: true, actions: false })}
<section class="section white"><div class="container"><article class="prose">${rewriteLinks(p.body.replace(/^<p>\s*(Політика конфіденційності|Договір публічної оферти)\s*<\/p>/i, ''), KNOWN)}</article></div></section>`);
}

function thankYouPage() {
  setPage('thank-you');
  write('thank-you', { title: 'Дякуємо за заявку! | СТО АвтоСтоп', description: 'Дякуємо за запит! Сервіс-менеджер АвтоСтоп зв’яжеться з вами найближчим часом.', noindex: true }, `
<section class="dark center-page"><div class="container">
  <p class="eyebrow" style="justify-content:center"><span class="slashes"></span>Заявку отримано</p>
  <h1>Дякуємо за запит!</h1>
  <p class="muted" style="font-size:var(--fs-lead)">Дорогі клієнти! Сервіс-менеджер «AvtoStop» зв’яжеться з вами найближчим часом. Очікуйте дзвінка!</p>
  <p class="muted">Якщо питання термінове — телефонуйте: ${telLink('service')} (слюсарний) або ${telLink('body')} (кузовний).</p>
  <div class="btn-row"><a class="btn" href="${u('')}">На головну</a><a class="btn btn--ghost" href="${u('poslugi')}">Послуги</a><button class="btn btn--ghost" type="button" onclick="history.length>1?history.back():location.href='${u('')}'">Попередня сторінка</button></div>
  <div style="display:flex;justify-content:center;gap:10px;margin-top:28px">${messengerButtons()}</div>
</div></section>`);
}

function notFoundPage() {
  // Served for any path, so use absolute root-relative URLs
  setPage('');
  ctx.R = '/';
  const html = shell({ slug: '404', title: 'Сторінку не знайдено | СТО АвтоСтоп', description: 'Сторінку не знайдено.', noindex: true, v: V }, `
<section class="dark center-page"><div class="container">
  <p class="big">404</p>
  <h1>Сторінку не знайдено</h1>
  <p class="muted">Можливо, адреса змінилася після оновлення сайту. Оберіть потрібний розділ або зателефонуйте ${telLink('service')}.</p>
  <div class="btn-row"><a class="btn" href="/">На головну</a><a class="btn btn--ghost" href="/poslugi/">Послуги</a><a class="btn btn--ghost" href="/price/">Ціни</a></div>
</div></section>`, catsWithPrices, serviceOptions);
  fs.writeFileSync(path.join(OUT, '404.html'), html);
}

function redirectPage(from, to) {
  setPage(from);
  const file = path.join(OUT, from, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>Перенаправлення…</title><meta name="robots" content="noindex"><link rel="canonical" href="${D.SITE_URL}/${to}/"><meta http-equiv="refresh" content="0; url=${u(to)}"></head><body><p>Сторінка переїхала: <a href="${u(to)}">${D.SITE_URL}/${to}/</a></p></body></html>`);
}

// ============================================================ RUN
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, f.name), d = path.join(dst, f.name);
    f.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  }
}

// clean generated html (keep assets, send.php)
for (const f of fs.readdirSync(OUT, { withFileTypes: true })) {
  if (f.isDirectory() && f.name !== 'assets') fs.rmSync(path.join(OUT, f.name), { recursive: true });
  if (f.isFile() && f.name.endsWith('.html')) fs.rmSync(path.join(OUT, f.name));
}
copyDir(path.join(ROOT, 'src/assets'), path.join(OUT, 'assets'));
copyDir(path.join(ROOT, 'src/public'), OUT);

homePage();
servicesHub();
bodyLanding();
for (const s of Object.values(svc)) servicePage(s);
for (const o of Object.values(ops)) opPage(o);
pricePage();
aboutPage();
contactsPage();
corporatePage();
newsPage();
blogPage();
for (const m of POSTS) postPage(m);
legalPage('privacy-policy');
legalPage('public-offer');
thankYouPage();
notFoundPage();
for (const [from, to] of Object.entries(D.redirects)) redirectPage(from, to);

// sitemap + robots
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${written.map((w) => `  <url><loc>${D.SITE_URL}/${w.slug ? w.slug + '/' : ''}</loc><lastmod>${today}</lastmod><priority>${w.priority.toFixed(1)}</priority></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /thank-you/\nDisallow: /send.php\n\nSitemap: ${D.SITE_URL}/sitemap.xml\n`);
console.log(`Built ${written.length} indexable pages + ${Object.keys(D.redirects).length} redirects → site/`);
