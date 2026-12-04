/* Portimão-Demos, zweite Fassung.
   Ohne Skript, ohne GSAP oder mit reduzierter Bewegung steht jede Seite vollständig da:
   Karten lassen sich seitwärts wischen, Fotos stehen untereinander.

   Bewegung ist ein Datensatz (SZENEN), kein verstreuter Code. Jede Szene hängt am Scroll
   (scrub), nichts läuft von allein ab, außer dem kurzen Einstieg der Überschrift.
   Jede Szene nennt in `gegen`, wogegen sie geschichtet ist. Ein Element bekommt nur EINE
   Transform-Szene; ein zweiter Zugriff wird übersprungen und in der Konsole gemeldet. */
(function () {
  'use strict';
  var html = document.documentElement;
  html.classList.add('js');

  /* ---------- Sprache ---------- */
  function sprache() { return html.getAttribute('data-lingua') || 'pt'; }
  function setzeSprache(l, merken) {
    if (l !== 'pt' && l !== 'en') return;
    html.setAttribute('data-lingua', l);
    html.setAttribute('lang', l === 'pt' ? 'pt-PT' : 'en');
    document.querySelectorAll('.sprache button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.l === l)); });
    if (merken) { try { localStorage.setItem('lingua', l); } catch (e) {} }
    zeigeStand();
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }
  document.querySelectorAll('.sprache button').forEach(function (b) {
    b.addEventListener('click', function () { setzeSprache(b.dataset.l, true); });
  });

  /* ---------- Jetzt geöffnet, nach Lissabonner Zeit ---------- */
  var ZEITEN = null;
  try { ZEITEN = JSON.parse(document.getElementById('zeiten-daten').textContent); } catch (e) {}
  var TAGE = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  function lissabon() {
    try {
      var o = {};
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
        .formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
      return { tag: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday), min: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10) };
    } catch (e) { var d = new Date(); return { tag: d.getDay(), min: d.getHours() * 60 + d.getMinutes() }; }
  }
  function inMin(s) { var p = s.split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); }
  function zeigeStand() {
    var el = document.querySelector('.offen');
    if (!el || !ZEITEN) return;
    var jetzt = lissabon(), heute = ZEITEN[TAGE[jetzt.tag]];
    document.querySelectorAll('.zeiten tr').forEach(function (tr) { tr.classList.toggle('heute', tr.dataset.tag === TAGE[jetzt.tag]); });
    var hw = document.getElementById('heute-wert');
    if (hw && heute !== undefined && heute !== '?') {
      hw.textContent = heute && heute.length ? heute.map(function (f) { return f[0] + '–' + f[1]; }).join(' · ') : (sprache() === 'pt' ? 'Hoje fechado' : 'Closed today');
    }
    if (heute === undefined || heute === '?') { el.hidden = true; return; }
    var auf = null, naechste = null;
    (heute || []).forEach(function (f) {
      var a = inMin(f[0]), z = inMin(f[1]); if (z <= a) z += 1440;
      if (jetzt.min >= a && jetzt.min < z) auf = f[1];
      else if (jetzt.min < a && naechste === null) naechste = f[0];
    });
    var pt, en;
    if (auf) { pt = 'Aberto agora · fecha às ' + auf; en = 'Open now · closes at ' + auf; el.dataset.stand = 'auf'; }
    else if (naechste) { pt = 'Fechado agora · abre às ' + naechste; en = 'Closed now · opens at ' + naechste; el.dataset.stand = 'zu'; }
    else { pt = 'Hoje já fechado'; en = 'Closed for today'; el.dataset.stand = 'zu'; }
    el.querySelector('.offen__text').textContent = sprache() === 'pt' ? pt : en;
    el.hidden = false;
  }

  var start = null;
  try { start = new URLSearchParams(location.search).get('l') || localStorage.getItem('lingua'); } catch (e) {}
  setzeSprache(start === 'en' ? 'en' : 'pt', false);
  setInterval(zeigeStand, 60000);

  /* ---------- Bewegung ---------- */
  var belegt = new Map();
  /* Ria: der Name im Sockel genau so breit wie die Seite (auch ohne Bewegung) */
  function passeName() {
    document.querySelectorAll('.held__name').forEach(function (el) {
      el.style.fontSize = '';
      var box = el.parentNode, cs = getComputedStyle(box);
      var soll = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (el.scrollWidth > 0) el.style.fontSize = Math.min(parseFloat(getComputedStyle(el).fontSize) * soll / el.scrollWidth, window.innerHeight * 0.22, window.innerWidth * 0.5) + 'px';
    });
  }
  passeName();
  window.addEventListener('resize', passeName);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(passeName);

  function bewegung() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!gsap || !ST || ruhig) return;
    gsap.registerPlugin(ST);
    if (window.ScrollSmoother) gsap.registerPlugin(window.ScrollSmoother);
    html.classList.add('bewegt');
    ST.config({ ignoreMobileResize: true });

    var smoother = null;
    if (window.ScrollSmoother && window.matchMedia('(pointer: fine) and (min-width: 64rem)').matches) {
      smoother = window.ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 1.1, effects: false });
      document.querySelectorAll('a[href^="#"]').forEach(function (a) {
        a.addEventListener('click', function (e) {
          var ziel = document.querySelector(a.getAttribute('href'));
          if (!ziel) return;
          e.preventDefault();
          smoother.scrollTo(ziel, true, 'top top');
          if (a.classList.contains('sprung')) ziel.focus({ preventScroll: true });
        });
      });
    }

    /* Wer hat welches Element schon bewegt */
    function frei(els, szene) {
      return els.filter(function (el) {
        if (belegt.has(el)) { console.warn('[Bewegung] übersprungen:', szene, 'Element gehört schon', belegt.get(el), el); return false; }
        belegt.set(el, szene);
        return true;
      });
    }
    function alle(sel, wurzel) { return Array.prototype.slice.call((wurzel || document).querySelectorAll(sel)); }

    var vw = function (n) { return function () { return window.innerWidth * n / 100; }; };

    /* name, ziel, driver, start, end, von, bis, gegen, scrub, stagger */
    var SZENEN = [
      { name: 'kino-bild', ziel: '.held--kino .held__zoom', driver: '.held--kino', start: 'top top', end: 'bottom top',
        von: { scale: 1.18, yPercent: 0 }, bis: { scale: 1, yPercent: 14 }, gegen: 'kino-text' },
      { name: 'kino-text', ziel: '.held--kino .held__text', driver: '.held--kino', start: 'top top', end: 'bottom top',
        von: { yPercent: 0, opacity: 1 }, bis: { yPercent: -45, opacity: 0 }, gegen: 'kino-bild' },
      { name: 'ria-bild', ziel: '.held--ria .held__zoom', driver: '.held--ria', start: 'top top', end: 'bottom top',
        von: { scale: 1.14, yPercent: 0 }, bis: { scale: 1, yPercent: 8 }, gegen: 'ria-name' },
      { name: 'ria-name', ziel: '.held--ria .held__name', driver: '.held--ria', start: 'top top', end: 'bottom top',
        von: { xPercent: 0 }, bis: { xPercent: -9 }, gegen: 'ria-bild' },
      { name: 'plakat-zeile-1', ziel: '.held--plakat .held__titel .zeile:nth-child(1)', driver: '.held--plakat', start: 'top top', end: 'bottom top',
        von: { x: 0 }, bis: { x: vw(-16) }, gegen: 'plakat-zeile-2' },
      { name: 'plakat-zeile-2', ziel: '.held--plakat .held__titel .zeile:nth-child(2)', driver: '.held--plakat', start: 'top top', end: 'bottom top',
        von: { x: 0 }, bis: { x: vw(12) }, gegen: 'plakat-zeile-1' },
      { name: 'plakat-form', ziel: '.held--plakat .held__dreh', driver: '.held--plakat', start: 'top 60%', end: 'bottom top',
        von: { rotate: 4, scale: 0.94 }, bis: { rotate: -7, scale: 1.06 }, gegen: 'plakat-text' },
      { name: 'plakat-text', ziel: '.held--plakat .held__text', driver: '.held--plakat', start: 'top top', end: 'bottom top',
        von: { y: 0 }, bis: { y: -60 }, gegen: 'plakat-form' },
      { name: 'blatt-gross', ziel: '.held--blatt .held__gross', driver: '.held--blatt', start: 'top top', end: 'bottom top',
        von: { yPercent: 0 }, bis: { yPercent: -12 }, gegen: 'blatt-klein' },
      { name: 'blatt-klein', ziel: '.held--blatt .held__klein', driver: '.held--blatt', start: 'top top', end: 'bottom top',
        von: { yPercent: 0, rotate: -3 }, bis: { yPercent: 45, rotate: 4 }, gegen: 'blatt-gross' },
      { name: 'galerie-zoom', ziel: '.held--galerie .held__zoom', driver: '.held--galerie', start: 'top top', end: 'bottom top',
        von: { scale: 1.2 }, bis: { scale: 1 }, gegen: 'galerie-fenster' },
      { name: 'galerie-fenster', ziel: '.held--galerie .held__fenster', driver: '.held--galerie', start: 'top top', end: '45% top',
        von: { clipPath: 'inset(6% 5% 6% 5%)' }, bis: { clipPath: 'inset(0% 0% 0% 0%)' }, gegen: 'galerie-zoom' },
      { name: 'band', ziel: '.band__zeile:not(.band__zeile--gegen)', driver: '.band', start: 'top bottom', end: 'bottom top',
        von: { xPercent: 0 }, bis: { xPercent: -22 }, gegen: 'band-gegen' },
      { name: 'band-gegen', ziel: '.band__zeile--gegen', driver: '.band', start: 'top bottom', end: 'bottom top',
        von: { xPercent: -22 }, bis: { xPercent: 0 }, gegen: 'band' },
      { name: 'saeule-1', ziel: '.saeule:nth-child(1)', driver: '.saeulen', start: 'top bottom', end: 'bottom top',
        von: { yPercent: 4 }, bis: { yPercent: -5 }, gegen: 'saeule-2' },
      { name: 'saeule-2', ziel: '.saeule:nth-child(2)', driver: '.saeulen', start: 'top bottom', end: 'bottom top',
        von: { yPercent: 10 }, bis: { yPercent: -12 }, gegen: 'saeule-1' },
      { name: 'saeule-3', ziel: '.saeule:nth-child(3)', driver: '.saeulen', start: 'top bottom', end: 'bottom top',
        von: { yPercent: 2 }, bis: { yPercent: -8 }, gegen: 'saeule-2' },
      { name: 'satz-bilder', ziel: '.satz__bild', driver: '.satz-abschnitt', start: 'top 80%', end: 'center 45%',
        von: { scale: 0.3, rotate: -10 }, bis: { scale: 1, rotate: 0 }, stagger: 0.15, gegen: 'satz-woerter' },
      { name: 'fuss-bau', ziel: '.fuss__bau span', driver: '.fuss', start: 'top bottom', end: 'top 35%',
        von: { yPercent: 70, opacity: 0 }, bis: { yPercent: 0, opacity: 1 }, stagger: 0.06, gegen: 'fuss-text' }
    ];

    /* Arade: durch die gekachelte Tür hinein. Die Tür wächst, bis ihre Öffnung den Bildschirm füllt;
       gegen: der Text weicht nach links aus. */
    var portal = document.querySelector('[data-portal]');
    if (portal) {
      var tor = portal.querySelector('[data-portal-tor]'), tuer = portal.querySelector('.portal__tuer');
      var ptext = portal.querySelector('.held__text');
      if (frei([tor, ptext], 'portal').length === 2) {
        var faktor = function () {
          var r = tuer.getBoundingClientRect();
          return Math.max(window.innerWidth / r.width, window.innerHeight / r.height) * 1.08;
        };
        gsap.timeline({ scrollTrigger: { trigger: portal, start: 'top top', end: '+=110%', pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 } })
          .to(tor, { scale: faktor, ease: 'power1.in', duration: 1 }, 0)
          .to(ptext, { xPercent: -40, opacity: 0, ease: 'none', duration: 0.6 }, 0);
      }
    }

    SZENEN.forEach(function (s) {
      var driver = document.querySelector(s.driver);
      if (!driver) return;
      var ziele = frei(alle(s.ziel), s.name);
      if (!ziele.length) return;
      var bis = Object.assign({}, s.bis, { ease: 'none', stagger: s.stagger || 0,
        scrollTrigger: { trigger: driver, start: s.start, end: s.end, scrub: s.scrub || 0.8, invalidateOnRefresh: true } });
      gsap.fromTo(ziele, s.von, bis);
    });

    /* Satz: Wörter leuchten nacheinander auf (nur Deckkraft, keine Transform) */
    alle('.satz [lang]').forEach(function (spr) {
      var w = alle('.w', spr);
      gsap.fromTo(w, { opacity: 0.16 }, { opacity: 1, ease: 'none', stagger: 0.08,
        scrollTrigger: { trigger: '.satz-abschnitt', start: 'top 75%', end: 'bottom 55%', scrub: 0.6 } });
    });

    /* Karte: je Gang eine gepinnte Querfahrt; Fotos laufen gegen die Spur */
    alle('[data-gang]').forEach(function (gang, i) {
      var buehne = gang.querySelector('.gang__buehne'), spur = gang.querySelector('.gang__spur');
      if (!frei([spur], 'gang-' + i).length) return;
      var weg = function () { return Math.max(0, spur.scrollWidth - window.innerWidth); };
      var fahrt = gsap.to(spur, { x: function () { return -weg(); }, ease: 'none',
        scrollTrigger: { trigger: gang, start: 'top top', end: function () { return '+=' + weg() * 0.7; }, pin: buehne, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 } });
      frei(alle('.k__foto', spur), 'gang-foto-' + i).forEach(function (foto) {
        gsap.fromTo(foto, { xPercent: -7 }, { xPercent: 7, ease: 'none',
          scrollTrigger: { trigger: foto.parentNode, containerAnimation: fahrt, start: 'left right', end: 'right left', scrub: true } });
      });
    });

    /* Fotos im Stapel (Kino): jedes nächste Bild schiebt sich über das vorige, das vorige weicht zurück */
    var stapel = document.querySelector('.stapel');
    if (stapel) {
      var bilder = alle('.stapel__bild', stapel);
      if (bilder.length > 1 && frei(bilder.concat(alle('.stapel__innen', stapel)), 'stapel').length) {
        var legende = stapel.querySelector('.stapel__legende'), zuletzt = -1;
        var schreibe = function (k) {
          if (!legende || k === zuletzt) return;
          zuletzt = k;
          var cap = bilder[k].querySelector('figcaption [lang="' + sprache() + '"]');
          legende.textContent = cap ? cap.textContent : '';
        };
        schreibe(0);
        document.querySelectorAll('.sprache button').forEach(function (b) { b.addEventListener('click', function () { var k = zuletzt; zuletzt = -1; schreibe(Math.max(0, k)); }); });
        var tl = gsap.timeline({ scrollTrigger: { trigger: stapel, start: 'top top', end: '+=' + (bilder.length - 1) * 85 + '%', pin: true, scrub: 1, anticipatePin: 1,
          onUpdate: function (self) { schreibe(Math.min(bilder.length - 1, Math.round(self.progress * (bilder.length - 1)))); } } });
        bilder.forEach(function (b, k) {
          if (k === 0) return;
          var innenAlt = bilder[k - 1].querySelector('.stapel__innen');
          tl.fromTo(b, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', duration: 1 }, k - 1)
            .fromTo(b.querySelector('img'), { scale: 1.25 }, { scale: 1, ease: 'none', duration: 1 }, k - 1)
            .to(innenAlt, { scale: 0.86, opacity: 0.4, ease: 'none', duration: 1 }, k - 1);
        });
      }
    }

    /* Bilderreihen (Plakat): zwei Reihen gegeneinander */
    alle('.reihe').forEach(function (reihe, k) {
      if (!frei([reihe], 'reihe-' + k).length) return;
      var weg = function () { return Math.max(0, reihe.scrollWidth - window.innerWidth); };
      var von = k % 2 ? function () { return -weg(); } : 0, bis = k % 2 ? 0 : function () { return -weg(); };
      gsap.fromTo(reihe, { x: von }, { x: bis, ease: 'none',
        scrollTrigger: { trigger: '.fotos--reihen', start: 'top bottom', end: 'bottom top', scrub: 0.8, invalidateOnRefresh: true } });
    });

    /* Bewertung zählt mit dem Scroll hoch */
    var zahl = document.querySelector('.beleg__zahl');
    if (zahl) {
      var wert = parseFloat(zahl.dataset.zahl), z = { v: Math.max(0, wert - 1.5) };
      gsap.to(z, { v: wert, ease: 'none', scrollTrigger: { trigger: '.beleg', start: 'top 85%', end: 'top 35%', scrub: 0.5 },
        onUpdate: function () { zahl.textContent = z.v.toFixed(1).replace('.', ','); } });
    }

    /* Auftritte aller übrigen Blöcke, am Scroll */
    frei(alle('[data-auf]'), 'auftritt').forEach(function (el) {
      gsap.fromTo(el, { y: 26, opacity: 0 }, { y: 0, opacity: 1, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 94%', end: 'top 68%', scrub: 0.6 } });
    });

    /* Arade: die Jahreszahl läuft beim Scrollen von heute zurück auf 1929 */
    var jahr = document.querySelector('[data-jahr]');
    if (jahr) {
      var ziel = parseInt(jahr.dataset.jahr, 10), heute = new Date().getFullYear(), j = { v: heute };
      jahr.textContent = heute;
      gsap.to(j, { v: ziel, ease: 'none', scrollTrigger: { trigger: '.geschichte', start: 'top 75%', end: 'center 45%', scrub: 0.4 },
        onUpdate: function () { jahr.textContent = Math.round(j.v); } });
    }

    /* Einstieg der Überschrift: das einzige, was nicht am Scroll hängt */
    gsap.fromTo('.held__titel .wort', { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07, delay: 0.15 });

    var neu = function () { passeName(); ST.refresh(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(neu);
    window.addEventListener('load', neu);
  }

  function los() {
    try { bewegung(); }
    catch (e) {
      /* Notbremse: lieber statisch als halb animiert */
      console.error('[Bewegung] abgeschaltet:', e);
      html.classList.remove('bewegt');
      try {
        window.ScrollTrigger.getAll().forEach(function (t) { t.kill(true); });
        belegt.forEach(function (_, el) { window.gsap.set(el, { clearProps: 'transform,opacity,clipPath' }); });
      } catch (e2) {}
    }
  }
  /* Schwebende Taste am Handy (Buchen oder Anrufen): taucht beim Runterscrollen ab, damit sie beim
     Lesen nichts verdeckt, kommt beim Hochscrollen zurück, und bleibt weg, solange eigene Tasten im
     Bild sind (Aufmacher, Überblick, Kontakt, Fuß). Ohne Skript steht sie einfach. */
  function schwebeTaste() {
    var leiste = document.querySelector('.handyleiste, .rufleiste');
    if (!leiste || !('IntersectionObserver' in window)) return;
    var sicht = new Set(), runter = false, letzte = window.scrollY;
    function setze() { leiste.classList.toggle('schwebe--weg', sicht.size > 0 || runter); }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) sicht.add(e.target); else sicht.delete(e.target); });
      setze();
    });
    document.querySelectorAll('.held, .blick, #contacto, .fuss').forEach(function (el) { io.observe(el); });
    window.addEventListener('scroll', function () {
      var y = window.scrollY;
      if (Math.abs(y - letzte) < 8) return;
      runter = y > letzte; letzte = y; setze();
    }, { passive: true });
  }

  schwebeTaste();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los); else los();
})();
