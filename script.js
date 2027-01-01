/* ============================================================
   Rest Assured Moving LLC — Site JavaScript v3
   Vanilla JS, no dependencies, GitHub Pages compatible.
   ============================================================ */

(function () {
  'use strict';

  /* ── Lead delivery config ─────────────────────────────────
     Leads are POSTed to Web3Forms (free, 250/mo, access key
     bound to LEAD_EMAIL). Switched Dec 2026 after FormSubmit's
     outage. If the POST fails for any reason, the visitor falls
     back to a pre-filled email, so a lead is never silently
     dropped.                                                  */
  var LEAD_EMAIL = 'shawn.vincent1007@gmail.com'; // Lead destination rerouted 2026-12-07 per Shawn (business Workspace mailbox suspended Dec 6). Site displays this Gmail as contact email while the Workspace mailbox is suspended; swap back when it is restored.
  var ACCESS_KEY = '66af3c85-1b4e-418d-b593-7c035db9e35f';
  var ENDPOINT   = 'https://api.web3forms.com/submit';
  var PHONE      = '(971) 302-0120';
  var TEL        = '+19713020120';
  var THANK_YOU  = 'thank-you.html';

  /* ── Helpers ─────────────────────────────────────────── */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }
  function esc(str) { var d = document.createElement('div'); d.textContent = str; return d.innerHTML; }
  function store(key, val) {
    try {
      if (val === undefined) return sessionStorage.getItem(key);
      sessionStorage.setItem(key, val);
    } catch (e) { /* private mode / blocked storage: attribution is best-effort */ }
    return null;
  }

  /* ── Lead source attribution ─────────────────────────────
     Remember how the visitor first arrived (ad click, Google,
     Facebook…) so every lead says which marketing paid for it. */
  (function captureSource() {
    if (store('ra_source')) return;
    var params = new URLSearchParams(window.location.search);
    var parts = [];
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'gclid', 'fbclid'].forEach(function (k) {
      if (params.get(k)) parts.push(k + '=' + params.get(k));
    });
    var ref = document.referrer && document.referrer.indexOf(location.host) === -1 ? document.referrer : '';
    store('ra_source', parts.join(' · ') || (ref ? 'referrer: ' + ref : 'direct'));
    store('ra_landing', location.pathname);
  })();

  /* ── Lead submission ─────────────────────────────────────
     fields: ordered [label, value] pairs. Resolves true when
     delivered, false when the visitor had to use the fallback. */
  function mailtoFor(subject, fields) {
    var body = fields.map(function (f) { return f[0] + ': ' + f[1]; }).join('\n');
    return 'mailto:' + LEAD_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  function sendLead(form, subject, fields) {
    var payload = { access_key: ACCESS_KEY, subject: subject, from_name: 'Rest Assured website' };
    fields.forEach(function (f) { payload[f[0]] = f[1]; });
    var hp = $('[name="_honey"]', form);
    payload.botcheck = hp ? hp.value : '';
    var reply = $('[name="email"]', form);
    if (reply && reply.value) payload.replyto = reply.value;

    if (!window.fetch) return Promise.resolve(false);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 15000) : null;
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (json) {
        // Web3Forms answers {"success": true} only when the lead was delivered
        return res.ok && json.success === true;
      });
    }).catch(function () { return false; })
      .finally(function () { if (timer) clearTimeout(timer); });
  }

  /* ── Analytics events (GA4) ──────────────────────────────
     The Google tag (gtag.js) only sends events issued through
     gtag('event', …); a bare dataLayer push is a Tag Manager
     trigger and never reaches GA4 on this site. Every event
     below goes through gtag with beacon transport so a tap on
     "Call" or a redirect cannot drop it.                     */
  function trackEvent(name, params) {
    try {
      var p = params || {};
      if (typeof window.gtag === 'function') {
        p.transport_type = 'beacon';
        window.gtag('event', name, p);
      }
      (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: name }, p));
    } catch (e) { /* analytics must never block a lead */ }
  }

  function trackLead(kind, delivered) {
    // Delivered leads fire generate_lead on thank-you.html (see
    // the analytics block at the end of this file) so the
    // redirect can never race the event. A lead that falls
    // back to the visitor's email app is NOT counted as a
    // generated lead until they actually send it.
    if (delivered) {
      store('ra_lead', kind);
    } else {
      trackEvent('lead_fallback_shown', { lead_type: kind });
    }
    try {
      if (typeof window.fbq === 'function') window.fbq('track', 'Lead');
    } catch (e) { /* analytics must never block a lead */ }
  }

  function submitLead(form, kind, subject, fields, box, button) {
    fields.push(['Lead source', store('ra_source') || 'unknown']);
    fields.push(['Landing page', store('ra_landing') || '']);
    fields.push(['Submitted from', location.pathname]);

    var label = button ? button.innerHTML : '';
    if (button) { button.disabled = true; button.textContent = 'Sending…'; }

    sendLead(form, subject, fields).then(function (delivered) {
      trackLead(kind, delivered);
      if (delivered) { window.location.href = THANK_YOU; return; }

      // Delivery failed: hand the visitor a pre-filled email so the lead still lands.
      var mailto = mailtoFor(subject, fields);
      if (button) { button.disabled = false; button.innerHTML = label; }
      if (box) {
        box.innerHTML = '<strong>Almost there!</strong> We couldn\'t send your request automatically. ' +
          '<a href="' + esc(mailto) + '" style="color:var(--gold-deep);text-decoration:underline;font-weight:700;">Tap here to send it by email</a> ' +
          '(it\'s already filled in), or call us at <a href="tel:' + TEL + '" style="font-weight:700;">' + PHONE + '</a>.';
        box.classList.add('visible');
        box.setAttribute('tabindex', '-1');
        box.focus();
      }
      window.location.href = mailto;
    });
  }

  /* ── Field validation ────────────────────────────────── */
  function setError(field, msg, show) {
    var group = field.closest('.form-group') || field.parentElement;
    var err = group.querySelector('.field-error');
    field.classList.toggle('error', show);
    if (err) {
      if (msg) err.textContent = msg;
      err.classList.toggle('visible', show);
    }
  }

  function validateFields(scope) {
    var firstBad = null;
    // Optional email/phone fields are still checked for format when filled in.
    $$('[required], input[type="email"], input[type="tel"]', scope).forEach(function (f) {
      var val = f.value.trim();
      if (!val && !f.required) { setError(f, null, false); return; }
      var bad = (f.type === 'checkbox' || f.type === 'radio') ? !f.checked : !val;
      var msg = null;
      if (!bad && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        bad = true; msg = 'Please enter a valid email address.';
      }
      if (!bad && f.type === 'tel' && val.replace(/\D/g, '').length < 10) {
        bad = true; msg = 'Please enter a 10-digit phone number.';
      }
      setError(f, msg, bad);
      if (bad && !firstBad) firstBad = f;
    });
    // "Email me" needs an address to email.
    var pref = $('[name="contact_pref"]', scope), mail = $('[name="email"]', scope);
    if (pref && mail && pref.value === 'Email me' && !mail.value.trim()) {
      setError(mail, 'Please add your email so we can send your quote.', true);
      if (!firstBad) firstBad = mail;
    }
    $$('[data-require-one]', scope).forEach(function (group) {
      var bad = !$$('input:checked', group).length;
      var err = group.parentElement.querySelector('.field-error');
      if (err) err.classList.toggle('visible', bad);
      if (bad && !firstBad) firstBad = $('input', group);
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  /* ── Footer year ─────────────────────────────────────── */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ── Sticky header shadow ─────────────────────────────── */
  var header = $('.site-header');
  if (header) {
    var updateHeader = function () { header.classList.toggle('scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', updateHeader, { passive: true });
    updateHeader();
  }

  /* ── Mobile nav toggle ───────────────────────────────── */
  var toggle = $('.nav-toggle');
  var nav    = $('.nav');
  if (toggle && nav) {
    var closeNav = function () {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    };
    on(toggle, 'click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('.nav-links a').forEach(function (a) { on(a, 'click', closeNav); });
    on(document, 'click', function (e) {
      if (nav.classList.contains('is-open') && !nav.contains(e.target)) closeNav();
    });
    on(document, 'keydown', function (e) { if (e.key === 'Escape') closeNav(); });
  }

  /* ── FAQ accordion (supplement <details> native) ─────── */
  $$('.faq-item').forEach(function (item) {
    on(item, 'toggle', function () {
      var icon = $('.faq-toggle', item);
      if (icon) icon.textContent = item.open ? '×' : '+';
    });
  });

  /* ── Clear a field's error as soon as it's edited ────── */
  $$('form input, form select, form textarea').forEach(function (f) {
    var clear = function () {
      if (f.type === 'checkbox') {
        var grp = f.closest('[data-require-one]');
        var err = grp && grp.parentElement.querySelector('.field-error');
        if (err) err.classList.remove('visible');
      } else {
        setError(f, null, false);
      }
    };
    on(f, 'input', clear);
    on(f, 'change', clear);
  });

  /* ── Multi-step quote form (quote.html) ──────────────── */
  var quoteForm = $('#quote-form');
  if (quoteForm) {
    var steps    = $$('.form-step', quoteForm);
    var stepInds = $$('.step-ind');
    var current  = 0;
    quoteForm.classList.add('js-steps');

    var showStep = function (idx, scroll) {
      idx = Math.max(0, Math.min(idx, steps.length - 1));
      if (idx > current) trackEvent('quote_step_complete', { step_completed: current + 1, steps_total: steps.length });
      steps.forEach(function (s, i) { s.classList.toggle('active', i === idx); });
      stepInds.forEach(function (ind, i) {
        ind.classList.toggle('active',   i === idx);
        ind.classList.toggle('complete', i < idx);
      });
      current = idx;
      if (scroll) quoteForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    $$('.next-btn', quoteForm).forEach(function (btn) {
      on(btn, 'click', function () { if (validateFields(steps[current])) showStep(current + 1, true); });
    });
    $$('.back-btn', quoteForm).forEach(function (btn) {
      on(btn, 'click', function () { showStep(current - 1, true); });
    });

    /* Prefill from the cost estimator (estimate.html → quote.html?…) */
    var qs = new URLSearchParams(window.location.search);
    var preSvcs = (qs.get('services') || '').split(',').map(function (s) { return s.trim(); });
    $$('input[name="services"]', quoteForm).forEach(function (cb) {
      if (preSvcs.indexOf(cb.value) !== -1) cb.checked = true;
    });
    var preSize = qs.get('home_size');
    var sizeSel = $('[name="home_size"]', quoteForm);
    if (preSize && sizeSel) {
      $$('option', sizeSel).forEach(function (o) { if (o.textContent === preSize) sizeSel.value = o.value || o.textContent; });
    }
    var preAccess = qs.get('access');
    var notes = $('[name="notes"]', quoteForm);
    var accessSel = $('[name="access"]', quoteForm);
    if (preAccess && accessSel) {
      var accessMatched = false;
      $$('option', accessSel).forEach(function (o) { if (o.value === preAccess) { accessSel.value = o.value; accessMatched = true; } });
      if (!accessMatched && notes && !notes.value) notes.value = 'Access: ' + preAccess;
    }
    var preNotes = qs.get('notes');
    if (preNotes && notes) notes.value = notes.value ? notes.value + '\n' + preNotes : preNotes;
    // Same-day jobs need a call or text, not a form that's answered within a business day
    var dateField = $('[name="move_date"]', quoteForm), sameDayHint = $('#same-day-hint', quoteForm);
    var todayISO = function () {
      var t = new Date();
      return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
    };
    var checkSameDay = function () { if (sameDayHint) sameDayHint.hidden = !dateField || dateField.value !== todayISO(); };
    if (dateField) {
      if (qs.get('when') === 'today' && !dateField.value) dateField.value = todayISO();
      on(dateField, 'change', checkSameDay);
      on(dateField, 'input', checkSameDay);
      checkSameDay();
    }
    ['pickup', 'destination'].forEach(function (k) {
      var f = $('[name="' + k + '"]', quoteForm);
      if (f && qs.get(k) && !f.value) f.value = qs.get(k);
    });
    var preScenario = qs.get('scenario');
    if (preScenario) {
      $$('input[name="scenario"]', quoteForm).forEach(function (r) {
        if (r.value === preScenario) r.checked = true;
      });
    }
    var preEstimate = qs.get('estimate');
    var estField = $('[name="online_estimate"]', quoteForm);
    if (preEstimate && estField) estField.value = preEstimate;

    on(quoteForm, 'submit', function (e) {
      e.preventDefault();
      // Enter key in an early step should advance, not submit a half-filled request.
      if (current < steps.length - 1) {
        if (validateFields(steps[current])) showStep(current + 1, true);
        return;
      }
      // Re-check every step: a field may have been cleared after moving on.
      for (var i = 0; i < steps.length; i++) {
        if (!validateFields(steps[i])) { showStep(i, true); validateFields(steps[i]); return; }
      }

      var d = new FormData(quoteForm);
      var g = function (k) { return (d.get(k) || '').toString().trim(); };
      var name = g('name');
      var fields = [
        ['Name', name],
        ['Phone', g('phone')],
        ['Email', g('email') || '—'],
        ['Preferred contact', g('contact_pref') || '—'],
        ['Best time to call', g('best_time') || 'No preference'],
        ['Scenario', g('scenario') || '—'],
        ['Services', d.getAll('services').join(', ')],
        ['Move date', g('move_date') || 'Not set'],
        ['Date flexibility', g('date_flex')],
        ['Home size', g('home_size') || 'Not given'],
        ['Truck / container', g('truck_arranged')],
        ['Pickup', g('pickup') || '—'],
        ['Destination', g('destination') || '—'],
        ['Access', g('access') || '—'],
        ['Notes', g('notes') || '—'],
        ['Labor-only acknowledged', g('labor_ack') ? 'Yes' : 'No'],
        ['Heard about us', g('referral') || '—']
      ];
      if (g('online_estimate')) fields.push(['Online estimate shown', g('online_estimate')]);
      var subject = 'New Quote Request: ' + name + ' | ' + (g('move_date') || 'Date TBD');
      submitLead(quoteForm, 'quote', subject, fields, $('#form-success'), $('button[type="submit"]', quoteForm));
    });

    showStep(0, false);
  }

  /* ── Contact form (contact.html) ─────────────────────── */
  var contactForm = $('#contact-form');
  if (contactForm) {
    on(contactForm, 'submit', function (e) {
      e.preventDefault();
      if (!validateFields(contactForm)) return;
      var d = new FormData(contactForm);
      var g = function (k) { return (d.get(k) || '').toString().trim(); };
      var fields = [
        ['Name', g('name')],
        ['Phone', g('phone')],
        ['Email', g('email')],
        ['Service', g('service') || '—'],
        ['Message', g('message')]
      ];
      submitLead(contactForm, 'contact', 'New Website Inquiry: ' + g('name'), fields,
        $('#contact-success'), $('button[type="submit"]', contactForm));
    });
  }

  /* ── Smooth-scroll anchor links ──────────────────────── */
  $$('a[href^="#"]').forEach(function (a) {
    on(a, 'click', function (e) {
      var id = a.getAttribute('href');
      if (id.length < 2) return;
      var dest = document.getElementById(id.slice(1));
      if (dest) {
        e.preventDefault();
        dest.scrollIntoView({ behavior: 'smooth', block: 'start' });
        dest.setAttribute('tabindex', '-1');
        dest.focus({ preventScroll: true });
      }
    });
  });

  /* ── Animate numbers on scroll (stats bar) ───────────── */
  var statEls = $$('[data-count]');
  if (statEls.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el  = entry.target;
        var end = parseInt(el.dataset.count, 10);
        var inc = end / (1200 / 16);
        var cur = 0;
        var timer = setInterval(function () {
          cur = Math.min(cur + inc, end);
          el.textContent = Math.round(cur) + (el.dataset.suffix || '');
          if (cur >= end) clearInterval(timer);
        }, 16);
        io.unobserve(el);
      });
    }, { threshold: 0.5 });
    statEls.forEach(function (el) { io.observe(el); });
  }

  /* ── Homepage: scenario chips preset the quote start ──── */
  var qsScenario = $('#qs-scenario');
  $$('.scenario-chip').forEach(function (chip) {
    on(chip, 'click', function () {
      $$('.scenario-chip').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
      chip.setAttribute('aria-pressed', 'true');
      trackEvent('scenario_select', { scenario: chip.dataset.scenario || '' });
      if (qsScenario) qsScenario.value = chip.dataset.scenario || '';
      var est = $('#estimator');
      if (est && chip.dataset.scenario === 'Storage unit') {
        var jobBtns = $$('.hp-job');
        jobBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.job === 'one' ? 'true' : 'false'); });
        if (window.__hpEstimate) window.__hpEstimate();
      }
    });
  });

  /* ── Homepage estimator (base ranges match the published table) ─── */
  var hpSize = $('#hp-size');
  if (hpSize) {
    // lo/hi = crew hours (2-hr min, billed in 30-min increments after);
    // wrapFee = Full Wrap flat supply fee from the table.
    var HP = [
      { size: 'Studio / 1 room', quoteSize: 'Studio / 1 room', crewOne: 2, crewBoth: 2, wrapFee: 45,  hrs: { one: [2, 2],     both: [2.5, 4],   wrap: [3, 4.5] },   rental: 'a 10–12 ft rental truck or small container' },
      { size: '1 bedroom',       quoteSize: '1 Bedroom',       crewOne: 2, crewBoth: 2, wrapFee: 65,  hrs: { one: [2, 2.5],   both: [3.5, 5],   wrap: [4, 6] },     rental: 'a 10–12 ft rental truck or small container' },
      { size: '2 bedrooms',      quoteSize: '2 Bedrooms',      crewOne: 2, crewBoth: 3, wrapFee: 95,  hrs: { one: [3, 4.5],   both: [4.5, 6.5], wrap: [5, 7.5] },   rental: 'a 15–17 ft rental truck or mid-size container' },
      { size: '3 bedrooms',      quoteSize: '3 Bedrooms',      crewOne: 3, crewBoth: 3, wrapFee: 130, hrs: { one: [3, 4.5],   both: [6, 9],     wrap: [7.5, 10.5] }, rental: 'a 20–26 ft rental truck or large container' },
      { size: '4+ bedrooms',     quoteSize: '4+ Bedrooms',     crewOne: 3, crewBoth: 3, wrapFee: 170, hrs: { one: [4.5, 6.5], both: [8.5, 12.5], wrap: [10, 15] },  rental: 'a 26 ft rental truck, a large container, or two trips' }
    ];
    var hpJob = 'one', hpWhen = 'standard', hpLastSig = '';
    var hpAddons = { packing: false, unpacking: false };
    var ACCESS = {
      easy:   { label: 'Ground floor / elevator', add: 0,   note: 'Easy access keeps you toward the low end of the range.' },
      stairs: { label: 'One flight of stairs',    add: 0.5, note: 'One flight of stairs adds about 30 minutes.' },
      hard:   { label: 'Multiple flights',        add: 1,   note: 'Multiple flights or a long carry adds about an hour.' }
    };
    var HEAVY = { none: 0, few: 0.5, several: 1 };
    var fmtHrs = function (h) { return (h % 1 === 0 ? h : h.toFixed(1)); };
    var usd = function (n) { return '$' + Math.ceil(n).toLocaleString('en-US'); }; // ceil matches published table rounding
    var hpEstimate = function () {
      var idx = hpSize.value === '' ? -1 : parseInt(hpSize.value, 10);
      var price = $('#hp-price'), meta = $('#hp-meta'), crew = $('#hp-crew'),
          rental = $('#hp-rental'), link = $('#hp-quote-link'),
          accessEl = $('#hp-access'), heavyEl = $('#hp-heavy'),
          sameNote = $('#hp-sameday-note');
      if (sameNote) sameNote.hidden = hpWhen !== 'today';
      if (idx < 0 || !HP[idx]) {
        price.textContent = 'Select options above';
        crew.textContent = "Pick a home size and we'll size the crew.";
        rental.textContent = '';
        return;
      }
      var row = HP[idx];
      var crewN = hpJob === 'one' ? row.crewOne : row.crewBoth;
      var sameDay = hpWhen === 'today';
      var rate = sameDay ? (crewN === 3 ? 155 : 115) : (crewN === 3 ? 130 : 95);
      var access = ACCESS[accessEl ? accessEl.value : 'easy'] || ACCESS.easy;
      var heavy = heavyEl ? heavyEl.value : 'none';
      // Packing/unpacking scale with home size: +0.5 hr (studio) to +2.5 hrs (4+ bdrm) each.
      var packAdd = (hpAddons.packing ? 0.5 * (idx + 1) : 0) + (hpAddons.unpacking ? 0.5 * (idx + 1) : 0);
      var extra = access.add + (HEAVY[heavy] || 0) + packAdd;
      var loHrs = Math.max(2, row.hrs[hpJob][0] + extra);
      var hiHrs = Math.max(loHrs, row.hrs[hpJob][1] + extra);
      var fee = hpJob === 'wrap' ? row.wrapFee : 0;
      var lo = loHrs * rate + fee, hi = hiHrs * rate + fee;
      var priceText = lo === hi ? usd(lo) : usd(lo) + '–' + usd(hi);
      var hrsText = loHrs === hiHrs ? fmtHrs(loHrs) + ' hrs' : fmtHrs(loHrs) + '–' + fmtHrs(hiHrs) + ' hrs';
      price.textContent = priceText;
      var extras = [];
      if (hpAddons.packing) extras.push('packing');
      if (hpAddons.unpacking) extras.push('unpacking');
      if (heavy === 'few') extras.push('a few heavy pieces (+~30 min)');
      if (heavy === 'several') extras.push('heavy/specialty items (+~1 hr)');
      meta.textContent = 'Crew of ' + crewN + ' · approx. ' + hrsText + ' · $' + rate + '/hr' +
        (sameDay ? ' (same-day)' : '') + ' · 2-hour minimum, then 30-minute increments' +
        (fee ? ' · Full Wrap supplies $' + fee + ' flat included above' : ' · blankets, shrink wrap & equipment included') +
        ' · $0 fuel/mileage fees. ' + access.note +
        (extras.length ? ' Includes ' + extras.join(', ') + '.' : '') +
        ' Labor only — you provide the truck or container. Estimate only, not a binding quote; your exact rate is confirmed before work begins.';
      crew.textContent = 'Crew of ' + crewN + (crewN === 3
        ? ' — right-sized for this home so the job finishes in one pass.'
        : ' — right-sized for this home size.') +
        (heavy === 'several' && crewN === 2 ? ' With several heavy/specialty items we may recommend a 3rd mover on your exact quote.' : '');
      rental.textContent = 'Rental guidance: most ' + row.size.toLowerCase() + ' moves fit ' + row.rental + '. You choose and book the rental; we plan the load around it.';
      var svcs = hpJob === 'one' ? ['Loading'] : (hpJob === 'wrap' ? ['Loading', 'Unloading', 'Full Wrap'] : ['Loading', 'Unloading']);
      if (hpAddons.packing) svcs.push('Packing');
      if (hpAddons.unpacking) svcs.push('Unpacking');
      var estText = priceText + ' (' + crewN + '-person crew, ' + hrsText +
        (fee ? ', Full Wrap incl. $' + fee + ' supplies' : '') +
        (sameDay ? ', same-day rate' : '') +
        (extras.length ? ', incl. ' + extras.join(', ') : '') + ')';
      var qp = new URLSearchParams({
        services: svcs.join(','),
        home_size: row.quoteSize,
        access: access.label,
        estimate: estText
      });
      if (sameDay) qp.set('when', 'today');
      if (heavy !== 'none') qp.set('notes', 'Heavy/specialty items: ' + (heavy === 'several' ? 'several (piano/safe/hot tub type)' : 'a few heavy pieces') + ' — from online estimator.');
      link.href = 'quote.html?' + qp.toString();
      // Fire once per distinct selection, not on every re-render.
      var sig = [idx, hpJob, accessEl && accessEl.value, heavy, hpWhen, hpAddons.packing, hpAddons.unpacking].join('|');
      if (sig !== hpLastSig) {
        hpLastSig = sig;
        trackEvent('estimate_view', { home_size: row.size, job_type: hpJob, estimate: priceText });
      }
    };
    window.__hpEstimate = hpEstimate;
    on(hpSize, 'change', hpEstimate);
    on($('#hp-access'), 'change', hpEstimate);
    on($('#hp-heavy'), 'change', hpEstimate);
    $$('.hp-job').forEach(function (b) {
      on(b, 'click', function () {
        $$('.hp-job').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        hpJob = b.dataset.job;
        hpEstimate();
      });
    });
    $$('.hp-addon').forEach(function (b) {
      on(b, 'click', function () {
        var k = b.dataset.addon;
        hpAddons[k] = !hpAddons[k];
        b.setAttribute('aria-pressed', hpAddons[k] ? 'true' : 'false');
        hpEstimate();
      });
    });
    $$('.hp-when').forEach(function (b) {
      on(b, 'click', function () {
        $$('.hp-when').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        hpWhen = b.dataset.when;
        hpEstimate();
      });
    });
    hpEstimate();
  }

  /* ── Town checker ─────────────────────────────────────── */
  var townBtn = $('#town-check-btn');
  if (townBtn) {
    var TOWNS = ['Salem','Keizer','Woodburn','Wilsonville','Tigard','Portland','Beaverton','Gresham','Hillsboro','Milwaukie','Oregon City','Clackamas','Lake Oswego','Troutdale','Sheridan','Forest Grove','Silverton','Lincoln City','Dallas','Molalla','Aurora','Albany','Jefferson','Corvallis','Lebanon'];
    var checkTown = function () {
      var input = $('#town-input'), result = $('#town-result');
      var q = (input.value || '').trim().toLowerCase();
      if (!q) { result.textContent = 'Type a town name to check coverage.'; result.className = 'town-result'; return; }
      var hit = TOWNS.filter(function (t) { return t.toLowerCase() === q; })[0];
      trackEvent('town_check', { town: q.slice(0, 60), served: hit ? 'yes' : 'no' });
      if (hit) {
        result.innerHTML = 'Yes — we cover ' + hit + '. Same flat rate: $95/hr for 2 movers. <a href="quote.html?pickup=' + encodeURIComponent(hit) + '">Get a ' + hit + ' quote →</a>';
        result.className = 'town-result ok';
      } else {
        result.innerHTML = 'That town is outside our 25-town Oregon service area. <a href="contact.html">Ask us anyway</a> — if it is near a listed town we may still be able to help, and we will tell you honestly either way.';
        result.className = 'town-result no';
      }
    };
    on(townBtn, 'click', checkTown);
    on($('#town-input'), 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); checkTown(); } });
  }


  /* ── Lead & funnel measurement ──────────────────────────
     Key events in GA4: generate_lead, phone_click,
     text_click, quote_cta_click. The rest map the funnel
     (quote_start → form_start → quote_step_complete →
     generate_lead) and local demand (town_check).           */

  // A delivered lead lands here: fire generate_lead once.
  if (/thank-you\.html$/.test(location.pathname)) {
    var leadKind = store('ra_lead');
    var viaFormService = document.referrer.indexOf('web3forms.com') !== -1 || document.referrer.indexOf('formsubmit.co') !== -1;
    if (leadKind || viaFormService) {
      trackEvent('generate_lead', {
        lead_type: leadKind || 'form',
        landing_page: store('ra_landing') || '',
        lead_source: store('ra_source') || ''
      });
      store('ra_lead', '');
    }
  }

  // Calls, texts, emails and quote taps — the lead channels
  // GA4 cannot see on its own (tel:/sms: are not outbound).
  on(document, 'click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var text = (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    var loc = a.closest('header') ? 'header'
      : a.closest('footer') ? 'footer'
      : a.closest('.mobile-cta, .sticky-cta, .cta-bar') ? 'sticky_bar' : 'body';
    if (href.indexOf('tel:') === 0) {
      trackEvent('phone_click', { link_text: text, cta_location: loc });
    } else if (href.indexOf('sms:') === 0) {
      trackEvent('text_click', { link_text: text, cta_location: loc });
    } else if (href.indexOf('mailto:') === 0) {
      trackEvent('email_click', {
        link_text: text, cta_location: loc,
        context: a.closest('#form-success, #contact-success') ? 'lead_fallback' : 'site'
      });
    } else if (a.id === 'est-quote-link' || a.id === 'hp-quote-link') {
      trackEvent('estimate_to_quote', { link_text: text, cta_location: loc });
    } else if (/(^|\/)quote\.html(\?|$)/.test(href)) {
      trackEvent('quote_cta_click', { link_text: text, cta_location: loc });
    }
  });

  // First touch on a lead form, once per form.
  [['#quote-form', 'quote'], ['#contact-form', 'contact']].forEach(function (pair) {
    var form = $(pair[0]);
    if (!form) return;
    var started = false;
    on(form, 'input', function () {
      if (started) return;
      started = true;
      trackEvent('form_start', { form_name: pair[1] });
    });
  });

  // Homepage two-field quote start.
  $$('.quote-start').forEach(function (form) {
    on(form, 'submit', function () {
      trackEvent('quote_start', { scenario: qsScenario ? (qsScenario.value || '') : '' });
    });
  });

})();
