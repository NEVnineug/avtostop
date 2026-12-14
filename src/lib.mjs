// Shared helpers for the static generator.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const readJSON = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const imgMeta = readJSON('content/images-meta.json');

// Current page context: relative prefix to the site root ("./", "../", "../../")
export const ctx = { R: './', slug: '' };
export function setPage(slug) {
  ctx.slug = slug;
  const depth = slug ? slug.split('/').length : 0;
  ctx.R = depth ? '../'.repeat(depth) : './';
}

export const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const attr = esc;

/** URL of an internal page (slug '' = home) relative to the current page. */
export const u = (slug = '') => {
  if (!slug) return ctx.R;
  const [p, hash] = slug.split('#');
  const clean = p.replace(/^\/+|\/+$/g, '');
  return ctx.R + (clean ? clean + '/' : '') + (hash ? '#' + hash : '');
};
export const asset = (p) => ctx.R + 'assets/' + p;

/** Rewrite links inside CMS html to relative site links. */
export function rewriteLinks(html, known) {
  return html.replace(/<a href="([^"]*)">/g, (m, href) => {
    let h = href.trim();
    if (/^https?:\/\/(www\.)?avtostop\.net\.ua/i.test(h)) h = h.replace(/^https?:\/\/(www\.)?avtostop\.net\.ua/i, '');
    if (h.startsWith('/')) {
      let [p] = h.split('#');
      p = p.replace(/^\/+|\/+$/g, '');
      if (p && known && !known.has(p)) return '<a href="' + u('poslugi') + '">';
      return '<a href="' + u(p) + '">';
    }
    if (/^(tel:|mailto:)/.test(h)) return '<a href="' + esc(h.replace(/\s+/g, '')) + '">';
    if (/^https?:/.test(h)) return '<a href="' + esc(h) + '" target="_blank" rel="noopener">';
    if (h.startsWith('#') || !h) return '<a>';
    return '<a href="' + esc(h) + '">';
  }).replace(/<a>([\s\S]*?)<\/a>/g, '$1');
}

/** Responsive <img> for a converted upload (renditions -640 / -1280). */
export function img(name, { alt = '', cls = '', eager = false, sizes = '(max-width: 700px) 100vw, 50vw', priority = false } = {}) {
  const m = imgMeta[name];
  if (!m) return '';
  const w1 = Math.min(1280, m.w), h1 = Math.round(m.h * w1 / m.w);
  const w0 = Math.min(640, m.w);
  const srcset = m.w > 640 ? `${asset('img/' + name + '-640.webp')} ${w0}w, ${asset('img/' + name + '-1280.webp')} ${w1}w` : '';
  return `<img src="${asset('img/' + name + (m.w > 640 ? '-1280' : '-640') + '.webp')}"${srcset ? ` srcset="${srcset}" sizes="${sizes}"` : ''} width="${w1}" height="${h1}" alt="${attr(alt)}"${cls ? ` class="${cls}"` : ''}${eager ? '' : ' loading="lazy"'} decoding="async"${priority ? ' fetchpriority="high"' : ''}>`;
}
export const imgUrl = (name, size = 1280) => asset('img/' + name + '-' + size + '.webp');
export const hasImg = (name) => !!imgMeta[name];

export const icon = (id, cls = '') => `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="#i-${id}"/></svg>`;

/** Format a price string from the original ("600", "4500-10000", "400 (за 4 колеса)"). */
export function fmtNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
export function fmtPrice(raw) {
  const s = String(raw).trim();
  const m = s.match(/^(\d+)\s*-\s*(\d+)(.*)$/);
  if (m) return `${fmtNum(m[1])}–${fmtNum(m[2])} грн${m[3] ? ' ' + m[3].trim() : ''}`;
  const n = s.match(/^(\d+)(.*)$/);
  if (n) return `${fmtNum(n[1])} грн${n[2] ? ' ' + n[2].trim() : ''}`;
  return s;
}
export const priceNum = (raw) => { const m = String(raw).match(/\d+/); return m ? +m[0] : null; };
export function minPrice(groups) {
  let min = null;
  for (const g of groups || []) for (const [, p] of g.items) { const n = priceNum(p); if (n && (min === null || n < min)) min = n; }
  return min;
}

/** Light typo fixes in price names coming from the CMS (keeps meaning). */
const FIX = [[/ы фыльтра/g, 'і фільтра'], [/фильтра салона/g, 'фільтра салону'], [/ХІмчистка/g, 'Хімчистка'], [/деврної/g, 'дверної'], [/лекгосплавних/g, 'легкосплавних'], [/герметричності/g, 'герметичності'], [/схождження/g, 'сходження'], [/ДІагностика/g, 'Діагностика'], [/без витиранням/g, 'без витирання'], [/пластерем/g, 'пластирем'], [/щиномонтажу/g, 'шиномонтажу'], [/монта\/демонтаж/g, 'монтаж/демонтаж'], [/кардан(ого)/g, 'карданного'], [/ричаг/g, 'важел'], [/Ричаг/g, 'Важел'], [/полуосі/g, 'півосі'], [/\s+/g, ' ']];
export function fixName(s) {
  let r = String(s);
  for (const [a, b] of FIX) r = r.replace(a, b);
  r = r.replace(/важела(?=\b|\s|\)|$)/g, 'важеля').replace(/важели(?=\b|\s|$)/g, 'важелі').replace(/важелів/g, 'важелів');
  return r.trim();
}

/** Ukrainian sentence case for ALL-CAPS headings, keeping known acronyms. */
const KEEP = ['ГРМ', 'ДТП', 'ТО', 'СТО', 'КПП', 'МКПП', 'АКПП', 'ЛФП', 'ГБЦ', 'ШРУС', 'SUV', 'BUS', 'PDR', 'ПДР', '3D', 'R134a', 'BMW', 'VAG', 'USA', 'США', 'AvtoStop', 'Tesla', 'LTE', 'BMS', 'HVIL', 'ЕБУ', 'ДВЗ', 'ДВС'];
export function sentence(s) {
  const t = String(s).trim();
  if (t !== t.toUpperCase()) return t;
  let r = t.toLowerCase();
  r = r.charAt(0).toUpperCase() + r.slice(1);
  for (const k of KEEP) r = r.replace(new RegExp('(^|[^\\p{L}])' + k.toLowerCase() + '(?=$|[^\\p{L}])', 'gu'), (m, p) => p + k);
  return r;
}

export const months = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
export const fmtDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${months[m - 1]} ${y}`; };

export const strip = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export const clip = (s, n) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s);
