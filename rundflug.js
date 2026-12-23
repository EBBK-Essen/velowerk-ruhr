/* Velowerk Ruhr GmbH: Unternehmensrundflug (index.html). Erklärt in ANLEITUNG.md, Abschnitt 15.
   Der Film lädt erst nach dem Klick auf die Play-Taste. data-zeit an den Knöpfen = Sekunde, ab der die Station läuft. */
(function () {
  'use strict';
  var start = document.querySelector('.rf-start'), rf = document.getElementById('rundflug');
  if (!start || !rf || !rf.showModal) return;
  document.documentElement.classList.add('js-rf');
  var film = rf.querySelector('video'), text = rf.querySelector('.rf-text'), titel = text.querySelector('h2'), satz = text.querySelector('p');
  var pause = rf.querySelector('.rf-pause'), orte = [].slice.call(rf.querySelectorAll('.rf-orte button'));
  var zeiten = orte.map(function (o) { return Number(o.dataset.zeit); }), jetzt = -1, wechsel;

  function zeige(i) {
    if (i === jetzt) return; jetzt = i;
    orte.forEach(function (o, k) { if (k === i) o.setAttribute('aria-current', 'step'); else o.removeAttribute('aria-current'); });
    var leiste = orte[i].closest('ol');
    leiste.scrollTo({ left: orte[i].offsetLeft - leiste.offsetLeft - 44, behavior: 'smooth' });
    text.classList.add('weg'); clearTimeout(wechsel);
    wechsel = setTimeout(function () {
      titel.textContent = orte[i].dataset.titel || orte[i].textContent; satz.textContent = orte[i].dataset.satz; text.classList.remove('weg');
    }, 300);
  }
  /* Schwenk: Im Hochformat ist der Film beschnitten. data-schwenk am Video nennt "Sekunde:Prozent", damit die Menschen im Bild bleiben. */
  var schwenk = (film.dataset.schwenk || '').split(' ').filter(Boolean).map(function (s) { return s.split(':').map(Number); });
  function lage(t) {
    for (var k = 1; k < schwenk.length; k++) if (t < schwenk[k][0]) {
      var a = schwenk[k - 1], b = schwenk[k], u = Math.max(0, (t - a[0]) / (b[0] - a[0]));
      return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u);
    }
    return schwenk.length ? schwenk[schwenk.length - 1][1] : 50;
  }
  var liste = rf.querySelector('.rf-orte');
  liste.addEventListener('scroll', function () { liste.style.setProperty('--links', Math.min(20, liste.scrollLeft) + 'px'); }, { passive: true });
  function takt() {
    if (!rf.open) return;
    var t = film.currentTime, i = 0;
    film.style.objectPosition = lage(t).toFixed(1) + '% 50%';
    zeiten.forEach(function (z, k) { if (t >= z - 0.05) i = k; });
    zeige(i);
    orte.forEach(function (o, k) {
      var bis = k + 1 < zeiten.length ? zeiten[k + 1] : film.duration || zeiten[k] + 8;
      o.style.setProperty('--f', Math.max(0, Math.min(1, (t - zeiten[k]) / (bis - zeiten[k]))));
    });
    requestAnimationFrame(takt);
  }
  function knopf() { pause.setAttribute('aria-label', film.ended ? 'Noch einmal fliegen' : film.paused ? 'Weiterfliegen' : 'Anhalten'); rf.classList.toggle('steht', film.paused);
    pause.innerHTML = film.paused ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>' : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'; }
  /* Musik: startet mit dem Film. Verbietet der Browser den Ton, läuft der Film stumm weiter. */
  var ton = rf.querySelector('.rf-ton'); film.volume = 0.7;
  function tonKnopf() { ton.setAttribute('aria-pressed', String(!film.muted));
    ton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>' + (film.muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>') + '</svg><span>' + (film.muted ? 'Musik aus' : 'Musik an') + '</span>'; }
  ton.addEventListener('click', function () { film.muted = !film.muted; });
  film.addEventListener('volumechange', tonKnopf); tonKnopf();
  function los() { var p = film.play(); if (p) p.catch(function (e) { if (e.name === 'NotAllowedError' && !film.muted) { film.muted = true; film.play().catch(knopf); } else knopf(); }); }
  function um() { if (film.paused) { if (film.ended) film.currentTime = 0; los(); } else film.pause(); }

  start.addEventListener('click', function () {
    if (!film.getAttribute('src')) { film.src = film.dataset.src; rf.classList.add('laedt'); }
    jetzt = -1; rf.showModal(); document.documentElement.style.overflow = 'hidden';
    pause.focus({ preventScroll: true }); film.currentTime = 0; los(); requestAnimationFrame(takt);
  });
  rf.addEventListener('close', function () { film.pause(); document.documentElement.style.overflow = ''; start.focus({ preventScroll: true }); });
  rf.querySelector('.rf-zu').addEventListener('click', function () { rf.close(); });
  pause.addEventListener('click', um); film.addEventListener('click', um);
  ['play', 'pause', 'ended'].forEach(function (n) { film.addEventListener(n, knopf); });
  orte.forEach(function (o, i) { o.addEventListener('click', function () { film.currentTime = zeiten[i] + 0.02; los(); }); });
  rf.addEventListener('keydown', function (e) {
    if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); um(); }
    var s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (s) { e.preventDefault(); var z = Math.max(0, Math.min(orte.length - 1, jetzt + s)); film.currentTime = zeiten[z] + 0.02; if (orte.indexOf(document.activeElement) >= 0) orte[z].focus(); }
  });
  /* Ladehinweis, solange kein Bild läuft. Am Ende: noch einmal oder weiter zu den Produkten. */
  film.addEventListener('waiting', function () { rf.classList.add('laedt'); });
  ['playing', 'seeked', 'pause', 'error'].forEach(function (n) { film.addEventListener(n, function () { rf.classList.remove('laedt'); }); });
  film.addEventListener('error', function () { satz.textContent = 'Der Film lässt sich gerade nicht laden.'; });
  ['play', 'seeking', 'ended'].forEach(function (n) { film.addEventListener(n, function () { rf.classList.toggle('ende', film.ended); }); });
  rf.querySelector('.rf-ende button').addEventListener('click', function () { pause.focus(); film.currentTime = 0; los(); });
  knopf();
})();
