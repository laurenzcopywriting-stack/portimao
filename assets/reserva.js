/* Buchungsdialog als Demo, nach dem Muster von allgarbe.pt. Drei Arten (data-modo):
   mesa = Tag, Personen, Uhrzeit (Gastro); marcacao = Leistung, Tag, Uhrzeit (Salon);
   pedido = Artikel, dann eine vorbereitete WhatsApp-Nachricht (Laden).
   Es wird nichts versendet und nichts gespeichert. Tage und Uhrzeiten kommen aus den
   Öffnungszeiten der Seite (#zeiten-daten). */
(function () {
  'use strict';
  var dlg = document.getElementById('reserva');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  var html = document.documentElement;
  var form = dlg.querySelector('form');
  var ZEITEN = {};
  try { ZEITEN = JSON.parse(document.getElementById('zeiten-daten').textContent); } catch (e) {}
  var TAGE = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  var STANDARD = [['12:00', '15:00'], ['19:00', '22:00']];
  var modo = dlg.dataset.modo || 'mesa';
  var wahl = { tag: null, zeit: null, n: 2, opt: null };
  var ausloeser = null;

  function sp() { return html.getAttribute('data-lingua') === 'en' ? 'en' : 'pt'; }
  function tx(pt, en) { return sp() === 'pt' ? pt : en; }
  function loc() { return sp() === 'pt' ? 'pt-PT' : 'en-GB'; }
  function minuten(s) { var p = s.split(':'); return +p[0] * 60 + +p[1]; }
  function uhr(m) { m = m % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }

  /* Heute in Lissabon, unabhängig von der Uhr des Geräts */
  function heuteLissabon() {
    var o = {};
    try {
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
        .formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
      return { datum: new Date(Date.UTC(+o.year, +o.month - 1, +o.day)), min: (+o.hour % 24) * 60 + +o.minute };
    } catch (e) { var d = new Date(); return { datum: new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), min: d.getHours() * 60 + d.getMinutes() }; }
  }

  function plan(datum) {
    var v = ZEITEN[TAGE[datum.getUTCDay()]];
    if (v === undefined || v === '?') return { fenster: STANDARD, unbekannt: true };
    return { fenster: v, unbekannt: false };
  }

  function slots(datum, istHeute, jetzt) {
    var p = plan(datum);
    if (!p.fenster || !p.fenster.length) return { liste: [], unbekannt: p.unbekannt };
    var liste = [];
    p.fenster.forEach(function (f) {
      var a = minuten(f[0]), z = minuten(f[1]);
      if (z <= a) z += 1440;
      for (var m = Math.ceil(a / 30) * 30; m <= z - 60; m += 30) {
        if (istHeute && m < jetzt + 60) continue;
        liste.push(uhr(m));
      }
    });
    return { liste: liste, unbekannt: p.unbekannt };
  }

  var tageBox = dlg.querySelector('[data-tage]'), zeitBox = dlg.querySelector('[data-zeiten]');

  function zeichneTage() {
    if (!tageBox) return;
    var h = heuteLissabon();
    tageBox.innerHTML = '';
    var wt = new Intl.DateTimeFormat(loc(), { weekday: 'short', timeZone: 'UTC' });
    var mo = new Intl.DateTimeFormat(loc(), { month: 'short', timeZone: 'UTC' });
    var erster = null;
    for (var i = 0; i < 21; i++) {
      var d = new Date(h.datum.getTime() + i * 864e5);
      var s = slots(d, i === 0, h.min);
      var zu = !s.liste.length;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'res__tag';
      b.dataset.iso = d.toISOString().slice(0, 10);
      b.setAttribute('aria-pressed', 'false');
      b.disabled = zu;
      var label = i === 0 ? tx('Hoje', 'Today') : i === 1 ? tx('Amanhã', 'Tomorrow') : wt.format(d);
      b.innerHTML = '<span class="res__tag-wt"></span><span class="res__tag-nr"></span><span class="res__tag-mo"></span>';
      b.children[0].textContent = label;
      b.children[1].textContent = d.getUTCDate();
      b.children[2].textContent = zu ? tx('fechado', 'closed') : mo.format(d);
      b.setAttribute('aria-label', new Intl.DateTimeFormat(loc(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d) + (zu ? ', ' + tx('sem horários', 'no times') : ''));
      tageBox.appendChild(b);
      if (!zu && !erster) erster = b.dataset.iso;
    }
    if (!wahl.tag || !tageBox.querySelector('[data-iso="' + wahl.tag + '"]:not(:disabled)')) wahl.tag = erster;
    markiere(tageBox, wahl.tag, 'iso');
    zeichneZeiten();
  }

  function zeichneZeiten() {
    zeitBox.innerHTML = '';
    var leer = dlg.querySelector('[data-zu-tag]'), unb = dlg.querySelector('[data-unbekannt]');
    if (!wahl.tag) { leer.hidden = false; return; }
    var h = heuteLissabon();
    var d = new Date(wahl.tag + 'T00:00:00Z');
    var s = slots(d, d.getTime() === h.datum.getTime(), h.min);
    leer.hidden = s.liste.length > 0;
    unb.hidden = !s.unbekannt;
    s.liste.forEach(function (z) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'res__zeit';
      b.dataset.zeit = z;
      b.textContent = z;
      b.setAttribute('aria-pressed', 'false');
      zeitBox.appendChild(b);
    });
    if (s.liste.indexOf(wahl.zeit) < 0) wahl.zeit = null;
    markiere(zeitBox, wahl.zeit, 'zeit');
  }

  function markiere(box, wert, attr) {
    box.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset[attr] === wert)); });
  }

  var optBox = dlg.querySelector('[data-optionen]');
  if (optBox) optBox.addEventListener('click', function (e) {
    var b = e.target.closest('.res__opt');
    if (!b) return;
    wahl.opt = b.dataset.wert;
    markiere(optBox, wahl.opt, 'wert');
    fehler1('');
  });
  function optName() {
    var b = optBox && optBox.querySelector('[data-wert="' + wahl.opt + '"]');
    return b ? b.dataset[sp()] : '';
  }

  if (tageBox) tageBox.addEventListener('click', function (e) {
    var b = e.target.closest('.res__tag');
    if (!b || b.disabled) return;
    wahl.tag = b.dataset.iso;
    markiere(tageBox, wahl.tag, 'iso');
    zeichneZeiten();
    fehler1('');
  });
  if (zeitBox) zeitBox.addEventListener('click', function (e) {
    var b = e.target.closest('.res__zeit');
    if (!b) return;
    wahl.zeit = b.dataset.zeit;
    markiere(zeitBox, wahl.zeit, 'zeit');
    fehler1('');
  });

  /* Personen */
  var nOut = dlg.querySelector('[data-n]');
  function setzeN(n) {
    if (!nOut) return;
    wahl.n = Math.max(1, Math.min(12, n));
    nOut.textContent = wahl.n;
    dlg.querySelector('[data-weniger]').disabled = wahl.n <= 1;
    dlg.querySelector('[data-mehr]').disabled = wahl.n >= 12;
    dlg.querySelector('[data-gruppe]').hidden = wahl.n <= 10;
  }
  if (nOut) {
    dlg.querySelector('[data-weniger]').addEventListener('click', function () { setzeN(wahl.n - 1); });
    dlg.querySelector('[data-mehr]').addEventListener('click', function () { setzeN(wahl.n + 1); });
  }

  /* Schritte */
  function zeigeTeil(n) {
    dlg.querySelectorAll('[data-teil]').forEach(function (s) { s.hidden = s.dataset.teil !== String(n); });
    dlg.querySelectorAll('.res__schritte li').forEach(function (li) {
      if (li.dataset.s === String(n)) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    var ziel = n === 1 ? dlg.querySelector('.res__opt[aria-pressed="true"]') || dlg.querySelector('.res__opt') || dlg.querySelector('.res__tag[aria-pressed="true"]') || dlg.querySelector('.res__tag:not(:disabled)')
      : n === 2 ? dlg.querySelector('#res-nome') : dlg.querySelector('[data-teil="3"]');
    if (ziel) ziel.focus();
    dlg.scrollTop = 0;
  }
  function fehler1(msg) { dlg.querySelector('[data-fehler-1]').textContent = msg; }
  function auswahlText() {
    if (modo === 'pedido') return optName();
    var d = new Date(wahl.tag + 'T00:00:00Z');
    var dat = new Intl.DateTimeFormat(loc(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d);
    var p = modo === 'marcacao' ? optName() : wahl.n === 1 ? tx('1 pessoa', '1 guest') : wahl.n + ' ' + tx('pessoas', 'guests');
    return p + ' · ' + dat + ' · ' + wahl.zeit;
  }
  dlg.querySelector('[data-weiter]').addEventListener('click', function () {
    if (optBox && wahl.opt === null) { fehler1(modo === 'pedido' ? tx('Escolha um artigo.', 'Choose an item.') : tx('Escolha um serviço.', 'Choose a service.')); var o = optBox.querySelector('button'); if (o) o.focus(); return; }
    if (tageBox && !wahl.tag) { fehler1(tx('Escolha um dia.', 'Choose a day.')); return; }
    if (zeitBox && !wahl.zeit) { fehler1(tx('Escolha uma hora.', 'Choose a time.')); var z = zeitBox.querySelector('button'); if (z) z.focus(); return; }
    dlg.querySelector('[data-auswahl]').textContent = auswahlText();
    zeigeTeil(2);
  });
  dlg.querySelector('[data-zurueck]').addEventListener('click', function () { zeigeTeil(1); });

  var FELDER = ['res-nome', 'res-tel', 'res-mail'].filter(function (id) { return dlg.querySelector('#' + id); });
  function feldFehler(id, msg) {
    var f = dlg.querySelector('#' + id), p = dlg.querySelector('#' + id + '-f');
    if (!f) return true;
    p.textContent = msg;
    if (msg) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid');
    return !msg;
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var nome = form.nome.value.trim(), tel = form.telefone ? form.telefone.value.replace(/[^\d+]/g, '') : '', mail = form.email ? form.email.value.trim() : '';
    var ok = [
      feldFehler('res-nome', nome.length < 2 ? tx('Indique o seu nome.', 'Please enter your name.') : ''),
      feldFehler('res-tel', form.telefone && tel.replace(/\D/g, '').length < 9 ? tx('Indique um número com pelo menos 9 dígitos, por exemplo +351 912 345 678.', 'Enter a number with at least 9 digits, for example +351 912 345 678.') : ''),
      feldFehler('res-mail', mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) ? tx('Verifique o e-mail, por exemplo nome@exemplo.pt.', 'Check the email, for example name@example.com.') : '')
    ];
    if (ok.indexOf(false) >= 0) {
      var erster = dlg.querySelector('[aria-invalid="true"]');
      if (erster) erster.focus();
      return;
    }
    dlg.querySelector('[data-zusammen]').textContent = auswahlText() + ' · ' + nome;
    var wa = dlg.querySelector('[data-whats]');
    if (wa) {
      var nota = form.nota.value.trim();
      wa.textContent = tx('Olá! Tenho interesse em: ', 'Hello! I am interested in: ') + optName() + '.' + (nota ? ' ' + nota : '') + ' ' + tx('Obrigado, ', 'Thank you, ') + nome + '.';
    }
    zeigeTeil(3);
  });
  FELDER.forEach(function (id) {
    dlg.querySelector('#' + id).addEventListener('input', function () { feldFehler(id, ''); });
  });

  /* Öffnen und schließen */
  var smoother = function () { return window.ScrollSmoother && window.ScrollSmoother.get && window.ScrollSmoother.get(); };
  function oeffnen(e) {
    ausloeser = e && e.currentTarget || null;
    form.reset();
    FELDER.forEach(function (id) { feldFehler(id, ''); });
    wahl.opt = null;
    if (optBox) markiere(optBox, null, 'wert');
    fehler1('');
    wahl.zeit = null;
    setzeN(2);
    zeichneTage();
    var s = smoother(); if (s) s.paused(true);
    html.classList.add('res-offen');
    dlg.showModal();
    zeigeTeil(1);
  }
  function schliessen() { dlg.close(); }
  dlg.addEventListener('close', function () {
    var s = smoother(); if (s) s.paused(false);
    html.classList.remove('res-offen');
    if (ausloeser) ausloeser.focus({ preventScroll: true });
  });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) schliessen(); });
  dlg.querySelectorAll('[data-zu]').forEach(function (b) { b.addEventListener('click', schliessen); });
  document.querySelectorAll('[data-reservar]').forEach(function (b) { b.addEventListener('click', oeffnen); });

  /* Sprachwechsel bei offenem Dialog: Tage und Texte neu setzen */
  new MutationObserver(function () {
    if (!dlg.open) return;
    zeichneTage();
    if (!dlg.querySelector('[data-teil="2"]').hidden && (modo === 'pedido' ? wahl.opt !== null : wahl.tag && wahl.zeit)) dlg.querySelector('[data-auswahl]').textContent = auswahlText();
  }).observe(html, { attributes: true, attributeFilter: ['data-lingua'] });

  /* Direktaufruf über #reservar */
  if (location.hash === '#reservar') setTimeout(oeffnen, 300);
})();
