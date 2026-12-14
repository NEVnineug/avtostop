/* AvtoStop — site interactions (no dependencies) */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  root.classList.add('js');
  var CFG = window.AVTOSTOP || {};
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------- header */
  var header = $('.header');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', (window.scrollY || 0) > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------------------------------------------------- dropdowns (mega menu, phones) */
  function closeAllPopovers(except) {
    $$('[data-popover-btn][aria-expanded="true"]').forEach(function (b) {
      if (b === except) return;
      b.setAttribute('aria-expanded', 'false');
      var p = d.getElementById(b.getAttribute('aria-controls'));
      if (p) p.classList.remove('is-open');
    });
  }
  $$('[data-popover-btn]').forEach(function (btn) {
    var panel = d.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;
    var hoverTimer;
    function open() { closeAllPopovers(btn); btn.setAttribute('aria-expanded', 'true'); panel.classList.add('is-open'); }
    function close() { btn.setAttribute('aria-expanded', 'false'); panel.classList.remove('is-open'); }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      btn.getAttribute('aria-expanded') === 'true' ? close() : open();
    });
    if (btn.hasAttribute('data-hover') && window.matchMedia('(hover: hover)').matches) {
      var zone = btn.closest('[data-popover-zone]') || btn.parentNode;
      [zone, panel].forEach(function (el) {
        el.addEventListener('mouseenter', function () { clearTimeout(hoverTimer); open(); });
        el.addEventListener('mouseleave', function () { hoverTimer = setTimeout(close, 180); });
      });
    }
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); btn.focus(); } });
  });
  d.addEventListener('click', function (e) {
    if (!e.target.closest('.dropdown, .mega')) closeAllPopovers();
  });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAllPopovers(); });

  /* ---------------------------------------------------------- focus trap helper */
  var lastFocus = null;
  function focusables(el) {
    return $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]):not(.hp input), select, textarea, iframe, [tabindex]:not([tabindex="-1"])', el)
      .filter(function (x) { return x.offsetParent !== null || x === d.activeElement; });
  }
  function trap(el, e) {
    if (e.key !== 'Tab') return;
    var f = focusables(el); if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function lock(on) { d.body.classList.toggle('is-locked', on); }

  /* ---------------------------------------------------------- mobile nav */
  var mnav = $('#mnav');
  function openNav() { lastFocus = d.activeElement; mnav.hidden = false; requestAnimationFrame(function () { mnav.classList.add('is-open'); }); lock(true); $('[data-nav-open]').setAttribute('aria-expanded', 'true'); setTimeout(function () { var c = $('[data-nav-close]', mnav); c && c.focus(); }, 50); }
  function closeNav() { mnav.classList.remove('is-open'); lock(false); $('[data-nav-open]').setAttribute('aria-expanded', 'false'); setTimeout(function () { mnav.hidden = true; }, 350); lastFocus && lastFocus.focus && lastFocus.focus(); }
  if (mnav) {
    $$('[data-nav-open]').forEach(function (b) { b.addEventListener('click', openNav); });
    $$('[data-nav-close]').forEach(function (b) { b.addEventListener('click', closeNav); });
    mnav.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); trap(mnav, e); });
    $$('a', mnav).forEach(function (a) { a.addEventListener('click', function () { if (a.getAttribute('href').indexOf('#') !== 0) return; closeNav(); }); });
  }

  /* ---------------------------------------------------------- phone mask (+38 0XX XXX XX XX) */
  function digits(v) {
    var x = v.replace(/\D/g, '');
    if (x.indexOf('380') === 0) x = x.slice(2);
    else if (x.indexOf('38') === 0 && x.length > 10) x = x.slice(2);
    else if (x.length === 11 && x.indexOf('80') === 0) x = x.slice(1);
    x = x.replace(/^0+/, '0'); /* "+38 (0" prefill + typed "0…" must not double the zero */
    if (x && x[0] !== '0') x = '0' + x;
    return x.slice(0, 10);
  }
  function formatPhone(v) {
    var x = digits(v);
    if (!x) return '';
    var out = '+38 (' + x.slice(0, 3);
    if (x.length >= 3) out += ') ';
    if (x.length > 3) out += x.slice(3, 6);
    if (x.length > 6) out += '-' + x.slice(6, 8);
    if (x.length > 8) out += '-' + x.slice(8, 10);
    return out;
  }
  $$('input[type="tel"]').forEach(function (inp) {
    inp.addEventListener('input', function () {
      var atEnd = inp.selectionStart === inp.value.length;
      inp.value = formatPhone(inp.value);
      if (atEnd) inp.setSelectionRange(inp.value.length, inp.value.length);
    });
    inp.addEventListener('focus', function () {
      if (inp.value) return;
      inp.value = '+38 (0';
      var end = function () { try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (x) {} };
      end(); setTimeout(end, 0);
    });
    inp.addEventListener('blur', function () { if (digits(inp.value).length <= 1) inp.value = ''; });
  });

  /* ---------------------------------------------------------- modal (booking / callback) */
  var modal = $('#booking');
  function openModal(opts) {
    if (!modal) return;
    opts = opts || {};
    lastFocus = d.activeElement;
    var form = $('form', modal);
    var mode = opts.mode || 'book';
    modal.setAttribute('data-mode', mode);
    $('[data-modal-title]', modal).textContent = mode === 'call' ? 'Замовити дзвінок' : 'Записатися на сервіс';
    $('[data-modal-sub]', modal).textContent = mode === 'call'
      ? 'Залиште номер — менеджер АвтоСтоп зателефонує та відповість на запитання.'
      : 'Залиште контакти — менеджер запропонує зручний час, і ваше авто приймуть без черги.';
    $$('[data-book-only]', modal).forEach(function (el) { el.hidden = mode === 'call'; });
    $$('[data-call-only]', modal).forEach(function (el) { el.hidden = mode !== 'call'; });
    form.querySelector('[name="form"]').value = mode === 'call' ? 'Замовлення дзвінка' : 'Запис на сервіс';
    var svc = form.querySelector('[name="service"]');
    if (svc) svc.value = opts.service || '';
    if (opts.branch) { var r = form.querySelector('[name="branch"][value="' + opts.branch + '"]'); if (r) r.checked = true; }
    resetStatus(form);
    modal.hidden = false;
    requestAnimationFrame(function () { modal.classList.add('is-open'); });
    lock(true);
    setTimeout(function () { var f = form.querySelector('[name="phone"]'); f && f.focus(); }, 80);
    track('lead_form_open', { form_mode: mode, service: opts.service || '' });
  }
  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open'); lock(false);
    setTimeout(function () { modal.hidden = true; }, 250);
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  d.addEventListener('click', function (e) {
    var t = e.target.closest('[data-book], [data-call]');
    if (t) { e.preventDefault(); openModal({ mode: t.hasAttribute('data-call') ? 'call' : 'book', service: t.getAttribute('data-service') || '', branch: t.getAttribute('data-branch') || '' }); return; }
    if (e.target.closest('[data-modal-close]')) closeModal();
  });
  if (modal) modal.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); trap(modal, e); });

  /* price-table rows open the booking with the service prefilled */
  d.addEventListener('click', function (e) {
    var row = e.target.closest('tr[data-svc]');
    if (!row || e.target.closest('a')) return;
    if (e.target.closest('.book') || window.matchMedia('(max-width: 640px)').matches) {
      openModal({ mode: 'book', service: row.getAttribute('data-svc') });
    }
  });

  /* ---------------------------------------------------------- forms */
  function resetStatus(form) {
    var s = $('.form__status', form); if (s) { s.className = 'form__status'; s.textContent = ''; }
    $$('.field.is-invalid', form).forEach(function (f) { f.classList.remove('is-invalid'); });
  }
  function setInvalid(input, on) { var f = input.closest('.field'); if (f) f.classList.toggle('is-invalid', on); input.setAttribute('aria-invalid', on ? 'true' : 'false'); }
  function utm() {
    var o = {}, q = new URLSearchParams(location.search);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'].forEach(function (k) {
      var v = q.get(k) || sessionStorage.getItem('as_' + k);
      if (q.get(k)) sessionStorage.setItem('as_' + k, q.get(k));
      if (v) o[k] = v;
    });
    return o;
  }
  utm();
  function track(event, data) {
    window.dataLayer = window.dataLayer || [];
    var o = { event: event }; for (var k in data) o[k] = data[k];
    window.dataLayer.push(o);
  }

  $$('form[data-lead]').forEach(function (form) {
    form.setAttribute('novalidate', '');
    $$('input, select, textarea', form).forEach(function (i) { i.addEventListener('input', function () { setInvalid(i, false); }); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      resetStatus(form);
      var ok = true;
      var phone = form.querySelector('[name="phone"]');
      var name = form.querySelector('[name="name"]');
      var consent = form.querySelector('[name="consent"]');
      if (phone && digits(phone.value).length !== 10) { setInvalid(phone, true); ok = false; }
      if (name && !name.closest('[hidden]') && name.required && name.value.trim().length < 2) { setInvalid(name, true); ok = false; }
      if (consent && !consent.checked) { setInvalid(consent, true); ok = false; }
      if (!ok) { var first = $('.is-invalid input, .is-invalid select', form); first && first.focus(); return; }

      var fd = new FormData(form);
      fd.set('phone', '+38' + digits(phone.value));
      fd.set('page', location.href);
      fd.set('page_title', d.title);
      var u = utm(); for (var k in u) fd.set(k, u[k]);
      var btn = form.querySelector('[type="submit"]');
      btn.classList.add('is-loading'); btn.disabled = true;

      var endpoint = CFG.formEndpoint || (CFG.root || '/') + 'send.php';
      fetch(endpoint, { method: 'POST', body: fd, headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || 'send'); return j; }); })
        .then(function () {
          track('lead_submit', { form_name: fd.get('form') || 'lead', service: fd.get('service') || '' });
          try { sessionStorage.setItem('as_lead', JSON.stringify({ form_name: fd.get('form') || 'lead', service: fd.get('service') || '' })); } catch (x) {}
          /* give GTM a moment to dispatch the event; the thank-you page confirms it again */
          setTimeout(function () { location.href = (CFG.root || '/') + 'thank-you/'; }, 300);
        })
        .catch(function () {
          var s = $('.form__status', form);
          s.className = 'form__status is-error';
          s.innerHTML = 'Не вдалося надіслати заявку. Будь ласка, зателефонуйте нам: <a href="tel:+380968081331"><b>+38 096 808 13 31</b></a> або напишіть у <a href="https://t.me/+380971294332" target="_blank" rel="noopener">Telegram</a>.';
        })
        .then(function () { btn.classList.remove('is-loading'); btn.disabled = false; });
    });
  });

  /* ---------------------------------------------------------- tabs */
  $$('[role="tablist"]').forEach(function (list) {
    var tabs = $$('[role="tab"]', list);
    function select(t) {
      tabs.forEach(function (x) {
        var on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
        var p = d.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !on;
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!n) return; e.preventDefault(); var nx = tabs[(i + n + tabs.length) % tabs.length]; select(nx); nx.focus();
      });
    });
  });

  /* ---------------------------------------------------------- collapsible text */
  $$('[data-collapsible]').forEach(function (box) {
    if (box.scrollHeight < 700) return;
    box.classList.add('is-collapsed');
    var b = d.createElement('button');
    b.type = 'button'; b.className = 'btn btn--ghost btn--sm expand';
    b.textContent = 'Читати повністю'; b.setAttribute('aria-expanded', 'false');
    box.after(b);
    b.addEventListener('click', function () {
      var c = box.classList.toggle('is-collapsed');
      b.textContent = c ? 'Читати повністю' : 'Згорнути';
      b.setAttribute('aria-expanded', String(!c));
      if (c) box.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* long price tables: show first rows */
  $$('[data-ptable-limit]').forEach(function (wrap) {
    var limit = +wrap.getAttribute('data-ptable-limit');
    var rows = $$('tbody tr', wrap);
    if (rows.length <= limit + 2) return;
    rows.slice(limit).forEach(function (r) { r.hidden = true; });
    var more = d.createElement('div'); more.className = 'ptable-more';
    more.innerHTML = '<button type="button" aria-expanded="false">Показати всі ' + rows.length + ' позицій</button>';
    $('table', wrap).after(more);
    $('button', more).addEventListener('click', function () { rows.forEach(function (r) { r.hidden = false; }); more.remove(); });
  });

  /* ---------------------------------------------------------- price search */
  var ps = $('#price-search');
  if (ps) {
    var groups = $$('[data-pgroup]');
    var blocks = $$('[data-pblock]');
    var empty = $('#price-empty');
    var norm = function (s) { return s.toLowerCase().replace(/[’'`ʼ]/g, '').replace(/ё/g, 'е'); };
    var count = $('#price-count');
    var chips = $$('.catnav a');
    var section = blocks[0] ? blocks[0].parentNode : null;
    var timer;
    ps.addEventListener('input', function () {
      var raw = norm(ps.value.trim());
      /* crude stemming: "колодки" also finds "колодок", "фільтра" finds "фільтр" */
      var words = raw ? raw.split(/\s+/).map(function (w) { return w.length > 5 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, -1) : w; }) : [];
      var has = function (t) { t = norm(t); return words.every(function (w) { return t.indexOf(w) > -1; }); };
      var any = false, total = 0;
      groups.forEach(function (g) {
        var vis = 0, title = words.length && has($('h3', g).textContent);
        $$('tbody tr', g).forEach(function (r) { var m = !words.length || title || has(r.textContent); r.hidden = !m; if (m) vis++; });
        g.hidden = vis === 0; if (vis) { any = true; total += vis; }
      });
      blocks.forEach(function (bl) { bl.hidden = !$$('[data-pgroup]', bl).some(function (g) { return !g.hidden; }); });
      chips.forEach(function (l) { var t = d.getElementById(l.getAttribute('href').slice(1)); l.hidden = !!(t && t.hidden); });
      if (empty) empty.hidden = any;
      if (count) count.textContent = words.length && any ? 'Знайдено позицій: ' + total : '';
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!words.length || !section) return;
        var top = section.getBoundingClientRect().top;
        var off = ($('.header') ? $('.header').offsetHeight : 0) + ($('.ptools') ? $('.ptools').offsetHeight : 0) + 16;
        if (top < off - 4 || top > innerHeight * 0.6) window.scrollTo({ top: top + scrollY - off, behavior: reduce ? 'auto' : 'smooth' });
      }, 350);
    });
    /* scrollspy for category chips */
    var links = $$('.catnav a');
    if ('IntersectionObserver' in window && links.length) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (!en.isIntersecting) return;
          links.forEach(function (l) { var on = l.getAttribute('href') === '#' + en.target.id; l.classList.toggle('is-active', on); if (on && l.scrollIntoView) { var nav = l.parentNode; nav.scrollTo({ left: l.offsetLeft - 40, behavior: reduce ? 'auto' : 'smooth' }); } });
        });
      }, { rootMargin: '-30% 0px -65% 0px' });
      groups.forEach(function (g) { io.observe(g); });
    }
  }

  /* ---------------------------------------------------------- gallery strip arrows */
  $$('[data-strip-nav]').forEach(function (nav) {
    var strip = d.getElementById(nav.getAttribute('data-strip-nav'));
    $$('button', nav).forEach(function (b) {
      b.addEventListener('click', function () { strip.scrollBy({ left: (b.hasAttribute('data-next') ? 1 : -1) * strip.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' }); });
    });
  });

  /* ---------------------------------------------------------- lightbox */
  var lb = $('#lightbox');
  if (lb) {
    var lbImg = $('img', lb), lbCount = $('.lightbox__count', lb), set = [], idx = 0;
    function show(i) { idx = (i + set.length) % set.length; lbImg.src = set[idx].href; lbImg.alt = ($('img', set[idx]) || {}).alt || ''; lbCount.textContent = (idx + 1) + ' / ' + set.length; }
    function openLb(a) { lastFocus = a; set = $$('a[data-lightbox="' + a.getAttribute('data-lightbox') + '"]'); show(set.indexOf(a)); lb.hidden = false; requestAnimationFrame(function () { lb.classList.add('is-open'); $('.lightbox__close', lb).focus(); }); lock(true); }
    function closeLb() { lb.classList.remove('is-open'); lock(false); setTimeout(function () { lb.hidden = true; lbImg.removeAttribute('src'); }, 250); lastFocus && lastFocus.focus(); }
    d.addEventListener('click', function (e) { var a = e.target.closest('a[data-lightbox]'); if (a) { e.preventDefault(); openLb(a); } });
    $('[data-lb-prev]', lb).addEventListener('click', function () { show(idx - 1); });
    $('[data-lb-next]', lb).addEventListener('click', function () { show(idx + 1); });
    $('.lightbox__close', lb).addEventListener('click', closeLb);
    lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
    d.addEventListener('keydown', function (e) { if (lb.hidden) return; if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1); trap(lb, e); });
    var sx = 0;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1)); });
  }

  /* ---------------------------------------------------------- maps: load on demand */
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-map]');
    if (!b) return;
    var box = b.closest('.branch__map');
    var f = d.createElement('iframe');
    f.src = b.getAttribute('data-map'); f.loading = 'lazy'; f.title = b.getAttribute('data-title') || 'Мапа';
    f.referrerPolicy = 'no-referrer-when-downgrade'; f.allowFullscreen = true;
    box.appendChild(f); b.remove();
  });

  /* ---------------------------------------------------------- open / closed now (Kyiv time) */
  $$('[data-hours]').forEach(function (el) {
    try {
      var h = JSON.parse(el.getAttribute('data-hours'));
      var now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Kyiv' }));
      var day = now.getDay(); // 0 = Sunday
      var slot = day === 0 ? h.sun : h.week;
      var mins = now.getHours() * 60 + now.getMinutes();
      var open = false;
      if (slot) { var a = slot[0].split(':'), b = slot[1].split(':'); open = mins >= +a[0] * 60 + +a[1] && mins < +b[0] * 60 + +b[1]; }
      el.textContent = open ? 'Зараз відчинено' : 'Зараз зачинено';
      el.className = 'pill ' + (open ? 'pill--open' : 'pill--closed');
      el.hidden = false;
    } catch (x) {}
  });

  /* ---------------------------------------------------------- reveal on scroll */
  if ('IntersectionObserver' in window && !reduce) {
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); rio.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    $$('.reveal').forEach(function (el) { rio.observe(el); });
  } else {
    $$('.reveal').forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------------------------------------------------------- call / messenger clicks (leads too) */
  d.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href');
    if (h.indexOf('tel:') === 0) track('phone_click', { phone: h.slice(4), place: a.closest('header,footer,.actionbar,.modal,.sidebar,main') ? a.closest('header,footer,.actionbar,.modal,.sidebar,main').tagName.toLowerCase() + (a.closest('.actionbar') ? '-actionbar' : '') : '' });
    else if (/^(viber:|https:\/\/(t\.me|wa\.me)\/\+?380)/.test(h)) track('messenger_click', { messenger: h.indexOf('viber') === 0 ? 'viber' : h.indexOf('wa.me') > -1 ? 'whatsapp' : 'telegram' });
  });

  /* ---------------------------------------------------------- deferred analytics (GTM) */
  if (CFG.gtm && location.protocol.indexOf('http') === 0) {
    var loaded = false;
    var loadGtm = function () {
      if (loaded) return; loaded = true;
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      var s = d.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtm.js?id=' + CFG.gtm;
      d.head.appendChild(s);
    };
    /* thank-you page: confirmed conversion, load analytics right away */
    var lead = null;
    try { lead = JSON.parse(sessionStorage.getItem('as_lead') || 'null'); sessionStorage.removeItem('as_lead'); } catch (x) {}
    if (lead && /\/thank-you\/?$/.test(location.pathname)) { track('lead_confirmed', lead); loadGtm(); }
    ['scroll', 'pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, loadGtm, { once: true, passive: true }); });
    setTimeout(loadGtm, 3500);
  }

  /* year */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
