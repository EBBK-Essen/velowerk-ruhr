/* Velowerk Ruhr GmbH: Startbildschirm (index.html) und Bestseller (produkte.html). Erklärt in ANLEITUNG.md, Abschnitt 14.
   Beide sind Bildfolgen auf einem Canvas. Auf der Startseite bestimmt die Scrollposition das Bild, beim Bestseller die Bedienung.
   Ohne Skript, bei reduzierter Bewegung und im Datensparmodus bleibt die ruhige Fassung. */
(function () {
  'use strict';
  var wurzel = document.documentElement;
  var flug = document.getElementById('flug');
  var bs = document.getElementById('bestseller');
  if ((!flug && !bs) || !window.HTMLCanvasElement) return;

  var sparen = navigator.connection && navigator.connection.saveData;
  var ruhigAbfrage = window.matchMedia('(prefers-reduced-motion: reduce)');
  var buehne = !ruhigAbfrage.matches && !sparen;
  ruhigAbfrage.addEventListener('change', function () { location.reload(); });
  var klein = Math.min(screen.width, screen.height) < 600;

  function grenze(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function anteil(x, a, b) { return grenze((x - a) / (b - a), 0, 1); }

  /* ---------- Bildfolge: erst grob, dann fein laden ---------- */
  function Folge(ordner, anzahl, schritt, scharf) {
    this.ordner = ordner; this.n = anzahl; this.schritt = schritt; this.scharf = scharf || {};
    this.bilder = []; this.gestartet = false; this.erledigt = 0; this.neu = function () {};
  }
  /* Grobe Folge da: jedes vierte Bild reicht für eine flüssige Bewegung */
  Folge.prototype.bereit = function () { return this.erledigt >= this.n / 4 + 1; };
  Folge.prototype.laden = function () {
    if (this.gestartet) return; this.gestartet = true;
    var f = this, reihe = [], drin = {}, i;
    function dazu(k) { if (k < f.n && !drin[k]) { drin[k] = 1; reihe.push(k); } }
    dazu(0); dazu(f.n - 1);
    [16, 8, 4, 2, 1].forEach(function (s) { if (s >= f.schritt) for (i = 0; i < f.n; i += s) dazu(i); });
    Object.keys(f.scharf).forEach(function (k) {
      var b = new Image(); b.onload = function () { f.scharf[k].bild = b; f.neu(); }; b.src = f.scharf[k].src;
    });
    var offen = 0;
    function weiter() {
      while (offen < 6 && reihe.length) (function (k) {
        var b = new Image(); offen++;
        b.onload = function () { f.bilder[k] = b; offen--; f.erledigt++; f.neu(); weiter(); };
        b.onerror = function () { offen--; f.erledigt++; f.neu(); weiter(); };
        b.src = f.ordner + String(k).padStart(3, '0') + '.webp';
      })(reihe.shift());
    }
    weiter();
  };
  Folge.prototype.naechstes = function (k) {
    for (var d = 0; d < this.n; d++) {
      if (this.bilder[k - d]) return this.bilder[k - d];
      if (this.bilder[k + d]) return this.bilder[k + d];
    }
    return null;
  };
  /* Zeichnet Bild k (Kommazahl). An den Enden liegt das scharfe Standbild darüber, aber nur solange genau dieses Bild an der Reihe ist. Sonst entstehen Doppelkonturen. */
  Folge.prototype.zeichnen = function (ctx, k, r) {
    var b = this.naechstes(grenze(Math.round(k), 0, this.n - 1)), f = this;
    ctx.imageSmoothingQuality = 'high';
    if (!b) Object.keys(f.scharf).some(function (s) { return (b = f.scharf[s].bild); });
    if (b) ctx.drawImage(b, r.x, r.y, r.w, r.h);
    Object.keys(f.scharf).forEach(function (s) {
      var a = 1 - Math.abs(k - s) * 2;
      if (f.scharf[s].bild && a > 0) { ctx.globalAlpha = b ? a : 1; ctx.drawImage(f.scharf[s].bild, r.x, r.y, r.w, r.h); ctx.globalAlpha = 1; }
    });
  };
  function groesse(c) {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d);
    if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; }
  }
  function fortschritt(el) {
    var kopf = parseFloat(getComputedStyle(wurzel).getPropertyValue('--kopf-hoehe')) || 67;
    var weg = el.offsetHeight - (window.innerHeight - kopf);
    return weg > 0 ? grenze((kopf - el.getBoundingClientRect().top) / weg, 0, 1) : 0;
  }
  var B = 'bilder/start/';
  if (flug && buehne) startbildschirm();
  if (bs) bestseller();

  /* ---------- 1. Startbildschirm: beim Scrollen ans Werk heran ---------- */
  function startbildschirm() {
    var n = Number(flug.dataset.bilder);
    var scharf = { 0: { src: B + 'werk.webp' } }; scharf[n - 1] = { src: B + 'ende.webp' };
    var folge = new Folge(B + (klein ? 'flug/' : 'flug-gross/'), n, 1, scharf);
    var c = flug.querySelector('canvas'), ctx = c.getContext('2d');
    var stationen = [].slice.call(flug.querySelectorAll('.station'));
    var verlauf = flug.querySelector('.flug-verlauf'), himmel = flug.querySelector('.flug-himmel'), hinweis = flug.querySelector('.flug-hinweis');
    var fp = 0, laeuft = false;
    function male(p) {
      groesse(c);
      var W = c.width, H = c.height, r = {};
      if (!W || (!folge.erledigt && !folge.scharf[0].bild)) return;
      ctx.fillStyle = '#16191C'; ctx.fillRect(0, 0, W, H);
      var hoch = W / H < 1;
      /* Hochformat: Bild oben, unten läuft es in Kohle aus */
      r.h = hoch ? Math.max(H * 0.68, W * 9 / 16) : Math.max(H, W * 9 / 16);
      r.w = r.h * 16 / 9; r.x = (W - r.w) / 2; r.y = hoch ? 0 : (H - r.h) / 2;
      folge.zeichnen(ctx, anteil(p, 0, 0.92) * (n - 1), r);
      if (hoch) {
        var g = ctx.createLinearGradient(0, r.h * 0.72, 0, r.h);
        g.addColorStop(0, 'rgba(22,25,28,0)'); g.addColorStop(1, 'rgba(22,25,28,1)');
        ctx.fillStyle = g; ctx.fillRect(0, r.h * 0.72, W, r.h * 0.28 + 2);
      }
      stationen.forEach(function (s) {
        var a = Number(s.dataset.von), e = Number(s.dataset.bis);
        var o = Math.min(a === 0 ? 1 : anteil(p, a, a + 0.12), e === 1 ? 1 : 1 - anteil(p, e - 0.12, e));
        s.style.opacity = o; s.style.visibility = o > 0.01 ? 'visible' : 'hidden';
        (a === 0 ? himmel : verlauf).style.opacity = o;
      });
      hinweis.style.opacity = p > 0.06 ? 0 : 1;
    }
    function takt() {
      laeuft = false;
      var z = fortschritt(flug); fp += (z - fp) * 0.22;
      if (Math.abs(z - fp) < 0.0004) fp = z;
      if (flug.getBoundingClientRect().bottom > 0) male(fp);
      if (fp !== z) zeichne();
    }
    function zeichne() { if (!laeuft) { laeuft = true; requestAnimationFrame(takt); } }
    wurzel.classList.add('buehne-an');
    folge.neu = zeichne; folge.laden();
    window.addEventListener('scroll', zeichne, { passive: true }); window.addEventListener('resize', zeichne);
    zeichne();
  }

  /* ---------- 2. Bestseller: drehen mit Ziehen, Knöpfen, Pfeiltasten. Zerlegen per Knopf. ---------- */
  function bestseller() {
    wurzel.classList.add('js-bs');
    var dz = Number(bs.dataset.drehbilder), zz = Number(bs.dataset.zerlegbilder), rad = { src: B + 'rad.webp' };
    var dreh = new Folge(B + 'dreh/', dz, klein ? 2 : 1, { 0: rad });
    var zs = { 0: rad }; zs[zz - 1] = { src: B + 'teile.webp' };
    var zerl = new Folge(B + 'zerlegt/', zz, klein ? 2 : 1, zs);
    var flaeche = bs.querySelector('.bs-bild'), c = flaeche.querySelector('canvas'), ctx = c.getContext('2d');
    var spalte = bs.querySelector('.bs-spalte'), punkte = bs.querySelector('.bs-punkte');
    var knoepfe = [].slice.call(punkte.querySelectorAll('button')), liste = [].slice.call(bs.querySelectorAll('.teile-liste li'));
    var knopf = bs.querySelector('.bs-zerlegen'), drehZeile = bs.querySelector('.bs-dreh');
    var winkel = 0, offen = 0, ziel = 0, wahl = 0, fahrt = 0, laeuft = false, maus = null, warten = null;

    function male() {
      laeuft = false; groesse(c);
      var W = c.width, H = c.height; if (!W) return;
      var r = { x: 0, y: 0, w: W, h: H }, w = ((winkel % 360) + 360) % 360;
      ctx.fillStyle = '#E8EAEC'; ctx.fillRect(0, 0, W, H);
      if (offen > 0) zerl.zeichnen(ctx, offen * (zz - 1), r);
      else { var k = w / 360 * dz; dreh.zeichnen(ctx, k > dz - 0.5 ? 0 : k, r); }
      flaeche.setAttribute('aria-valuenow', Math.round(w) % 360);
      flaeche.setAttribute('aria-valuetext', Math.round(w) % 360 + ' Grad');
      punkte.classList.toggle('an', offen === 1);
      drehZeile.style.visibility = ziel || offen > 0 ? 'hidden' : 'visible';
    }
    function zeichne() { if (!laeuft) { laeuft = true; requestAnimationFrame(male); } }
    function laden() { dreh.laden(); if (dreh.bereit()) zerl.laden(); }
    function fahre(dauer, schritt, fertig) {
      var id = ++fahrt, t0 = performance.now();
      if (!buehne || dauer < 1) { schritt(1); zeichne(); if (fertig) fertig(); return; }
      (function takt(t) {
        if (id !== fahrt) return;
        var a = grenze((t - t0) / dauer, 0, 1);
        schritt(a < 0.5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2); male();
        if (a < 1) requestAnimationFrame(takt); else if (fertig) fertig();
      })(t0);
    }
    function drehe(grad) {
      if (ziel || offen > 0) return;
      laden(); var von = winkel, bis = drehziel + grad; drehziel = bis;
      fahre(350, function (e) { winkel = von + (bis - von) * e; });
    }
    var drehziel = 0;
    function zustand() {
      spalte.classList.toggle('zerlegt', !!ziel);
      knopf.textContent = ziel ? 'Zusammenbauen' : 'In Einzelteile zerlegen';
      flaeche.classList.toggle('drehbar', !ziel); flaeche.tabIndex = ziel ? -1 : 0;
    }
    function stelle(auf, tastatur) {
      if (warten) return;
      if (auf && !zerl.bereit()) {
        zerl.laden(); warten = function () { stelle(auf, tastatur); };
        knopf.textContent = 'Wird geladen …'; return;
      }
      ziel = auf ? 1 : 0; zustand();
      function teile() {
        winkel = drehziel = 0; var von = offen;
        fahre(1700 * Math.abs(ziel - von), function (e) { offen = von + (ziel - von) * e; }, function () {
          offen = ziel; zeichne();
          if (auf && tastatur) requestAnimationFrame(function () { knoepfe[wahl].focus({ preventScroll: true }); });
        });
      }
      /* Erst auf kürzestem Weg in die Seitenansicht, dann zerlegen */
      var rest = ((winkel + 540) % 360 + 360) % 360 - 180;
      if (offen > 0 || Math.abs(rest) < 1) teile();
      else fahre(200 + Math.abs(rest) * 4, function (e) { winkel = rest * (1 - e); }, teile);
    }
    function waehle(i) {
      wahl = (i + liste.length) % liste.length;
      liste.forEach(function (l, k) { l.classList.toggle('aktiv', k === wahl); });
      knoepfe.forEach(function (b, k) { b.setAttribute('aria-pressed', k === wahl ? 'true' : 'false'); });
    }
    waehle(0); zustand();
    knoepfe.forEach(function (b, i) { b.addEventListener('click', function () { waehle(i); }); });
    bs.querySelector('.bs-zurueck').addEventListener('click', function () { waehle(wahl - 1); });
    bs.querySelector('.bs-vor').addEventListener('click', function () { waehle(wahl + 1); });
    bs.querySelector('.bs-links-drehen').addEventListener('click', function () { drehe(-30); });
    bs.querySelector('.bs-rechts-drehen').addEventListener('click', function () { drehe(30); });
    knopf.addEventListener('click', function (e) { stelle(!ziel, e.detail === 0); });
    bs.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ziel) knopf.focus({ preventScroll: true }); });

    flaeche.addEventListener('pointerdown', function (e) {
      if (ziel || offen > 0 || (e.pointerType === 'mouse' && e.button)) return;
      maus = e.clientX; fahrt++; flaeche.setPointerCapture(e.pointerId); flaeche.classList.add('zieht'); laden();
    });
    flaeche.addEventListener('pointermove', function (e) {
      if (maus === null) return;
      winkel += (maus - e.clientX) / flaeche.clientWidth * 360; drehziel = winkel; maus = e.clientX; zeichne();
    });
    function los() { maus = null; flaeche.classList.remove('zieht'); }
    flaeche.addEventListener('pointerup', los); flaeche.addEventListener('pointercancel', los);
    flaeche.addEventListener('dragstart', function (e) { e.preventDefault(); });
    flaeche.addEventListener('keydown', function (e) {
      var g = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10 }[e.key];
      if (g) { e.preventDefault(); drehe(g); }
      if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); drehe((e.key === 'End' ? 180 : 0) - drehziel); }
    });

    dreh.neu = function () { if (dreh.bereit() && !sparen) zerl.laden(); zeichne(); };
    zerl.neu = function () { zeichne(); if (warten && zerl.bereit()) { var w = warten; warten = null; w(); } };
    window.addEventListener('resize', zeichne);
    /* Zuerst nur das scharfe Standbild. Die Bildfolgen kommen nacheinander, wenn die Seite steht, im Datensparmodus erst bei Bedienung. */
    var b = new Image(); b.onload = function () { rad.bild = b; zeichne(); }; b.src = rad.src;
    if (!sparen) { if (document.readyState === 'complete') laden(); else window.addEventListener('load', laden); }
  }
})();
