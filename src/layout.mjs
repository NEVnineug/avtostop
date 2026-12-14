// Page shell: <head>, header, mobile menu, footer, modals.
import { ctx, u, asset, esc, attr, icon, imgUrl, fmtNum } from './lib.mjs';
import { company, phones, branches, messengers, SITE_URL, GTM_ID, categories } from './data.mjs';

const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
<symbol id="i-phone" viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></symbol>
<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></symbol>
<symbol id="i-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
<symbol id="i-left" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></symbol>
<symbol id="i-right" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></symbol>
<symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
<symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10"/></symbol>
<symbol id="i-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
<symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></symbol>
<symbol id="i-mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></symbol>
<symbol id="i-alert" viewBox="0 0 24 24"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/></symbol>
<symbol id="i-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></symbol>
<symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 4.5 3.3 8.3 8 9 4.7-.7 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></symbol>
<symbol id="i-chat" viewBox="0 0 24 24"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z"/></symbol>
<symbol id="i-telegram" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.8.8l-4.8-3.6-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.4 13.1l-4.7-1.5c-1-.3-1-1 .2-1.5L20.6 2.9c.9-.3 1.6.2 1.3 1.4z"/></symbol>
<symbol id="i-viber" viewBox="0 0 24 24"><path d="M12 2.8c-5 0-8.5 2.4-8.5 7.6 0 3 1 4.9 2.8 6v3.8l3-2.6c.9.2 1.8.3 2.7.3 5 0 8.5-2.4 8.5-7.5S17 2.8 12 2.8z"/><path d="M9.2 7.6c-.4.3-.6.8-.4 1.4.8 2.2 2.3 3.8 4.4 4.7.5.2 1.1 0 1.4-.4l.4-.5-1.6-1.1-.7.6c-.9-.4-1.6-1.1-2-2l.6-.7-1.1-1.6zM13 6.6c1.6.2 2.8 1.4 3 3M13 8.6c.6.1 1 .5 1.1 1.1"/></symbol>
<symbol id="i-whatsapp" viewBox="0 0 24 24"><path d="M3.6 20.4 4.9 16A8.6 8.6 0 1 1 8 19.2z"/><path d="M9.1 8.2c-.5.4-.7 1-.5 1.7.9 2.5 2.8 4.4 5.3 5.3.6.2 1.3 0 1.7-.5l.4-.6-1.9-1.2-.8.7c-1-.5-1.9-1.4-2.4-2.4l.7-.8-1.2-1.9z"/></symbol>
<symbol id="i-instagram" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r=".9" fill="currentColor" stroke="none"/></symbol>
<symbol id="i-tiktok" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" d="M16.6 5.8A4.3 4.3 0 0 1 15.6 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.8a5.7 5.7 0 1 0 4.9 5.6V9.1a7.3 7.3 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.3-1.6z"/></symbol>
<symbol id="i-youtube" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15.1V8.9l5.8 3.1z"/></symbol>
</svg>`;

const socialIcon = { instagram: 'instagram', telegram: 'telegram', tiktok: 'tiktok', youtube: 'youtube' };

export const telLink = (key, cls = '') => { const p = phones[key]; return `<a href="tel:${p.tel}"${cls ? ` class="${cls}"` : ''}>${p.display}</a>`; };

export function messengerButtons() {
  return `<a class="msgr msgr--tg" href="${messengers.telegram}" target="_blank" rel="noopener" aria-label="Написати в Telegram">${icon('telegram')}</a>
<a class="msgr msgr--viber" href="${messengers.viber}" aria-label="Написати у Viber">${icon('viber')}</a>
<a class="msgr msgr--wa" href="${messengers.whatsapp}" target="_blank" rel="noopener" aria-label="Написати у WhatsApp">${icon('whatsapp')}</a>`;
}

function socials(cls) {
  return `<div class="${cls}">${company.socials.map((s) => `<a href="${s.href}" target="_blank" rel="noopener" aria-label="${attr(s.label)}">${icon(socialIcon[s.id])}</a>`).join('')}</div>`;
}

// ------------------------------------------------------------------ head
export function head(page) {
  const canonical = SITE_URL + '/' + (page.slug ? page.slug + '/' : '');
  const title = page.title;
  const desc = page.description || '';
  const og = page.ogImage ? SITE_URL + '/assets/img/' + page.ogImage + '-1280.webp' : SITE_URL + '/assets/img/og-remont-1280.webp';
  const ld = (page.jsonld || []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n');
  return `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${attr(desc)}">
${page.noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<link rel="canonical" href="${canonical}">
${page.redirect ? `<meta http-equiv="refresh" content="0; url=${u(page.redirect)}">` : ''}
<meta property="og:locale" content="uk_UA">
<meta property="og:type" content="${page.ogType || 'website'}">
<meta property="og:site_name" content="СТО АвтоСтоп">
<meta property="og:title" content="${attr(page.ogTitle || title)}">
<meta property="og:description" content="${attr(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#171415">
<link rel="icon" href="${asset('brand/favicon-32.png')}" sizes="32x32">
<link rel="icon" href="${asset('brand/icon-192.png')}" sizes="192x192">
<link rel="apple-touch-icon" href="${asset('brand/apple-touch-icon.png')}">
<link rel="manifest" href="${ctx.R}site.webmanifest">
<link rel="preload" href="${asset('fonts/unbounded-cyr.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${asset('fonts/onest-cyr.woff2')}" as="font" type="font/woff2" crossorigin>
${page.preloadImage ? `<link rel="preload" as="image" href="${page.preloadImage}" fetchpriority="high">` : ''}
<link rel="stylesheet" href="${asset('css/main.css')}?v=${page.v}">
${ld}
</head>`;
}

// ------------------------------------------------------------------ header
export function header(active, catsWithPrices) {
  const nav = [
    ['price', 'Ціни'],
    ['tehnichne-obslugovuvannya-ta-remont-tesla', 'Tesla Service'],
    ['korporatyvnym-klientam', 'Компаніям'],
    ['novini-ta-akcziyi', 'Акції', 'promo'],
    ['pro-nas', 'Про нас'],
    ['kontakty', 'Контакти'],
  ];
  const isSvc = active === 'poslugi';
  const megaCols = catsWithPrices.filter((c) => c.id !== 'tesla').map((c) => `
      <div class="mega__col">
        <h3><span class="slashes"></span><a href="${u(c.href)}">${esc(c.title)}</a></h3>
        <ul>${c.items.map((s) => `<li><a href="${u(s.slug)}">${esc(s.title)}${s.from ? `<small>від ${fmtNum(s.from)} ₴</small>` : ''}</a></li>`).join('')}</ul>
      </div>`).join('');
  return `
<a class="skip-link" href="#main">Перейти до змісту</a>
${SPRITE}
<div class="topbar on-dark">
  <div class="container">
    <div class="topbar__left">
      <span class="topbar__item">${icon('pin')} Київ, Кільцева дорога: Жуляни · Борщагівка</span>
      <span class="topbar__item">${icon('clock')} Пн–Сб 08:30–19:00, Нд 09:00–16:00 (Жуляни)</span>
    </div>
    <div class="topbar__right">
      <a class="topbar__item" href="mailto:${company.email}">${icon('mail')} ${company.email}</a>
      ${socials('topbar__socials')}
    </div>
  </div>
</div>
<header class="header" data-popover-zone>
  <div class="container header__inner">
    <a class="logo" href="${u('')}" aria-label="АвтоСтоп — на головну"><img src="${asset('brand/logo.webp')}" width="598" height="100" alt="AvtoStop"></a>
    <nav class="nav" aria-label="Головне меню">
      <ul class="nav__list">
        <li class="has-mega" data-popover-zone>
          <button class="nav__link" type="button" data-popover-btn data-hover aria-expanded="false" aria-controls="mega"${isSvc ? ' aria-current="page"' : ''}>Послуги ${icon('down')}</button>
          <div class="mega" id="mega">
            <div class="container mega__inner">
              ${megaCols}
              <a class="mega__promo" href="${u('tehnichne-obslugovuvannya-ta-remont-tesla')}">
                <img src="${imgUrl('diagnostika-i-remont-tesla-kiev-avtostop-4', 640)}" alt="" loading="lazy" width="640" height="329">
                <span>Окремий напрям</span>
                <strong>Tesla Service</strong>
                <span>Діагностика Tesla Toolbox 3, ремонт батареї, кузов</span>
              </a>
            </div>
            <div class="container" style="padding-bottom:28px"><a class="link-arrow" href="${u('poslugi')}">Усі послуги ${icon('arrow')}</a></div>
          </div>
        </li>
        ${nav.map(([s, t, k]) => `<li><a class="nav__link${k ? ' nav__link--' + k : ''}" href="${u(s)}"${active === s ? ' aria-current="page"' : ''}>${t}</a></li>`).join('')}
      </ul>
    </nav>
    <div class="header__actions">
      <div class="header-phone">
        <button class="header-phone__btn" type="button" data-popover-btn aria-expanded="false" aria-controls="phones-dd" aria-label="Телефони автосервісу">
          ${icon('phone')}
          <span><span class="header-phone__num">${phones.service.display}</span><span class="header-phone__label">Слюсарний · Кузовний · Зодчих</span></span>
          ${icon('down', 'chev')}
        </button>
        <div class="dropdown" id="phones-dd">
          <a href="tel:${phones.service.tel}"><b>${phones.service.display}</b><span>Слюсарний ремонт · Жуляни</span></a>
          <a href="tel:${phones.body.tel}"><b>${phones.body.display}</b><span>Кузовний ремонт · Жуляни</span></a>
          <a href="tel:${phones.zodchih.tel}"><b>${phones.zodchih.display}</b><span>Слюсарний ремонт · Зодчих, 5а</span></a>
          <hr>
          <div class="messengers">${messengerButtons()}</div>
          <hr>
          <a href="#" data-call><b style="font-size:.95rem">Замовити зворотний дзвінок</b><span>Менеджер зателефонує вам</span></a>
        </div>
      </div>
      <a class="header-call" href="tel:${phones.service.tel}" aria-label="Подзвонити ${phones.service.display}">${icon('phone')}</a>
      <button class="btn btn--sm btn-book" type="button" data-book>Записатися</button>
      <button class="burger" type="button" data-nav-open aria-expanded="false" aria-controls="mnav" aria-label="Відкрити меню">${icon('menu')}</button>
    </div>
  </div>
</header>
<div class="mnav" id="mnav" hidden role="dialog" aria-modal="true" aria-label="Меню">
  <div class="mnav__head">
    <a class="logo" href="${u('')}"><img src="${asset('brand/logo.webp')}" width="598" height="100" alt="AvtoStop" style="width:150px"></a>
    <button class="burger" style="display:grid" type="button" data-nav-close aria-label="Закрити меню">${icon('close')}</button>
  </div>
  <div class="mnav__body">
    <ul class="mnav__list">
      ${catsWithPrices.map((c) => c.id === 'tesla' ? '' : `<li><details><summary>${esc(c.short)} ${icon('down')}</summary><ul><li><a href="${u(c.href)}">Усі послуги напряму</a></li>${c.items.map((s) => `<li><a href="${u(s.slug)}">${esc(s.title)}</a></li>`).join('')}</ul></details></li>`).join('')}
      <li><a href="${u('tehnichne-obslugovuvannya-ta-remont-tesla')}">Tesla Service ${icon('arrow')}</a></li>
      <li><a href="${u('price')}">Ціни ${icon('arrow')}</a></li>
      <li><a href="${u('korporatyvnym-klientam')}">Компаніям ${icon('arrow')}</a></li>
      <li><a href="${u('novini-ta-akcziyi')}">Акції та новини ${icon('arrow')}</a></li>
      <li><a href="${u('blog')}">Блог ${icon('arrow')}</a></li>
      <li><a href="${u('pro-nas')}">Про нас ${icon('arrow')}</a></li>
      <li><a href="${u('kontakty')}">Контакти ${icon('arrow')}</a></li>
    </ul>
  </div>
  <div class="mnav__foot">
    <div class="mnav__phones">
      <a href="tel:${phones.service.tel}">${phones.service.display} <span>Слюсарний</span></a>
      <a href="tel:${phones.body.tel}">${phones.body.display} <span>Кузовний</span></a>
      <a href="tel:${phones.zodchih.tel}">${phones.zodchih.display} <span>Зодчих</span></a>
    </div>
    <button class="btn btn--block" type="button" data-book>Записатися на сервіс ${icon('arrow', 'ico--arrow')}</button>
  </div>
</div>`;
}

// ------------------------------------------------------------------ footer + modals
export function footer(serviceOptions, withCta = true) {
  const z = branches[0], b = branches[1];
  return `
<footer class="footer on-dark">
  ${withCta ? `<div class="footer__cta">
    <div class="container">
      <h2>Запишіться на сервіс — підберемо зручний час без черги</h2>
      <div class="btn-row"><button class="btn" type="button" data-book>Записатися ${icon('arrow', 'ico--arrow')}</button><button class="btn btn--ghost" type="button" data-call>Замовити дзвінок</button></div>
    </div>
  </div>` : ''}
  <div class="container footer__grid">
    <div class="footer__about">
      <a class="logo" href="${u('')}"><img src="${asset('brand/logo.webp')}" width="598" height="100" alt="AvtoStop" loading="lazy" style="width:170px"></a>
      <p>Мультибрендовий автосервіс повного циклу в Києві з ${company.since} року. ${esc(company.slogan)}</p>
      ${socials('footer__socials')}
    </div>
    <div>
      <h3>Послуги</h3>
      <ul>
        <li><a href="${u('diagnostyka-avtomobilya')}">Діагностика</a></li>
        <li><a href="${u('planove-tehnichne-obslugovuvannya')}">Технічне обслуговування</a></li>
        <li><a href="${u('remont-hodovoyi-chastyny')}">Ремонт ходової</a></li>
        <li><a href="${u('remont-dvyguna')}">Ремонт двигуна</a></li>
        <li><a href="${u('kuzovnyi-remont')}">Кузовний ремонт</a></li>
        <li><a href="${u('detailing')}">Детейлінг</a></li>
        <li><a href="${u('shynomontazh')}">Шиномонтаж</a></li>
        <li><a href="${u('tehnichne-obslugovuvannya-ta-remont-tesla')}">Tesla Service</a></li>
      </ul>
    </div>
    <div>
      <h3>Компанія</h3>
      <ul>
        <li><a href="${u('pro-nas')}">Про нас</a></li>
        <li><a href="${u('price')}">Ціни СТО</a></li>
        <li><a href="${u('korporatyvnym-klientam')}">Корпоративним клієнтам</a></li>
        <li><a href="${u('novini-ta-akcziyi')}">Новини та акції</a></li>
        <li><a href="${u('blog')}">Блог</a></li>
        <li><a href="${u('kontakty')}">Контакти</a></li>
        <li><a href="${u('privacy-policy')}">Політика конфіденційності</a></li>
        <li><a href="${u('public-offer')}">Договір публічної оферти</a></li>
      </ul>
    </div>
    <div>
      <h3>Контакти</h3>
      <div class="footer__branch"><b>Жуляни · ${esc(z.street)}</b><a href="tel:${phones.service.tel}">${phones.service.display}</a><span>слюсарний ремонт</span><a href="tel:${phones.body.tel}">${phones.body.display}</a><span>кузовний ремонт</span></div>
      <div class="footer__branch"><b>Борщагівка · ${esc(b.street)}</b><a href="tel:${phones.zodchih.tel}">${phones.zodchih.display}</a><span>слюсарний ремонт</span></div>
      <a href="mailto:${company.email}">${company.email}</a>
    </div>
  </div>
  <div class="container footer__bottom">
    <span>© <span data-year>${new Date().getFullYear()}</span> ${esc(company.legal)} · ЄДРПОУ ${company.edrpou}</span>
    <span>IBAN ${company.iban}</span>
  </div>
</footer>

<nav class="actionbar" aria-label="Швидкі дії">
  <a href="tel:${phones.service.tel}">${icon('phone')}Дзвінок</a>
  <a href="${messengers.telegram}" target="_blank" rel="noopener">${icon('telegram')}Telegram</a>
  <button type="button" class="is-primary" data-book>${icon('calendar')}Записатися</button>
</nav>

<div class="modal" id="booking" hidden>
  <div class="modal__backdrop" data-modal-close></div>
  <div class="modal__dialog" role="dialog" aria-modal="true" aria-labelledby="booking-title">
    <div class="modal__head">
      <h2 id="booking-title" data-modal-title>Записатися на сервіс</h2>
      <p data-modal-sub>Залиште контакти — менеджер запропонує зручний час, і ваше авто приймуть без черги.</p>
      <button class="modal__close" type="button" data-modal-close aria-label="Закрити">${icon('close')}</button>
    </div>
    <div class="modal__body">
      ${leadForm({ id: 'm', full: true, serviceOptions })}
      <div class="modal__alt"><span>Або напишіть нам:</span>${messengerButtons()}</div>
    </div>
  </div>
</div>

<div class="lightbox" id="lightbox" hidden role="dialog" aria-modal="true" aria-label="Перегляд фото">
  <button type="button" data-lb-prev aria-label="Попереднє фото">${icon('left')}</button>
  <img alt="">
  <button type="button" data-lb-next aria-label="Наступне фото">${icon('right')}</button>
  <button type="button" class="lightbox__close" aria-label="Закрити">${icon('close')}</button>
  <div class="lightbox__count" aria-live="polite"></div>
</div>`;
}

/** Lead form. full = booking modal; otherwise compact inline form. */
export function leadForm({ id, full = false, compact = false, service = '', formName = 'Запис на сервіс', button = 'Записатися', serviceOptions = [], withName = true, branch = '' }) {
  const f = (n) => `${id}-${n}`;
  const svcList = serviceOptions.length ? `<datalist id="${f('svc-list')}">${serviceOptions.map((s) => `<option value="${attr(s)}">`).join('')}</datalist>` : '';
  return `<form class="form" data-lead action="${ctx.R}send.php" method="post">
  <input type="hidden" name="form" value="${attr(formName)}">
  <div class="hp" aria-hidden="true"><label for="${f('website')}">Не заповнюйте це поле</label><input id="${f('website')}" type="text" name="website" tabindex="-1" autocomplete="off"></div>
  <div class="field"><label for="${f('phone')}">Телефон <span class="req">*</span></label><input class="input" id="${f('phone')}" name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="+38 (0__) ___-__-__"><span class="field__err">Вкажіть номер у форматі +38 (0XX) XXX-XX-XX</span></div>
  ${full || withName ? `<div class="form__row"${full ? ' data-book-only' : ''}>
    <div class="field"><label for="${f('name')}">Ваше ім’я</label><input class="input" id="${f('name')}" name="name" type="text" autocomplete="name" placeholder="Як до вас звертатися"></div>
    <div class="field"><label for="${f('car')}">Авто</label><input class="input" id="${f('car')}" name="car" type="text" autocomplete="off" placeholder="Марка, модель, рік"></div>
  </div>` : ''}
  ${full || !compact ? `<div class="field"${full ? ' data-book-only' : ''}><label for="${f('service')}">Послуга</label><input class="input" id="${f('service')}" name="service" type="text" list="${f('svc-list')}" value="${attr(service)}" placeholder="Наприклад: діагностика ходової">${svcList}</div>` : `<input type="hidden" name="service" value="${attr(service)}">`}
  ${full ? `<div class="field" data-book-only><span class="label" id="${f('branch-l')}">Філія</span><div class="choice" role="radiogroup" aria-labelledby="${f('branch-l')}">
    <label><input type="radio" name="branch" value="Жуляни" ${branch === 'Жуляни' ? 'checked' : ''}><span>Жуляни, Садова 56</span></label>
    <label><input type="radio" name="branch" value="Зодчих" ${branch === 'Зодчих' ? 'checked' : ''}><span>Борщагівка, Зодчих 5а</span></label>
    <label><input type="radio" name="branch" value="Не важливо" ${!branch ? 'checked' : ''}><span>Не важливо</span></label>
  </div></div>
  <div class="field" data-call-only hidden><label for="${f('time')}">Коли зручно прийняти дзвінок?</label><select class="input" id="${f('time')}" name="call_time"><option>Якомога швидше</option><option>До 12:00</option><option>12:00–15:00</option><option>Після 15:00</option><option>Завтра</option></select></div>` : ''}
  <div class="form__status" role="status" aria-live="polite"></div>
  <button class="btn btn--block" type="submit">${esc(button)} ${icon('arrow', 'ico--arrow')}</button>
  <p class="form__note">Натискаючи кнопку, ви погоджуєтесь з <a href="${u('privacy-policy')}">політикою конфіденційності</a>.</p>
</form>`;
}

export function shell(page, body, catsWithPrices, serviceOptions) {
  return `${head(page)}
<body>
${header(page.active || page.slug, catsWithPrices)}
<main id="main">
${body}
</main>
${footer(serviceOptions, !/class="section yellow cta"/.test(body))}
<script>window.AVTOSTOP=${JSON.stringify({ root: ctx.R, gtm: GTM_ID })};</script>
<script src="${asset('js/main.js')}?v=${page.v}" defer></script>
</body>
</html>`;
}
