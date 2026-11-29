// Kipu · presentación de entrada (20 s) con música y efectos, dibujada en vivo.
// Canvas + Web Audio: nítida en cualquier pantalla, sin archivos de video ni de audio.
// Se muestra cada vez que alguien ingresa con usuario y contraseña. Siempre se puede saltar.
(function () {
  'use strict';
  const DUR = 35;   // 30 s de historia + 5 s con el logo en pantalla
  const C = {bg:'#060C19', bg2:'#0B1834', gold:'#E0B25C', gold2:'#F4D58D', blue:'#7C9CFF', blue2:'#3E63DD', ink:'#E8EDF6', muted:'#94A6C8', line:'rgba(148,170,214,.18)', ok:'#4ADE9B'};
  const FONT = '"IBM Plex Sans", system-ui, sans-serif', MONO = '"IBM Plex Mono", ui-monospace, monospace';
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const eo = x => 1 - Math.pow(1 - x, 3);                     // ease out
  const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const back = x => { const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const lerp = (a, b, x) => a + (b - a) * x;
  const num = v => v.toLocaleString('es-PE', {minimumFractionDigits:2, maximumFractionDigits:2});
  function azar(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  // Asiento de ejemplo (cuadrado): ventas 40,000 + IGV 7,200 = cobros 22,550 + por cobrar 24,650
  const FILAS = [['10', 'Caja y bancos', 22550, 0], ['12', 'Clientes', 24650, 0], ['40', 'IGV por pagar', 0, 7200], ['70', 'Ventas', 0, 40000]];
  const TOTAL = 47200;
  const TEXTOS = [
    [0.6, 4.3, 'Hace más de 500 años, los incas llevaban sus cuentas con nudos: el quipu.'],
    [4.7, 8.7, 'Cada nudo era un número. Cada cuerda, una cuenta.'],
    [9.3, 13.2, 'Hoy, esa misma precisión vive en Kipu.'],
    [13.8, 17.7, 'El tareo de la obra se convierte en boletas, con la tabla FTCCP 2026.'],
    [18.3, 21.2, 'Libros contables, compras, ventas y planilla, en un solo lugar.'],
    [21.8, 24.7, 'Reportes y estados financieros, al instante.'],
    [25.3, 27.4, 'Cada cifra cuadra. Cada semana, a tiempo.']];
  const MODS = [
    {t:11.5, tit:'Libros contables', sub:'Diario, mayor y balance', tipo:'libro'},
    {t:12.8, tit:'Compras y ventas', sub:'Registros con IGV', tipo:'barras'},
    {t:14.1, tit:'Planilla de obra', sub:'Construcción civil 2026', tipo:'boleta'}];

  // ---------- geometría del quipu (depende del tamaño) ----------
  function armar(W, H) {
    const r = azar(7), port = H > W * 1.1, n = port ? 9 : 13;
    const x0 = W * .1, x1 = W * .9, yTop = H * (port ? .2 : .2), sag = H * .035;
    const cuerdas = [], nudos = [], cols = [C.gold, C.blue, C.ink, C.gold2, C.blue];
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, x = lerp(x0, x1, u), y = yTop + sag * Math.sin(Math.PI * u);
      const len = H * (port ? .3 : .38) * (.65 + r() * .35), t = 3.3 + i * (3.0 / n), col = cols[i % cols.length];
      cuerdas.push({x, y, len, t, col, fase:r() * 6});
      const k = 2 + (r() < .4 ? 1 : 0);
      for (let j = 0; j < k; j++) nudos.push({c:i, pos:.25 + j * (.6 / k) + r() * .08, cuenta:1 + Math.floor(r() * 4), t:t + .25 + j * .32, col, fila:(i + j) % FILAS.length, nota:j});
    }
    // tabla (libro diario)
    const tw = Math.min(W * .88, 660), tx = (W - tw) / 2, rh = Math.min(Math.max(H * .062, 34), 50), ty = H * (port ? .26 : .22);
    const colX = [tx + 14, tx + tw * (port ? .72 : .58), tx + tw - 14];
    return {port, x0, x1, yTop, sag, cuerdas, nudos, tw, tx, rh, ty, colX};
  }

  // ---------- dibujo ----------
  function fondo(g, W, H, t) {
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    const a = g.createRadialGradient(W * .72, H * .1, 0, W * .72, H * .1, Math.max(W, H) * .75);
    a.addColorStop(0, 'rgba(30,70,160,.55)'); a.addColorStop(1, 'rgba(6,12,25,0)'); g.fillStyle = a; g.fillRect(0, 0, W, H);
    const b = g.createRadialGradient(W * .1, H * .95, 0, W * .1, H * .95, Math.max(W, H) * .6);
    b.addColorStop(0, 'rgba(60,40,140,.4)'); b.addColorStop(1, 'rgba(6,12,25,0)'); g.fillStyle = b; g.fillRect(0, 0, W, H);
    // polvo dorado
    const r = azar(3);
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = (r() * H - t * (6 + r() * 14)) % H, s = .6 + r() * 1.6, al = .15 + .35 * Math.abs(Math.sin(t * .8 + i));
      g.fillStyle = `rgba(224,178,92,${al * .5})`; g.beginPath(); g.arc(x, y < 0 ? y + H : y, s, 0, 7); g.fill();
    }
  }
  function brillo(g, x, y, r, col, al) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = al; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function texto(g, s, x, y, size, col, peso = 500, al = 'center', fam = FONT) {
    g.font = `${peso} ${size}px ${fam}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y);
  }
  function envolver(g, s, maxW) {
    const ps = s.split(' '), ls = []; let l = '';
    for (const p of ps) { const k = l ? l + ' ' + p : p; if (g.measureText(k).width > maxW && l) { ls.push(l); l = p; } else l = k; }
    if (l) ls.push(l); return ls;
  }
  // Efectos: onda expansiva, estallido de partículas, cámara que avanza, destellos entre escenas
  function anillo(g, x, y, p, R, col, w = 2) {
    if (p <= 0 || p >= 1) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - p) * .85; g.strokeStyle = col; g.lineWidth = w * (1 - p) + .5;
    g.beginPath(); g.arc(x, y, R * eo(p), 0, 7); g.stroke(); g.restore();
  }
  function estallido(g, x, y, t, t0, n, R, cols, semilla) {
    const p = seg(t, t0, t0 + 1.6); if (p <= 0 || p >= 1) return;
    const r = azar(semilla || 11); g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const ang = r() * Math.PI * 2, v = (.35 + r() * .65) * R, sz = 1 + r() * 2.8, col = cols[i % cols.length];
      const d = v * eo(p), xx = x + Math.cos(ang) * d, yy = y + Math.sin(ang) * d + p * p * R * .35;
      g.globalAlpha = (1 - p) * (.6 + r() * .4); g.fillStyle = col;
      g.beginPath(); g.arc(xx, yy, sz * (1 - p * .5), 0, 7); g.fill();
      g.globalAlpha *= .35; g.beginPath(); g.arc(xx, yy, sz * 3, 0, 7); g.fill();
    }
    g.restore();
  }
  function converger(g, W, H, cx, cy, t, a, b) {
    const p = seg(t, a, b); if (p <= 0 || p >= 1) return;
    const r = azar(21), R = Math.max(W, H) * .75; g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 90; i++) {
      const ang = r() * Math.PI * 2, rr0 = R * (.6 + r() * .5), dl = r() * .35, q = eio(clamp((p - dl) / (1 - dl)));
      if (q <= 0) continue;
      for (let j = 0; j < 4; j++) {
        const qq = Math.max(0, q - j * .04), rad = rr0 * (1 - qq), an = ang + qq * 2.2;
        g.globalAlpha = (1 - j / 4) * .7 * Math.min(1, q * 3); g.fillStyle = i % 3 ? C.gold2 : C.blue;
        g.beginPath(); g.arc(cx + Math.cos(an) * rad, cy + Math.sin(an) * rad, (2 - j * .4), 0, 7); g.fill();
      }
    }
    g.restore();
  }
  const ESCENAS = [[0, 9], [9, 13.5], [13.5, 18], [18, 21.5], [21.5, 25], [25, 27.6], [27.6, 35]];
  // Cada tramo de 30 s usa su escena; las escenas del quipu, el libro, los módulos, el cuadre y el logo
  // se dibujan con su reloj propio (to); la planilla (P) y el tablero (DB) son escenas nuevas.
  function mapa(t) {
    if (t < 9) return {id:'A', to:t * 7.4 / 9};
    if (t < 13.5) return {id:'B', to:7.4 + (t - 9) * 4.3 / 4.5};
    if (t < 18) return {id:'P', to:-1};
    if (t < 21.5) return {id:'C', to:11.3 + (t - 18) * 4 / 3.5};
    if (t < 25) return {id:'DB', to:-1};
    if (t < 27.6) return {id:'D', to:15.3 + (t - 25) * 2.75 / 2.6};
    return {id:'E', to:18.05 + (t - 27.6) * 1.95 / 2.4};
  }
  const nA = o => o < 7.4 ? o * 9 / 7.4 : 9 + (o - 7.4) * 4.5 / 4.3;
  const nC = o => 18 + (o - 11.3) * 3.5 / 4, nD = o => 25 + (o - 15.3) * 2.6 / 2.75;
  function camara(t) { for (const [a, b] of ESCENAS) if (t < b) return 1 + .05 * eio(seg(t, a, b)); return 1.05; }
  function destello(g, W, H, t) {
    let f = 0;
    [[9, .3], [13.5, .3], [18, .25], [21.5, .28], [25, .3], [27.6, .75]].forEach(([tc, k]) => { const d = t - tc; if (d > -.15 && d < .9) f = Math.max(f, k * (d < 0 ? (d + .15) / .15 : Math.exp(-d * 5))); });
    if (f < .01) return;
    const gr = g.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, Math.max(W, H) * .8);
    gr.addColorStop(0, 'rgba(255,244,214,1)'); gr.addColorStop(.4, 'rgba(244,213,141,.6)'); gr.addColorStop(1, 'rgba(124,156,255,0)');
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = f; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
  }
  function vineta(g, W, H) {
    const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .78);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  // Quipu en reposo detrás del botón de inicio
  function reposo(g, G, W, H, t) {
    fondo(g, W, H, t + 30);
    const u = Math.min(W, H) / 100, br = (t * .22) % 1;
    g.save(); g.globalAlpha = .32; g.strokeStyle = C.gold; g.lineWidth = Math.max(2, u * .45); g.lineCap = 'round';
    g.beginPath(); for (let i = 0; i <= 60; i++) { const v = i / 60, x = lerp(G.x0 - W * .04, G.x1 + W * .04, v), y = G.yTop + G.sag * Math.sin(Math.PI * v) - 4; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    for (const c of G.cuerdas) { const sw = Math.sin(t * 1.1 + c.fase) * 5; g.strokeStyle = c.col; g.globalAlpha = .16; g.lineWidth = Math.max(1.2, u * .24);
      g.beginPath(); g.moveTo(c.x, c.y); g.quadraticCurveTo(c.x + sw * .5, c.y + c.len * .5, c.x + sw, c.y + c.len); g.stroke(); }
    for (const k of G.nudos) { const c = G.cuerdas[k.c], sw = Math.sin(t * 1.1 + c.fase) * 5 * k.pos; g.globalAlpha = .28 + .15 * Math.sin(t * 2 + k.c);
      g.fillStyle = k.col; g.beginPath(); g.arc(c.x + sw, c.y + 10 + c.len * k.pos, Math.max(2.5, u * .7), 0, 7); g.fill(); }
    g.restore();
    brillo(g, lerp(G.x0 - W * .04, G.x1 + W * .04, br), G.yTop + G.sag * Math.sin(Math.PI * br) - 4, 50, 'rgba(244,213,141,.8)', .8);
    vineta(g, W, H);
  }
  function posNudo(G, k, t) {
    const c = G.cuerdas[k.c], sw = Math.sin(t * 1.3 + c.fase) * 3 * k.pos;
    return [c.x + sw, c.y + 10 + c.len * k.pos];
  }
  function celda(G, f) {
    const fila = FILAS[f], y = G.ty + G.rh * (f + 1.5);
    return [fila[2] ? G.colX[1] - 8 : G.colX[2] - 8, y];
  }

  function cuadro(g, G, W, H, T, nombre) {
    fondo(g, W, H, T);
    const M = mapa(T), t = M.to, u = Math.min(W, H) / 100, z = camara(T);
    g.save(); g.translate(W / 2, H * .45); g.scale(z, z); g.translate(-W / 2, -H * .45);

    // 1) cuerda principal y cuerdas colgantes (0 – 8.4 s)
    const enQ = M.id === 'A' || M.id === 'B', fQ = enQ ? 1 - seg(t, 7.3, 8.4) : 0;
    if (fQ > 0) {
      const p = eio(seg(t, .3, 2.4));
      g.globalAlpha = fQ; g.lineCap = 'round';
      g.strokeStyle = C.gold; g.lineWidth = Math.max(2.5, u * .55); g.shadowColor = C.gold; g.shadowBlur = 14;
      g.beginPath();
      for (let i = 0; i <= 60 * p; i++) { const v = i / 60, x = lerp(G.x0 - W * .04, G.x1 + W * .04, v), y = G.yTop + G.sag * Math.sin(Math.PI * v) - 4; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke(); g.shadowBlur = 0;
      if (p > 0 && p < 1) { const hx = lerp(G.x0 - W * .04, G.x1 + W * .04, p), hy = G.yTop + G.sag * Math.sin(Math.PI * p) - 4;
        g.save(); g.globalCompositeOperation = 'lighter'; brillo(g, hx, hy, 90, 'rgba(244,213,141,.9)', 1); brillo(g, hx, hy, 22, 'rgba(255,255,255,1)', 1);
        g.globalAlpha = .5; g.fillStyle = 'rgba(255,240,200,.9)'; g.fillRect(hx - W * .12, hy - .75, W * .24, 1.5); g.restore(); }
      for (const c of G.cuerdas) {
        const d = eo(seg(t, c.t, c.t + .9)); if (!d) continue;
        const sw = Math.sin(t * 1.3 + c.fase) * 3;
        g.strokeStyle = c.col; g.globalAlpha = fQ * .75; g.lineWidth = Math.max(1.4, u * .28);
        g.beginPath(); g.moveTo(c.x, c.y); g.quadraticCurveTo(c.x + sw * .5, c.y + c.len * d * .5, c.x + sw, c.y + c.len * d); g.stroke();
        g.globalAlpha = fQ; g.fillStyle = C.gold2; g.beginPath(); g.arc(c.x, c.y, Math.max(2.5, u * .55), 0, 7); g.fill();
        anillo(g, c.x, c.y, seg(t, c.t, c.t + .7), u * 4, C.gold2);
      }
      g.globalAlpha = 1;
    }
    // nudos: aparecen, luego vuelan a la tabla y se vuelven cifras
    for (const k of (enQ ? G.nudos : [])) {
      const a = eo(seg(t, k.t, k.t + .35)); if (!a) continue;
      const vu = eio(seg(t, 7.4 + k.c * .04 + k.nota * .06, 8.7 + k.c * .04));
      const [x0, y0] = posNudo(G, k, t), [x1, y1] = celda(G, k.fila);
      if (vu >= 1) { anillo(g, x1, y1, seg(t, 8.7 + k.c * .04, 9.3 + k.c * .04), u * 3.5, k.col === C.blue ? C.blue : C.gold2, 1.5); continue; }
      if (!vu) anillo(g, x0, y0, seg(t, k.t, k.t + .6), u * 5, k.col === C.blue ? C.blue : C.gold2);
      const x = lerp(x0, x1, vu), y = lerp(y0, y1, vu) - Math.sin(vu * Math.PI) * H * .06;
      const rad = Math.max(3, u * .85) * back(a) * (1 - vu * .6);
      if (vu > 0) { g.save(); g.globalCompositeOperation = 'lighter';
        for (let j = 1; j <= 12; j++) { const w = Math.max(0, vu - j * .022), xx = lerp(x0, x1, w), yy = lerp(y0, y1, w) - Math.sin(w * Math.PI) * H * .06;
          g.globalAlpha = (1 - j / 13) * .45; g.fillStyle = k.col; g.beginPath(); g.arc(xx, yy, rad * (1 - j / 14), 0, 7); g.fill(); }
        g.restore(); }
      for (let j = 0; j < (vu > .2 ? 1 : k.cuenta); j++) {
        const yy = y + j * rad * 2.3;
        brillo(g, x, yy, rad * 4, k.col === C.blue ? 'rgba(124,156,255,.7)' : 'rgba(224,178,92,.7)', .55 * a);
        g.fillStyle = k.col; g.beginPath(); g.arc(x, yy, rad, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x - rad * .3, yy - rad * .3, rad * .35, 0, 7); g.fill();
      }
    }

    // 2) libro diario (7.6 – 11.6 s)
    const fT = seg(t, 7.6, 8.5) * (1 - seg(t, 11.0, 11.7));
    if (fT > 0 && M.id === 'B') {
      g.globalAlpha = fT; const {tx, ty, tw, rh, colX} = G, fs = Math.max(11, Math.min(rh * .36, 17, tw / 27));
      const subir = (1 - eo(seg(t, 7.6, 8.6))) * 14;
      g.save(); g.translate(0, subir);
      rr(g, tx, ty, tw, rh * 6.2, 14); g.fillStyle = 'rgba(15,26,48,.72)'; g.fill(); g.strokeStyle = 'rgba(148,170,214,.22)'; g.lineWidth = 1; g.stroke();
      texto(g, 'Cuenta', colX[0], ty + rh * .55, fs * .85, C.muted, 500, 'left');
      texto(g, 'Debe', colX[1], ty + rh * .55, fs * .85, C.muted, 500, 'right');
      texto(g, 'Haber', colX[2], ty + rh * .55, fs * .85, C.muted, 500, 'right');
      g.fillStyle = C.line; g.fillRect(tx, ty + rh * 1.05, tw, 1);
      const cnt = eo(seg(t, 8.6, 10.6));
      FILAS.forEach((f, i) => {
        const y = ty + rh * (i + 1.6), ap = seg(t, 8.0 + i * .12, 8.6 + i * .12);
        g.globalAlpha = fT * ap;
        texto(g, f[0], colX[0], y, fs, C.gold, 500, 'left', MONO);
        texto(g, f[1], colX[0] + fs * 2.4, y, fs, C.ink, 500, 'left');
        texto(g, f[2] ? num(f[2] * cnt) : '', colX[1], y, fs, C.ink, 500, 'right', MONO);
        texto(g, f[3] ? num(f[3] * cnt) : '', colX[2], y, fs, C.ink, 500, 'right', MONO);
      });
      g.globalAlpha = fT;
      g.fillStyle = 'rgba(224,178,92,.5)'; g.fillRect(tx + 12, ty + rh * 5.15, (tw - 24) * eo(seg(t, 10.2, 10.8)), 1.5);
      const tot = seg(t, 10.3, 10.8);
      g.globalAlpha = fT * tot;
      texto(g, 'Total', colX[0], ty + rh * 5.65, fs, C.ink, 600, 'left');
      texto(g, num(TOTAL * cnt), colX[1], ty + rh * 5.65, fs, C.gold2, 600, 'right', MONO);
      texto(g, num(TOTAL * cnt), colX[2], ty + rh * 5.65, fs, C.gold2, 600, 'right', MONO);
      const sw = seg(t, 10.45, 11.05);
      if (sw > 0 && sw < 1) { g.save(); rr(g, tx, ty, tw, rh * 6.2, 14); g.clip(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = fT;
        const sx = tx + tw * (sw * 1.5 - .25), lg = g.createLinearGradient(sx - tw * .18, 0, sx + tw * .18, 0);
        lg.addColorStop(0, 'rgba(244,213,141,0)'); lg.addColorStop(.5, 'rgba(244,213,141,.22)'); lg.addColorStop(1, 'rgba(244,213,141,0)'); g.fillStyle = lg; g.fillRect(tx, ty, tw, rh * 6.2); g.restore(); }
      g.restore(); g.globalAlpha = 1;
    }

    // 3) módulos (11.4 – 15.6 s)
    const fM = seg(t, 11.3, 11.6) * (1 - seg(t, 15.0, 15.6));
    if (fM > 0 && M.id === 'C') {
      const port = G.port, cw = port ? Math.min(W * .84, 420) : Math.min(W * .27, 300), ch = port ? Math.min(H * .16, 150) : Math.min(H * .36, 250), gap = port ? H * .025 : W * .025;
      const totW = port ? cw : cw * 3 + gap * 2, totH = port ? ch * 3 + gap * 2 : ch;
      const bx = (W - totW) / 2, by = port ? H * .2 : (H - totH) / 2 - H * .04;
      MODS.forEach((m, i) => {
        const a = seg(t, m.t, m.t + .7); if (!a) return;
        const e = back(a), x = port ? bx : bx + i * (cw + gap), y = port ? by + i * (ch + gap) : by;
        const dx = port ? (1 - e) * W * .6 : 0, dy = port ? 0 : (1 - e) * H * .25;
        g.save(); g.globalAlpha = fM * clamp(a * 2); g.translate(x + dx + cw / 2, y + dy + ch / 2); g.rotate((1 - e) * (port ? .14 : -.1)); g.translate(-cw / 2, -ch / 2);
        const gr = g.createLinearGradient(0, 0, cw, ch); gr.addColorStop(0, 'rgba(36,60,118,.92)'); gr.addColorStop(1, 'rgba(14,24,46,.92)');
        g.shadowColor = 'rgba(124,156,255,.45)'; g.shadowBlur = 36; g.shadowOffsetY = 10;
        rr(g, 0, 0, cw, ch, 16); g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
        const bd = g.createLinearGradient(0, 0, cw, ch); bd.addColorStop(0, 'rgba(244,213,141,.7)'); bd.addColorStop(.5, 'rgba(124,156,255,.25)'); bd.addColorStop(1, 'rgba(124,156,255,.05)');
        g.strokeStyle = bd; g.lineWidth = 1.2; g.stroke();
        const fs = Math.max(14, Math.min(cw * (G.port ? .05 : .07), 20)), pad = Math.max(14, cw * .06);
        texto(g, m.tit, pad, pad + fs * .6, fs, C.ink, 600, 'left');
        texto(g, m.sub, pad, pad + fs * 1.85, fs * .72, C.muted, 400, 'left');
        const vx = port ? cw * .6 : pad, vy = port ? pad * 1.2 : ch * .45, vw = port ? cw * .4 - pad : cw - pad * 2, vh = port ? ch - pad * 2 : ch * .55 - pad;
        mini(g, m.tipo, vx, vy, vw, vh, seg(t, m.t + .3, m.t + 1.5));
        const ls = seg(t, m.t + .45, m.t + 1.25);
        if (ls > 0 && ls < 1) { g.save(); rr(g, 0, 0, cw, ch, 16); g.clip(); g.globalCompositeOperation = 'lighter';
          const sx = cw * (ls * 1.7 - .35), lg = g.createLinearGradient(sx - cw * .3, 0, sx + cw * .3, ch);
          lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.2)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(0, 0, cw, ch); g.restore(); }
        g.restore();
      });
    }

    // 4) cuadre final (15.4 – 18.4 s)
    const fB = seg(t, 15.3, 15.8) * (1 - seg(t, 17.9, 18.5));
    if (fB > 0 && M.id === 'D') {
      g.globalAlpha = fB;
      const cx = W / 2, cy = H * (G.port ? .4 : .42), fs = Math.max(26, Math.min(W * .06, 58)), sep = Math.min(W * .22, 230), c = eo(seg(t, 15.4, 16.3));
      texto(g, 'Debe', cx - sep, cy - fs * 1.15, fs * .36, C.muted, 500);
      texto(g, 'Haber', cx + sep, cy - fs * 1.15, fs * .36, C.muted, 500);
      texto(g, num(TOTAL * c), cx - sep, cy, G.port ? fs * .62 : fs * .8, C.ink, 600, 'center', FONT);
      texto(g, num(TOTAL * c), cx + sep, cy, G.port ? fs * .62 : fs * .8, C.ink, 600, 'center', FONT);
      texto(g, '=', cx, cy, fs * .8, C.gold, 400);
      const k = eo(seg(t, 16.2, 16.9));
      if (k > 0) {
        const r = fs * .9, yy = cy + fs * 1.55;
        brillo(g, cx, yy, r * 3, 'rgba(74,222,155,.45)', k);
        g.strokeStyle = C.ok; g.lineWidth = Math.max(3, fs * .09); g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.arc(cx, yy, r * .7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke();
        const q = seg(t, 16.5, 17.0);
        if (q > 0) { g.beginPath(); const p1 = [cx - r * .32, yy + r * .02], p2 = [cx - r * .08, yy + r * .26], p3 = [cx + r * .36, yy - r * .24];
          g.moveTo(...p1); if (q < .4) g.lineTo(lerp(p1[0], p2[0], q / .4), lerp(p1[1], p2[1], q / .4)); else { g.lineTo(...p2); const w = (q - .4) / .6; g.lineTo(lerp(p2[0], p3[0], w), lerp(p2[1], p3[1], w)); } g.stroke(); }
        g.globalAlpha = 1;
        anillo(g, cx, yy, seg(t, 16.95, 17.8), Math.max(W, H) * .45, C.ok, 3);
        anillo(g, cx, yy, seg(t, 17.05, 17.9), Math.max(W, H) * .3, C.gold2, 2);
        estallido(g, cx, yy, t, 16.95, 80, Math.min(W, H) * .42, [C.ok, C.gold2, C.blue, '#FFFFFF'], 5);
        g.globalAlpha = fB * seg(t, 16.7, 17.2);
        texto(g, 'Cuadra', cx, yy + r * 1.25, fs * .4, C.ok, 600);
      }
      g.globalAlpha = 1;
    }

    // 5) logo y bienvenida (18 – 20 s)
    if (M.id === 'P') escenaPlanilla(g, G, W, H, T - 13.5, u);
    if (M.id === 'DB') escenaTablero(g, G, W, H, T - 21.5, u);
    if (M.id === 'D' || M.id === 'E') converger(g, W, H, W / 2, H * .42, t, 17.2, 18.1);
    const fL = seg(t, 18.0, 18.5);
    if (fL > 0 && M.id === 'E') {
      const cx = W / 2, cy = H * .42, s = Math.min(W, H) * .2, a = eo(seg(t, 18.0, 18.9));
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(cx, cy); g.rotate(t * .18);
      const RR = Math.max(W, H) * .85;
      for (let i = 0; i < 18; i++) { g.rotate(Math.PI * 2 / 18); const lg = g.createLinearGradient(0, 0, RR, 0);
        lg.addColorStop(0, `rgba(244,213,141,${.2 * a})`); lg.addColorStop(1, 'rgba(244,213,141,0)'); g.fillStyle = lg;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(RR, -RR * (i % 2 ? .04 : .07)); g.lineTo(RR, RR * (i % 2 ? .04 : .07)); g.closePath(); g.fill(); }
      g.restore();
      anillo(g, cx, cy, seg(t, 18.05, 19.1), Math.max(W, H) * .6, C.gold2, 3);
      anillo(g, cx, cy, seg(t, 18.2, 19.3), Math.max(W, H) * .45, C.blue, 2);
      const lf = seg(t, 18.05, 19.5);
      if (lf > 0 && lf < 1) { g.save(); g.globalCompositeOperation = 'lighter'; const al = 1 - lf, lg = g.createLinearGradient(0, 0, W, 0);
        lg.addColorStop(0, 'rgba(124,156,255,0)'); lg.addColorStop(.5, `rgba(255,236,190,${.9 * al})`); lg.addColorStop(1, 'rgba(124,156,255,0)');
        g.fillStyle = lg; g.fillRect(0, cy - 1.5, W, 3); g.restore(); }
      brillo(g, cx, cy, s * 2.4, 'rgba(224,178,92,.35)', a);
      g.save(); g.translate(cx - s / 2, cy - s / 2);
      rr(g, 0, 0, s, s, s * .24); const gr = g.createLinearGradient(0, 0, s, s); gr.addColorStop(0, '#1B2F63'); gr.addColorStop(1, '#0A1430');
      g.globalAlpha = a; g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(244,213,141,.55)'; g.lineWidth = 1.5; g.stroke();
      // trazo del logo: cuerda y tres cuerdas con nudos (mismo dibujo del ícono de la app)
      const k = s / 24, d = eio(seg(t, 18.1, 19.0));
      g.strokeStyle = C.gold2; g.lineWidth = 1.9 * k; g.lineCap = 'round';
      g.beginPath(); g.moveTo(3 * k, 5 * k); g.lineTo(lerp(3, 21, d) * k, 5 * k); g.stroke();
      [[7, 14], [12, 18], [17, 12]].forEach(([x, y2], i) => { const e = eo(seg(t, 18.4 + i * .1, 19.1 + i * .1)); if (!e) return;
        g.beginPath(); g.moveTo(x * k, 5 * k); g.lineTo(x * k, lerp(5, y2, e) * k); g.stroke(); });
      g.fillStyle = C.gold2; [[7, 9], [12, 10], [12, 14], [17, 9]].forEach(([x, y], i) => { const e = back(seg(t, 18.8 + i * .08, 19.2 + i * .08)); if (e > 0) { g.beginPath(); g.arc(x * k, y * k, 1.5 * k * e, 0, 7); g.fill(); } });
      g.restore();
      const w = eo(seg(t, 18.5, 19.2));
      g.globalAlpha = w;
      texto(g, 'Kipu', cx, cy + s * .95 + (1 - w) * 12, Math.max(34, s * .42), C.ink, 700);
      texto(g, 'Contabilidad y planillas', cx, cy + s * 1.38 + (1 - w) * 12, Math.max(14, s * .13), C.muted, 500);
      const n = nombre(); const b = seg(t, 19.0, 19.5);
      if (b) { g.globalAlpha = b; texto(g, n ? 'Bienvenido, ' + n.split(' ')[0] : 'Bienvenido', cx, cy + s * 1.8, Math.max(15, s * .14), C.gold2, 500); }
      g.globalAlpha = 1;
    }

    g.restore();
    vineta(g, W, H); destello(g, W, H, T);
    // subtítulos
    for (const [a, b, s] of TEXTOS) {
      const v = seg(T, a, a + .45) * (1 - seg(T, b - .4, b)); if (!v) continue;
      const fs = Math.max(15, Math.min(W * .042, 24)); g.font = `500 ${fs}px ${FONT}`;
      const ls = envolver(g, s, Math.min(W * .86, 720)), y0 = H * (G.port ? .82 : .85) - (ls.length - 1) * fs * .7 + (1 - v) * 8;
      g.globalAlpha = v; ls.forEach((l, i) => texto(g, l, W / 2, y0 + i * fs * 1.4, fs, C.ink, 500)); g.globalAlpha = 1;
    }
    // barra de avance
    g.fillStyle = 'rgba(148,170,214,.14)'; g.fillRect(0, H - 3, W, 3);
    const pg = g.createLinearGradient(0, 0, W, 0); pg.addColorStop(0, C.gold); pg.addColorStop(1, C.blue);
    g.fillStyle = pg; g.fillRect(0, H - 3, W * clamp(T / DUR), 3);
  }

  // Escena nueva: el tareo de la obra se llena y sale la boleta con sello de pagado
  const OBREROS = [['Quispe Ramos', 'P'], ['Huamán Torres', 'F'], ['Mamani Cruz', 'E'], ['Flores Rojas', 'P'], ['Ccori Salas', 'E']];
  const COL_CAT = {P:'#E0B25C', F:'#4CC3DC', E:'#7C9CFF'};
  const celdaT = (r, c) => .3 + (r * 6 + c) * .06;
  function escenaPlanilla(g, G, W, H, p, u) {
    const port = G.port, a = eo(seg(p, 0, .5));
    const gw = port ? W * .92 : Math.min(W * .52, 640), gx = port ? (W - gw) / 2 : W * .06, gy = port ? H * .1 : H * .16;
    const rh = port ? Math.min(H * .043, 34) : Math.min(H * .07, 46), fs = Math.max(11, Math.min(rh * .36, 15, gw / 34));
    const gh = rh * 6.9, nameW = gw * (port ? .36 : .34), cw = (gw - nameW - 16) / 6;
    g.save(); g.globalAlpha = a; g.translate(0, (1 - a) * 24);
    g.shadowColor = 'rgba(124,156,255,.35)'; g.shadowBlur = 34; rr(g, gx, gy, gw, gh, 14); g.fillStyle = 'rgba(15,26,48,.86)'; g.fill(); g.shadowBlur = 0; g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(148,170,214,.22)'; g.lineWidth = 1; g.stroke();
    texto(g, 'Tareo · Semana 47', gx + 14, gy + rh * .6, fs * 1.05, C.ink, 600, 'left');
    texto(g, 'FTCCP 2026', gx + gw - 14, gy + rh * .6, fs * .85, C.gold2, 500, 'right');
    ['L', 'M', 'M', 'J', 'V', 'S'].forEach((d, c) => texto(g, d, gx + nameW + cw * (c + .5), gy + rh * 1.45, fs * .85, C.muted, 500));
    OBREROS.forEach(([nom, cat], r) => {
      const y = gy + rh * (2.4 + r), ap = eo(seg(p, .15 + r * .06, .5 + r * .06));
      g.globalAlpha = a * ap;
      g.fillStyle = COL_CAT[cat]; g.beginPath(); g.arc(gx + 22, y, rh * .22, 0, 7); g.fill();
      texto(g, nom, gx + 22 + rh * .4, y, fs, C.ink, 500, 'left');
      for (let c = 0; c < 6; c++) {
        const tc = celdaT(r, c), q = seg(p, tc, tc + .28), x = gx + nameW + cw * c + 3, w = cw - 6, h = rh * .7;
        g.globalAlpha = a * ap; rr(g, x, y - h / 2, w, h, 6); g.strokeStyle = 'rgba(148,170,214,.2)'; g.stroke();
        if (q > 0) {
          const falta = r === 2 && c === 2, e = back(q);
          g.save(); g.translate(x + w / 2, y); g.scale(e, e);
          rr(g, -w / 2, -h / 2, w, h, 6); g.fillStyle = falta ? 'rgba(255,140,130,.22)' : 'rgba(224,178,92,.2)'; g.fill();
          texto(g, falta ? 'F' : c === 5 ? '5.5' : '8.5', 0, 0, fs * .92, falta ? '#FF8C82' : C.gold2, 600, 'center', MONO);
          g.restore();
          anillo(g, x + w / 2, y, q * 1.6, rh * .9, falta ? '#FF8C82' : C.gold2, 1.5);
        }
      }
    });
    g.restore();
    // boleta
    const b = seg(p, 2.1, 2.9); if (b <= 0) return;
    const eb = back(b), bw = port ? W * .74 : Math.min(W * .3, 330), bh = port ? H * .27 : Math.min(H * .56, 330);
    const bx = port ? (W - bw) / 2 : gx + gw + W * .05, by = port ? H * .47 : gy + (gh - bh) / 2;
    g.save(); g.globalAlpha = clamp(b * 2);
    g.translate(bx + bw / 2 + (port ? 0 : (1 - eb) * W * .4), by + bh / 2 + (port ? (1 - eb) * H * .3 : 0)); g.rotate((1 - eb) * .35 - .03); g.translate(-bw / 2, -bh / 2);
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.shadowOffsetY = 12; rr(g, 0, 0, bw, bh, 12); g.fillStyle = '#F4F6FB'; g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = '#1F3F99'; g.fillRect(0, 0, bw, 4);
    const pad = bw * .08, f2 = Math.max(11, Math.min(bw * .055, 16));
    texto(g, 'Boleta de pago', pad, pad + f2 * .6, f2 * 1.1, '#0B1834', 700, 'left');
    texto(g, 'Semana 47 · Operario', pad, pad + f2 * 1.9, f2 * .8, '#5B677A', 500, 'left');
    ['Jornal y dominical', 'BUC', 'Movilidad', 'Aportes y retenciones'].forEach((l, i) => {
      const yy = pad + f2 * (3.4 + i * 1.45), q = eo(seg(p, 2.5 + i * .1, 2.9 + i * .1));
      g.globalAlpha = q; texto(g, l, pad, yy, f2 * .82, '#344256', 500, 'left');
      g.fillStyle = 'rgba(11,24,52,.16)'; g.fillRect(bw - pad - bw * .22 * q, yy - 3, bw * .22 * q, 6);
    });
    g.globalAlpha = 1; const yN = bh - pad - f2 * .4;
    g.fillStyle = 'rgba(11,24,52,.15)'; g.fillRect(pad, yN - f2 * 1.2, bw - pad * 2, 1);
    texto(g, 'Neto a pagar', pad, yN, f2 * .95, '#0B1834', 600, 'left');
    texto(g, 'S/ ' + num(732.10 * eo(seg(p, 2.8, 3.6))), bw - pad, yN, f2 * 1.1, '#0B1834', 700, 'right', MONO);
    // sello de pagado
    const st = seg(p, 3.7, 4.0);
    if (st > 0) {
      const sx = bw * .62, sy = bh * .46, sc = lerp(2.4, 1, eo(st));
      g.save(); g.translate(sx, sy); g.rotate(-.22); g.scale(sc, sc); g.globalAlpha = Math.min(1, st * 2.5) * .92;
      g.strokeStyle = '#067647'; g.lineWidth = 3; rr(g, -f2 * 3.4, -f2 * .95, f2 * 6.8, f2 * 1.9, 6); g.stroke();
      texto(g, 'PAGADO', 0, 1, f2 * 1.25, '#067647', 700);
      g.restore();
    }
    g.restore();
    if (st > 0) { const cx = bx + bw * .62, cy = by + bh * .46; estallido(g, cx, cy, p, 3.72, 55, Math.min(W, H) * .3, [C.ok, C.gold2, '#FFFFFF'], 9); anillo(g, cx, cy, seg(p, 3.72, 4.4), Math.min(W, H) * .35, C.ok, 3); }
  }

  // Escena nueva: tablero de reportes con barras que crecen, línea de tendencia e indicadores que cuentan
  const MESES = 'EFMAMJJASOND', VENTAS = [28, 31, 26, 35, 38, 33, 41, 44, 39, 47, 52, 58];
  function escenaTablero(g, G, W, H, p, u) {
    const port = G.port, a = eo(seg(p, 0, .45)), cx0 = port ? W * .04 : W * .1, cw = port ? W * .92 : W * .8, cy0 = port ? H * .12 : H * .12, ch = port ? H * .6 : H * .62;
    g.save(); g.globalAlpha = a; g.translate(W / 2, cy0 + ch / 2); g.scale(lerp(.94, 1, a), lerp(.94, 1, a)); g.translate(-W / 2, -(cy0 + ch / 2));
    g.shadowColor = 'rgba(124,156,255,.35)'; g.shadowBlur = 40; rr(g, cx0, cy0, cw, ch, 16); g.fillStyle = 'rgba(15,26,48,.86)'; g.fill(); g.shadowBlur = 0; g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(148,170,214,.22)'; g.lineWidth = 1; g.stroke();
    const gr0 = g.createLinearGradient(cx0, 0, cx0 + cw, 0); gr0.addColorStop(0, C.gold); gr0.addColorStop(1, C.blue); g.fillStyle = gr0; g.fillRect(cx0 + 14, cy0, cw - 28, 2);
    const fs = Math.max(11, Math.min(cw * .022, 15)), pad = Math.max(14, cw * .035), k = eo(seg(p, .4, 2.2));
    [['Ventas del año', 472000], ['IGV por pagar', 84960], ['Utilidad', 96400]].forEach(([l, v], i) => {
      const x = cx0 + pad + i * (cw - pad * 2) / 3;
      texto(g, l, x, cy0 + pad + fs * .5, fs * .85, C.muted, 500, 'left');
      texto(g, num(v * k), x, cy0 + pad + fs * 2, fs * (port ? 1.15 : 1.6), C.ink, 600, 'left', FONT);
    });
    const px = cx0 + pad, pw = cw - pad * 2, py = cy0 + pad + fs * 4.2, ph = ch - (py - cy0) - pad - fs * 1.6, max = 60;
    for (let i = 0; i <= 3; i++) { g.fillStyle = 'rgba(148,170,214,.12)'; g.fillRect(px, py + ph * i / 3, pw, 1); }
    const bwid = pw / 12, pts = [];
    VENTAS.forEach((v, i) => {
      const q = back(seg(p, .5 + i * .1, 1.1 + i * .1)), h = ph * v / max * Math.max(0, q), x = px + bwid * i + bwid * .18, w = bwid * .64;
      const gr = g.createLinearGradient(0, py + ph - h, 0, py + ph);
      if (i === 11) { gr.addColorStop(0, '#F4D58D'); gr.addColorStop(1, '#B07A22'); } else { gr.addColorStop(0, '#9DB4FF'); gr.addColorStop(1, '#3E63DD'); }
      if (h > 0) { g.fillStyle = gr; rr(g, x, py + ph - h, w, h, 4); g.fill(); }
      texto(g, MESES[i], x + w / 2, py + ph + fs * .9, fs * .8, C.muted, 500);
      pts.push([x + w / 2, py + ph - ph * v / max]);
    });
    if (seg(p, 1.9, 2.3) > 0) { g.globalAlpha = a * seg(p, 1.9, 2.3); texto(g, '58 mil', pts[11][0], pts[11][1] - fs * 1.1, fs * .9, C.gold2, 600); g.globalAlpha = a; }
    const L = eo(seg(p, 1.2, 2.6));
    if (L > 0) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = C.gold2; g.lineWidth = 2.5; g.shadowColor = C.gold; g.shadowBlur = 12; g.lineJoin = 'round';
      g.beginPath(); const nP = (pts.length - 1) * L;
      for (let i = 0; i <= Math.floor(nP); i++) i ? g.lineTo(...pts[i]) : g.moveTo(...pts[i]);
      const f = nP - Math.floor(nP), j = Math.floor(nP); if (j < pts.length - 1) g.lineTo(lerp(pts[j][0], pts[j + 1][0], f), lerp(pts[j][1], pts[j + 1][1], f));
      g.stroke(); g.shadowBlur = 0;
      for (let i = 0; i <= Math.floor(nP); i++) { g.fillStyle = '#FFF1C9'; g.beginPath(); g.arc(pts[i][0], pts[i][1], 3, 0, 7); g.fill(); }
      if (j < pts.length - 1) brillo(g, lerp(pts[j][0], pts[j + 1][0], f), lerp(pts[j][1], pts[j + 1][1], f), 26, 'rgba(255,240,200,.9)', 1);
      g.restore();
    }
    g.restore();
  }

  function mini(g, tipo, x, y, w, h, p) {
    g.save(); g.translate(x, y);
    if (tipo === 'libro') {
      for (let i = 0; i < 4; i++) { const a = seg(p, i * .15, i * .15 + .4), yy = h * (.15 + i * .24);
        g.fillStyle = 'rgba(148,170,214,.35)'; g.fillRect(0, yy, w * .3 * a, 4);
        g.fillStyle = i % 2 ? 'rgba(224,178,92,.8)' : 'rgba(124,156,255,.8)'; g.fillRect(w * (i % 2 ? .78 : .5), yy, w * .2 * a, 4); }
    } else if (tipo === 'barras') {
      const v = [.45, .7, .55, .9, .75, 1]; v.forEach((q, i) => { const a = eo(seg(p, i * .08, i * .08 + .5)), bw = w / v.length * .62, bh = h * q * a;
        const gr = g.createLinearGradient(0, h - bh, 0, h); gr.addColorStop(0, '#9DB4FF'); gr.addColorStop(1, '#3E63DD');
        g.fillStyle = gr; rr(g, i * w / v.length, h - bh, bw, bh, 3); g.fill(); });
    } else {
      const a = eo(seg(p, 0, .5)); g.globalAlpha *= a;
      rr(g, 0, 0, w, h, 8); g.fillStyle = 'rgba(232,237,246,.92)'; g.fill();
      g.fillStyle = 'rgba(6,12,25,.25)'; for (let i = 0; i < 3; i++) g.fillRect(w * .1, h * (.18 + i * .16), w * (.5 - i * .1), 3);
      const fs = Math.max(10, Math.min(h * .2, 15));
      texto(g, 'Neto', w * .1, h * .78, fs * .8, '#3B4A66', 500, 'left');
      texto(g, 'S/ ' + num(732.10 * eo(seg(p, .3, 1))), w * .9, h * .78, fs, '#0B1834', 700, 'right', MONO);
    }
    g.restore();
  }

  // ---------- sonido ----------
  let AC = null;
  function preparar() {   // se llama dentro del toque en "Ingresar": así el navegador permite el sonido
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state !== 'running') AC.resume();
      const b = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(0);
    } catch (e) { AC = null; }
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function ruido(ac, seg) { const b = ac.createBuffer(1, ac.sampleRate * seg, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function impulso(ac, seg) { const n = ac.sampleRate * seg, b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); } return b; }

  function partitura(ac, G) {
    const t0 = ac.currentTime + .08;
    const master = ac.createGain(), comp = ac.createDynamicsCompressor();
    master.gain.value = .9; comp.threshold.value = -14; comp.ratio.value = 3; master.connect(comp).connect(ac.destination);
    const rev = ac.createConvolver(), revG = ac.createGain(); rev.buffer = impulso(ac, 3); revG.gain.value = .32; rev.connect(revG).connect(master);
    const dl = ac.createDelay(1), fb = ac.createGain(), dlG = ac.createGain(); dl.delayTime.value = .33; fb.gain.value = .3; dlG.gain.value = .22;
    dl.connect(fb).connect(dl); dl.connect(dlG).connect(master);
    const NB = ruido(ac, 2);
    const env = (gn, t, a, peak, d) => { gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(peak, t + a); gn.gain.exponentialRampToValueAtTime(.0001, t + a + d); };

    // colchón armónico: Re menor → Si bemol → Sol menor → Fa → Do → La → Re mayor
    const acordes = [[0, 9.2, [50, 57, 62, 65]], [9, 13.7, [46, 53, 58, 62]], [13.5, 18.2, [43, 55, 58, 62]], [18, 21.7, [53, 57, 60, 65]], [21.5, 25.2, [48, 55, 60, 64]], [25, 27.8, [45, 57, 61, 64]], [27.6, 35.6, [50, 57, 62, 66, 69]]];
    acordes.forEach(([a, b, notas], ci) => {
      const fin = ci === acordes.length - 1, ta = t0 + a, tb = t0 + b, lp = ac.createBiquadFilter(), g = ac.createGain();
      lp.type = 'lowpass'; lp.Q.value = .7; lp.frequency.setValueAtTime(500, ta); lp.frequency.linearRampToValueAtTime(fin ? 2600 : 1600, tb);
      g.gain.setValueAtTime(0, ta); g.gain.linearRampToValueAtTime(fin ? .9 : .75, ta + 1.2); g.gain.setValueAtTime(fin ? .9 : .75, tb - 1); g.gain.linearRampToValueAtTime(0, tb);
      lp.connect(g); g.connect(master); g.connect(rev);
      notas.forEach(m => [-7, 7].forEach(cent => { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = cent; og.gain.value = .028; o.connect(og).connect(lp); o.start(ta); o.stop(tb + .1); }));
      const sub = ac.createOscillator(), sg = ac.createGain(); sub.type = 'sine'; sub.frequency.value = hz(notas[0] - 12);
      sg.gain.setValueAtTime(0, ta); sg.gain.linearRampToValueAtTime(.16, ta + 1); sg.gain.setValueAtTime(.16, tb - 1); sg.gain.linearRampToValueAtTime(0, tb);
      sub.connect(sg).connect(master); sub.start(ta); sub.stop(tb + .1);
    });
    const nota = (t, m, peak, dur = .9) => { const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = hz(m); o2.type = 'sine'; o2.frequency.value = hz(m + 12);
      env(g, t, .004, peak, dur); o.connect(g); o2.connect(g); g.connect(master); g.connect(dl); g.connect(rev); o.start(t); o2.start(t); o.stop(t + dur + .1); o2.stop(t + dur + .1); };
    const tic = (t, peak) => { const sN = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain(); sN.buffer = NB; hp.type = 'highpass'; hp.frequency.value = 4200;
      env(g, t, .001, peak, .03); sN.connect(hp).connect(g).connect(master); sN.start(t, Math.random(), .05); };
    const PENTA = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84];
    // 1) la cuerda principal se dibuja
    { const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = NB; n.loop = true; bp.type = 'bandpass'; bp.Q.value = 6;
      bp.frequency.setValueAtTime(800, t0 + .4); bp.frequency.exponentialRampToValueAtTime(5000, t0 + 3); g.gain.setValueAtTime(0, t0 + .4); g.gain.linearRampToValueAtTime(.06, t0 + 1.5); g.gain.linearRampToValueAtTime(0, t0 + 3.2);
      n.connect(bp).connect(g); g.connect(master); g.connect(rev); n.start(t0 + .4); n.stop(t0 + 3.3); }
    // 2) nudos: pulsos en pentatónica de Re
    G.nudos.forEach(k => nota(t0 + nA(k.t), PENTA[(k.c + k.nota * 2) % PENTA.length], .07));
    // 3) los nudos vuelan y las cifras cuentan
    whoosh(ac, NB, master, rev, t0 + 9, 1.6, 200, 2400, .12);
    for (let t = 10.26; t < 12.35; t += .065) tic(t0 + t, .05 * (1 - (t - 10.26) / 2.5));
    campana(ac, master, rev, t0 + 12.1, [74, 81], .08);
    // 4) planilla: cada celda del tareo suena, la boleta entra y cae el sello
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { const t = t0 + 13.5 + celdaT(r, c); tic(t, .03); if (c === 0 || c === 5) nota(t, PENTA[(r + c) % PENTA.length] + 12, .035, .4); }
    whoosh(ac, NB, master, rev, t0 + 13.5 + 2.0, .8, 300, 3500, .15);
    golpe(ac, master, t0 + 13.5 + 2.6, 110, .2);
    for (let t = 16.3; t < 17.1; t += .07) tic(t0 + t, .035);
    golpe(ac, master, t0 + 13.5 + 3.72, 140, .55); campana(ac, master, rev, t0 + 13.5 + 3.75, [86, 90, 93], .08);
    // 5) módulos que entran
    MODS.forEach(m => { whoosh(ac, NB, master, rev, t0 + nC(m.t) - .25, .8, 300, 3200, .16); golpe(ac, master, t0 + nC(m.t) + .3, 90, .18); });
    // 6) tablero: cada barra sube una nota; indicadores que cuentan
    VENTAS.forEach((v, i) => nota(t0 + 21.5 + .5 + i * .1, PENTA[Math.min(i, PENTA.length - 1)], .045, .5));
    for (let t = 21.9; t < 23.7; t += .07) tic(t0 + t, .03);
    campana(ac, master, rev, t0 + 21.5 + 2.6, [81, 86], .07);
    // 7) cuadre
    golpe(ac, master, t0 + nD(16.2), 110, .5); campana(ac, master, rev, t0 + nD(16.55), [74, 78, 81, 86], .1);
    // pulso rítmico (con pausa dramática antes del cuadre) y platillos desde la planilla
    for (let b = 9; b < 27.4; b += .5) { if (b >= 25 && b < 25.9) continue; bombo(ac, master, t0 + b, b < 13.5 ? .3 : .42); }
    for (let b = 13.75; b < 27.4; b += .5) { if (b >= 25 && b < 25.9) continue; platillo(ac, NB, master, t0 + b, .05); platillo(ac, NB, master, t0 + b + .25, .025); }
    // subidas antes de cada cambio de escena e impactos
    [[7.4, 1.6, 9000, .14], [12.3, 1.2, 6000, .1], [16.9, 1.1, 6000, .1], [20.4, 1.1, 6000, .1], [23.8, 1.2, 7000, .12], [26.05, 1.55, 10000, .16]].forEach(([a, d, f, k]) => whoosh(ac, NB, master, rev, t0 + a, d, 110, f, k));
    [9, 13.5, 18, 21.5, 25].forEach(x => golpe(ac, master, t0 + x, 95, .35));
    // 8) final: impacto, caída grave, platillo largo y arpegio
    golpe(ac, master, t0 + 27.6, 70, .8);
    { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(58, t0 + 27.6); o.frequency.exponentialRampToValueAtTime(26, t0 + 29.4);
      g.gain.setValueAtTime(0, t0 + 27.6); g.gain.linearRampToValueAtTime(.45, t0 + 27.63); g.gain.exponentialRampToValueAtTime(.0001, t0 + 29.8); o.connect(g).connect(master); o.start(t0 + 27.6); o.stop(t0 + 30); }
    { const sN = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain(); sN.buffer = NB; sN.loop = true; hp.type = 'highpass'; hp.frequency.value = 2800;
      g.gain.setValueAtTime(0, t0 + 27.6); g.gain.linearRampToValueAtTime(.13, t0 + 27.62); g.gain.exponentialRampToValueAtTime(.0001, t0 + 29.8); sN.connect(hp).connect(g); g.connect(master); g.connect(rev); sN.start(t0 + 27.6); sN.stop(t0 + 30); }
    [62, 66, 69, 74, 78, 81].forEach((m, i) => campana(ac, master, rev, t0 + 27.8 + i * .09, [m], .07));
    [[30.6, [74, 81]], [32.6, [78, 86]]].forEach(([x, ns]) => campana(ac, master, rev, t0 + x, ns, .045));   // destellos suaves mientras el logo permanece
    master.gain.setValueAtTime(.9, t0 + 33.6); master.gain.linearRampToValueAtTime(0, t0 + 35.2);
    return {apagar(rapido) { const n = ac.currentTime; master.gain.cancelScheduledValues(n); master.gain.setValueAtTime(master.gain.value, n); master.gain.linearRampToValueAtTime(0, n + (rapido ? .25 : .6)); },
      silencio(on) { const n = ac.currentTime; comp.disconnect(); if (!on) comp.connect(ac.destination); }};
  }
  function whoosh(ac, NB, out, rev, t, d, f0, f1, peak) {
    const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = NB; s.loop = true; bp.type = 'bandpass'; bp.Q.value = .9;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + d * .75);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + d * .6); g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(bp).connect(g); g.connect(out); g.connect(rev); s.start(t); s.stop(t + d + .05);
  }
  function bombo(ac, out, t, peak) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .16);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .38); o.connect(g).connect(out); o.start(t); o.stop(t + .4);
  }
  function platillo(ac, NB, out, t, peak) {
    const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = NB; hp.type = 'highpass'; hp.frequency.value = 7500;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .07); s.connect(hp).connect(g).connect(out); s.start(t, Math.random(), .08);
  }
  function campanilla() {   // sonido corto al tocar el botón de inicio
    try { const g = AC.createGain(); g.gain.value = .5; g.connect(AC.destination); const t = AC.currentTime + .02;
      [74, 78, 81, 86].forEach((m, i) => campana(AC, g, g, t + i * .06, [m], .05)); } catch (e) {}
  }
  function golpe(ac, out, t, f, peak) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.8, t); o.frequency.exponentialRampToValueAtTime(f * .45, t + .45);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1);
    o.connect(g).connect(out); o.start(t); o.stop(t + 1.2);
  }
  function campana(ac, out, rev, t, notas, peak) {
    notas.forEach(m => [1, 2.76, 5.4].forEach((r, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = hz(m) * r;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak / (i * 2 + 1), t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 2.4 / (i + 1));
      o.connect(g); g.connect(out); g.connect(rev); o.start(t); o.stop(t + 2.5); }));
  }

  // ---------- reproductor ----------
  let DPR = 1, activo = null;
  const CSS = `#intro{position:fixed;inset:0;z-index:9999;background:#060C19;opacity:1;transition:opacity .6s ease}
#intro.fuera{opacity:0}#intro canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#intro .i-ctl{position:absolute;top:max(14px,env(safe-area-inset-top,0px));right:max(14px,env(safe-area-inset-right,0px));display:flex;gap:8px;z-index:4}
#intro .i-btn{height:36px;min-width:36px;padding:0 14px;border-radius:999px;border:0;background:rgba(15,26,48,.6);color:#E8EDF6;font:500 14px ${FONT};
  box-shadow:0 0 0 1px rgba(148,170,214,.25);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);cursor:pointer;display:inline-flex;align-items:center;gap:6px}
#intro .i-btn:hover{background:rgba(32,52,100,.75)}#intro .i-btn:active{transform:scale(.97)}
#intro .i-btn:focus-visible{outline:2px solid #7C9CFF;outline-offset:2px}#intro .i-btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#intro .i-tap{position:absolute;inset:0;display:grid;place-items:center;z-index:3;background:radial-gradient(520px 380px at 50% 46%,rgba(30,70,160,.32),transparent 70%)}
#intro .i-tap button{display:flex;flex-direction:column;align-items:center;gap:20px;background:none;border:0;color:#E8EDF6;font:600 21px ${FONT};cursor:pointer;-webkit-tap-highlight-color:transparent;padding:30px}
#intro .i-tap button:focus-visible{outline:none}#intro .i-tap button:focus-visible .n{outline:2px solid #7C9CFF;outline-offset:16px}
#intro .i-tap .k{position:relative;width:124px;height:124px;display:grid;place-items:center;transition:transform .4s cubic-bezier(.23,1,.32,1)}
#intro .i-tap button:hover .k{transform:scale(1.07)}#intro .i-tap button:active .k{transform:scale(.93);transition-duration:.1s}
#intro .i-tap .n{position:relative;z-index:2;width:100%;height:100%;border-radius:50%;display:grid;place-items:center;
  background:radial-gradient(circle at 34% 26%,#2E4C93 0%,#16295A 48%,#0A1430 100%);
  box-shadow:inset 0 0 0 2.5px rgba(244,213,141,.85),inset 0 2px 0 3px rgba(255,255,255,.12),inset 0 -10px 20px rgba(0,0,0,.45),0 14px 44px rgba(224,178,92,.45),0 0 100px rgba(124,156,255,.35);animation:iRespira 2.6s ease-in-out infinite}
#intro .i-tap .n svg.aba{width:82%;height:82%;overflow:visible;filter:drop-shadow(0 4px 8px rgba(0,0,0,.45))}
#intro .i-tap .aba .m{animation:iCuenta 3.8s cubic-bezier(.45,0,.2,1) infinite}
@keyframes iCuenta{0%,12%{transform:translateX(0)}28%,72%{transform:translateX(-30px)}88%,100%{transform:translateX(0)}}
#intro .i-tap .k::before{content:"";position:absolute;inset:-13px;border-radius:50%;background:conic-gradient(from 0deg,transparent 0deg,#F4D58D 80deg,#7C9CFF 170deg,transparent 230deg);
  -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2.5px));mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2.5px));animation:iGira 2.2s linear infinite}
#intro .i-tap .k::after{content:"";position:absolute;inset:-30px;border-radius:50%;border:1px dashed rgba(244,213,141,.4);animation:iGira 16s linear infinite reverse}
#intro .i-tap .r{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(244,213,141,.75);animation:iOnda 2.7s cubic-bezier(.2,.6,.3,1) infinite;z-index:1}
#intro .i-tap .r:nth-child(2){animation-delay:.9s;border-color:rgba(124,156,255,.65)}#intro .i-tap .r:nth-child(3){animation-delay:1.8s}
#intro .i-tap .o{position:absolute;left:50%;top:50%;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:#F4D58D;box-shadow:0 0 14px 2px #F4D58D;animation:iOrbita 3.4s linear infinite;z-index:3}
#intro .i-tap .o2{width:7px;height:7px;margin:-3.5px 0 0 -3.5px;background:#9DB4FF;box-shadow:0 0 14px 2px #7C9CFF;animation-duration:5s;animation-direction:reverse}
#intro .i-tap .o3{width:6px;height:6px;margin:-3px 0 0 -3px;animation-duration:7s;animation-delay:-2.5s}
#intro .i-tap .tt{background:linear-gradient(90deg,#E8EDF6 20%,#F4D58D 42%,#FFFFFF 50%,#F4D58D 58%,#E8EDF6 80%);background-size:260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:iBrilla 3.2s linear infinite;letter-spacing:-.01em}
#intro .i-tap small{display:flex;align-items:center;gap:9px;font:400 14px ${FONT};color:#A9B8D6}
#intro .i-tap .eq{display:inline-flex;align-items:flex-end;gap:2px;height:14px}
#intro .i-tap .eq i{width:3px;height:100%;background:#E0B25C;border-radius:1px;animation:iEq .9s ease-in-out infinite;transform-origin:bottom}
#intro .i-tap .eq i:nth-child(2){animation-delay:-.3s}#intro .i-tap .eq i:nth-child(3){animation-delay:-.6s}#intro .i-tap .eq i:nth-child(4){animation-delay:-.15s}
#intro .i-tap.go{opacity:0;transition:opacity .45s .2s}
#intro .i-tap.go .n{animation:iGo .6s cubic-bezier(.2,.8,.2,1) forwards}
#intro .i-tap.go .r{animation:iOnda .7s ease-out forwards}
#intro .i-tap.go .tt,#intro .i-tap.go small{opacity:0;transition:opacity .25s}
@keyframes iGira{to{transform:rotate(360deg)}}
@keyframes iOnda{0%{transform:scale(1);opacity:.9}100%{transform:scale(2.4);opacity:0}}
@keyframes iOrbita{from{transform:rotate(0deg) translateX(80px)}to{transform:rotate(360deg) translateX(80px)}}
@keyframes iRespira{50%{transform:scale(1.04);box-shadow:inset 0 0 0 2.5px rgba(244,213,141,1),inset 0 2px 0 3px rgba(255,255,255,.12),inset 0 -10px 20px rgba(0,0,0,.45),0 18px 60px rgba(224,178,92,.7),0 0 140px rgba(124,156,255,.5)}}
@keyframes iBrilla{from{background-position:100% 0}to{background-position:-160% 0}}
@keyframes iEq{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}
@keyframes iGo{35%{transform:scale(1.2);filter:brightness(1.35)}100%{transform:scale(2.6);opacity:0;filter:brightness(2)}}
#intro .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media (prefers-reduced-motion:reduce){#intro .i-tap *,#intro .i-tap .k::before,#intro .i-tap .k::after{animation:none!important}}`;
  const ICO_ON = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
  const ICO_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

  function reproducir(nombre) {
    if (activo) return activo.promesa;
    const getNombre = typeof nombre === 'function' ? nombre : () => nombre || '';
    if (!document.getElementById('introCss')) { const s = document.createElement('style'); s.id = 'introCss'; s.textContent = CSS; document.head.appendChild(s); }
    const el = document.createElement('div'); el.id = 'intro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Presentación de Kipu');
    el.innerHTML = `<canvas aria-hidden="true"></canvas><p class="sr" aria-live="polite"></p>
      <div class="i-ctl"><button type="button" class="i-btn" data-i="son" aria-label="Silenciar" aria-pressed="false">${ICO_ON}</button><button type="button" class="i-btn" data-i="saltar">Saltar</button></div>`;
    document.body.appendChild(el);
    const cv = el.querySelector('canvas'), g = cv.getContext('2d'), sr = el.querySelector('.sr');
    let W = 0, H = 0, G = null, inicio = 0, raf = 0, idle = 0, audio = null, mudo = false, ultTxt = -1, terminado = false, resolver;
    const promesa = new Promise(r => resolver = r);
    const medir = () => { DPR = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; G = armar(W, H); g.setTransform(DPR, 0, 0, DPR, 0, 0); };
    medir(); addEventListener('resize', medir);
    function bucle(ahora) {
      const t = inicio ? (ahora - inicio) / 1000 : 0;
      g.setTransform(DPR, 0, 0, DPR, 0, 0); cuadro(g, G, W, H, Math.min(t, DUR), getNombre);
      const i = TEXTOS.findIndex(([a, b]) => t >= a && t < b); if (i !== ultTxt) { ultTxt = i; if (i >= 0) sr.textContent = TEXTOS[i][2]; }
      if (t >= DUR - .5) return cerrar(false);
      raf = requestAnimationFrame(bucle);
    }
    function arrancar() {
      cancelAnimationFrame(idle);
      try { if (AC && AC.state === 'running') audio = partitura(AC, G); } catch (e) { audio = null; }
      inicio = performance.now() + 80; raf = requestAnimationFrame(bucle);
      el.querySelector('[data-i="saltar"]').focus({preventScroll:true});
    }
    function cerrar(rapido) {
      if (terminado) return; terminado = true; cancelAnimationFrame(raf); cancelAnimationFrame(idle);
      if (audio) audio.apagar(rapido);
      el.classList.add('fuera'); removeEventListener('resize', medir); removeEventListener('keydown', tecla, true);
      setTimeout(() => { el.remove(); activo = null; resolver(); }, 620);
    }
    function tecla(e) { if (e.key === 'Escape') { e.preventDefault(); cerrar(true); } if (e.key === 'Tab') { e.preventDefault(); const bs = [...el.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement); bs[(i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length].focus(); } }
    addEventListener('keydown', tecla, true);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      if (b.dataset.i === 'saltar') cerrar(true);
      if (b.dataset.i === 'son') { mudo = !mudo; b.innerHTML = mudo ? ICO_OFF : ICO_ON; b.setAttribute('aria-pressed', String(mudo)); b.setAttribute('aria-label', mudo ? 'Activar sonido' : 'Silenciar'); if (audio) audio.silencio(mudo); }
      if (b.dataset.i === 'tocar') { preparar(); campanilla(); const tp = el.querySelector('.i-tap'); tp.classList.add('go'); b.disabled = true; setTimeout(() => { tp.remove(); if (!terminado) arrancar(); }, 600); }
    });
    activo = {promesa, cerrar};
    // Si el navegador no dejó iniciar el sonido con el toque de "Ingresar", se pide un toque más
    const listo = () => AC && AC.state === 'running';
    Promise.race([AC ? AC.resume().catch(() => {}) : Promise.resolve(), new Promise(r => setTimeout(r, 350))]).then(() => {
      if (terminado) return;
      if (listo()) return arrancar();
      const ti = performance.now(), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const ciclo = now => { g.setTransform(DPR, 0, 0, DPR, 0, 0); reposo(g, G, W, H, quieto ? 0 : (now - ti) / 1000); if (!quieto) idle = requestAnimationFrame(ciclo); };
      idle = requestAnimationFrame(ciclo);
      const tap = document.createElement('div'); tap.className = 'i-tap';
      tap.innerHTML = `<button type="button" data-i="tocar" aria-label="Comenzar la presentación de Kipu con sonido"><span class="k" aria-hidden="true"><span class="r"></span><span class="r"></span><span class="r"></span><span class="o"></span><span class="o o2"></span><span class="o o3"></span><span class="n"><svg class="aba" viewBox="0 0 120 120"><defs><linearGradient id="oroA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF1C9"/><stop offset=".5" stop-color="#E0B25C"/><stop offset="1" stop-color="#A8741F"/></linearGradient><linearGradient id="azulA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9D6FF"/><stop offset=".5" stop-color="#7C9CFF"/><stop offset="1" stop-color="#3E63DD"/></linearGradient></defs><rect x="13" y="26" width="94" height="68" rx="7" fill="rgba(6,12,25,.35)" stroke="url(#oroA)" stroke-width="5"/><line x1="16" y1="40" x2="104" y2="40" stroke="#E0B25C" stroke-width="1.4" opacity=".7"/><line x1="16" y1="54" x2="104" y2="54" stroke="#E0B25C" stroke-width="1.4" opacity=".7"/><line x1="16" y1="68" x2="104" y2="68" stroke="#E0B25C" stroke-width="1.4" opacity=".7"/><line x1="16" y1="82" x2="104" y2="82" stroke="#E0B25C" stroke-width="1.4" opacity=".7"/><path d="M22 94v8M98 94v8" stroke="url(#oroA)" stroke-width="5" stroke-linecap="round"/><g class="m" style="animation-delay:0.00s"><ellipse cx="52.0" cy="40" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="50.4" cy="38.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g class="m" style="animation-delay:0.09s"><ellipse cx="63.0" cy="40" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="61.4" cy="38.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g class="m" style="animation-delay:0.18s"><ellipse cx="74.0" cy="40" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="72.4" cy="38.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="85.0" cy="40" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="83.4" cy="38.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="96.0" cy="40" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="94.4" cy="38.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g class="m" style="animation-delay:0.28s"><ellipse cx="52.0" cy="54" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="50.4" cy="52.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g class="m" style="animation-delay:0.37s"><ellipse cx="63.0" cy="54" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="61.4" cy="52.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="74.0" cy="54" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="72.4" cy="52.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="85.0" cy="54" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="83.4" cy="52.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="96.0" cy="54" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="94.4" cy="52.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g class="m" style="animation-delay:0.56s"><ellipse cx="52.0" cy="68" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="50.4" cy="66.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g class="m" style="animation-delay:0.65s"><ellipse cx="63.0" cy="68" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="61.4" cy="66.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g class="m" style="animation-delay:0.74s"><ellipse cx="74.0" cy="68" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="72.4" cy="66.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g class="m" style="animation-delay:0.83s"><ellipse cx="85.0" cy="68" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="83.4" cy="66.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="96.0" cy="68" rx="5.6" ry="5" fill="url(#oroA)"/><ellipse cx="94.4" cy="66.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g class="m" style="animation-delay:0.84s"><ellipse cx="52.0" cy="82" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="50.4" cy="80.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="63.0" cy="82" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="61.4" cy="80.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="74.0" cy="82" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="72.4" cy="80.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="85.0" cy="82" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="83.4" cy="80.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g><g><ellipse cx="96.0" cy="82" rx="5.6" ry="5" fill="url(#azulA)"/><ellipse cx="94.4" cy="80.2" rx="2" ry="1.2" fill="#fff" opacity=".55"/></g></svg></span></span><span class="tt">Toca para comenzar</span><small><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>Presentación con sonido · 35 s</small></button>`;
      el.appendChild(tap); tap.querySelector('button').focus({preventScroll:true});
    });
    return promesa;
  }
  window.kipuIntro = {preparar, reproducir, saltar() { if (activo) activo.cerrar(true); }, activa: () => !!activo};
})();
