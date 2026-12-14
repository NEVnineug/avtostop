/**
 * Turns long CMS (SEO) copy from the original site into compact UI blocks.
 *
 * Generic "what a car service is" paragraphs are dropped. What carries real
 * information is kept, without rewording facts:
 *   - lists of works / equipment      → check cards
 *   - "етапи" / "що входить"          → numbered steps
 *   - "симптоми" / "ознаки"           → warning chips ("коли звертатися")
 *   - numbered h3 + paragraph         → feature cards (first sentence only)
 *   - h2 + paragraphs only            → feature tiles (first sentence only)
 *   - FAQ sections                    → accordion
 */
import { esc, sentence } from './lib.mjs';

const ENT = { '&nbsp;': ' ', '&amp;': '&', '&quot;': '"', '&#8217;': '’', '&#8216;': '‘', '&#8220;': '“', '&#8221;': '”', '&#8211;': '–', '&#8212;': '—', '&laquo;': '«', '&raquo;': '»', '&lt;': '<', '&gt;': '>' };
const text = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&[#a-z0-9]+;/gi, (e) => ENT[e] ?? ' ').replace(/\s+/g, ' ').trim();

const BULLET = /^[–—\-•·▪✔✅*]\s*/;
const FLUFF = /звертайтес|ми завжди (вам )?раді|ознайомтес|приї[зж]джайте|приїзжайте|зателефонуйте|записуйтес|запишіться|залиште заявку|чекаємо на вас|до зустрічі|будемо раді/i;
const DROP_SECTION = /переваг|кращий вибір|варто довірити|^чому\s|чому (обирають|варто|саме|ми)|наші переваги|переваги (нашого|роботи|звернення|сто|автосервісу)|висновок|підсумок|контакти|як (нас )?знайти|запис на/i;
const FAQ_SECTION = /faq|часті (питання|запитання)|поширені (питання|запитання)|питання та відповіді|відповіді на/i;
const STEPS = /етап|порядок|як (ми )?працюємо|процес|включа|входить|що (ми )?робимо під час/i;
const WARN = /симптом|ознак|коли (варто|потрібно|необхідно|слід|звертатися|звернутися)|несправност|причин/i;
const SKIP_LIST = /переваг|кращий вибір|варто довірити|^чому\s|чому (обирають|варто|саме|ми)/i;

/** Section/list title without brand tails ("в СТО АвтоСтоп Київ") and CMS phrasing. */
export function niceTitle(t) {
  let r = sentence(String(t || '')).trim();
  if (/наші послуги\s*$/i.test(r)) return 'Наші послуги';
  if (/^ми виконуємо наступні роботи$/i.test(r)) return 'Що ми робимо';
  r = r.replace(/(^|\s+)((в|на|у)\s+)?(сто\s+)?«?(автостоп|avtostop)»?(\s+(київ|жуляни))?(?=$|[\s.,:?!–—])/gi, '')
    .replace(/\s+які ви можете зробити\s*$/i, '')
    .replace(/\s+(в\s+)?(києві|київ)\s*$/i, '')
    .replace(/\s+([.,:?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  if (/входить\s*$/i.test(r)) return 'Що входить';
  return r.charAt(0).toUpperCase() + r.slice(1);
}
/** concrete, checkable facts worth keeping even from "why us" sections */
const FACT = /\d+\s*(міс|рок|рік|км|тис|%|хв|год|дн)/i;

/** First sentence (or two short ones), never longer than `max`. */
export function lead(t, max = 210) {
  const parts = t.split(/(?<=[.!?])\s+(?=[A-ZА-ЯІЇЄҐ«"(])/u);
  let out = parts[0] || '';
  if (out.length < 70 && parts[1]) out += ' ' + parts[1];
  if (out.length > max) out = out.slice(0, max).replace(/\s+\S*$/, '') + '…';
  return out;
}
const cleanTitle = (t) => t.replace(/^\d+[.)]\s*/, '').replace(/[:.–—-]\s*$/, '').trim();
/** Long "… включає в себе наступні етапи:" → its last clause, or nothing if still too long. */
const shortTitle = (t) => { const x = cleanTitle(t.replace(/^.*?([^.!?]+):\s*$/, '$1')); return x.length <= 70 ? x.charAt(0).toUpperCase() + x.slice(1) : ''; };
const cleanItem = (t) => t.replace(BULLET, '').replace(/^[.:,;]\s*/, '').replace(/[;,.]\s*$/, '').trim();

/** "Діагностика: опис" or "<strong>X</strong> опис" → {title, text} */
function splitItem(html) {
  const s = String(html).trim();
  const m = s.match(/^<(strong|b)>([\s\S]{2,80}?)<\/\1>\s*[:–—-]?\s*([\s\S]*)$/i);
  if (m && text(m[3]).length > 3 && !/^[a-zа-яіїєґ’']/i.test(m[3])) return { title: cleanTitle(text(m[2])), text: cleanItem(text(m[3])) };
  const t = cleanItem(text(s)).replace(/,\s*,/g, ',');
  const c = t.match(/^([^:]{3,60}):\s+(.{4,})$/);
  if (c) return { title: c[1].trim(), text: lead(c[2].trim(), 170) };
  const d = t.match(/^([^.:]{3,48})[.–—]\s+(.{20,})$/); // "Ендоскопія двигуна. Використовуємо…"
  if (d) return { title: d[1].trim(), text: lead(d[2].trim(), 170) };
  return { text: lead(t, 190) };
}

function tokenize(html) {
  const out = [];
  const re = /<(h[1-6]|p|ul|ol|table|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase(), inner = m[2];
    if (/^h\d/.test(tag)) out.push({ t: 'h', lvl: +tag[1], text: text(inner) });
    else if (tag === 'p') {
      const lines = inner.split(/<br\s*\/?>/i).map(text).filter((l) => l && l !== '.');
      if (lines.length) out.push({ t: 'p', lines, html: inner });
    } else if (tag === 'ul' || tag === 'ol') {
      const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((x) => splitItem(x[1])).filter((x) => x.text || x.title);
      if (items.length) out.push({ t: 'list', items });
    }
  }
  return out;
}

function sections(tokens) {
  const secs = [{ title: '', nodes: [] }];
  for (const n of tokens) {
    if (n.t === 'h' && n.lvl <= 2) secs.push({ title: cleanTitle(n.text), nodes: [] });
    else secs[secs.length - 1].nodes.push(n);
  }
  return secs;
}

/** Build blocks for one section. */
function blocksOf(sec, intro) {
  const blocks = [];
  const nodes = sec.nodes;
  const isFaq = FAQ_SECTION.test(sec.title);

  if (isFaq) {
    const qa = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const q = n.t === 'h' ? n.text : n.t === 'p' && n.lines.length === 1 && /\?\s*$/.test(n.lines[0]) ? n.lines[0] : '';
      if (!q || !/\?\s*$/.test(q)) continue;
      const ans = [];
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[j];
        if (a.t === 'h' || (a.t === 'p' && a.lines.length === 1 && /\?\s*$/.test(a.lines[0]))) break;
        if (a.t === 'p') ans.push(a.lines.join(' ').replace(/^відповідь( експерта| майстра| фахівця)?:\s*/i, ''));
        if (a.t === 'list') ans.push(a.items.map((x) => (x.title ? x.title + ': ' : '') + x.text).join('; '));
      }
      if (ans.length) qa.push({ q: q.replace(/^\d+[.)]\s*/, '').replace(/\?+\s*$/, '?').trim(), a: ans.join(' ') });
    }
    if (qa.length) blocks.push({ kind: 'faq', items: qa });
    return blocks;
  }

  let pendingTitle = '';
  let bullets = null;
  const flushBullets = () => { if (bullets && bullets.items.length) blocks.push(bullets); bullets = null; };
  const cards = [];

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.t === 'h') {
      flushBullets();
      const next = nodes[i + 1];
      if (next && next.t === 'list') { pendingTitle = cleanTitle(n.text); continue; }
      const para = [];
      for (let j = i + 1; j < nodes.length && nodes[j].t === 'p'; j++) para.push(nodes[j].lines.join(' '));
      if (para.length) cards.push({ title: cleanTitle(n.text), text: lead(para.join(' ')) });
      continue;
    }
    if (n.t === 'list') {
      flushBullets();
      blocks.push({ kind: 'list', title: pendingTitle, items: n.items.filter((x) => !FLUFF.test(x.text)) });
      pendingTitle = '';
      continue;
    }
    // paragraph
    const L = n.lines;
    if (L.length > 1 && /:\s*$/.test(L[0])) { // "Етапи: <br> a <br> b"
      flushBullets();
      blocks.push({ kind: 'list', title: shortTitle(L[0]), items: L.slice(1).map((l) => splitItem(l)).filter((x) => x.text && !FLUFF.test(x.text)) });
      continue;
    }
    if (L.length > 1 && L.every((l, k) => k === 0 || BULLET.test(l))) {
      flushBullets();
      const head = L[0].match(/^(.*?)([^.!?]{3,80}):\s*$/);
      blocks.push({ kind: 'list', title: head ? cleanTitle(head[2]) : '', items: L.slice(1).map((l) => splitItem(l)).filter((x) => x.text) });
      continue;
    }
    if (L.length === 1 && BULLET.test(L[0])) {
      if (!bullets) bullets = { kind: 'list', title: pendingTitle, items: [] };
      pendingTitle = '';
      bullets.items.push(splitItem(L[0]));
      continue;
    }
    flushBullets();
    const t = L.join(' ');
    if (/:\s*$/.test(t) && t.length < 160) { pendingTitle = shortTitle(t); continue; }
    pendingTitle = '';
  }
  flushBullets();
  if (cards.length) blocks.push({ kind: 'cards', items: cards });

  const structured = blocks.length > 0;
  if (!structured && !intro && sec.title) {
    const firstP = nodes.find((n) => n.t === 'p' && !FLUFF.test(n.lines.join(' ')));
    if (firstP) blocks.push({ kind: 'tile', title: niceTitle(sec.title), text: lead(firstP.lines.join(' ')) });
  }
  return blocks
    .filter((b) => b.kind !== 'list' || (!SKIP_LIST.test(b.title) && b.items.length >= 2))
    .map((b) => (b.kind === 'list' ? { ...b, items: b.items.filter((x) => (x.text || '').length < 400) } : b));
}

// ------------------------------------------------------------------ render
const icon = (id) => `<svg class="ico" aria-hidden="true" focusable="false"><use href="#i-${id}"/></svg>`;

function renderList(b, h) {
  const t = b.title;
  const style = WARN.test(t) ? 'warn' : STEPS.test(t) ? 'steps' : 'check';
  let label = niceTitle(t).replace(/\s+(включа(є|ють)|включаючи)\s+в\s+себе\s*$/i, '').trim();
  if (style === 'steps' && (label.length > 40 || /включає|наступні етапи/i.test(t))) label = 'Етапи робіт';
  if (!label && h === 'h2') label = style === 'steps' ? 'Етапи робіт' : style === 'warn' ? 'Коли звертатися' : 'Що входить';
  const head = label ? `<${h} class="${h === 'h2' ? 'ux__title' : 'ux__h'}">${esc(label)}</${h}>` : '';
  const n = b.items.length, cols = n % 3 === 0 || n > 4 ? 3 : n;
  if (style === 'warn') {
    return `${head}<ul class="ux-warn">${b.items.map((x) => `<li>${icon('alert')}<span>${x.title ? `<b>${esc(x.title)}</b> ` : ''}${esc(x.text)}</span></li>`).join('')}</ul>`;
  }
  if (style === 'steps') {
    return `${head}<ol class="ux-steps" style="--cols:${cols}">${b.items.map((x) => `<li><span>${x.title ? `<b>${esc(x.title)}</b>` : ''}${esc(x.text)}</span></li>`).join('')}</ol>`;
  }
  return `${head}<ul class="ux-checks">${b.items.map((x) => `<li>${icon('check')}<span>${x.title ? `<b>${esc(x.title)}</b>` : ''}${x.text ? `<small>${esc(x.text)}</small>` : ''}</span></li>`).join('')}</ul>`;
}

const renderCards = (items, numbered) => `<div class="ux-cards">${items.map((c, i) => `<div class="ux-card">${numbered ? `<span class="ux-card__n">${String(i + 1).padStart(2, '0')}</span>` : ''}<h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></div>`).join('')}</div>`;

const renderFaq = (items) => `<div class="acc ux-faq">${items.map((f, i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(f.q)}<span class="pm" aria-hidden="true"></span></summary><div class="acc__a"><p>${esc(f.a)}</p></div></details>`).join('')}</div>`;

/**
 * @returns {{html: string, faq: {q:string,a:string}[]}}  html — UI blocks for the page body
 */
export function structurize(html, { service = '' } = {}) {
  const secs = sections(tokenize(html || ''));
  const out = [];
  const faq = [];
  const tiles = [];
  let tileAt = -1;
  secs.forEach((sec, si) => {
    let blocks;
    if (si > 0 && DROP_SECTION.test(sec.title)) {
      const facts = blocksOf(sec, false).filter((b) => b.kind === 'list').flatMap((b) => b.items).filter((x) => FACT.test((x.title || '') + ' ' + x.text));
      if (!facts.length) return;
      const label = facts.some((x) => /гаранті/i.test((x.title || '') + ' ' + x.text)) ? 'Гарантія і досвід' : 'Досвід майстрів';
      blocks = [{ kind: 'list', title: label, items: facts, facts: true }];
    } else blocks = blocksOf(sec, si === 0);
    for (const b of blocks) {
      if (b.kind === 'tile') { if (tileAt < 0) tileAt = out.length; tiles.push(b); continue; }
      if (b.kind === 'faq') { faq.push(...b.items); continue; }
      const title = sec.title && si > 0 && !b.facts ? niceTitle(sec.title) : '';
      const inner = b.kind === 'cards' ? renderCards(b.items, b.items.length > 2) : renderList(b, title ? 'h3' : 'h2');
      out.push(`<section class="ux">${title && !out.at(-1)?.includes(`>${esc(title)}<`) ? `<h2 class="ux__title">${esc(title)}</h2>` : ''}${inner}</section>`);
    }
  });
  if (tiles.length >= 2 || (tiles.length === 1 && !out.length)) {
    const t = tiles.length === 1
      ? `<section class="ux"><h2 class="ux__title">${esc(tiles[0].title)}</h2><p class="ux__lead">${esc(tiles[0].text)}</p></section>`
      : `<section class="ux"><h2 class="ux__title">Що ми робимо</h2>${renderCards(tiles, false)}</section>`;
    out.splice(tileAt, 0, t);
  }
  // a heading identical to the previous block's heading is dropped (two "Етапи робіт" in a row)
  let prev = '';
  const blocksHtml = out.map((sec) => {
    const m = sec.match(/^<section class="ux">(?:<h2 class="ux__title">([^<]*)<\/h2>)?(?:<h[23] class="ux__(?:title|h)">([^<]*)<\/h[23]>)?/);
    const hs = [m?.[1], m?.[2]].filter(Boolean);
    let res = sec;
    for (const h of hs) if (h === prev) res = res.replace(new RegExp(`<h[23] class="ux__(?:title|h)">${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</h[23]>`), '');
    if (hs.length) prev = hs.at(-1);
    return res;
  });
  return { html: blocksHtml.join("\n"), faq };
}

export { renderFaq };
