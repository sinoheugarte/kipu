// Kipu · Reportes de planilla de construcción civil: planilla de cálculo semanal, consolidado mensual y montos a abonar.
// Un mismo documento (indicadores, cuadros, gráficos y detalle) se dibuja en Excel (con gráficos y tablas dinámicas nativas),
// PowerPoint (gráficos nativos), PDF y HTML. Este archivo se carga solo cuando se pide un reporte.
(() => {
'use strict';
const LIB = {
  xls: 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js',
  zip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  pdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  tab: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
  ppt: 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'
};
const CARGA = {};
const script = url => CARGA[url] || (CARGA[url] = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = url;
  s.onload = ok; s.onerror = () => { delete CARGA[url]; ko(new Error('lib')); }; document.head.appendChild(s); }));

// ---------- Paleta y formatos ----------
const C = {navy:'1F3F99', ink:'16213E', gold:'C9A227', slate:'5B6675', line:'DCE2EA', soft:'F3F6FC', white:'FFFFFF'};
const PAL = ['1F3F99', 'C9A227', '2A9D8F', 'E76F51', '5B8DEF', '8E5BAF', '64748B', '3B9C5A', 'D9822B', '9AA5B1'];
const GRUPO = {   // color de cada bloque de columnas (encabezado / celda de datos)
  'Trabajador':['3A4A63', 'FFFFFF'], 'Tareo (horas)':['C46A1B', 'FDF1E6'], 'Asistencia':['8A6D0B', 'FBF6E3'], 'Remuneraciones':['1F3F99', 'EEF2FB'],
  'Descuentos y retenciones':['A23B3B', 'FBEEEE'], 'Neto':['2E7D4F', 'E7F4EC'], 'Aportes del empleador':['6B4E9B', 'F2EEF8'], 'Costo':['3A4A63', 'F1F3F6'], 'Pago':['3A4A63', 'FFFFFF']
};
const hex2rgb = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const XF = {mon:'#,##0.00;-#,##0.00;"-"', mon0:'#,##0.00', int:'#,##0', h:'0.0;-0.0;"-"', n:'General', pct:'0.0%', fecha:'dd/mm/yyyy', txt:'@'};
const nfInt = new Intl.NumberFormat('es-PE', {maximumFractionDigits:0});
const nfN = new Intl.NumberFormat('es-PE', {maximumFractionDigits:2}), nfH = new Intl.NumberFormat('es-PE', {minimumFractionDigits:1, maximumFractionDigits:1});
function fv(v, f, guion) {
  if (f === 'txt') return v == null ? '' : String(v);
  if (f === 'fecha') return v ? fdate(v) : '';
  const n = +v || 0;
  if (guion && !n && f !== 'int' && f !== 'pct') return '-';
  if (f === 'mon' || f === 'mon0') return nf2(n);
  if (f === 'int') return nfInt.format(Math.round(n));
  if (f === 'pct') return (n * 100).toFixed(1) + '%';
  if (f === 'h') return nfH.format(n);
  return nfN.format(n);
}
const soles = n => 'S/ ' + nf2(n);
const solesK = n => 'S/ ' + nfInt.format(Math.round(n));
const X = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fechaHoy = () => { const d = new Date(); return fdate(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const fPunto = f => f ? f.slice(8, 10) + '.' + f.slice(5, 7) + '.' + f.slice(0, 4) : '';
const fGuion = f => f ? f.slice(8, 10) + '-' + f.slice(5, 7) + '-' + f.slice(0, 4) : '';

// ---------- Datos: filas por trabajador y cuadros resumen ----------
const ORDEN_CAT = ['OPERARIO', 'OFICIAL', 'PEON'];
const regTxt = o => !o.reg || o.reg === 'ONP' ? 'ONP' : (REGS[o.reg] || o.reg);
const bancoTxt = o => (o.banco || '').trim() || 'Sin banco registrado';
function sumaTodo(list) { const T = {}; list.forEach(R => { for (const k in R) if (typeof R[k] === 'number' && isFinite(R[k])) T[k] = (T[k] || 0) + R[k]; }); for (const k in T) T[k] = r2(T[k]); return T; }
function completar(x) {
  const R = x.R;
  x.afpT = R.afp ?? r2((+R.afpAp || 0) + (+R.afpPr || 0) + (+R.afpCo || 0));
  x.aportes = r2((+R.essalud || 0) + (+R.sctr || 0));
  x.costo = r2((+R.bruto || 0) + x.aportes);
  x.dt = R.dt ?? Math.max(0, (+R.dias || 0) - (+R.med || 0) - (+R.fer || 0) - (+R.rei || 0));
  return x;
}
function filasSemana(w) {
  const cfg = cfgP();
  return semRows(w).map((r, i) => completar({n:i + 1, id:r.id, o:r.o, R:r.R, h:horasFila(r.f || {}, cfg), sem:1, hijos:+r.R.hijos || +r.o.hijos || 0}));
}
function filasMes(Cn) {
  const cfg = cfgP(), g = {}, orden = [];
  Cn.det.forEach(({w, r}) => { let a = g[r.id]; if (!a) { a = g[r.id] = {id:r.id, o:r.o, list:[], h:[0, 0, 0, 0, 0, 0, 0], sem:0}; orden.push(r.id); }
    a.o = r.o; a.list.push(r.R); a.sem++; horasFila(r.f || {}, cfg).forEach((v, i) => a.h[i] = r2(a.h[i] + v)); a.ult = r.R; });
  return orden.map(id => g[id]).sort((p, q) => (p.o.nombres || '').localeCompare(q.o.nombres || ''))
    .map((a, i) => { const R = sumaTodo(a.list); R.jbDia = a.ult.jbDia; return completar({n:i + 1, id:a.id, o:a.o, R, h:a.h, sem:a.sem, hijos:+a.ult.hijos || +a.o.hijos || 0}); });
}
const tot = (filas, k) => r2(filas.reduce((s, x) => s + (+(k in x ? x[k] : x.R[k]) || 0), 0));
function porGrupo(filas, clave, orden) {
  const g = {}; filas.forEach(x => { const c = clave(x); (g[c] = g[c] || []).push(x); });
  const ks = Object.keys(g).sort((a, b) => { const i = orden ? orden.indexOf(a) : -1, j = orden ? orden.indexOf(b) : -1; return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.localeCompare(b); });
  return ks.map(k => [k, g[k]]);
}

// Columnas del detalle (planilla de cálculo), en bloques como el modelo
function columnasCalculo(alcance, w, filas) {
  const D = (g, t, v, f, wd, x = {}) => ({g, t, v, f, w:wd, ...x}), R = k => x => x.R[k];
  const cols = [
    D('Trabajador', 'N°', x => x.n, 'int', 5, {fijo:1, siempre:1}), D('Trabajador', 'DNI', x => x.o.dni, 'txt', 10.5, {siempre:1}),
    D('Trabajador', 'Apellidos y nombres', x => x.o.nombres, 'txt', 34, {fijo:1, siempre:1, nombre:1}),
    D('Trabajador', 'F. nacim.', x => x.o.nac, 'fecha', 10.5, {pdf:0}), D('Trabajador', 'F. ingreso', x => x.o.ingreso, 'fecha', 10.5), D('Trabajador', 'F. cese', x => x.o.cese, 'fecha', 10.5),
    D('Trabajador', 'Ocupación', x => (CATS[x.o.cat] || x.o.cat || '').toUpperCase(), 'txt', 10.5, {siempre:1}), D('Trabajador', 'Jornal básico', R('jbDia'), 'mon', 10, {siempre:1}),
    ...(alcance === 'mes' ? [D('Trabajador', 'Semanas', x => x.sem, 'int', 8, {siempre:1})] : []),
    ...DIAS.map((d, i) => D('Tareo (horas)', alcance === 'semana' ? d + ' ' + fdate(addD(w.inicio, i)).slice(0, 5) : d, x => x.h[i], 'h', 7, {siempre:1})),
    D('Asistencia', 'Días pagados', R('dias'), 'n', 8, {siempre:1}), D('Asistencia', 'Días trab.', x => x.dt, 'n', 7), D('Asistencia', 'Desc. médico', R('med'), 'n', 7),
    D('Asistencia', 'Feriados', R('fer'), 'n', 7), D('Asistencia', 'Lic. sindical', R('lic'), 'n', 7), D('Asistencia', 'Reintegro', R('rei'), 'n', 7),
    D('Asistencia', 'H.E. 60%', R('h60'), 'n', 7), D('Asistencia', 'H.E. 100%', R('h100'), 'n', 7), D('Asistencia', 'Horas', R('horas'), 'h', 8, {siempre:1}), D('Asistencia', 'Tardanza (min)', R('tardMin'), 'int', 8),
    D('Remuneraciones', 'Básico', R('jb'), 'mon', 11, {siempre:1}), D('Remuneraciones', 'Dominical', R('dso'), 'mon', 10.5, {siempre:1}), D('Remuneraciones', 'Movilidad', R('mov'), 'mon', 10.5, {siempre:1}),
    D('Remuneraciones', 'BUC', R('buc'), 'mon', 10.5, {siempre:1}), D('Remuneraciones', 'BAE', R('bae'), 'mon', 10), D('Remuneraciones', 'Hijos', x => x.hijos, 'int', 6),
    D('Remuneraciones', 'Asig. escolar', R('asig'), 'mon', 10), D('Remuneraciones', 'Asig. familiar', R('asigFam'), 'mon', 10), D('Remuneraciones', 'Bonif. Ley 29351', R('bext'), 'mon', 10.5),
    D('Remuneraciones', 'Aguinaldo', R('grat'), 'mon', 10.5), D('Remuneraciones', 'Indemn. 15%', R('indem'), 'mon', 10.5), D('Remuneraciones', 'Vacac. 10%', R('vac'), 'mon', 10.5),
    D('Remuneraciones', 'Horas extras', R('he'), 'mon', 10), D('Remuneraciones', 'Trab. domingo', R('dom'), 'mon', 10), D('Remuneraciones', 'Otros ingresos', R('oi'), 'mon', 10),
    D('Remuneraciones', 'Total remuneración', R('bruto'), 'mon', 12, {siempre:1, fuerte:1}),
    D('Descuentos y retenciones', 'Sistema', x => regTxt(x.o), 'txt', 12, {siempre:1}), D('Descuentos y retenciones', 'Comisión', x => x.o.reg && x.o.reg !== 'ONP' ? (x.o.com === 'FLUJO' ? 'Flujo' : 'Mixta') : '', 'txt', 8),
    D('Descuentos y retenciones', 'CUSPP', x => x.o.cuspp || '', 'txt', 13, {pdf:0}),
    D('Descuentos y retenciones', 'AFP aporte 10%', R('afpAp'), 'mon', 10), D('Descuentos y retenciones', 'AFP prima', R('afpPr'), 'mon', 9), D('Descuentos y retenciones', 'AFP comisión', R('afpCo'), 'mon', 9),
    D('Descuentos y retenciones', 'Total AFP', x => x.afpT, 'mon', 10, {siempre:1}), D('Descuentos y retenciones', 'ONP 13%', R('onp'), 'mon', 10, {siempre:1}),
    D('Descuentos y retenciones', 'Renta 5ta', R('r5'), 'mon', 9.5), D('Descuentos y retenciones', 'CONAF 2%', R('conaf'), 'mon', 9.5, {siempre:1}),
    D('Descuentos y retenciones', 'Cuota sindical', R('sind'), 'mon', 9.5), D('Descuentos y retenciones', 'Ret. judicial', R('jud'), 'mon', 9.5), D('Descuentos y retenciones', 'EsSalud Vida', R('esv'), 'mon', 9),
    D('Descuentos y retenciones', 'Tardanzas', R('tard'), 'mon', 9), D('Descuentos y retenciones', 'Adelantos', R('ade'), 'mon', 9.5), D('Descuentos y retenciones', 'Otros desc.', R('od'), 'mon', 9.5),
    D('Descuentos y retenciones', 'Total descuentos', R('desc'), 'mon', 11, {siempre:1, fuerte:1}),
    D('Neto', 'Neto a pagar', R('neto'), 'mon', 12, {siempre:1, fuerte:1}),
    D('Aportes del empleador', 'EsSalud 9%', R('essalud'), 'mon', 10, {siempre:1}), D('Aportes del empleador', 'SCTR', R('sctr'), 'mon', 9), D('Aportes del empleador', 'Total aportes', x => x.aportes, 'mon', 10, {siempre:1, fuerte:1}),
    D('Costo', 'Costo laboral', x => x.costo, 'mon', 12, {siempre:1, fuerte:1}),
    D('Pago', 'Banco', x => x.o.banco || '', 'txt', 12, {pdf:0}), D('Pago', 'N° de cuenta', x => x.o.cuenta || '', 'txt', 20, {pdf:0})
  ];
  // se omiten las columnas opcionales que no tienen ningún valor en el periodo
  return cols.filter(c => c.siempre || filas.some(x => { const v = c.v(x); return c.f === 'txt' || c.f === 'fecha' ? !!v : +v; }));
}
const columnasAbonos = () => [
  {g:'', t:'N°', v:x => x.n, f:'int', w:5, siempre:1}, {g:'', t:'DNI', v:x => x.o.dni, f:'txt', w:11}, {g:'', t:'Apellidos y nombres', v:x => x.o.nombres, f:'txt', w:38, nombre:1},
  {g:'', t:'F. ingreso', v:x => x.o.ingreso, f:'fecha', w:11}, {g:'', t:'Ocupación', v:x => (CATS[x.o.cat] || x.o.cat || '').toUpperCase(), f:'txt', w:11},
  {g:'', t:'Banco', v:x => x.o.banco || '', f:'txt', w:13}, {g:'', t:'N° de cuenta', v:x => x.o.cuenta || '', f:'txt', w:22}, {g:'', t:'Monto de abono', v:x => x.R.neto, f:'mon0', w:14, fuerte:1}];

// Cada importe se redondea por trabajador: si la suma de conceptos difiere del total de la planilla, se muestra el ajuste
const ajuste = (filas, total) => { const d = r2(total - filas.reduce((a, x) => a + x.v, 0)); return d ? [...filas, {c:'Ajuste por redondeo', v:d, aj:1}] : filas; };
function armar(alcance, tipo) {
  const e = S.empresa || {}, mc = S.marca || {}, cfg = cfgP();
  let w = null, filas, Cn = null, semanas = [];
  if (alcance === 'semana') { w = S.semanas[S.semSel]; if (!w) throw new Error('sin semana'); filas = filasSemana(w); }
  else { Cn = consolidar(); if (!Cn.filas.length) throw new Error('sin datos'); filas = filasMes(Cn); semanas = Cn.ws; }
  const pag = filas.filter(x => x.R.bruto > 0), abonar = filas.filter(x => x.R.neto > 0).map((x, i) => ({...x, n:i + 1}));
  const razon = e.razon || 'Empresa', ini = w ? w.inicio : semanas[0][1].inicio, fin = w ? w.fin : semanas[semanas.length - 1][1].fin;
  const obra = (w && w.obra) || cfg.obra || '', mesTxt = MESES[S.m - 1] + ' ' + S.y;
  const corto = normTxt(razon).replace(/\b(INMOBILIARIA)\b/, 'INMOB.').replace(/\b(S\.?A\.?C\.?|S\.?A\.?|E\.?I\.?R\.?L\.?|S\.?R\.?L\.?)\.?$/, '').replace(/[^A-Z0-9 .&-]+/g, '').replace(/\s+/g, ' ').trim();
  const sem = w ? nSem(w) : 0;
  const titulo = tipo === 'abonos' ? 'Montos a abonar' : alcance === 'semana' ? 'Planilla de cálculo' : 'Consolidado de cálculos';
  const periodo = w ? `Semana N° ${sem} · del ${fdate(ini)} al ${fdate(fin)}` : `${mesTxt} · ${semanas.length} semana${semanas.length === 1 ? '' : 's'} (del ${fdate(ini)} al ${fdate(fin)})`;
  const archivo = tipo === 'abonos' ? (w ? `${corto} MONTOS A ABONAR SEMANA ${sem} (${fPunto(ini)} A ${fPunto(fin)})` : `${corto} MONTOS A ABONAR ${normTxt(mesTxt)}`)
    : (w ? `${corto} CALCULOS SEMANA ${sem} ${fPunto(ini)} A ${fPunto(fin)}` : `${corto} CONSOLIDADO CALCULOS ${normTxt(mesTxt)}`);
  const meta = {tipo, alcance, empresa:razon, ruc:e.ruc || '', dir:e.dir || '', dist:mc.dist || '', logo:mc.logo || null, titulo, periodo, obra,
    norma:cfg.norma || '', generado:fechaHoy(), archivo, semTit:w ? `SEMANA N° ${sem} del (${fGuion(ini)} AL ${fGuion(fin)})` : `MES ${String(S.m).padStart(2, '0')} (${fGuion(ini)} AL ${fGuion(fin)})`};

  const T = k => tot(pag, k), bruto = T('bruto'), desc = T('desc'), neto = T('neto'), aportes = tot(pag, 'aportes'), costo = tot(pag, 'costo'), horas = T('horas');
  const tablas = {}, charts = [];
  // Costo por categoría
  const cats = porGrupo(pag, x => (CATS[x.o.cat] || x.o.cat || 'Otro'), ORDEN_CAT.map(k => CATS[k]));
  tablas.porCat = {id:'porCat', titulo:'Costo por categoría', total:1, cols:[
    {k:'cat', t:'Categoría', f:'txt', w:16}, {k:'n', t:'Trabajadores', f:'int', w:12}, {k:'horas', t:'Horas', f:'h', w:10}, {k:'bruto', t:'Remuneración', f:'mon0', w:14},
    {k:'desc', t:'Descuentos', f:'mon0', w:13}, {k:'neto', t:'Neto a pagar', f:'mon0', w:14}, {k:'aportes', t:'Aportes empleador', f:'mon0', w:14}, {k:'costo', t:'Costo laboral', f:'mon0', w:14}, {k:'pct', t:'% del costo', f:'pct', w:10}],
    filas:cats.map(([c, l]) => ({cat:c, n:l.length, horas:tot(l, 'horas'), bruto:tot(l, 'bruto'), desc:tot(l, 'desc'), neto:tot(l, 'neto'), aportes:tot(l, 'aportes'), costo:tot(l, 'costo'), pct:costo ? tot(l, 'costo') / costo : 0}))};
  // Ingresos
  const ING = [['Jornal básico', 'jb'], ['Dominical', 'dso'], ['Bonif. unificada de construcción (BUC)', 'buc'], ['Movilidad', 'mov'], ['Bonif. alta especialización (BAE)', 'bae'],
    ['Asignación escolar', 'asig'], ['Asignación familiar', 'asigFam'], ['Bonif. extraordinaria Ley 29351', 'bext'], ['Aguinaldo (gratificación)', 'grat'], ['Indemnización CTS 15%', 'indem'],
    ['Vacaciones 10%', 'vac'], ['Horas extras', 'he'], ['Trabajo en domingo', 'dom'], ['Otros ingresos', 'oi']];
  tablas.ingresos = {id:'ingresos', titulo:'Composición de las remuneraciones', total:1, cols:[{k:'c', t:'Concepto', f:'txt', w:34}, {k:'v', t:'Importe', f:'mon0', w:14}, {k:'pct', t:'%', f:'pct', w:8}],
    filas:ajuste(ING.map(([c, k]) => ({c, v:T(k)})).filter(x => x.v), bruto).map(x => ({...x, pct:bruto ? x.v / bruto : 0}))};
  const DES = [['ONP 13%', x => x.R.onp], ['AFP (aporte, prima y comisión)', x => x.afpT], ['Renta de 5ta categoría', x => x.R.r5], ['CONAFOVICER 2%', x => x.R.conaf], ['Cuota sindical', x => x.R.sind],
    ['Retención judicial', x => x.R.jud], ['EsSalud Vida', x => x.R.esv], ['Tardanzas', x => x.R.tard], ['Adelantos', x => x.R.ade], ['Otros descuentos', x => x.R.od]];
  tablas.descuentos = {id:'descuentos', titulo:'Descuentos y retenciones', total:1, cols:[{k:'c', t:'Concepto', f:'txt', w:30}, {k:'v', t:'Importe', f:'mon0', w:14}, {k:'pct', t:'%', f:'pct', w:8}],
    filas:ajuste(DES.map(([c, g]) => ({c, v:r2(pag.reduce((s, x) => s + (+g(x) || 0), 0))})).filter(x => x.v), desc).map(x => ({...x, pct:desc ? x.v / desc : 0}))};
  const regs = porGrupo(pag, x => regTxt(x.o), ['ONP']);
  tablas.pensiones = {id:'pensiones', titulo:'Sistema de pensiones', total:1, cols:[{k:'c', t:'Sistema', f:'txt', w:18}, {k:'n', t:'Trabajadores', f:'int', w:12}, {k:'v', t:'Retención', f:'mon0', w:13}],
    filas:regs.map(([c, l]) => ({c, n:l.length, v:c === 'ONP' ? tot(l, 'onp') : tot(l, 'afpT')}))};
  tablas.aportes = {id:'aportes', titulo:'Aportes del empleador', total:1, cols:[{k:'c', t:'Concepto', f:'txt', w:18}, {k:'v', t:'Importe', f:'mon0', w:13}],
    filas:[{c:'EsSalud 9%', v:T('essalud')}, {c:'SCTR', v:T('sctr')}].filter(x => x.v || x.c === 'EsSalud 9%')};
  [tablas.ingresos, tablas.descuentos, tablas.aportes].forEach(t => t.cols[0].span = 2);
  const bancos = porGrupo(abonar, x => bancoTxt(x.o));
  tablas.bancos = {id:'bancos', titulo:'Montos a abonar por banco', total:1, cols:[{k:'c', t:'Banco', f:'txt', w:22}, {k:'n', t:'Trabajadores', f:'int', w:12}, {k:'v', t:'Monto a abonar', f:'mon0', w:15}],
    filas:bancos.map(([c, l]) => ({c, n:l.length, v:tot(l, 'neto')})).sort((a, b) => b.v - a.v)};
  tablas.bancos.cols[0].span = 2;
  if (alcance === 'mes') {
    tablas.semanas = {id:'semanas', titulo:'Evolución semanal', total:1, cols:[{k:'c', t:'Semana', f:'txt', w:12}, {k:'ini', t:'Del', f:'fecha', w:11}, {k:'fin', t:'Al', f:'fecha', w:11},
      {k:'n', t:'Trabajadores', f:'int', w:12}, {k:'horas', t:'Horas', f:'h', w:10}, {k:'bruto', t:'Remuneración', f:'mon0', w:14}, {k:'desc', t:'Descuentos', f:'mon0', w:13}, {k:'neto', t:'Neto a pagar', f:'mon0', w:14}, {k:'costo', t:'Costo laboral', f:'mon0', w:14}],
      filas:semanas.map(([, sw]) => { const l = pagados(semRows(sw)).map(r => completar({R:r.R, o:r.o}));
        return {c:'Sem. ' + nSem(sw), ini:sw.inicio, fin:sw.fin, n:l.length, horas:tot(l, 'horas'), bruto:tot(l, 'bruto'), desc:tot(l, 'desc'), neto:tot(l, 'neto'), costo:tot(l, 'costo')}; })};
  }
  // Gráficos (cada uno apunta a un cuadro y sus columnas)
  if (tipo === 'planilla') {
    charts.push({id:'c1', tipo:'colApil', titulo:'Costo laboral por categoría', tabla:'porCat', cat:'cat', series:[{k:'neto', n:'Neto a pagar'}, {k:'desc', n:'Descuentos'}, {k:'aportes', n:'Aportes empleador'}]});
    charts.push({id:'c2', tipo:'dona', titulo:'¿A dónde va el costo laboral?', tabla:null, cats:['Neto a trabajadores', 'Descuentos y retenciones', 'Aportes del empleador'], vals:[neto, desc, aportes], centro:solesK(costo), centroSub:'costo total'});
    charts.push({id:'c3', tipo:'barH', titulo:'Composición de las remuneraciones', tabla:'ingresos', cat:'c', series:[{k:'v', n:'Importe'}]});
    charts.push({id:'c4', tipo:'dona', titulo:'Retenciones por sistema de pensiones', tabla:'pensiones', cat:'c', series:[{k:'v', n:'Retención'}]});
    if (alcance === 'mes') charts.push({id:'c6', tipo:'col', titulo:'Evolución semanal', tabla:'semanas', cat:'c', series:[{k:'bruto', n:'Remuneración'}, {k:'neto', n:'Neto a pagar'}, {k:'costo', n:'Costo laboral'}]});
  }
  charts.push({id:'c5', tipo:'barH', titulo:'Montos a abonar por banco', tabla:'bancos', cat:'c', series:[{k:'v', n:'Monto a abonar'}]});
  charts.forEach(ch => { if (ch.tabla) { const fs = tablas[ch.tabla].filas.filter(f => !f.aj); ch.cats = fs.map(f => f[ch.cat]); ch.series.forEach(s => s.vals = fs.map(f => +f[s.k] || 0)); } else ch.series = [{n:'Importe', vals:ch.vals}]; });

  const kpis = tipo === 'abonos' ? [
    {l:'Trabajadores a abonar', v:abonar.length, f:'int'}, {l:'Monto total a abonar', v:tot(abonar, 'neto'), f:'S/', d:1},
    {l:'Bancos', v:bancos.length, f:'int', s:bancos.filter(([b]) => b !== 'Sin banco registrado').length < bancos.length ? 'hay trabajadores sin banco' : ''},
    {l:'Abono promedio', v:abonar.length ? tot(abonar, 'neto') / abonar.length : 0, f:'S/'}] : [
    {l:alcance === 'mes' ? 'Trabajadores en el mes' : 'Trabajadores en planilla', v:pag.length, f:'int', s:alcance === 'mes' ? semanas.length + ' semanas' : ''},
    {l:'Horas trabajadas', v:horas, f:'h', s:T('dias') + ' días pagados'}, {l:'Remuneración bruta', v:bruto, f:'S/'}, {l:'Descuentos y retenciones', v:desc, f:'S/', s:bruto ? (desc / bruto * 100).toFixed(1) + '% de la remuneración' : ''},
    {l:'Neto a pagar', v:neto, f:'S/', d:1}, {l:'Aportes del empleador', v:aportes, f:'S/', s:'EsSalud ' + nf2(T('essalud')) + (T('sctr') ? ' · SCTR ' + nf2(T('sctr')) : '')},
    {l:'Costo laboral total', v:costo, f:'S/', d:1}, {l:'Costo por hora trabajada', v:horas ? costo / horas : 0, f:'S/'}];

  const detalles = [];
  if (tipo === 'planilla') detalles.push({id:'calculo', titulo:alcance === 'mes' ? 'Consolidado de cálculos' : 'Planilla de cálculo', hoja:alcance === 'mes' ? 'Consolidado' : 'Cálculo semana ' + sem, cols:columnasCalculo(alcance, w, filas), filas, total:1});
  detalles.push({id:'abonos', titulo:'Montos a abonar', hoja:'Montos a abonar', cols:columnasAbonos(), filas:abonar, total:1, firmas:1, vertical:1});
  if (tipo === 'planilla' && alcance === 'mes') detalles.push({id:'renta', titulo:'Renta de 5ta categoría', hoja:'Renta 5ta', total:1, filas:pag.map((x, i) => ({...x, n:i + 1})), cols:[
    {g:'', t:'N°', v:x => x.n, f:'int', w:5}, {g:'', t:'DNI', v:x => x.o.dni, f:'txt', w:11}, {g:'', t:'Apellidos y nombres', v:x => x.o.nombres, f:'txt', w:36, nombre:1},
    {g:'', t:'Semanas', v:x => x.sem, f:'int', w:9}, {g:'', t:'Remuneración afecta', v:x => x.R.base5, f:'mon0', w:16}, {g:'', t:'Retención del mes', v:x => x.R.r5, f:'mon0', w:15}]});

  // Base para las tablas dinámicas (una fila por trabajador, o por trabajador y semana en el mes)
  const base = alcance === 'mes' ? Cn.det.filter(d => d.r.R.bruto > 0).map(d => ({sem:'Sem. ' + nSem(d.w), x:completar({o:d.r.o, R:d.r.R})})) : pag.map(x => ({sem:null, x}));
  const datos = {cols:[...(alcance === 'mes' ? [{t:'Semana', f:'txt'}] : []), {t:'DNI', f:'txt'}, {t:'Trabajador', f:'txt'}, {t:'Categoría', f:'txt'}, {t:'Sistema', f:'txt'}, {t:'Banco', f:'txt'},
    {t:'Días', f:'n'}, {t:'Horas', f:'h'}, {t:'Remuneración bruta', f:'mon0'}, {t:'Descuentos', f:'mon0'}, {t:'Neto', f:'mon0'}, {t:'Aportes', f:'mon0'}, {t:'Costo laboral', f:'mon0'}],
    filas:base.map(({sem, x}) => [...(sem ? [sem] : []), x.o.dni || '', x.o.nombres || '', CATS[x.o.cat] || x.o.cat || 'Otro', regTxt(x.o), bancoTxt(x.o), +x.R.dias || 0, +x.R.horas || 0, +x.R.bruto || 0, +x.R.desc || 0, +x.R.neto || 0, x.aportes, x.costo])};
  const ci = t => datos.cols.findIndex(c => c.t === t);
  const pivots = tipo === 'planilla' ? [
    {titulo:'Por categoría', fila:ci('Categoría'), orden:ORDEN_CAT.map(k => CATS[k]), valores:[{fld:ci('DNI'), n:alcance === 'mes' ? 'Registros semanales' : 'N° de trabajadores', fn:'count'}, {fld:ci('Horas'), n:'Total horas', fn:'sum', fmt:3},
      {fld:ci('Remuneración bruta'), n:'Total remuneración', fn:'sum', fmt:4}, {fld:ci('Descuentos'), n:'Total descuentos', fn:'sum', fmt:4}, {fld:ci('Neto'), n:'Total neto', fn:'sum', fmt:4}, {fld:ci('Costo laboral'), n:'Total costo laboral', fn:'sum', fmt:4}]},
    {titulo:'Por sistema de pensiones', fila:ci('Sistema'), orden:['ONP'], valores:[{fld:ci('DNI'), n:alcance === 'mes' ? 'Registros semanales' : 'N° de trabajadores', fn:'count'}, {fld:ci('Remuneración bruta'), n:'Total remuneración', fn:'sum', fmt:4}, {fld:ci('Descuentos'), n:'Total descuentos', fn:'sum', fmt:4}]},
    ...(alcance === 'mes' ? [{titulo:'Por semana', fila:ci('Semana'), valores:[{fld:ci('DNI'), n:'Trabajadores', fn:'count'}, {fld:ci('Remuneración bruta'), n:'Total remuneración', fn:'sum', fmt:4}, {fld:ci('Neto'), n:'Total neto', fn:'sum', fmt:4}, {fld:ci('Costo laboral'), n:'Total costo laboral', fn:'sum', fmt:4}]}] : []),
    {titulo:'Por banco', fila:ci('Banco'), valores:[{fld:ci('DNI'), n:alcance === 'mes' ? 'Registros semanales' : 'N° de trabajadores', fn:'count'}, {fld:ci('Neto'), n:'Total neto', fn:'sum', fmt:4}]}] : [];
  const orden = tipo === 'abonos' ? ['bancos'] : ['porCat', 'ingresos', 'descuentos', 'pensiones', 'aportes', ...(alcance === 'mes' ? ['semanas'] : []), 'bancos'];
  return {meta, kpis, tablas, orden, charts, detalles, datos, pivots, totales:{bruto, desc, neto, aportes, costo, horas}};
}

// ---------- Gráficos en SVG (HTML y PDF) ----------
const FONT = 'IBM Plex Sans, Segoe UI, Helvetica, Arial, sans-serif';
function escala(max) { if (max <= 0) return [1, [0, 1]]; const p = Math.pow(10, Math.floor(Math.log10(max))), m = max / p, st = (m <= 1.5 ? .25 : m <= 3 ? .5 : m <= 6 ? 1 : 2) * p, top = Math.ceil(max / st) * st, t = []; for (let v = 0; v <= top + st / 2; v += st) t.push(v); return [top, t]; }
const corta = (s, n) => (s = String(s)).length > n ? s.slice(0, n - 1) + '…' : s;
function svgChart(ch, W = 640, H = 300) {
  const txt = (x, y, s, o = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" ${o}>${X(s)}</text>`;
  let b = '';
  const series = ch.series, n = ch.cats.length;
  if (ch.tipo === 'dona') {
    const vals = series[0].vals, sum = vals.reduce((a, v) => a + v, 0) || 1, cx = 150, cy = H / 2, R = Math.min(118, H / 2 - 16), r = R * .6;
    let a0 = -Math.PI / 2;
    vals.forEach((v, i) => { if (!v) return; const a1 = a0 + v / sum * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, P = (rr, a) => (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2);
      const full = v / sum > .9999; b += full ? `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="#${PAL[i % PAL.length]}" stroke-width="${R - r}"/>`
        : `<path d="M${P(R, a0)} A${R} ${R} 0 ${big} 1 ${P(R, a1)} L${P(r, a1)} A${r} ${r} 0 ${big} 0 ${P(r, a0)}Z" fill="#${PAL[i % PAL.length]}" stroke="#fff" stroke-width="2"/>`; a0 = a1; });
    b += txt(cx, cy + 2, ch.centro || solesK(sum), `text-anchor="middle" font-size="17" font-weight="700" fill="#16213E"`);
    b += txt(cx, cy + 20, ch.centroSub || 'total', `text-anchor="middle" font-size="11" fill="#5B6675"`);
    const lx = 300, step = Math.min(34, (H - 30) / Math.max(1, n)); let ly = H / 2 - step * n / 2 + step / 2;
    ch.cats.forEach((c, i) => { b += `<rect x="${lx}" y="${(ly - 7).toFixed(1)}" width="12" height="12" rx="3" fill="#${PAL[i % PAL.length]}"/>`;
      b += txt(lx + 20, ly + 3, corta(c, 30), `font-size="12.5" fill="#16213E"`);
      b += txt(W - 8, ly + 3, `${solesK(vals[i])} · ${(vals[i] / sum * 100).toFixed(1)}%`, `text-anchor="end" font-size="12" font-weight="600" fill="#16213E"`); ly += step; });
  } else if (ch.tipo === 'barH') {
    const vals = series[0].vals, max = Math.max(...vals, 0), lw = 210, x0 = lw + 8, x1 = W - 90, rowH = (H - 16) / Math.max(1, n), bh = Math.min(20, rowH * .62);
    ch.cats.forEach((c, i) => { const y = 8 + rowH * i + rowH / 2, wv = max ? (vals[i] / max) * (x1 - x0) : 0;
      b += txt(lw, y + 4, corta(c, 34), `text-anchor="end" font-size="12" fill="#16213E"`);
      b += `<rect x="${x0}" y="${(y - bh / 2).toFixed(1)}" width="${Math.max(1.5, wv).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="#${PAL[0]}"/>`;
      b += txt(x0 + wv + 6, y + 4, solesK(vals[i]), `font-size="11.5" font-weight="600" fill="#16213E"`); });
  } else {
    const apil = ch.tipo === 'colApil', s = series.length, top0 = s > 1 ? 36 : 14, x0 = 64, x1 = W - 10, y0 = top0, y1 = H - 34;
    const maxV = apil ? Math.max(...ch.cats.map((_, i) => series.reduce((a, se) => a + se.vals[i], 0)), 0) : Math.max(...series.flatMap(se => se.vals), 0);
    const [top, ticks] = escala(maxV), Y = v => y1 - (v / top) * (y1 - y0);
    ticks.forEach(t => { b += `<line x1="${x0}" x2="${x1}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" stroke="${t ? '#E8ECF1' : '#CBD5E1'}"/>`; b += txt(x0 - 6, Y(t) + 4, nfInt.format(t), `text-anchor="end" font-size="10.5" fill="#5B6675"`); });
    const band = (x1 - x0) / Math.max(1, n), gw = Math.min(band * .64, apil ? 70 : 34 * s), bw = apil ? gw : gw / s;
    ch.cats.forEach((c, i) => { const cx = x0 + band * i + band / 2; let acc = 0;
      series.forEach((se, j) => { const v = se.vals[i], x = apil ? cx - gw / 2 : cx - gw / 2 + j * bw, ya = apil ? Y(acc + v) : Y(v), yb = apil ? Y(acc) : Y(0);
        b += `<rect x="${x.toFixed(1)}" y="${ya.toFixed(1)}" width="${(bw - (apil ? 0 : 2)).toFixed(1)}" height="${Math.max(0, yb - ya).toFixed(1)}" fill="#${PAL[j % PAL.length]}"${apil ? '' : ' rx="2"'}/>`;
        if (!apil && n * s <= 18 && v) b += txt(x + bw / 2 - 1, ya - 4, nfInt.format(Math.round(v)), `text-anchor="middle" font-size="9.5" fill="#16213E"`); acc += v; });
      if (apil) b += txt(cx, Y(acc) - 5, nfInt.format(Math.round(acc)), `text-anchor="middle" font-size="10.5" font-weight="600" fill="#16213E"`);
      b += txt(cx, y1 + 16, corta(c, Math.max(6, Math.floor(band / 6.5))), `text-anchor="middle" font-size="11.5" fill="#16213E"`); });
    if (s > 1) { let lx = x0; series.forEach((se, j) => { b += `<rect x="${lx}" y="10" width="11" height="11" rx="3" fill="#${PAL[j % PAL.length]}"/>`; b += txt(lx + 16, 20, se.n, `font-size="11.5" fill="#16213E"`); lx += 26 + se.n.length * 6.6; }); }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FONT}" role="img" aria-label="${X(ch.titulo)}">${b}</svg>`;
}
const altoChart = ch => ch.tipo === 'barH' ? Math.max(120, ch.cats.length * 30 + 20) : 300;
function svgPng(svg, W, H, k = 2.4) {
  return new Promise((ok, ko) => { const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k; const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); ok(cv.toDataURL('image/png')); }; im.onerror = ko;
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
}

// ---------- Excel ----------
const colL = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };   // 0 → A
const argb = h => 'FF' + h;
const fino = h => ({style:'thin', color:{argb:argb(h || C.line)}});
const PNG1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
function encabezadoX(wb, ws, D, ultCol, logoId) {
  const m = D.meta;
  [1, 2, 3, 4].forEach(r => ws.getRow(r).height = r === 1 ? 24 : 18);
  if (logoId != null && m.logo) { const s = 74 / m.logo.h; ws.addImage(logoId, {tl:{col:1.05, row:.15}, ext:{width:Math.round(m.logo.w * s), height:74}}); }
  let c0 = 2; if (m.logo) { let acc = 0; while (c0 < ultCol && acc < 12.5) acc += ws.getColumn(c0++).width || 9; }
  const put = (r, v, font) => { const c = ws.getCell(r, c0); c.value = v; c.font = {name:'Calibri', ...font}; c.alignment = {vertical:'middle'}; };
  put(1, m.empresa, {size:15, bold:true, color:{argb:argb(C.ink)}});
  put(2, m.titulo + ' · ' + m.periodo, {size:12, bold:true, color:{argb:argb(C.navy)}});
  put(3, [m.ruc && 'RUC ' + m.ruc, m.obra && 'Obra: ' + m.obra].filter(Boolean).join('   ·   '), {size:10, color:{argb:argb(C.slate)}});
  put(4, [m.dir, m.dist].filter(Boolean).join(' · '), {size:10, color:{argb:argb(C.slate)}});
  const g = ws.getCell(1, ultCol); g.value = 'Generado con Kipu'; g.font = {name:'Calibri', size:9, color:{argb:argb(C.slate)}}; g.alignment = {horizontal:'right'};
  const g2 = ws.getCell(2, ultCol); g2.value = m.generado; g2.font = {name:'Calibri', size:9, color:{argb:argb(C.slate)}}; g2.alignment = {horizontal:'right'};
  for (let c = 2; c <= ultCol; c++) ws.getCell(5, c).border = {bottom:{style:'medium', color:{argb:argb(C.gold)}}};
  ws.getRow(5).height = 8;
}
// Nombres de columna de una tabla de Excel: únicos y sin los caracteres reservados de las referencias estructuradas
const nombresTabla = ts => { const vistos = {}; return ts.map(t => { let b = String(t).replace(/[\[\]#'\n\r]/g, ' ').replace(/\s+/g, ' ').trim() || 'Columna', n = b, i = 2;
  while (vistos[n.toLowerCase()]) n = b + ' ' + i++; vistos[n.toLowerCase()] = 1; return n; }); };
const esNumX = f => f !== 'txt' && f !== 'fecha';
const valX = (f, v) => f === 'fecha' ? (v ? new Date(v + 'T00:00:00Z') : null) : f === 'txt' ? (v == null || v === '' ? null : v) : (+v || 0);
// Cuadro resumen como tabla de Excel (Insertar → Tabla): encabezado, filas en bandas y fila de totales. Devuelve dónde quedó cada columna (para los gráficos)
function cuadroX(ws, T, r, c) {
  const t = ws.getCell(r, c); t.value = T.titulo; t.font = {name:'Calibri', size:12, bold:true, color:{argb:argb(C.ink)}};
  const h = r + 1, r1 = h + 1, n = T.filas.length, r2_ = r1 + n - 1, tot = !!T.total && n > 0, rt = r2_ + 1, nombres = nombresTabla(T.cols.map(col => col.t));
  ws.addTable({name:'Cuadro_' + T.id, ref:colL(c - 1) + h, headerRow:true, totalsRow:tot, style:{theme:'TableStyleMedium2', showRowStripes:true},
    columns:T.cols.map((col, j) => ({name:nombres[j], filterButton:false, ...(!tot ? {} : !j ? {totalsRowLabel:'Total', totalsRowFunction:'none'}
      : esNumX(col.f) ? {totalsRowFunction:'sum', totalsRowResult:r2(T.filas.reduce((s, f) => s + (+f[col.k] || 0), 0))} : {totalsRowFunction:'none'})})),
    rows:T.filas.map(f => T.cols.map(col => valX(col.f, f[col.k])))});
  if (T.cols.some((col, j) => col.t.length > (ws.getColumn(c + j).width || 9) - 1)) ws.getRow(h).height = 30;
  T.cols.forEach((col, j) => { const al = {horizontal:j ? 'right' : 'left', vertical:'middle'};
    const x = ws.getCell(h, c + j); x.font = {name:'Calibri', size:10, bold:true, color:{argb:argb(C.white)}}; x.fill = {type:'pattern', pattern:'solid', fgColor:{argb:argb(C.navy)}}; x.alignment = {...al, wrapText:true};
    T.filas.forEach((f, i) => { const y = ws.getCell(r1 + i, c + j); y.numFmt = XF[col.f]; y.font = {name:'Calibri', size:10, italic:!!f.aj, color:{argb:argb(f.aj ? C.slate : C.ink)}}; y.alignment = al; });
    if (tot) { const z = ws.getCell(rt, c + j); z.numFmt = XF[col.f]; z.font = {name:'Calibri', size:10, bold:true, color:{argb:argb(C.ink)}}; z.alignment = al;
      z.fill = {type:'pattern', pattern:'solid', fgColor:{argb:argb('E3E9F6')}}; z.border = {top:{style:'thin', color:{argb:argb(C.navy)}}}; } });
  const ref = {}; T.cols.forEach((col, j) => ref[col.k] = {col:c + j, r1, r2:r2_});
  return {fin:tot ? rt : r2_, ref};
}
const refX = (hoja, col, r1, r2_) => `'${hoja.replace(/'/g, "''")}'!$${colL(col - 1)}$${r1}:$${colL(col - 1)}$${r2_}`;
function hojaResumen(wb, D, logoId, graf) {
  const ws = wb.addWorksheet('Resumen', {views:[{showGridLines:false}], properties:{tabColor:{argb:argb(C.navy)}}});
  ws.pageSetup = {paperSize:9, orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:0, horizontalCentered:true, margins:{left:.4, right:.4, top:.5, bottom:.5, header:.2, footer:.2}};
  ws.headerFooter = {oddFooter:'&L&8' + D.meta.empresa.replace(/&/g, '&&') + ' · ' + D.meta.titulo + '&R&8Página &P de &N'};
  // B lleva los conceptos (columna ancha); C a N, importes
  ws.getColumn(1).width = 2; ws.getColumn(2).width = 34; for (let c = 3; c <= 14; c++) ws.getColumn(c).width = 13;
  encabezadoX(wb, ws, D, 14, logoId);
  // los gráficos nativos van en el dibujo de la hoja: sin logo se crea con una imagen transparente de 1 px
  if (logoId == null) ws.addImage(wb.addImage({base64:PNG1, extension:'png'}), {tl:{col:0, row:0}, ext:{width:1, height:1}});
  // indicadores: 4 por fila
  const TILES = [[2, 2], [3, 6], [7, 10], [11, 14]];
  let r = 7;
  D.kpis.forEach((k, i) => { const rr = r + Math.floor(i / 4) * 4, [c1, c2] = TILES[i % 4];
    [[rr, k.l, {size:9.5, color:{argb:argb(C.slate)}}], [rr + 1, k.f === 'S/' ? +r2(k.v) : +k.v, {size:17, bold:true, color:{argb:argb(k.d ? C.navy : C.ink)}}], [rr + 2, k.s || '', {size:9, color:{argb:argb(C.slate)}}]].forEach(([y, v, font]) => {
      if (c2 > c1) ws.mergeCells(y, c1, y, c2); const x = ws.getCell(y, c1); x.value = v; x.font = {name:'Calibri', ...font};
      if (y === rr + 1) x.numFmt = k.f === 'S/' ? '"S/ "#,##0.00' : k.f === 'h' ? '#,##0.0' : '#,##0';
      x.alignment = {horizontal:'left', vertical:'middle', indent:1};
      for (let c = c1; c <= c2; c++) { const z = ws.getCell(y, c); z.fill = {type:'pattern', pattern:'solid', fgColor:{argb:argb(k.d ? 'EAF0FB' : C.soft)}};
        z.border = {...(c === c1 ? {left:{style:'thick', color:{argb:argb(k.d ? C.navy : C.gold)}}} : {})}; } });
    ws.getRow(rr + 1).height = 26; });
  r += Math.ceil(D.kpis.length / 4) * 4 + 1;
  const ubic = {}, poner = (id, rr, cc) => { const T = D.tablas[id]; if (!T || !T.filas.length) return rr - 2; const o = cuadroX(ws, T, rr, cc); ubic[id] = o.ref; return o.fin; };
  const chartAt = (id, c1, r1, c2, r2_) => { const ch = D.charts.find(x => x.id === id); if (ch && ch.cats.length) { graf.push({hoja:'Resumen', ch, at:{c1, r1, c2, r2:r2_}}); return r2_; } return r1; };
  const filasBarH = id => Math.max(15, Math.ceil(((D.charts.find(x => x.id === id) || {cats:[]}).cats.length) * 1.6) + 5);
  const corte = () => ws.getRow(r - 1).addPageBreak();
  if (D.meta.tipo === 'planilla') {
    // 1) costo por categoría y, debajo, sus dos gráficos
    r = poner('porCat', r, 2) + 2;
    chartAt('c1', 1, r, 6, r + 17); chartAt('c2', 6, r, 14, r + 17); r += 19; corte();
    // 2) remuneraciones: tabla a la izquierda, gráfico a la derecha
    let a = poner('ingresos', r, 2); const g3 = chartAt('c3', 5, r, 14, r + filasBarH('c3')); r = Math.max(a, g3) + 2;
    // 3) descuentos, pensiones y aportes apilados, con el gráfico de pensiones al lado
    const r0 = r; a = poner('descuentos', r, 2); a = poner('pensiones', a + 2, 2); a = poner('aportes', a + 2, 2);
    const g4 = chartAt('c4', 5, r0, 14, r0 + 17); r = Math.max(a, g4) + 2; corte();
    // 4) evolución semanal (solo el mes)
    if (D.tablas.semanas && D.tablas.semanas.filas.length) { r = poner('semanas', r, 2) + 2; chartAt('c6', 1, r, 11, r + 17); r += 19; corte(); }
  }
  // 5) bancos
  const rb = r, fb = poner('bancos', r, 2); chartAt('c5', 5, rb, 14, Math.max(fb + 1, rb + filasBarH('c5')));
  // las referencias de los gráficos apuntan a las celdas de las tablas
  graf.filter(g => g.hoja === 'Resumen').forEach(g => { const ch = g.ch, u = ubic[ch.tabla];
    if (u) { const r1 = u[ch.cat].r1, r2_ = r1 + ch.cats.length - 1;   // sin la fila de ajuste por redondeo
      g.cats = {ref:refX('Resumen', u[ch.cat].col, r1, r2_), vals:ch.cats}; g.series = ch.series.map(s => ({n:s.n, vals:s.vals, ref:refX('Resumen', u[s.k].col, r1, r2_)})); } });
  return ws;
}
// Hoja de detalle: una tabla de Excel con filtros, bandas y fila de totales (SUBTOTAL, que sigue a los filtros)
function hojaDetalle(wb, D, det, logoId) {
  const cols = det.cols, nombreIdx = cols.findIndex(c => c.nombre), ult = cols.length + 1, grupos = cols.some(c => c.g);
  const hr = grupos ? 8 : 7, r1 = hr + 1, n = det.filas.length, rN = r1 + Math.max(n, 1) - 1, tot = !!det.total && n > 0, rt = rN + 1;
  const ws = wb.addWorksheet(det.hoja.slice(0, 31), {views:[{state:'frozen', xSplit:nombreIdx + 2, ySplit:hr, showGridLines:false}], properties:{tabColor:{argb:argb(det.id === 'abonos' ? '2E7D4F' : C.gold)}}});
  ws.pageSetup = {paperSize:9, orientation:det.vertical ? 'portrait' : 'landscape', fitToPage:true, fitToWidth:cols.length > 30 ? 2 : 1, fitToHeight:0, horizontalCentered:!(cols.length > 30),
    margins:{left:.3, right:.3, top:.45, bottom:.5, header:.2, footer:.2}, printTitlesRow:`${grupos ? 7 : hr}:${hr}`, ...(cols.length > 30 ? {printTitlesColumn:`B:${colL(nombreIdx + 1)}`} : {})};
  ws.headerFooter = {oddFooter:'&L&8' + D.meta.empresa.replace(/&/g, '&&') + ' · ' + det.titulo + ' · ' + D.meta.periodo + '&R&8Página &P de &N'};
  ws.getColumn(1).width = 2; cols.forEach((c, j) => ws.getColumn(j + 2).width = c.w);
  encabezadoX(wb, ws, {...D, meta:{...D.meta, titulo:det.titulo}}, ult, logoId);
  // fila de grupos (encima de la tabla)
  if (grupos) { let j = 0; while (j < cols.length) { const g = cols[j].g; let k = j; while (k + 1 < cols.length && cols[k + 1].g === g) k++;
    if (k > j) ws.mergeCells(7, j + 2, 7, k + 2); const x = ws.getCell(7, j + 2); x.value = g === 'Trabajador' ? 'DATOS DEL TRABAJADOR' : g.toUpperCase();
    const [cab] = GRUPO[g] || ['3A4A63']; x.font = {name:'Calibri', size:10, bold:true, color:{argb:argb(C.white)}}; x.alignment = {horizontal:'center', vertical:'middle'};
    for (let z = j; z <= k; z++) { const y = ws.getCell(7, z + 2); y.fill = {type:'pattern', pattern:'solid', fgColor:{argb:argb(cab)}}; y.border = {left:z === j ? {style:'thin', color:{argb:argb(C.white)}} : undefined}; }
    j = k + 1; } ws.getRow(7).height = 20; }
  const sinSuma = c => !esNumX(c.f) || c.t === 'N°' || c.t === 'Jornal básico' || c.t === 'Hijos', nombres = nombresTabla(cols.map(c => c.t));
  const filas = n ? det.filas.map(f => cols.map(c => valX(c.f, c.v(f)))) : [cols.map(() => null)];
  ws.addTable({name:'Tabla_' + det.id, ref:'B' + hr, headerRow:true, totalsRow:tot, style:{theme:'TableStyleMedium2', showRowStripes:true},
    columns:cols.map((c, j) => ({name:nombres[j], filterButton:true, ...(!tot ? {} : !j ? {totalsRowLabel:'TOTALES (' + n + ' trabajadores)', totalsRowFunction:'none'}
      : sinSuma(c) ? {totalsRowFunction:'none'} : {totalsRowFunction:'sum', totalsRowResult:r2(det.filas.reduce((s, f) => s + (+c.v(f) || 0), 0))})})), rows:filas});
  ws.getRow(hr).height = 32;
  cols.forEach((c, j) => { const x = ws.getCell(hr, j + 2), [cab, suave] = GRUPO[c.g] || [C.navy, C.soft], fmt = c.f === 'mon0' ? XF.mon0 : XF[c.f];
    x.font = {name:'Calibri', size:9.5, bold:true, color:{argb:argb(grupos ? cab : C.white)}}; x.fill = {type:'pattern', pattern:'solid', fgColor:{argb:argb(grupos ? suave : C.navy)}};
    x.alignment = {horizontal:'center', vertical:'middle', wrapText:true}; x.border = {top:fino(), bottom:{style:'thin', color:{argb:argb(grupos ? cab : C.navy)}}, left:fino(), right:fino()};
    for (let i = 0; i < n; i++) { const y = ws.getCell(r1 + i, j + 2); y.numFmt = fmt; y.font = {name:'Calibri', size:10, bold:!!c.fuerte, color:{argb:argb(C.ink)}};
      if (c.g === 'Neto' || (c.fuerte && suave && grupos)) y.fill = {type:'pattern', pattern:'solid', fgColor:{argb:argb(suave || C.soft)}};
      y.border = {left:fino('E6EAF0'), right:fino('E6EAF0')}; if (c.f === 'txt' && !c.nombre) y.alignment = {horizontal:'center'}; }
    if (tot) { const z = ws.getCell(rt, j + 2); z.numFmt = fmt; z.font = {name:'Calibri', size:10, bold:true, color:{argb:argb(C.white)}}; z.fill = {type:'pattern', pattern:'solid', fgColor:{argb:argb(C.ink)}}; if (!j) z.alignment = {horizontal:'left'}; } });
  for (let i = 0; i < n; i++) ws.getRow(r1 + i).height = 16;
  if (tot) { ws.getRow(rt).height = 20;
    const nj = cols.findIndex(c => c.g === 'Neto' || (det.id === 'abonos' && c.fuerte));
    if (nj >= 0) try { ws.addConditionalFormatting({ref:`${colL(nj + 1)}${r1}:${colL(nj + 1)}${rN}`, rules:[{type:'dataBar', priority:1, cfvo:[{type:'min'}, {type:'max'}], color:{argb:'FF7FA3E8'}, gradient:true}]}); } catch (e) {}
  }
  if (det.firmas) { const rf = rt + 5; [[2, 'Elaborado por'], [Math.max(5, ult - 2), 'V° B° Gerencia']].forEach(([c, t]) => {
    const a = ws.getCell(rf, c); a.value = '______________________________'; a.alignment = {horizontal:'left'}; const b = ws.getCell(rf + 1, c); b.value = t; b.font = {name:'Calibri', size:10, color:{argb:argb(C.slate)}}; }); }
  return ws;
}
function hojaDatos(wb, D) {
  const ws = wb.addWorksheet('Datos', {properties:{tabColor:{argb:argb('64748B')}}});
  D.datos.cols.forEach((c, j) => ws.getColumn(j + 1).width = c.t === 'Trabajador' ? 34 : c.t === 'Banco' ? 18 : 14);
  ws.addTable({name:'TablaDatos', ref:'A1', headerRow:true, totalsRow:false, style:{theme:'TableStyleMedium2', showRowStripes:true},
    columns:D.datos.cols.map(c => ({name:c.t, filterButton:true})), rows:D.datos.filas});
  D.datos.cols.forEach((c, j) => { if (c.f !== 'txt') ws.getColumn(j + 1).numFmt = XF[c.f] === XF.h ? '0.0' : XF[c.f]; });
  return ws;
}
// Tablas dinámicas: se dejan escritas con sus valores y Excel las actualiza al abrir el archivo
function hojaPivots(wb, D) {
  const ws = wb.addWorksheet('Tablas dinámicas', {views:[{showGridLines:false}], properties:{tabColor:{argb:argb('8E5BAF')}}});
  ws.getColumn(1).width = 30; for (let c = 2; c <= 8; c++) ws.getColumn(c).width = 18;
  const t = ws.getCell(1, 1); t.value = 'Tablas dinámicas · ' + D.meta.titulo + ' · ' + D.meta.periodo; t.font = {name:'Calibri', size:13, bold:true, color:{argb:argb(C.ink)}};
  const n = ws.getCell(2, 1); n.value = 'Se actualizan con la hoja Datos. Cambia filas, columnas o filtros desde la lista de campos de la tabla dinámica.'; n.font = {name:'Calibri', size:9.5, italic:true, color:{argb:argb(C.slate)}};
  let r = 4; const out = [];
  D.pivots.forEach((p, i) => {
    const items = [...new Set(D.datos.filas.map(f => String(f[p.fila])))].sort((a, b) => { const x = p.orden ? p.orden.indexOf(a) : -1, y = p.orden ? p.orden.indexOf(b) : -1; return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.localeCompare(b, 'es'); });
    const tt = ws.getCell(r, 1); tt.value = p.titulo; tt.font = {name:'Calibri', size:11.5, bold:true, color:{argb:argb(C.navy)}};
    const top = r + 1, calc = (it, v) => { const fs = D.datos.filas.filter(f => it == null || String(f[p.fila]) === it); return v.fn === 'count' ? fs.length : r2(fs.reduce((s, f) => s + (+f[v.fld] || 0), 0)); };
    ws.getCell(top, 1).value = D.datos.cols[p.fila].t; p.valores.forEach((v, j) => ws.getCell(top, j + 2).value = v.n);
    items.forEach((it, k) => { ws.getCell(top + 1 + k, 1).value = it; p.valores.forEach((v, j) => { const c = ws.getCell(top + 1 + k, j + 2); c.value = calc(it, v); c.numFmt = v.fmt === 4 ? '#,##0.00' : '#,##0'; }); });
    const gt = top + 1 + items.length; ws.getCell(gt, 1).value = 'Total general'; p.valores.forEach((v, j) => { const c = ws.getCell(gt, j + 2); c.value = calc(null, v); c.numFmt = v.fmt === 4 ? '#,##0.00' : '#,##0'; });
    out.push({...p, items, ref:`A${top}:${colL(p.valores.length)}${gt}`, idx:i + 1});
    r = gt + 3;
  });
  return out;
}
function xChart(g) {
  const ch = g.ch, cats = g.cats || {ref:null, vals:ch.cats}, series = g.series || ch.series.map(s => ({...s, ref:null}));
  const dona = ch.tipo === 'dona', barH = ch.tipo === 'barH', apil = ch.tipo === 'colApil';
  const txPr = (sz, col = '475569', b = 0) => `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}" b="${b}"><a:solidFill><a:srgbClr val="${col}"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="es-PE"/></a:p></c:txPr>`;
  const strC = c => { const cache = `<c:strCache><c:ptCount val="${c.vals.length}"/>${c.vals.map((v, i) => `<c:pt idx="${i}"><c:v>${X(v)}</c:v></c:pt>`).join('')}</c:strCache>`;
    return c.ref ? `<c:strRef><c:f>${X(c.ref)}</c:f>${cache}</c:strRef>` : `<c:strLit><c:ptCount val="${c.vals.length}"/>${c.vals.map((v, i) => `<c:pt idx="${i}"><c:v>${X(v)}</c:v></c:pt>`).join('')}</c:strLit>`; };
  const numC = s => { const pts = `<c:formatCode>General</c:formatCode><c:ptCount val="${s.vals.length}"/>${s.vals.map((v, i) => `<c:pt idx="${i}"><c:v>${+v || 0}</c:v></c:pt>`).join('')}`;
    return s.ref ? `<c:numRef><c:f>${X(s.ref)}</c:f><c:numCache>${pts}</c:numCache></c:numRef>` : `<c:numLit>${pts}</c:numLit>`; };
  const lbl = (fmt, pos, pct) => `<c:dLbls><c:numFmt formatCode="${X(fmt)}" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${txPr(800, pct || apil ? 'FFFFFF' : '16213E', 1)}${pos ? `<c:dLblPos val="${pos}"/>` : ''}<c:showLegendKey val="0"/><c:showVal val="${pct ? 0 : 1}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="${pct ? 1 : 0}"/><c:showBubbleSize val="0"/></c:dLbls>`;
  let plot;
  if (dona) {
    const s = series[0];
    plot = `<c:doughnutChart><c:varyColors val="1"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${X(s.n)}</c:v></c:tx>${cats.vals.map((_, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${PAL[i % PAL.length]}"/></a:solidFill><a:ln w="19050"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:dPt>`).join('')}${lbl('0.0%', '', 1)}<c:cat>${strC(cats)}</c:cat><c:val>${numC(s)}</c:val></c:ser><c:firstSliceAng val="0"/><c:holeSize val="58"/></c:doughnutChart>`;
  } else {
    plot = `<c:barChart><c:barDir val="${barH ? 'bar' : 'col'}"/><c:grouping val="${apil ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>${series.map((s, i) => `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${X(s.n)}</c:v></c:tx><c:spPr><a:solidFill><a:srgbClr val="${PAL[i % PAL.length]}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>${apil && i ? '' : lbl('#,##0', apil ? 'ctr' : 'outEnd')}<c:cat>${strC(cats)}</c:cat><c:val>${numC(s)}</c:val></c:ser>`).join('')}<c:gapWidth val="${barH ? 45 : 70}"/>${apil ? '<c:overlap val="100"/>' : ''}<c:axId val="50010"/><c:axId val="50020"/></c:barChart>`
      + `<c:catAx><c:axId val="50010"/><c:scaling><c:orientation val="${barH ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${barH ? 'l' : 'b'}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln></c:spPr>${txPr(900, '16213E')}<c:crossAx val="50020"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`
      + `<c:valAx><c:axId val="50020"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="${barH ? 1 : 0}"/><c:axPos val="${barH ? 'b' : 'l'}"/>${barH ? '' : '<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E8ECF1"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>'}<c:numFmt formatCode="#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${txPr(900)}<c:crossAx val="50010"/><c:crosses val="${barH ? 'max' : 'autoZero'}"/><c:crossBetween val="between"/></c:valAx>`;
  }
  const leyenda = dona || series.length > 1 ? `<c:legend><c:legendPos val="${dona ? 'r' : 'b'}"/><c:overlay val="0"/>${txPr(900, '16213E')}</c:legend>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:date1904 val="0"/><c:lang val="es-PE"/><c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"/></a:pPr><a:r><a:rPr lang="es-PE" sz="1200" b="1"><a:solidFill><a:srgbClr val="16213E"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${X(ch.titulo)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}</c:plotArea>${leyenda}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="DCE2EA"/></a:solidFill></a:ln></c:spPr>${txPr(900)}</c:chartSpace>`;
}
function xPivot(p, D, cacheId) {
  const nf = D.datos.cols.length, items = p.items, v = p.valores;
  const fields = D.datos.cols.map((c, j) => j === p.fila ? `<pivotField axis="axisRow" showAll="0"><items count="${items.length + 1}">${items.map((_, k) => `<item x="${k}"/>`).join('')}<item t="default"/></items></pivotField>`
    : v.some(x => x.fld === j) ? `<pivotField dataField="1" showAll="0"/>` : `<pivotField showAll="0"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<pivotTableDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" name="TablaDinamica${p.idx}" cacheId="${cacheId}" applyNumberFormats="0" applyBorderFormats="0" applyFontFormats="0" applyPatternFormats="0" applyAlignmentFormats="0" applyWidthHeightFormats="1" dataCaption="Valores" updatedVersion="6" minRefreshableVersion="3" useAutoFormatting="1" itemPrintTitles="1" createdVersion="6" indent="0" outline="1" outlineData="1" multipleFieldFilters="0" rowHeaderCaption="${X(D.datos.cols[p.fila].t)}"><location ref="${p.ref}" firstHeaderRow="${v.length > 1 ? 0 : 1}" firstDataRow="1" firstDataCol="1"/><pivotFields count="${nf}">${fields}</pivotFields><rowFields count="1"><field x="${p.fila}"/></rowFields><rowItems count="${items.length + 1}">${items.map((_, k) => k ? `<i><x v="${k}"/></i>` : '<i><x/></i>').join('')}<i t="grand"><x/></i></rowItems>${v.length > 1 ? `<colFields count="1"><field x="-2"/></colFields><colItems count="${v.length}">${v.map((_, k) => k ? `<i i="${k}"><x v="${k}"/></i>` : '<i><x/></i>').join('')}</colItems>` : '<colItems count="1"><i/></colItems>'}<dataFields count="${v.length}">${v.map(x => `<dataField name="${X(x.n)}" fld="${x.fld}"${x.fn === 'count' ? ' subtotal="count"' : ''} baseField="0" baseItem="0"${x.fmt ? ` numFmtId="${x.fmt}"` : ''}/>`).join('')}</dataFields><pivotTableStyleInfo name="PivotStyleMedium2" showRowHeaders="1" showColHeaders="1" showRowStripes="0" showColStripes="0" showLastColumn="1"/></pivotTableDefinition>`;
}
function xCache(D, pivs) {
  const n = D.datos.filas.length, ref = `A1:${colL(D.datos.cols.length - 1)}${n + 1}`;
  const filaDe = j => pivs.find(p => p.fila === j);
  const campos = D.datos.cols.map((c, j) => { const p = filaDe(j);
    if (p) return `<cacheField name="${X(c.t)}" numFmtId="0"><sharedItems count="${p.items.length}">${p.items.map(x => `<s v="${X(x)}"/>`).join('')}</sharedItems></cacheField>`;
    if (c.f === 'txt') return `<cacheField name="${X(c.t)}" numFmtId="0"><sharedItems/></cacheField>`;
    const vs = D.datos.filas.map(f => +f[j] || 0); return `<cacheField name="${X(c.t)}" numFmtId="0"><sharedItems containsSemiMixedTypes="0" containsString="0" containsNumber="1" minValue="${n ? Math.min(...vs) : 0}" maxValue="${n ? Math.max(...vs) : 0}"/></cacheField>`; }).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<pivotCacheDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" saveData="0" refreshOnLoad="1" createdVersion="6" refreshedVersion="6" minRefreshableVersion="3" recordCount="${n}"><cacheSource type="worksheet"><worksheetSource ref="${ref}" sheet="Datos"/></cacheSource><cacheFields count="${D.datos.cols.length}">${campos}</cacheFields></pivotCacheDefinition>`;
}
// Inserta gráficos y tablas dinámicas nativas en el .xlsx que generó ExcelJS
async function xlsxNativo(buf, graf, pivs, D) {
  const Z = await window.JSZip.loadAsync(buf), rd = p => Z.file(p) ? Z.file(p).async('string') : Promise.resolve(null);
  let ct = await rd('[Content_Types].xml'), wbx = await rd('xl/workbook.xml'), wbr = await rd('xl/_rels/workbook.xml.rels');
  const at = (s, a) => { const m = new RegExp('\\s' + a + '="([^"]*)"').exec(s); return m ? m[1] : null; }, desX = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const rels = {}; (wbr.match(/<Relationship [^>]*>/g) || []).forEach(t => rels[at(t, 'Id')] = at(t, 'Target'));
  const hojas = {}; (wbx.match(/<sheet [^>]*>/g) || []).forEach(t => { const tg = rels[at(t, 'r:id')]; hojas[desX(at(t, 'name'))] = 'xl/' + tg.replace(/^\/?xl\//, ''); });
  const relsDe = f => f.replace(/([^/]+)$/, '_rels/$1.rels');
  const addRel = async (file, id, type, target) => { const rf = relsDe(file); let x = await rd(rf) || '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    x = x.replace('</Relationships>', `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`); Z.file(rf, x); };
  const over = (part, type) => { ct = ct.replace('</Types>', `<Override PartName="${part}" ContentType="${type}"/></Types>`); };
  // gráficos
  let nCh = 0; const porHoja = {};
  graf.forEach(g => (porHoja[g.hoja] = porHoja[g.hoja] || []).push(g));
  for (const [hoja, gs] of Object.entries(porHoja)) {
    const sh = hojas[hoja], shRels = await rd(relsDe(sh)); if (!shRels) continue;
    const dr = (shRels.match(/<Relationship [^>]*drawing"?[^>]*>/g) || []).map(t => at(t, 'Target')).find(Boolean); if (!dr) continue;
    const drawing = 'xl/' + dr.replace(/^\.\.\//, '').replace(/^\/?xl\//, '');
    let dx = await rd(drawing), anc = '';
    for (const g of gs) { nCh++; const rid = 'rIdKch' + nCh;
      Z.file(`xl/charts/chart${nCh}.xml`, xChart(g)); over(`/xl/charts/chart${nCh}.xml`, 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml');
      await addRel(drawing, rid, 'chart', `../charts/chart${nCh}.xml`);
      anc += `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${g.at.c1}</xdr:col><xdr:colOff>76200</xdr:colOff><xdr:row>${g.at.r1 - 1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${g.at.c2}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${g.at.r2 - 1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${200 + nCh}" name="Grafico ${nCh}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${rid}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`; }
    Z.file(drawing, dx.replace('</xdr:wsDr>', anc + '</xdr:wsDr>'));
  }
  // tablas dinámicas (una caché para todas)
  if (pivs.length) {
    const cacheId = 7;
    Z.file('xl/pivotCache/pivotCacheDefinition1.xml', xCache(D, pivs)); over('/xl/pivotCache/pivotCacheDefinition1.xml', 'application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheDefinition+xml');
    wbr = wbr.replace('</Relationships>', '<Relationship Id="rIdKpc1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/pivotCacheDefinition" Target="pivotCache/pivotCacheDefinition1.xml"/></Relationships>');
    const pc = `<pivotCaches><pivotCache cacheId="${cacheId}" r:id="rIdKpc1"/></pivotCaches>`;
    wbx = wbx.includes('<extLst') ? wbx.replace('<extLst', pc + '<extLst') : wbx.replace('</workbook>', pc + '</workbook>');
    const sh = hojas['Tablas dinámicas'];
    for (const p of pivs) {
      Z.file(`xl/pivotTables/pivotTable${p.idx}.xml`, xPivot(p, D, cacheId)); over(`/xl/pivotTables/pivotTable${p.idx}.xml`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.pivotTable+xml');
      await addRel(`xl/pivotTables/pivotTable${p.idx}.xml`, 'rId1', 'pivotCacheDefinition', '../pivotCache/pivotCacheDefinition1.xml');
      await addRel(sh, 'rIdKpt' + p.idx, 'pivotTable', `../pivotTables/pivotTable${p.idx}.xml`);
    }
  }
  Z.file('[Content_Types].xml', ct); Z.file('xl/workbook.xml', wbx); Z.file('xl/_rels/workbook.xml.rels', wbr);
  return Z.generateAsync({type:'arraybuffer', compression:'DEFLATE', compressionOptions:{level:6}});
}
async function aExcel(D) {
  await Promise.all([script(LIB.xls), script(LIB.zip)]);
  const wb = new window.ExcelJS.Workbook(); wb.creator = 'Kipu'; wb.created = new Date(); wb.title = D.meta.titulo; wb.calcProperties.fullCalcOnLoad = true;
  const logoId = D.meta.logo ? wb.addImage({base64:D.meta.logo.src, extension:'png'}) : null, graf = [];
  hojaResumen(wb, D, logoId, graf);
  D.detalles.forEach(det => hojaDetalle(wb, D, det, logoId));
  let pivs = [];
  if (D.pivots.length && D.datos.filas.length) { pivs = hojaPivots(wb, D); hojaDatos(wb, D); }
  const buf = await wb.xlsx.writeBuffer();
  return xlsxNativo(buf, graf, pivs, D);
}

// ---------- PowerPoint ----------
async function aPpt(D) {
  await script(LIB.ppt);
  const m = D.meta, P = new window.PptxGenJS(); P.layout = 'LAYOUT_WIDE'; P.author = 'Kipu'; P.company = m.empresa; P.title = m.titulo + ' · ' + m.periodo;
  const FT = 'Calibri', W = 13.333;
  const logo = m.logo ? {data:m.logo.src, w:m.logo.w, h:m.logo.h} : null, fit = (h, maxW) => { const s = h / logo.h; return {h, w:Math.min(maxW, logo.w * s)}; };
  P.defineSlideMaster({title:'KIPU', background:{color:'FFFFFF'}, objects:[
    {rect:{x:0, y:0, w:W, h:.09, fill:{color:C.navy}}}, {rect:{x:0, y:.09, w:W, h:.035, fill:{color:C.gold}}},
    ...(logo ? [{image:{data:logo.data, x:W - .45 - fit(.62, 1.6).w, y:.3, ...fit(.62, 1.6)}}] : []),
    {line:{x:.5, y:7.0, w:W - 1, h:0, line:{color:C.line, width:.75}}},
    {text:{text:`${m.empresa} · ${m.titulo} · ${m.periodo}`, options:{x:.5, y:7.03, w:10.5, h:.3, fontFace:FT, fontSize:9, color:C.slate}}}],
    slideNumber:{x:W - 1.1, y:7.03, w:.6, h:.3, fontFace:FT, fontSize:9, color:C.slate, align:'right'}});
  const nueva = (titulo, sub) => { const s = P.addSlide({masterName:'KIPU'});
    s.addText(titulo, {x:.5, y:.3, w:10.6, h:.55, fontFace:FT, fontSize:24, bold:true, color:C.ink});
    if (sub) s.addText(sub, {x:.5, y:.82, w:10.6, h:.35, fontFace:FT, fontSize:12, color:C.slate}); return s; };
  // portada
  const p = P.addSlide(); p.background = {color:'FFFFFF'};
  p.addShape(P.ShapeType.rect, {x:0, y:0, w:8.2, h:7.5, fill:{color:C.ink}});
  p.addShape(P.ShapeType.rect, {x:8.2, y:0, w:.08, h:7.5, fill:{color:C.gold}});
  p.addText(m.empresa, {x:.7, y:1.1, w:7, h:.5, fontFace:FT, fontSize:16, bold:true, color:'C9D3E8'});
  p.addText(m.titulo, {x:.7, y:1.85, w:7.2, h:1.4, fontFace:FT, fontSize:40, bold:true, color:'FFFFFF', valign:'top'});
  p.addText(m.periodo, {x:.7, y:3.35, w:7.2, h:.5, fontFace:FT, fontSize:18, color:C.gold});
  p.addText([m.ruc && 'RUC ' + m.ruc, m.obra && 'Obra: ' + m.obra, [m.dir, m.dist].filter(Boolean).join(' · ')].filter(Boolean).join('\n'), {x:.7, y:4.4, w:7.2, h:1.2, fontFace:FT, fontSize:12, color:'C9D3E8', valign:'top', paraSpaceAfter:4});
  p.addText('Generado con Kipu · ' + m.generado, {x:.7, y:6.6, w:7, h:.35, fontFace:FT, fontSize:10, color:'8C9AB8'});
  if (logo) { const f = {h:Math.min(2.8, 2.8 * logo.h / Math.max(logo.w, logo.h)), w:Math.min(3.6, 2.8 * logo.w / Math.max(logo.w, logo.h))}; p.addImage({data:logo.data, x:8.28 + (5.05 - f.w) / 2, y:(7.5 - f.h) / 2, w:f.w, h:f.h}); }
  else p.addText('KIPU', {x:8.28, y:3.2, w:5.05, h:1, align:'center', fontFace:FT, fontSize:44, bold:true, color:C.navy});
  // indicadores
  const k = nueva('Resumen ejecutivo', m.periodo + (m.obra ? ' · Obra: ' + m.obra : ''));
  const kw = (W - 1 - .3 * 3) / 4;
  D.kpis.forEach((x, i) => { const cx = .5 + (i % 4) * (kw + .3), cy = 1.55 + Math.floor(i / 4) * 2.45;
    k.addShape(P.ShapeType.roundRect, {x:cx, y:cy, w:kw, h:2.1, fill:{color:x.d ? 'EAF0FB' : C.soft}, line:{color:x.d ? 'C7D4F0' : 'E6EAF0', width:.75}, rectRadius:.08});
    k.addShape(P.ShapeType.rect, {x:cx, y:cy + .25, w:.06, h:1.6, fill:{color:x.d ? C.navy : C.gold}, line:{color:x.d ? C.navy : C.gold}});
    k.addText(x.l, {x:cx + .25, y:cy + .2, w:kw - .4, h:.4, fontFace:FT, fontSize:13, color:C.slate});
    k.addText(x.f === 'S/' ? soles(x.v) : fv(x.v, x.f), {x:cx + .25, y:cy + .65, w:kw - .4, h:.75, fontFace:FT, fontSize:x.f === 'S/' && x.v >= 1e6 ? 22 : 26, bold:true, color:x.d ? C.navy : C.ink, fit:'shrink'});
    if (x.s) k.addText(x.s, {x:cx + .25, y:cy + 1.42, w:kw - .4, h:.5, fontFace:FT, fontSize:10.5, color:C.slate, valign:'top'}); });
  const chOpts = (ch, extra = {}) => ({fontFace:FT, showTitle:false, chartColors:PAL.slice(0, Math.max(ch.series.length, ch.tipo === 'dona' ? ch.cats.length : 1)),
    catAxisLabelFontFace:FT, valAxisLabelFontFace:FT, catAxisLabelFontSize:11, valAxisLabelFontSize:10, catAxisLabelColor:C.ink, valAxisLabelColor:C.slate,
    valGridLine:{color:'E8ECF1', size:.75}, catGridLine:{style:'none'}, valAxisLabelFormatCode:'#,##0', dataLabelFormatCode:'#,##0', dataLabelFontSize:10, dataLabelFontFace:FT, ...extra});
  const grafico = (s, ch, x, y, w, h) => {
    s.addText(ch.titulo, {x, y, w, h:.4, fontFace:FT, fontSize:14, bold:true, color:C.ink});
    const data = ch.series.map(se => ({name:se.n, labels:ch.cats, values:se.vals.map(v => r2(v))}));
    if (ch.tipo === 'dona') s.addChart(P.ChartType.doughnut, data, chOpts(ch, {x, y:y + .4, w, h:h - .4, holeSize:58, showPercent:true, showValue:false, showLegend:true, legendPos:'r', legendFontSize:12, legendFontFace:FT, dataLabelColor:'FFFFFF', dataLabelFormatCode:'0.0%'}));
    else s.addChart(P.ChartType.bar, data, chOpts(ch, {x, y:y + .4, w, h:h - .4, barDir:ch.tipo === 'barH' ? 'bar' : 'col', barGrouping:ch.tipo === 'colApil' ? 'stacked' : 'clustered', barGapWidthPct:ch.tipo === 'barH' ? 45 : 70,
      showValue:true, dataLabelPosition:ch.tipo === 'colApil' ? 'ctr' : 'outEnd', dataLabelColor:ch.tipo === 'colApil' ? 'FFFFFF' : C.ink, showLegend:ch.series.length > 1, legendPos:'b', legendFontSize:11, legendFontFace:FT,
      catAxisOrientation:ch.tipo === 'barH' ? 'maxMin' : 'minMax', valAxisHidden:ch.tipo === 'barH', valGridLine:ch.tipo === 'barH' ? {style:'none'} : {color:'E8ECF1', size:.75}}));
  };
  const tablaP = (s, T, x, y, w, maxFilas = 14, fs = 11, rowH = .3) => {
    const head = T.cols.map((c, j) => ({text:c.t, options:{bold:true, color:'FFFFFF', fill:{color:C.navy}, align:j ? 'right' : 'left', valign:'middle'}}));
    const filas = T.filas.slice(0, maxFilas).map(f => T.cols.map((c, j) => ({text:fv(f[c.k], c.f), options:{align:j && c.f !== 'txt' ? 'right' : 'left', color:C.ink}})));
    if (T.total) filas.push(T.cols.map((c, j) => ({text:!j ? 'Total' : c.f === 'pct' ? '100.0%' : ['txt', 'fecha'].includes(c.f) ? '' : fv(T.filas.reduce((a, f) => a + (+f[c.k] || 0), 0), c.f), options:{bold:true, align:j ? 'right' : 'left', fill:{color:C.soft}, color:C.ink}})));
    const tw = T.cols.reduce((a, c) => a + c.w, 0);
    s.addTable([head, ...filas], {x, y, w, colW:T.cols.map(c => c.w / tw * w), fontFace:FT, fontSize:fs, border:{type:'solid', pt:.5, color:'E1E6ED'}, rowH, margin:.06, autoPage:false});
  };
  const ch = id => D.charts.find(c => c.id === id && c.cats.length);
  if (m.tipo === 'planilla') {
    let s = nueva('Costo laboral', 'Cuánto cuesta la planilla y cómo se reparte'); if (ch('c1')) grafico(s, ch('c1'), .5, 1.4, 6.6, 5.4); if (ch('c2')) grafico(s, ch('c2'), 7.3, 1.4, 5.55, 5.4);
    s = nueva('Costo por categoría', 'Operarios, oficiales y peones'); tablaP(s, D.tablas.porCat, .5, 1.5, W - 1, 10, 15, .55);
    const yN = 1.5 + (D.tablas.porCat.filas.length + 2) * .55 + .45;
    s.addShape(P.ShapeType.roundRect, {x:.5, y:yN, w:W - 1, h:1.25, fill:{color:'EAF0FB'}, line:{color:'C7D4F0', width:.75}, rectRadius:.08});
    s.addText([{text:'De cada S/ 100 de costo laboral, ', options:{}}, {text:`S/ ${(D.totales.neto / (D.totales.costo || 1) * 100).toFixed(1)} llegan al trabajador`, options:{bold:true, color:C.navy}},
      {text:`, S/ ${(D.totales.desc / (D.totales.costo || 1) * 100).toFixed(1)} se retienen (pensiones, CONAFOVICER y otros) y S/ ${(D.totales.aportes / (D.totales.costo || 1) * 100).toFixed(1)} son aportes del empleador. Costo total: ${soles(D.totales.costo)}.`, options:{}}],
      {x:.8, y:yN + .1, w:W - 1.6, h:1.05, fontFace:FT, fontSize:16, color:C.ink, valign:'middle'});
    s = nueva('Remuneraciones', 'Conceptos pagados según el régimen de construcción civil'); if (ch('c3')) grafico(s, ch('c3'), .5, 1.4, 6.9, 5.4); tablaP(s, D.tablas.ingresos, 7.6, 1.8, 5.25, 15, 10.5);
    s = nueva('Descuentos y pensiones', 'Retenciones al trabajador, sistema de pensiones y aportes del empleador'); if (ch('c4')) grafico(s, ch('c4'), .5, 1.4, 6.2, 3.85);
    tablaP(s, D.tablas.pensiones, .5, 5.35, 6.2, 6, 10.5); tablaP(s, D.tablas.descuentos, 7.0, 1.8, 5.85, 11, 11);
    tablaP(s, D.tablas.aportes, 7.0, 2.25 + (D.tablas.descuentos.filas.length + 2) * .3, 5.85, 3, 11);
    if (D.tablas.semanas && ch('c6')) { s = nueva('Evolución semanal', 'Semanas del mes'); grafico(s, ch('c6'), .5, 1.4, W - 1, 3.6); tablaP(s, D.tablas.semanas, .5, 5.15, W - 1, 6, 10.5); }
  }
  let s = nueva('Montos a abonar por banco', 'Neto a depositar en las cuentas de los trabajadores'); if (ch('c5')) grafico(s, ch('c5'), .5, 1.4, 7.2, Math.min(5.4, 1.2 + D.tablas.bancos.filas.length * .55));
  tablaP(s, D.tablas.bancos, 8.0, 1.8, 4.85, 12, 11.5);
  // detalle por trabajador, 14 por lámina
  const det = D.detalles.find(d => d.id === (m.tipo === 'abonos' ? 'abonos' : 'calculo')), dcols = m.tipo === 'abonos'
    ? [['N°', x => x.n, 'int', .5], ['Apellidos y nombres', x => x.o.nombres, 'txt', 4.2], ['DNI', x => x.o.dni, 'txt', 1.2], ['Ocupación', x => (CATS[x.o.cat] || '').toUpperCase(), 'txt', 1.3], ['Banco', x => x.o.banco || '', 'txt', 1.6], ['N° de cuenta', x => x.o.cuenta || '', 'txt', 2.4], ['Monto', x => x.R.neto, 'mon', 1.13]]
    : [['N°', x => x.n, 'int', .5], ['Apellidos y nombres', x => x.o.nombres, 'txt', 3.6], ['Ocupación', x => (CATS[x.o.cat] || '').toUpperCase(), 'txt', 1.15], ['Días', x => x.R.dias, 'n', .65], ['Horas', x => x.R.horas, 'h', .75],
      ['Remuneración', x => x.R.bruto, 'mon', 1.35], ['Descuentos', x => x.R.desc, 'mon', 1.2], ['Neto a pagar', x => x.R.neto, 'mon', 1.3], ['Aportes', x => x.aportes, 'mon', 1.05], ['Costo laboral', x => x.costo, 'mon', 1.28]];
  const N = 14, paginas = Math.ceil(det.filas.length / N);
  for (let i = 0; i < paginas; i++) {
    const sd = nueva(det.titulo + ' · detalle', `Trabajadores ${i * N + 1} al ${Math.min(det.filas.length, (i + 1) * N)} de ${det.filas.length}`);
    const head = dcols.map(([t], j) => ({text:t, options:{bold:true, color:'FFFFFF', fill:{color:C.navy}, align:j > 1 && dcols[j][2] !== 'txt' ? 'right' : 'left'}}));
    const rows = det.filas.slice(i * N, (i + 1) * N).map(x => dcols.map(([, v, f], j) => ({text:fv(v(x), f, f === 'mon'), options:{align:j > 1 && f !== 'txt' ? 'right' : 'left', color:C.ink, bold:j === dcols.length - 1 || (m.tipo !== 'abonos' && j === 7)}})));
    if (i === paginas - 1) rows.push(dcols.map(([t, v, f], j) => ({text:j === 1 ? 'TOTAL' : j > 1 && f !== 'txt' && f !== 'int' ? fv(det.filas.reduce((a, x) => a + (+v(x) || 0), 0), f) : '', options:{bold:true, color:'FFFFFF', fill:{color:C.ink}, align:j > 1 ? 'right' : 'left'}})));
    sd.addTable([head, ...rows], {x:.5, y:1.35, w:W - 1, colW:dcols.map(c => c[3] / dcols.reduce((a, c2) => a + c2[3], 0) * (W - 1)), fontFace:FT, fontSize:11, rowH:.34, border:{type:'solid', pt:.5, color:'E1E6ED'}, margin:.04, autoPage:false});
  }
  // PptxGenJS guarda sin comprimir fuera de Node: se vuelve a empaquetar con DEFLATE (el archivo queda ~10 veces más liviano)
  const crudo = await P.write({outputType:'arraybuffer'}), Z = await window.JSZip.loadAsync(crudo);
  return Z.generateAsync({type:'arraybuffer', compression:'DEFLATE', compressionOptions:{level:6}});
}

// ---------- PDF ----------
async function aPdf(D) {
  await script(LIB.pdf); await script(LIB.tab);
  const m = D.meta, vertical = m.tipo === 'abonos';
  const doc = new window.jspdf.jsPDF({orientation:vertical ? 'portrait' : 'landscape', unit:'mm', format:'a4', compress:true});
  const PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight(), M = 12, rgb = h => hex2rgb(h);
  const logoOk = m.logo && m.logo.src;
  const pintadas = new Set([1]);
  const cab = (titulo) => { const pg = doc.internal.getCurrentPageInfo().pageNumber; if (pintadas.has(pg)) return; pintadas.add(pg);
    if (logoOk) { const h = 11, w = Math.min(28, m.logo.w * h / m.logo.h); doc.addImage(m.logo.src, 'PNG', M, 6, w, h, 'logo', 'FAST'); }
    const x0 = logoOk ? M + Math.min(28, m.logo.w * 11 / m.logo.h) + 4 : M;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...rgb(C.ink)); doc.text(m.empresa, x0, 10.5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...rgb(C.slate)); doc.text([m.ruc && 'RUC ' + m.ruc, m.obra && 'Obra: ' + m.obra].filter(Boolean).join('  ·  '), x0, 15);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...rgb(C.navy)); doc.text(titulo, PW - M, 10.5, {align:'right'});
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...rgb(C.slate)); doc.text(m.periodo, PW - M, 15, {align:'right'});
    doc.setDrawColor(...rgb(C.gold)); doc.setLineWidth(.6); doc.line(M, 19.5, PW - M, 19.5);
  };
  const seccion = (t, y) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...rgb(C.ink)); doc.text(t, M, y); return y + 3; };
  const pngs = {}; for (const ch of D.charts.filter(c => c.cats.length)) { const H = altoChart(ch); pngs[ch.id] = {src:await svgPng(svgChart(ch, 640, H), 640, H), r:H / 640}; }
  const graf = (id, x, y, w) => { const ch = D.charts.find(c => c.id === id), im = pngs[id]; if (!ch || !im) return y;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...rgb(C.ink)); doc.text(ch.titulo, x, y + 4);
    doc.setDrawColor(...rgb(C.line)); doc.setLineWidth(.2); doc.roundedRect(x, y + 6, w, w * im.r + 4, 2, 2, 'S');
    doc.addImage(im.src, 'PNG', x + 1.5, y + 8, w - 3, (w - 3) * im.r, id, 'FAST'); return y + 6 + w * im.r + 4; };
  const tabla = (T, x, y, w, fs = 8) => { if (!T || !T.filas.length) return y;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...rgb(C.ink)); doc.text(T.titulo, x, y + 4);
    const tw = T.cols.reduce((a, c) => a + c.w, 0);
    doc.autoTable({startY:y + 6, margin:{left:x, right:PW - x - w, top:24}, tableWidth:w, theme:'plain',
      head:[T.cols.map(c => c.t)], body:T.filas.map(f => T.cols.map(c => fv(f[c.k], c.f))),
      foot:T.total ? [T.cols.map((c, j) => !j ? 'Total' : c.f === 'pct' ? '100.0%' : ['txt', 'fecha'].includes(c.f) ? '' : fv(T.filas.reduce((a, f) => a + (+f[c.k] || 0), 0), c.f))] : undefined,
      styles:{font:'helvetica', fontSize:fs, cellPadding:{top:1.3, bottom:1.3, left:1.6, right:1.6}, textColor:rgb(C.ink), lineColor:rgb('E1E6ED'), lineWidth:{bottom:.15}},
      headStyles:{fillColor:rgb(C.navy), textColor:255, fontStyle:'bold', halign:'center', valign:'middle'}, footStyles:{fillColor:rgb(C.soft), textColor:rgb(C.ink), fontStyle:'bold'},
      columnStyles:Object.fromEntries(T.cols.map((c, j) => [j, {cellWidth:c.w / tw * w, halign:j && c.f !== 'txt' ? 'right' : 'left'}])),
      didParseCell:d => { if (d.section !== 'body' && d.column.index && T.cols[d.column.index].f !== 'txt') d.cell.styles.halign = 'right'; if (d.section === 'head') d.cell.styles.halign = d.column.index ? 'right' : 'left'; },
      didDrawPage:() => cab(m.titulo)});
    return doc.lastAutoTable.finalY; };
  // portada / resumen
  doc.setFillColor(...rgb(C.ink)); doc.rect(0, 0, PW, vertical ? 58 : 50, 'F'); doc.setFillColor(...rgb(C.gold)); doc.rect(0, vertical ? 58 : 50, PW, 1.2, 'F');
  let x0 = M;
  if (logoOk) { const h = 30, w = Math.min(42, m.logo.w * h / m.logo.h); doc.setFillColor(255, 255, 255); doc.roundedRect(M, 10, w + 6, h + 6, 2.5, 2.5, 'F'); doc.addImage(m.logo.src, 'PNG', M + 3, 13, w, h, 'logo', 'FAST'); x0 = M + w + 14; }
  doc.setTextColor(201, 211, 232); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(m.empresa, x0, 17);
  doc.setTextColor(255, 255, 255); doc.setFontSize(vertical ? 20 : 24); doc.text(m.titulo, x0, vertical ? 27 : 28);
  doc.setTextColor(...rgb(C.gold)); doc.setFont('helvetica', 'normal'); doc.setFontSize(11.5); doc.text(doc.splitTextToSize(m.periodo, PW - x0 - M), x0, vertical ? 35 : 36);
  doc.setTextColor(201, 211, 232); doc.setFontSize(8.5); doc.text([m.ruc && 'RUC ' + m.ruc, m.obra && 'Obra: ' + m.obra, [m.dir, m.dist].filter(Boolean).join(' · ')].filter(Boolean).join('   ·   '), x0, vertical ? 48 : 43, {maxWidth:PW - x0 - M});
  // indicadores
  const porFila = vertical ? 2 : 4, gap = 5, kw = (PW - 2 * M - gap * (porFila - 1)) / porFila, kh = 21; let y = (vertical ? 58 : 50) + 8;
  D.kpis.forEach((k, i) => { const cx = M + (i % porFila) * (kw + gap), cy = y + Math.floor(i / porFila) * (kh + 4);
    doc.setFillColor(...rgb(k.d ? 'EAF0FB' : C.soft)); doc.roundedRect(cx, cy, kw, kh, 2, 2, 'F'); doc.setFillColor(...rgb(k.d ? C.navy : C.gold)); doc.rect(cx, cy + 3, 1.1, kh - 6, 'F');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...rgb(C.slate)); doc.text(k.l, cx + 5, cy + 6);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(...rgb(k.d ? C.navy : C.ink)); doc.text(k.f === 'S/' ? soles(k.v) : fv(k.v, k.f), cx + 5, cy + 13.5);
    if (k.s) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...rgb(C.slate)); doc.text(doc.splitTextToSize(k.s, kw - 8)[0], cx + 5, cy + 18.3); } });
  y += Math.ceil(D.kpis.length / porFila) * (kh + 4) + 3;
  if (m.tipo === 'planilla') {
    const cw = (PW - 2 * M - 8) / 2; graf('c1', M, y, cw); graf('c2', M + cw + 8, y, cw);
    doc.addPage(); cab(m.titulo); y = tabla(D.tablas.porCat, M, 23, PW - 2 * M, 8.5) + 5;
    graf('c3', M, y, cw); graf('c4', M + cw + 8, y, cw);
    doc.addPage(); cab(m.titulo); const tw3 = (PW - 2 * M - 12) / 3;
    const a = tabla(D.tablas.ingresos, M, 23, tw3), b = tabla(D.tablas.descuentos, M + tw3 + 6, 23, tw3), c = tabla(D.tablas.pensiones, M + 2 * (tw3 + 6), 23, tw3);
    const d = tabla(D.tablas.aportes, M + 2 * (tw3 + 6), c + 5, tw3); y = Math.max(a, b, d) + 6;
    if (y > PH - 70) { doc.addPage(); cab(m.titulo); y = 23; }
    tabla(D.tablas.bancos, M, y, tw3); graf('c5', M + tw3 + 6, y, Math.min(2 * tw3 + 6, (PH - y - 22) / (pngs.c5 ? pngs.c5.r : .5)));
    if (D.tablas.semanas) { doc.addPage(); cab(m.titulo); y = tabla(D.tablas.semanas, M, 23, PW - 2 * M, 8.5) + 5; graf('c6', M + (PW - 2 * M) * .15, y, (PW - 2 * M) * .7); }
  } else {
    const yb = tabla(D.tablas.bancos, M, y, PW - 2 * M, 9); graf('c5', M, yb + 6, PW - 2 * M);
  }
  // detalle
  for (const det of D.detalles) {
    if (m.tipo === 'abonos' && det.id !== 'abonos') continue;
    const cols = det.cols.filter(c => c.pdf !== 0 && !(c.g === 'Pago'));
    const partes = det.id === 'calculo' ? [['Tareo y asistencia', ['Tareo (horas)', 'Asistencia']], ['Remuneraciones', ['Remuneraciones']], ['Descuentos, neto y aportes', ['Descuentos y retenciones', 'Neto', 'Aportes del empleador', 'Costo']]] : [[null, null]];
    for (const [sub, gs] of partes) {
      const cs = gs ? cols.filter(c => c.fijo || (c.g === 'Trabajador' && gs.includes('Tareo (horas)') && ['Ocupación', 'Jornal básico', 'Semanas', 'F. ingreso'].includes(c.t)) || gs.includes(c.g)) : cols;
      doc.addPage(); cab(m.titulo); seccion(det.titulo + (sub ? ' · ' + sub : ''), 26);
      const tw = cs.reduce((a, c) => a + c.w, 0), W2 = PW - 2 * M, fs = cs.length > 22 ? 6 : cs.length > 16 ? 6.8 : 7.6;
      const grupos = []; cs.forEach(c => { const l = grupos[grupos.length - 1]; if (l && l.g === c.g) l.n++; else grupos.push({g:c.g, n:1}); });
      const head = [];
      if (gs) head.push(grupos.map(g => ({content:g.g === 'Trabajador' ? '' : g.g.toUpperCase(), colSpan:g.n, styles:{fillColor:rgb((GRUPO[g.g] || [C.navy])[0]), textColor:255, halign:'center', fontStyle:'bold'}})));
      head.push(cs.map(c => ({content:c.t, styles:{fillColor:rgb(gs ? (GRUPO[c.g] || [, C.soft])[1] : C.navy), textColor:gs ? rgb((GRUPO[c.g] || [C.navy])[0]) : 255}})));
      doc.autoTable({startY:30, margin:{left:M, right:M, top:24, bottom:14}, theme:'grid', head, showHead:'everyPage',
        body:det.filas.map(f => cs.map(c => fv(c.v(f), c.f, true))),
        foot:det.total ? [cs.map(c => c.nombre ? 'TOTALES (' + det.filas.length + ')' : ['txt', 'fecha'].includes(c.f) || ['N°', 'Jornal básico', 'Hijos'].includes(c.t) ? '' : fv(det.filas.reduce((a, f) => a + (+c.v(f) || 0), 0), c.f))] : undefined, showFoot:'lastPage',
        styles:{font:'helvetica', fontSize:fs, cellPadding:{top:1, bottom:1, left:1.1, right:1.1}, textColor:rgb(C.ink), lineColor:rgb('E1E6ED'), lineWidth:.12, overflow:'ellipsize'},
        headStyles:{fontStyle:'bold', halign:'center', valign:'middle', fontSize:fs - .3, overflow:'linebreak'}, footStyles:{fillColor:rgb(C.ink), textColor:255, fontStyle:'bold'},
        columnStyles:Object.fromEntries(cs.map((c, j) => [j, {cellWidth:c.w / tw * W2, halign:c.f === 'txt' && !c.nombre ? 'center' : c.f === 'txt' ? 'left' : c.f === 'fecha' ? 'center' : 'right', fontStyle:c.fuerte ? 'bold' : 'normal', fillColor:c.g === 'Neto' ? rgb(GRUPO.Neto[1]) : undefined}])),
        didParseCell:d => { if (d.section === 'foot') d.cell.styles.halign = cs[d.column.index].nombre ? 'left' : 'right'; },
        didDrawPage:() => cab(m.titulo)});
      if (det.firmas) { let yf = doc.lastAutoTable.finalY + 28; if (yf > PH - 20) { doc.addPage(); cab(m.titulo); yf = 60; }
        doc.setDrawColor(...rgb(C.ink)); doc.setLineWidth(.3); doc.line(M + 10, yf, M + 75, yf); doc.line(PW - M - 75, yf, PW - M - 10, yf);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...rgb(C.slate)); doc.text('Elaborado por', M + 42.5, yf + 5, {align:'center'}); doc.text('V° B° Gerencia', PW - M - 42.5, yf + 5, {align:'center'}); }
    }
  }
  const n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...rgb(C.slate));
    doc.text(`Generado con Kipu · ${m.generado}${m.norma ? ' · ' + m.norma : ''}`, M, PH - 6); doc.text(`Página ${i} de ${n}`, PW - M, PH - 6, {align:'right'}); }
  return doc.output('arraybuffer');
}

// ---------- HTML ----------
function aHtml(D) {
  const m = D.meta, logo = m.logo ? `<img class="logo" src="${m.logo.src}" alt="Logo de ${X(m.empresa)}">` : '';
  const kpis = D.kpis.map(k => `<div class="kpi${k.d ? ' dest' : ''}"><span>${X(k.l)}</span><strong>${X(k.f === 'S/' ? soles(k.v) : fv(k.v, k.f))}</strong>${k.s ? `<em>${X(k.s)}</em>` : ''}</div>`).join('');
  const cuadro = T => !T || !T.filas.length ? '' : `<figure class="card tabla"><figcaption>${X(T.titulo)}</figcaption><div class="scroll"><table><thead><tr>${T.cols.map(c => `<th class="${c.f === 'txt' ? '' : 'n'}">${X(c.t)}</th>`).join('')}</tr></thead><tbody>${T.filas.map(f => `<tr>${T.cols.map(c => `<td class="${c.f === 'txt' ? '' : 'n'}">${X(fv(f[c.k], c.f))}</td>`).join('')}</tr>`).join('')}</tbody>${T.total ? `<tfoot><tr>${T.cols.map((c, j) => `<td class="${j ? 'n' : ''}">${!j ? 'Total' : c.f === 'pct' ? '100.0%' : ['txt', 'fecha'].includes(c.f) ? '' : X(fv(T.filas.reduce((a, f) => a + (+f[c.k] || 0), 0), c.f))}</td>`).join('')}</tr></tfoot>` : ''}</table></div></figure>`;
  const grafico = id => { const ch = D.charts.find(c => c.id === id); if (!ch || !ch.cats.length) return ''; const H = altoChart(ch);
    return `<figure class="card graf"><figcaption>${X(ch.titulo)}</figcaption>${svgChart(ch, 640, H)}</figure>`; };
  const detalle = det => { const gs = []; det.cols.forEach(c => { const l = gs[gs.length - 1]; if (l && l.g === c.g) l.n++; else gs.push({g:c.g, n:1}); });
    const conG = det.cols.some(c => c.g), fijos = det.cols.filter(c => c.fijo).length;
    return `<div class="det-bar"><input type="search" placeholder="Buscar por nombre o DNI" aria-label="Buscar en ${X(det.titulo)}" data-buscar="${det.id}"><span class="muted" data-cuenta="${det.id}">${det.filas.length} trabajadores</span></div>
    <div class="scroll det" data-fijos="${fijos}"><table id="t-${det.id}" class="${conG ? 'grupos' : ''}"><thead>${conG ? `<tr class="g">${gs.map(g => `<th colspan="${g.n}" style="--g:#${(GRUPO[g.g] || [C.navy])[0]}">${X(g.g === 'Trabajador' ? 'Datos del trabajador' : g.g)}</th>`).join('')}</tr>` : ''}
    <tr>${det.cols.map((c, j) => `<th data-col="${j}" data-f="${c.f}" class="${c.f === 'txt' ? '' : 'n'}${c.fijo ? ' fijo' : ''}" style="--g:#${(GRUPO[c.g] || [C.navy])[0]};--s:#${(GRUPO[c.g] || [, C.soft])[1]}" title="Ordenar">${X(c.t)}</th>`).join('')}</tr></thead>
    <tbody>${det.filas.map(f => `<tr data-q="${X(((f.o.nombres || '') + ' ' + (f.o.dni || '')).toLowerCase())}">${det.cols.map(c => { const v = c.v(f); return `<td class="${c.f === 'txt' ? '' : 'n'}${c.fijo ? ' fijo' : ''}${c.fuerte ? ' b' : ''}${c.g === 'Neto' ? ' neto' : ''}" data-v="${c.f === 'txt' ? X(v || '') : c.f === 'fecha' ? (v || '') : (+v || 0)}">${X(fv(v, c.f, true))}</td>`; }).join('')}</tr>`).join('')}</tbody>
    ${det.total ? `<tfoot><tr>${det.cols.map(c => { const suma = !c.nombre && !['txt', 'fecha'].includes(c.f) && !['N°', 'Jornal básico', 'Hijos'].includes(c.t);
      return `<td class="${c.f === 'txt' ? '' : 'n'}${c.fijo ? ' fijo' : ''}"${suma ? ` data-suma="${c.f}"` : ''}>${c.nombre ? 'TOTALES' : suma ? X(fv(det.filas.reduce((a, f) => a + (+c.v(f) || 0), 0), c.f)) : ''}</td>`; }).join('')}</tr></tfoot>` : ''}</table></div>`; };
  const secs = [['resumen', 'Resumen'], ...D.detalles.filter(d => m.tipo === 'planilla' || d.id === 'abonos').map(d => [d.id, d.titulo])];
  const resumen = m.tipo === 'planilla' ? `
    <div class="grid2">${grafico('c1')}${grafico('c2')}</div>
    ${cuadro(D.tablas.porCat)}
    <div class="grid2">${grafico('c3')}${grafico('c4')}</div>
    <div class="grid3">${cuadro(D.tablas.ingresos)}${cuadro(D.tablas.descuentos)}<div class="pila">${cuadro(D.tablas.pensiones)}${cuadro(D.tablas.aportes)}</div></div>
    ${D.tablas.semanas ? `${grafico('c6')}${cuadro(D.tablas.semanas)}` : ''}
    <div class="grid2">${cuadro(D.tablas.bancos)}${grafico('c5')}</div>` : `<div class="grid2">${cuadro(D.tablas.bancos)}${grafico('c5')}</div>`;
  return `<!doctype html>
<html lang="es-PE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${X(m.titulo + ' · ' + m.periodo + ' · ' + m.empresa)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:#F5F7FB;--card:#fff;--ink:#16213E;--ink2:#334155;--muted:#5B6675;--line:#DCE2EA;--navy:#1F3F99;--gold:#C9A227;--soft:#F3F6FC;--ok:#2E7D4F}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 "IBM Plex Sans","Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums}
.top{background:var(--ink);color:#fff;border-bottom:4px solid var(--gold)}
.top .in{max-width:1440px;margin:0 auto;padding:22px 24px 20px;display:flex;gap:22px;align-items:center;flex-wrap:wrap}
.logo{height:84px;width:auto;max-width:180px;background:#fff;border-radius:12px;padding:7px;object-fit:contain}
.top h1{margin:2px 0 4px;font-size:clamp(22px,3vw,32px);line-height:1.15;letter-spacing:-.02em}
.top .emp{color:#C9D3E8;font-weight:600;font-size:14px}.top .per{color:var(--gold);font-size:16px;font-weight:500}
.top .meta{color:#AEB9D1;font-size:12.5px;margin-top:6px}
.top .acc{margin-left:auto;display:flex;gap:8px}
.btn{font:inherit;font-size:13px;font-weight:600;border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff;border-radius:8px;padding:8px 14px;cursor:pointer}
.btn:hover{background:rgba(255,255,255,.1)}
nav.tabs{position:sticky;top:0;z-index:5;background:rgba(245,247,251,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
nav.tabs .in{max-width:1440px;margin:0 auto;padding:0 24px;display:flex;gap:4px;overflow-x:auto}
nav.tabs button{font:inherit;font-weight:600;font-size:13.5px;color:var(--muted);background:none;border:0;border-bottom:3px solid transparent;padding:12px 14px;cursor:pointer;white-space:nowrap}
nav.tabs button[aria-selected=true]{color:var(--navy);border-bottom-color:var(--navy)}
main{max-width:1440px;margin:0 auto;padding:22px 24px 40px}
section[hidden]{display:none}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:18px}
.kpi{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--gold);border-radius:12px;padding:14px 16px}
.kpi.dest{border-left-color:var(--navy);background:#EEF2FB}
.kpi span{display:block;color:var(--muted);font-size:12.5px}.kpi strong{display:block;font-size:24px;letter-spacing:-.01em;margin:2px 0}.kpi.dest strong{color:var(--navy)}
.kpi em{font-style:normal;color:var(--muted);font-size:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;margin:0 0 16px;padding:14px 16px;min-width:0}
figcaption{font-weight:600;font-size:15px;margin-bottom:10px}
.graf svg{width:100%;height:auto;display:block}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:16px}
.grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:16px;align-items:start}
.pila>.card:last-child{margin-bottom:0}
.scroll{overflow:auto}
table{border-collapse:collapse;width:100%;font-size:13px}
th{background:var(--navy);color:#fff;font-weight:600;text-align:left;padding:8px 10px;font-size:12.5px;vertical-align:bottom}
td{padding:7px 10px;border-bottom:1px solid #E8ECF1;white-space:nowrap}
.n{text-align:right}
tfoot td{font-weight:700;background:var(--soft);border-top:2px solid var(--navy)}
.det-bar{display:flex;gap:12px;align-items:center;margin-bottom:10px;flex-wrap:wrap}
.det-bar input{font:inherit;padding:8px 12px;border:1px solid #9AA6B5;border-radius:8px;min-width:min(320px,100%);background:#fff}
.muted{color:var(--muted);font-size:12.5px}
.det{max-height:calc(100vh - 170px);border:1px solid var(--line);border-radius:12px;background:#fff}
.det table{font-size:12.5px;width:max-content;min-width:100%}
.det thead th{position:sticky;top:0;z-index:2;background:var(--s,#EEF2FB);color:var(--g,#1F3F99);border-bottom:2px solid var(--g,#1F3F99);border-right:1px solid #fff;text-align:center;cursor:pointer;white-space:normal;min-width:64px;line-height:1.2}
.det table:not(.grupos) thead th{background:var(--navy);color:#fff}
.det thead tr.g th{background:var(--g);color:#fff;cursor:default;text-transform:uppercase;font-size:11px;letter-spacing:.04em;border-bottom:0}
.det table.grupos thead tr:nth-child(2) th{top:31px}
.det td{padding:6px 9px;border-right:1px solid #F0F2F5}
.det td.fijo,.det th.fijo{position:sticky;left:var(--x,0);z-index:1;background:#fff}
.det th.fijo{z-index:3}
.det tbody tr:hover td{background:#F7F9FD}
.det td.b{font-weight:600}.det td.neto{background:#E7F4EC;font-weight:700;color:#1D5C38}
.det tfoot td{position:sticky;bottom:0;background:var(--ink);color:#fff;border-top:0}
.det tfoot td.fijo{background:var(--ink);z-index:2}
th[aria-sort=ascending]::after{content:" ▲";font-size:9px}th[aria-sort=descending]::after{content:" ▼";font-size:9px}
footer{max-width:1440px;margin:0 auto;padding:0 24px 30px;color:var(--muted);font-size:12px}
@media (max-width:640px){.top .in,main,nav.tabs .in{padding-left:16px;padding-right:16px}.logo{height:64px}.top .acc{margin-left:0}}
@media print{@page{size:A4 landscape;margin:10mm}body{background:#fff;font-size:11px}nav.tabs,.top .acc,.det-bar{display:none}section[hidden]{display:block}
 section{break-before:page}section:first-of-type{break-before:auto}.card{break-inside:avoid}.det{max-height:none;overflow:visible;border:0}.det table{font-size:8.5px;width:100%}
 .det thead th,.det td.fijo,.det th.fijo,.det tfoot td{position:static}.top{-webkit-print-color-adjust:exact;print-color-adjust:exact}th,td.neto,tfoot td,.kpi{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<header class="top"><div class="in">${logo}<div><div class="emp">${X(m.empresa)}${m.ruc ? ' · RUC ' + X(m.ruc) : ''}</div><h1>${X(m.titulo)}</h1><div class="per">${X(m.periodo)}</div>
<div class="meta">${X([m.obra && 'Obra: ' + m.obra, [m.dir, m.dist].filter(Boolean).join(' · ')].filter(Boolean).join('   ·   '))}</div></div>
<div class="acc"><button class="btn" type="button" onclick="window.print()">Imprimir</button></div></div></header>
<nav class="tabs" aria-label="Secciones"><div class="in" role="tablist">${secs.map(([id, t], i) => `<button role="tab" aria-selected="${!i}" aria-controls="s-${id}" data-tab="${id}">${X(t)}</button>`).join('')}</div></nav>
<main>
<section id="s-resumen" role="tabpanel"><div class="kpis">${kpis}</div>${resumen}</section>
${secs.slice(1).map(([id]) => `<section id="s-${id}" role="tabpanel" hidden>${detalle(D.detalles.find(d => d.id === id))}</section>`).join('')}
</main>
<footer>Generado con Kipu el ${X(m.generado)}${m.norma ? ' · ' + X(m.norma) : ''}. Importes en soles.</footer>
<script>
(function(){
var tabs=[].slice.call(document.querySelectorAll('[data-tab]'));
tabs.forEach(function(b){b.addEventListener('click',function(){tabs.forEach(function(x){var on=x===b;x.setAttribute('aria-selected',on);document.getElementById('s-'+x.dataset.tab).hidden=!on;});fijar();});});
document.querySelectorAll('[data-buscar]').forEach(function(inp){inp.addEventListener('input',function(){var q=inp.value.trim().toLowerCase().split(/\\s+/),id=inp.dataset.buscar,n=0;
 document.querySelectorAll('#t-'+id+' tbody tr').forEach(function(tr){var ok=q.every(function(w){return tr.dataset.q.indexOf(w)>=0;});tr.hidden=!ok;if(ok)n++;});
 document.querySelector('[data-cuenta="'+id+'"]').textContent=n+' trabajador'+(n===1?'':'es');sumar(document.getElementById('t-'+id));});});
function fmt(v,f){var o=f==='int'?{maximumFractionDigits:0}:f==='h'?{minimumFractionDigits:1,maximumFractionDigits:1}:f==='n'?{maximumFractionDigits:2}:{minimumFractionDigits:2,maximumFractionDigits:2};return v.toLocaleString('es-PE',o);}
function sumar(t){var ft=t.tFoot;if(!ft)return;[].slice.call(ft.rows[0].cells).forEach(function(td,j){var f=td.dataset.suma;if(!f)return;var s=0;[].slice.call(t.tBodies[0].rows).forEach(function(tr){if(!tr.hidden)s+=+tr.cells[j].dataset.v||0;});td.textContent=fmt(Math.round(s*100)/100,f);});}
document.querySelectorAll('.det thead tr:last-child th').forEach(function(th){th.addEventListener('click',function(){var t=th.closest('table'),j=+th.dataset.col,num=th.dataset.f!=='txt',asc=th.getAttribute('aria-sort')!=='ascending';
 t.querySelectorAll('th[aria-sort]').forEach(function(x){x.removeAttribute('aria-sort');});th.setAttribute('aria-sort',asc?'ascending':'descending');
 var tb=t.tBodies[0],rows=[].slice.call(tb.rows);rows.sort(function(a,b){var x=a.cells[j].dataset.v,y=b.cells[j].dataset.v;var r=num?(+x-+y):x.localeCompare(y,'es');return asc?r:-r;});rows.forEach(function(r){tb.appendChild(r);});});});
function fijar(){document.querySelectorAll('.det table').forEach(function(t){var x=0;var hr=t.tHead.rows[t.tHead.rows.length-1];[].slice.call(hr.cells).forEach(function(th,j){if(!th.classList.contains('fijo'))return;
 [].slice.call(t.querySelectorAll('tr')).forEach(function(tr){var c=tr.parentNode===t.tHead&&tr!==hr?null:tr.cells[j];if(c&&c.classList.contains('fijo'))c.style.setProperty('--x',x+'px');});x+=th.offsetWidth;});});}
fijar();window.addEventListener('resize',fijar);
})();
</script></body></html>`;
}

// ---------- Radiografía de la planilla semanal: el mismo cálculo de Kipu escrito como fórmulas vivas de Excel ----------
// Hojas: Cómo leer · Parámetros (tabla FTCCP y tasas con nombre) · Radiografía (una fila por trabajador, cada concepto es una fórmula)
// · Renta de 5ta (proyección paso a paso) · Detalle (cada concepto con sus números). La columna Diferencia compara con el neto de Kipu.
const RX_AZUL = '1D4ED8';   // datos que vienen del tareo, de la ficha o de la configuración (se pueden cambiar y todo se recalcula)
const rxFont = (o = {}) => ({name:'Calibri', size:10, color:{argb:argb(o.c || C.ink)}, bold:!!o.b, italic:!!o.i});
const rxFill = h => ({type:'pattern', pattern:'solid', fgColor:{argb:argb(h)}});
function rxParametros(wb, D, cfg, mesFin) {
  const ws = wb.addWorksheet('Parámetros', {views:[{showGridLines:false}], properties:{tabColor:{argb:argb(C.gold)}}});
  ws.getColumn(1).width = 2; ws.getColumn(2).width = 70; ws.getColumn(3).width = 14; ws.getColumn(4).width = 18; ws.getColumn(5).width = 66;
  encabezadoX(wb, ws, {...D, meta:{...D.meta, titulo:'Parámetros del cálculo'}}, 5, null);
  const P = x => (+x || 0) / 100;
  const cab = (r, ts) => ts.forEach((t, j) => { const x = ws.getCell(r, 2 + j); x.value = t; x.font = rxFont({b:1, c:C.white}); x.fill = rxFill(C.navy); });
  const tit = (r, t) => { const x = ws.getCell(r, 2); x.value = t; x.font = {name:'Calibri', size:12, bold:true, color:{argb:argb(C.ink)}}; };
  const dato = (x, v, f) => { x.value = v; x.numFmt = f; x.font = rxFont({b:1, c:RX_AZUL}); };
  let r = 7; tit(r, 'Tasas y montos'); r++; cab(r, ['Parámetro', 'Valor', 'Nombre en fórmulas', 'De dónde sale']); r++;
  const esc = [
    ['Umbral: un día cuenta como trabajado con más de (horas)', +cfg.umbral || 2, 'Umbral', '0.0', 'Configuración de la planilla en Kipu'],
    ['Movilidad acumulada por día', +cfg.mov || 0, 'Movilidad', XF.mon0, 'Convenio FTCCP–CAPECO: por día efectivamente laborado'],
    ['Recargo por trabajo en domingo', P(cfg.recDom), 'RecDom', '0%', 'Sobre la hora simple trabajada en domingo'],
    ['ONP', P(cfg.onp), 'PctONP', '0.00%', 'D.L. 19990 (Sistema Nacional de Pensiones)'],
    ['CONAFOVICER', P(cfg.conaf), 'PctCONAF', '0.00%', cfg.conafBase === 'planilla' ? 'Sobre jornal + DSO + horas extras + domingo + vacaciones' : 'Sobre jornal básico + DSO (criterio FTCCP)'],
    ['CONAFOVICER sobre toda la remuneración (1 = sí, 0 = solo jornal + DSO)', cfg.conafBase === 'planilla' ? 1 : 0, 'ConafPlanilla', '0', 'Configuración de la planilla en Kipu'],
    ['EsSalud (aporte del empleador)', P(cfg.essalud), 'PctEsSalud', '0.00%', 'Ley 26790'],
    ['SCTR salud + pensión (aporte del empleador)', P((+cfg.sctrS || 0) + (+cfg.sctrP || 0)), 'PctSCTR', '0.00%', 'Póliza de la obra'],
    ['Indemnización por tiempo de servicios', P(cfg.indem), 'PctIndem', '0.00%', 'Del jornal por día pagado y de las horas extras'],
    ['Vacaciones', P(cfg.vac), 'PctVac', '0.00%', 'Del jornal por día pagado'],
    ['Bonificación extraordinaria (sobre la gratificación)', P(cfg.bonExtra), 'PctBonExtra', '0.00%', 'Ley 30334'],
    ['Pagar beneficios cada semana (1 = sí, 0 = no)', cfg.benef ? 1 : 0, 'Beneficios', '0', 'Indemnización, vacaciones, gratificación y asignación escolar'],
    ['Meses del semestre de la gratificación', mesFin <= 7 ? 7 : 5, 'MesesGrat', '0', mesFin <= 7 ? 'Fiestas Patrias: 40 jornales repartidos de enero a julio (7 meses)' : 'Navidad: 40 jornales repartidos de agosto a diciembre (5 meses)'],
    ['Pagar asignación familiar (1 = sí, 0 = no)', cfg.asigFam ? 1 : 0, 'AsigFamSi', '0', 'Ley 25129'],
    ['Asignación familiar mensual', +cfg.asigFamMonto || 0, 'AsigFamMonto', XF.mon0, '10% de la remuneración mínima vital'],
    ['UIT del año', +cfg.uit || 5500, 'UIT', XF.mon0, 'Para la renta de 5ta categoría']];
  esc.forEach(([t, v, n, f, d]) => { ws.getCell(r, 2).value = t; dato(ws.getCell(r, 3), v, f);
    ws.getCell(r, 4).value = n; ws.getCell(r, 4).font = {name:'Consolas', size:10, color:{argb:argb(C.slate)}};
    ws.getCell(r, 5).value = d; ws.getCell(r, 5).font = rxFont({c:C.slate});
    wb.definedNames.add(`'Parámetros'!$C$${r}`, n); r++; });
  r++; tit(r, 'Tabla salarial ' + (cfg.norma || '')); r++; cab(r, ['Categoría (nombre: TablaCat)', 'Jornal diario', 'BUC']); r++;
  const c0 = r; Object.entries(cfg.cat).forEach(([k, v]) => { ws.getCell(r, 2).value = k; dato(ws.getCell(r, 3), +v.jb, XF.mon0); dato(ws.getCell(r, 4), P(v.buc), '0%'); r++; });
  wb.definedNames.add(`'Parámetros'!$B$${c0}:$D$${r - 1}`, 'TablaCat');
  r++; tit(r, 'Bonificación por alta especialización (BAE)'); r++; cab(r, ['Especialidad (nombre: TablaBAE)', '% del jornal', '', 'Descripción']); r++;
  const b0 = r; Object.entries(cfg.bae).forEach(([k, v]) => { ws.getCell(r, 2).value = k; dato(ws.getCell(r, 3), P(v), '0%'); ws.getCell(r, 5).value = ESPEC[k] || ''; r++; });
  wb.definedNames.add(`'Parámetros'!$B$${b0}:$C$${Math.max(b0, r - 1)}`, 'TablaBAE');
  r++; tit(r, 'AFP: aporte, prima de seguro y comisión'); r++; cab(r, ['AFP (nombre: TablaAFP)', 'Aporte', 'Prima', 'Comisión (flujo)']); r++;
  const a0 = r; Object.entries(cfg.afp).forEach(([k, v]) => { ws.getCell(r, 2).value = k; [v.ap, v.pr, v.co].forEach((p, j) => dato(ws.getCell(r, 3 + j), P(p), '0.00%')); r++; });
  wb.definedNames.add(`'Parámetros'!$B$${a0}:$E$${Math.max(a0, r - 1)}`, 'TablaAFP');
  ws.getCell(r + 1, 2).value = 'Los valores en azul se pueden cambiar: todas las hojas se recalculan solas.'; ws.getCell(r + 1, 2).font = rxFont({i:1, c:C.slate});
}
// Columnas de la radiografía. in: dato (azul) · fx: fórmula con {clave} = celda de la misma fila · d: la fórmula en palabras
const RX_COLS = [
  {k:'n', t:'N°', g:'Trabajador', w:5, f:'int', in:x => x.n},
  {k:'nom', t:'Trabajador', g:'Trabajador', w:30, f:'txt', in:x => x.o.nombres || ''},
  {k:'dni', t:'DNI', g:'Trabajador', w:10, f:'txt', in:x => x.o.dni || ''},
  {k:'cat', t:'Categoría', g:'Trabajador', w:11, f:'txt', in:x => x.o.cat || 'OPERARIO'},
  {k:'esp', t:'Especialidad (BAE)', g:'Trabajador', w:11, f:'txt', in:x => x.o.esp || ''},
  {k:'reg', t:'Régimen', g:'Trabajador', w:11, f:'txt', in:x => x.o.reg || 'ONP'},
  {k:'com', t:'Comisión AFP', g:'Trabajador', w:9, f:'txt', in:x => x.R.com || x.o.com || 'MIXTA'},
  {k:'hij', t:'Hijos', g:'Trabajador', w:6, f:'int', in:x => +x.R.hijos || 0},
  ...['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((dd, i) => ({k:'h' + i, t:dd, g:'Tareo (horas)', w:6, f:'h', in:x => +x.h[i] || 0})),
  {k:'med', t:'Desc. médico (días)', g:'Asistencia', w:8, f:'n', in:x => +x.R.med || 0},
  {k:'fer', t:'Feriados (días)', g:'Asistencia', w:8, f:'n', in:x => +x.R.fer || 0},
  {k:'lic', t:'Lic. sindical (días)', g:'Asistencia', w:8, f:'n', in:x => +x.R.lic || 0},
  {k:'rei', t:'Reintegros (días)', g:'Asistencia', w:8, f:'n', in:x => +x.R.rei || 0},
  {k:'h60', t:'H. extra 60%', g:'Asistencia', w:7, f:'h', in:x => +x.R.h60 || 0},
  {k:'h100', t:'H. extra 100%', g:'Asistencia', w:7, f:'h', in:x => +x.R.h100 || 0},
  {k:'tardH', t:'Tardanza (horas)', g:'Asistencia', w:8, f:'h', in:x => x.R.tardH != null ? +x.R.tardH : (+x.R.tardMin || 0) / 60},
  {k:'jbDia', t:'Jornal diario', g:'Días y jornal', w:9, f:'mon', fx:'VLOOKUP({cat},TablaCat,2,FALSE)', d:'Jornal de la categoría en la tabla FTCCP'},
  {k:'hora', t:'Hora simple', g:'Días y jornal', w:8, f:'mon', fx:'{jbDia}/8', d:'Jornal diario ÷ 8'},
  {k:'dt', t:'Días trabajados', g:'Días y jornal', w:8, f:'n', fx:'COUNTIF({h0}:{h5},">"&Umbral)', d:'Días de lun. a sáb. con más horas que el umbral'},
  {k:'domH', t:'Horas domingo', g:'Días y jornal', w:8, f:'h', fx:'IF({h6}>Umbral,{h6},0)', d:'Horas del domingo si superan el umbral'},
  {k:'dP', t:'Días pagados', g:'Días y jornal', w:8, f:'n', fx:'MIN(7,{dt}+{med}+{fer}+{lic}+{rei})', d:'Trabajados + desc. médico + feriados + lic. sindical + reintegros (máx. 7)'},
  {k:'dE', t:'Días DSO y BUC', g:'Días y jornal', w:8, f:'n', fx:'MAX(0,{dP}-{med})', d:'Días pagados − descanso médico'},
  {k:'dM', t:'Días movilidad', g:'Días y jornal', w:8, f:'n', fx:'MAX(0,{dP}-{med}-{fer}-{lic})', d:'Días pagados − desc. médico − feriados − lic. sindical'},
  {k:'dA', t:'Días asig. escolar', g:'Días y jornal', w:8, f:'n', fx:'MAX(0,{dP}-{med}-{fer})', d:'Días pagados − desc. médico − feriados'},
  {k:'jb', t:'Jornal básico', g:'Remuneraciones', w:10, f:'mon', fx:'{jbDia}*{dP}', d:'Jornal diario × días pagados'},
  {k:'dso', t:'D.S.O.', g:'Remuneraciones', w:9, f:'mon', fx:'{jbDia}/6*{dE}', d:'Jornal diario ÷ 6 × días DSO'},
  {k:'buc', t:'BUC', g:'Remuneraciones', w:9, f:'mon', fx:'{jbDia}*VLOOKUP({cat},TablaCat,3,FALSE)*{dE}', d:'Jornal diario × % BUC de la categoría × días DSO'},
  {k:'bae', t:'BAE', g:'Remuneraciones', w:8, f:'mon', fx:'IFERROR({jbDia}*VLOOKUP({esp},TablaBAE,2,FALSE),0)*{dE}', d:'Jornal diario × % de la especialidad × días DSO'},
  {k:'he', t:'Horas extras', g:'Remuneraciones', w:9, f:'mon', fx:'{hora}*1.6*{h60}+{hora}*2*{h100}', d:'Hora × 1.60 × h. al 60% + hora × 2 × h. al 100%'},
  {k:'dom', t:'Trabajo domingo', g:'Remuneraciones', w:9, f:'mon', fx:'{hora}*{domH}*(1+RecDom)', d:'Hora simple × horas de domingo × (1 + recargo)'},
  {k:'mov', t:'Movilidad', g:'Remuneraciones', w:9, f:'mon', fx:'Movilidad*{dM}', d:'Movilidad diaria × días movilidad (no es remuneración)'},
  {k:'oi', t:'Otros ingresos', g:'Remuneraciones', w:9, f:'mon', in:x => +x.R.oi || 0},
  {k:'asigFam', t:'Asig. familiar', g:'Remuneraciones', w:9, f:'mon', fx:'IF(AND(AsigFamSi=1,{hij}>0,{dP}>0),AsigFamMonto*7/30*MIN(1,{dP}/6),0)', d:'Monto mensual × 7/30 × proporción de la semana'},
  {k:'indem', t:'Indemnización', g:'Beneficios sociales', w:10, f:'mon', fx:'{jbDia}*PctIndem*{dP}+{hora}*PctIndem*({h60}+{h100})', d:'% indemn. × jornal × días + % indemn. × hora × horas extras'},
  {k:'vac', t:'Vacaciones', g:'Beneficios sociales', w:9, f:'mon', fx:'{jbDia}*PctVac*{dP}', d:'% vacaciones × jornal × días pagados'},
  {k:'grat', t:'Gratificación', g:'Beneficios sociales', w:10, f:'mon', fx:'IF({dP}>0,{jbDia}*40/MesesGrat/30*({dP}+1),0)', d:'40 jornales ÷ meses del semestre ÷ 30 × (días pagados + 1)'},
  {k:'bext', t:'Bonif. extra. Ley 30334', g:'Beneficios sociales', w:9, f:'mon', fx:'{grat}*PctBonExtra', d:'% bonif. × gratificación'},
  {k:'asig', t:'Asig. escolar', g:'Beneficios sociales', w:9, f:'mon', fx:'IF({hij}>0,{jbDia}/12*{dA}*{hij},0)', d:'Jornal ÷ 12 × días × hijos (30 jornales al año por hijo)'},
  {k:'rem', t:'Remuneración', g:'Totales', w:10, f:'mon', fx:'{jb}+{dso}+{buc}+{bae}+{he}+{dom}', d:'Jornal + DSO + BUC + BAE + horas extras + domingo'},
  {k:'ben', t:'Beneficios pagados', g:'Totales', w:10, f:'mon', fx:'IF(Beneficios=1,{indem}+{vac}+{grat}+{bext}+{asig},0)', d:'Indemn. + vacaciones + gratif. + bonif. extra + asig. escolar'},
  {k:'bruto', t:'Total bruto', g:'Totales', w:11, f:'mon', fuerte:1, fx:'{rem}+{mov}+{oi}+{asigFam}+{ben}', d:'Remuneración + movilidad + otros ingresos + asig. familiar + beneficios'},
  {k:'tard', t:'Tardanzas', g:'Totales', w:9, f:'mon', fx:'{hora}*{tardH}', d:'Hora simple × horas de tardanza'},
  {k:'afecto', t:'Rem. afecta', g:'Totales', w:10, f:'mon', fx:'MAX(0,{rem}+{asigFam}+IF(Beneficios=1,{vac},0)-{tard})', d:'Remuneración + asig. familiar + vacaciones − tardanzas (base de ONP, AFP y EsSalud)'},
  {k:'onp', t:'ONP', g:'Descuentos y retenciones', w:9, f:'mon', fx:'IF({reg}="ONP",{afecto}*PctONP,0)', d:'% ONP × remuneración afecta'},
  {k:'afpAp', t:'AFP aporte', g:'Descuentos y retenciones', w:9, f:'mon', fx:'IF({reg}="ONP",0,ROUND({afecto}*IFERROR(VLOOKUP({reg},TablaAFP,2,FALSE),0.1),2))', d:'Aporte obligatorio × rem. afecta, redondeado'},
  {k:'afpPr', t:'AFP prima', g:'Descuentos y retenciones', w:9, f:'mon', fx:'IF({reg}="ONP",0,ROUND({afecto}*IFERROR(VLOOKUP({reg},TablaAFP,3,FALSE),0),2))', d:'Prima de seguro × rem. afecta, redondeada'},
  {k:'afpCo', t:'AFP comisión', g:'Descuentos y retenciones', w:9, f:'mon', fx:'IF(AND({reg}<>"ONP",{com}="FLUJO"),{afecto}*IFERROR(VLOOKUP({reg},TablaAFP,4,FALSE),0),0)', d:'Solo con comisión sobre la remuneración (flujo)'},
  {k:'conaf', t:'CONAFOVICER', g:'Descuentos y retenciones', w:9, f:'mon', fx:'MAX(0,IF(ConafPlanilla=1,{jb}+{dso}+{he}+{dom}+IF(Beneficios=1,{vac},0),{jb}+{dso})-{tard})*PctCONAF', d:'% CONAFOVICER × (jornal + DSO − tardanzas)'},
  {k:'base5', t:'Base renta 5ta', g:'Descuentos y retenciones', w:10, f:'mon', fx:'MAX(0,{bruto}-{mov}-IF(Beneficios=1,{indem},0)-{tard})', d:'Bruto − movilidad − indemnización − tardanzas'},
  {k:'r5', t:'Renta 5ta', g:'Descuentos y retenciones', w:9, f:'mon', d:'Viene de la hoja Renta de 5ta (en azul: monto puesto a mano)'},
  {k:'sindIn', t:'Cuota sindical (ficha)', g:'Descuentos y retenciones', w:9, f:'mon', in:x => +x.o.sind || 0},
  {k:'sind', t:'Cuota sindical', g:'Descuentos y retenciones', w:9, f:'mon', fx:'IF({dP}>0,{sindIn},0)', d:'Cuota de la ficha, solo si hubo días pagados'},
  {k:'judPct', t:'Ret. judicial %', g:'Descuentos y retenciones', w:8, f:'pct', in:x => (+x.o.jud || 0) / 100},
  {k:'jud', t:'Ret. judicial', g:'Descuentos y retenciones', w:9, f:'mon', fx:'IF({judPct}>0,MAX(0,{bruto}-{onp}-{afpAp}-{afpPr}-{afpCo}-{conaf}-{r5}-{tard})*{judPct},0)', d:'% judicial × (bruto − ONP/AFP − CONAFOVICER − renta − tardanzas)'},
  {k:'esvIn', t:'EsSalud+Vida (ficha)', g:'Descuentos y retenciones', w:9, f:'mon', in:x => +x.o.esv || 0},
  {k:'esv', t:'EsSalud+Vida', g:'Descuentos y retenciones', w:9, f:'mon', fx:'IF({dP}>0,{esvIn},0)', d:'Monto de la ficha, solo si hubo días pagados'},
  {k:'ade', t:'Adelantos', g:'Descuentos y retenciones', w:9, f:'mon', in:x => +x.R.ade || 0},
  {k:'od', t:'Otros desc.', g:'Descuentos y retenciones', w:9, f:'mon', in:x => +x.R.od || 0},
  {k:'desc', t:'Total descuentos', g:'Descuentos y retenciones', w:10, f:'mon', fuerte:1, fx:'{onp}+{afpAp}+{afpPr}+{afpCo}+{conaf}+{r5}+{tard}+{sind}+{jud}+{esv}+{ade}+{od}', d:'Suma de los descuentos y retenciones'},
  {k:'neto', t:'NETO A PAGAR', g:'Neto', w:11, f:'mon', fuerte:1, fx:'ROUND({bruto}-{desc},2)', d:'Total bruto − total descuentos, redondeado al céntimo'},
  {k:'essalud', t:'EsSalud', g:'Aportes del empleador', w:9, f:'mon', fx:'{afecto}*PctEsSalud', d:'% EsSalud × remuneración afecta (lo paga la empresa)'},
  {k:'sctr', t:'SCTR', g:'Aportes del empleador', w:9, f:'mon', fx:'{afecto}*PctSCTR', d:'Tasa SCTR × remuneración afecta (lo paga la empresa)'},
  {k:'netoK', t:'Neto en Kipu', g:'Cuadre', w:10, f:'mon', in:x => +x.R.neto || 0},
  {k:'cuadre', t:'Diferencia', g:'Cuadre', w:9, f:'mon', fuerte:1, fx:'{neto}-{netoK}', d:'Neto de esta hoja − neto de Kipu (debe ser 0.00)'}];
const RX_GRUPO = {...GRUPO, 'Días y jornal':['8A6D0B', 'FBF6E3'], 'Beneficios sociales':['2A7F8F', 'E6F4F6'], 'Totales':['16213E', 'EEF1F6'], 'Cuadre':['5B6675', 'F1F3F6']};
async function aRadiografia() {
  await script(LIB.xls);
  const D = armar('semana', 'planilla'), w = S.semanas[S.semSel], cfg = cfgP(), mesFin = +w.fin.slice(5, 7);
  const filas = filasSemana(w).filter(x => x.R.bruto > 0).map((x, i) => ({...x, n:i + 1}));
  const conR5 = filas.filter(x => !x.R.r5Manual && x.R.r5Det);
  const wb = new window.ExcelJS.Workbook(); wb.creator = 'Kipu'; wb.created = new Date(); wb.calcProperties.fullCalcOnLoad = true;
  const M = t => ({...D, meta:{...D.meta, titulo:t, logo:null}});
  // Cómo leer
  const L = wb.addWorksheet('Cómo leer', {views:[{showGridLines:false}], properties:{tabColor:{argb:argb(C.navy)}}});
  L.getColumn(1).width = 2; L.getColumn(2).width = 120;
  encabezadoX(wb, L, M('Radiografía del cálculo'), 2, null);
  [['Qué es este archivo', 1], ['Es la planilla de la ' + D.meta.periodo.toLowerCase() + ' escrita con fórmulas de Excel. Cada importe (jornal, D.S.O., BUC, AFP, renta…) se calcula aquí mismo: haz clic en una celda para ver su fórmula en la barra de fórmulas.'],
   ['Cómo está organizado', 1],
   ['• Parámetros: la tabla salarial y las tasas (ONP, AFP, CONAFOVICER, EsSalud…). Cada valor tiene un nombre (Umbral, Movilidad, PctONP…) que usan las fórmulas.'],
   ['• Radiografía: una fila por trabajador. Debajo de cada título está la fórmula explicada en palabras.'],
   ['• Renta de 5ta: la proyección anual y la retención de esta semana, paso a paso.'],
   ['• Detalle: cada trabajador por separado, con cada concepto escrito con sus números (por ejemplo, 89.30 ÷ 6 × 6).'],
   ['Colores', 1], ['• Azul: datos que vienen del tareo, de la ficha del trabajador o de la configuración. Puedes cambiarlos y todo se recalcula.'], ['• Negro: fórmulas.'],
   ['Cuadre', 1], ['La última columna de la hoja Radiografía resta el neto calculado aquí y el neto de Kipu. Si toda la columna está en 0.00 (guion), este archivo explica exactamente cómo se llegó a los montos a pagar.'],
   ['Redondeo', 1], ['Como en la tabla FTCCP, cada concepto se muestra con 2 decimales pero se suma con su valor exacto; el aporte y la prima de AFP sí se redondean antes de sumarse.'],
   ['Norma', 1], [(cfg.norma || 'Régimen de construcción civil') + '. Criterios de la planilla de obra configurados en Kipu.']]
    .forEach(([t, h], i) => { const c = L.getCell(7 + i, 2); c.value = t; c.alignment = {wrapText:true, vertical:'top'};
      c.font = h ? {name:'Calibri', size:12, bold:true, color:{argb:argb(C.navy)}} : {name:'Calibri', size:11, color:{argb:argb(C.ink)}}; if (!h) L.getRow(7 + i).height = 30; });
  rxParametros(wb, D, cfg, mesFin);
  // Radiografía
  const ws = wb.addWorksheet('Radiografía', {views:[{state:'frozen', xSplit:3, ySplit:9, showGridLines:false}], properties:{tabColor:{argb:argb(C.gold)}}});
  ws.getColumn(1).width = 2; const col = {}; RX_COLS.forEach((c, j) => { col[c.k] = colL(j + 1); ws.getColumn(j + 2).width = c.k.startsWith('h') && c.g === 'Tareo (horas)' || c.k === 'n' || c.k === 'hij' ? c.w : Math.max(10, c.w); });
  const r1 = 10, rN = r1 + filas.length - 1, rT = rN + 1, fila = x => r1 + x.n - 1;
  encabezadoX(wb, ws, M('Radiografía del cálculo'), 14, null);
  ws.pageSetup = {paperSize:9, orientation:'landscape', fitToPage:true, fitToWidth:3, fitToHeight:0};
  let j = 0; while (j < RX_COLS.length) { const g = RX_COLS[j].g; let k = j; while (k + 1 < RX_COLS.length && RX_COLS[k + 1].g === g) k++;
    if (k > j) ws.mergeCells(7, j + 2, 7, k + 2); const x = ws.getCell(7, j + 2); x.value = g.toUpperCase(); const [cab] = RX_GRUPO[g] || [C.navy];
    x.font = rxFont({b:1, c:C.white}); x.alignment = {horizontal:'center', vertical:'middle'};
    for (let z = j; z <= k; z++) ws.getCell(7, z + 2).fill = rxFill(cab); j = k + 1; }
  RX_COLS.forEach((c, j) => { const [cab, suave] = RX_GRUPO[c.g] || [C.navy, C.soft];
    const h = ws.getCell(8, j + 2); h.value = c.t; h.font = {name:'Calibri', size:9.5, bold:true, color:{argb:argb(cab)}}; h.fill = rxFill(suave);
    h.alignment = {horizontal:'center', vertical:'middle', wrapText:true}; h.border = {left:fino(), right:fino(), bottom:fino(cab)};
    const d = ws.getCell(9, j + 2); d.value = c.in ? 'Dato' : c.d || ''; d.font = {name:'Calibri', size:8, italic:true, color:{argb:argb(c.in ? RX_AZUL : C.slate)}};
    d.alignment = {horizontal:'center', vertical:'top', wrapText:true}; d.border = {left:fino(), right:fino(), bottom:fino()}; });
  ws.getRow(7).height = 18; ws.getRow(8).height = 42; ws.getRow(9).height = 96;
  const fx = (t, r) => t.replace(/\{(\w+)\}/g, (_, k) => col[k] + r);
  filas.forEach(x => { const r = fila(x), k5 = conR5.indexOf(x);
    RX_COLS.forEach((c, j) => { const cell = ws.getCell(r, j + 2), [, suave] = RX_GRUPO[c.g] || [];
      if (c.k === 'r5') { if (k5 >= 0) { cell.value = {formula:`'Renta de 5ta'!N${8 + k5}`}; cell.font = rxFont(); } else { cell.value = +x.R.r5 || 0; cell.font = rxFont({c:RX_AZUL}); } }
      else if (c.in) { const v = c.in(x); cell.value = c.f === 'txt' ? (v === '' ? null : String(v)) : v; cell.font = rxFont({c:RX_AZUL}); }
      else { cell.value = {formula:fx(c.fx, r)}; cell.font = rxFont({b:c.fuerte}); }
      cell.numFmt = c.f === 'pct' ? '0.0%;-0.0%;"-"' : XF[c.f]; if (c.fuerte) cell.fill = rxFill(suave || C.soft);
      cell.border = {left:fino('E6EAF0'), right:fino('E6EAF0'), bottom:fino('EEF1F5')}; }); });
  RX_COLS.forEach((c, j) => { const z = ws.getCell(rT, j + 2); z.fill = rxFill(C.ink); z.font = rxFont({b:1, c:C.white});
    if (c.k === 'nom') z.value = 'TOTALES (' + filas.length + ' trabajadores)';
    else if (c.f === 'mon' && filas.length) { z.value = {formula:`SUM(${col[c.k]}${r1}:${col[c.k]}${rN})`}; z.numFmt = XF.mon; } });
  ws.getRow(rT).height = 20;
  if (filas.length) ws.addConditionalFormatting({ref:`${col.cuadre}${r1}:${col.cuadre}${rN}`, rules:[{type:'cellIs', operator:'notBetween', formulae:['-0.005', '0.005'], priority:1,
    style:{fill:{type:'pattern', pattern:'solid', bgColor:{argb:'FFFBE0E0'}}, font:{color:{argb:'FFB42318'}, bold:true}}}]});
  // Renta de 5ta
  const R5 = wb.addWorksheet('Renta de 5ta', {views:[{state:'frozen', xSplit:3, ySplit:7, showGridLines:false}], properties:{tabColor:{argb:argb('A23B3B')}}});
  const r5c = [['N°', 5], ['Trabajador', 30], ['Base de la semana', 11], ['Acumulado en Kipu', 12], ['Semanas sin registro', 10], ['Remuneración previa declarada', 12], ['Remuneración previa', 12],
    ['Semanas que faltan (con esta)', 10], ['Proyección anual', 12], ['Renta neta (− 7 UIT)', 12], ['Impuesto anual', 11], ['Ya retenido', 11], ['Retención de esta semana', 11]];
  R5.getColumn(1).width = 2;
  encabezadoX(wb, R5, M('Renta de 5ta categoría'), 14, null);
  r5c.forEach(([t, wd], j) => { R5.getColumn(j + 2).width = wd; const h = R5.getCell(7, j + 2); h.value = t; h.font = {name:'Calibri', size:9.5, bold:true, color:{argb:argb(C.white)}};
    h.fill = rxFill('A23B3B'); h.alignment = {horizontal:'center', vertical:'middle', wrapText:true}; });
  R5.getRow(7).height = 42;
  conR5.forEach((x, i) => { const r = 8 + i, dd = x.R.r5Det, S5 = x.R.r5Sem || {}, f = t => ({formula:t});
    const vals = [x.n, x.o.nombres || '', f(`'Radiografía'!${col.base5}${fila(x)}`), +dd.acum || 0, +S5.estimadas || 0, +x.o.r5Rem || 0,
      f(`IF(G${r}>0,G${r},D${r}*F${r})`), +dd.rest || 1, f(`E${r}+H${r}+D${r}*I${r}`), f(`MAX(0,J${r}-7*UIT)`),
      f(`0.08*MIN(K${r},5*UIT)+0.14*MAX(0,MIN(K${r},20*UIT)-5*UIT)+0.17*MAX(0,MIN(K${r},35*UIT)-20*UIT)+0.2*MAX(0,MIN(K${r},45*UIT)-35*UIT)+0.3*MAX(0,K${r}-45*UIT)`),
      +dd.ret || 0, f(`MAX(0,(L${r}-M${r})/I${r})`)];
    vals.forEach((v, j) => { const c = R5.getCell(r, j + 2); c.value = v; c.numFmt = j === 1 ? '@' : [0, 3, 6].includes(j) ? XF.int : XF.mon;
      c.font = rxFont({b:j === 12, c:v && typeof v === 'object' || j < 2 ? C.ink : RX_AZUL}); c.border = {bottom:fino('EEF1F5')}; }); });
  const nr = 9 + conR5.length;
  [['Cómo se calcula', 1], ['1. Proyección anual = acumulado en Kipu (desde el ingreso o el 1 de enero) + remuneración previa (semanas sin registro × base de esta semana, o lo declarado en la ficha) + base de esta semana × semanas que faltan.'],
   ['2. Renta neta = proyección − 7 UIT.'], ['3. Impuesto anual por tramos: 8% hasta 5 UIT, 14% hasta 20 UIT, 17% hasta 35 UIT, 20% hasta 45 UIT y 30% sobre el exceso (art. 53 de la Ley del Impuesto a la Renta).'],
   ['4. Retención de la semana = (impuesto anual − lo ya retenido) ÷ semanas que faltan. Si da negativo, no se retiene.'],
   [conR5.length < filas.length ? 'Los trabajadores que no aparecen aquí tienen la renta puesta a mano en el tareo, están en una semana cerrada o no tienen renta automática: su monto está en azul en la hoja Radiografía.' : '']]
    .forEach(([t, h], i) => { const c = R5.getCell(nr + i, 2); c.value = t; c.font = h ? {name:'Calibri', size:12, bold:true, color:{argb:argb(C.ink)}} : rxFont({c:C.slate}); });
  // Detalle por trabajador
  const DT = wb.addWorksheet('Detalle', {views:[{showGridLines:false}], properties:{tabColor:{argb:argb('2E7D4F')}}});
  DT.getColumn(1).width = 2; DT.getColumn(2).width = 24; DT.getColumn(3).width = 58; DT.getColumn(4).width = 46; DT.getColumn(5).width = 13;
  encabezadoX(wb, DT, M('Detalle del cálculo por trabajador'), 5, null);
  const n2 = v => nf2(+v || 0), nn = v => nfN.format(+v || 0), pc = v => nfN.format(+v || 0) + '%';
  let rr = 7;
  filas.forEach(x => { const R = x.R, o = x.o, rw = fila(x), ref = k => ({formula:`'Radiografía'!${col[k]}${rw}`}), jb = +R.jbDia || 0, hora = jb / 8;
    const t = DT.getCell(rr, 2); DT.mergeCells(rr, 2, rr, 5);
    t.value = `${x.n}. ${o.nombres || ''}  ·  ${CATS[o.cat] || o.cat || ''}  ·  ${regTxt(o)}${R.hijos ? '  ·  ' + R.hijos + ' hijo' + (R.hijos === 1 ? '' : 's') : ''}`;
    t.font = {name:'Calibri', size:11.5, bold:true, color:{argb:argb(C.white)}}; t.fill = rxFill(C.navy); DT.getRow(rr).height = 20; rr++;
    ['Concepto', 'Cómo se calcula', 'Con los números', 'Monto'].forEach((h, j) => { const c = DT.getCell(rr, 2 + j); c.value = h; c.font = {name:'Calibri', size:9.5, bold:true, color:{argb:argb(C.navy)}}; c.fill = rxFill('EEF2FB'); }); rr++;
    const dE = Math.max(0, R.dias - R.med), dM = Math.max(0, R.dias - R.med - R.fer - R.lic), dA = Math.max(0, R.dias - R.med - R.fer), afp = cfg.afp[o.reg] || {};
    const lin = [
      ['Días pagados', 'Trabajados + desc. médico + feriados + lic. sindical + reintegros (máx. 7)', `${nn(R.dt)} + ${nn(R.med)} + ${nn(R.fer)} + ${nn(R.lic)} + ${nn(R.rei)} = ${nn(R.dias)} días`, ref('dP'), 'n'],
      ['Jornal básico', 'Jornal diario × días pagados', `${n2(jb)} × ${nn(R.dias)}`, ref('jb')],
      ['D.S.O.', 'Jornal diario ÷ 6 × días (sin descanso médico)', `${n2(jb)} ÷ 6 × ${nn(dE)}`, ref('dso')],
      ['BUC', 'Jornal diario × % BUC × días (sin descanso médico)', `${n2(jb)} × ${pc((cfg.cat[o.cat] || {}).buc)} × ${nn(dE)}`, ref('buc')],
      R.bae ? ['BAE', 'Jornal diario × % de la especialidad × días', `${n2(jb)} × ${pc(cfg.bae[o.esp])} × ${nn(dE)}`, ref('bae')] : null,
      R.he ? ['Horas extras', 'Hora × 1.60 × h. al 60% + hora × 2 × h. al 100%', `${n2(hora)} × 1.6 × ${nn(R.h60)} + ${n2(hora)} × 2 × ${nn(R.h100)}`, ref('he')] : null,
      R.dom ? ['Trabajo en domingo', 'Hora simple × horas × (1 + recargo)', `${n2(hora)} × ${nn(R.domH)} × ${nn(1 + (+cfg.recDom || 0) / 100)}`, ref('dom')] : null,
      ['Movilidad', 'Movilidad diaria × días (sin desc. médico, feriados ni licencia)', `${n2(cfg.mov)} × ${nn(dM)}`, ref('mov')],
      R.oi ? ['Otros ingresos', 'Monto del tareo', '', ref('oi')] : null,
      R.asigFam ? ['Asignación familiar', 'Mensual × 7/30 × proporción de la semana', `${n2(cfg.asigFamMonto)} × 7/30 × ${nn(Math.min(1, R.dias / 6))}`, ref('asigFam')] : null,
      R.benef ? ['Indemnización', `${pc(cfg.indem)} del jornal × días + ${pc(cfg.indem)} de la hora × horas extras`, `${n2(jb)} × ${pc(cfg.indem)} × ${nn(R.dias)}${R.h60 + R.h100 ? ` + ${n2(hora)} × ${pc(cfg.indem)} × ${nn(R.h60 + R.h100)}` : ''}`, ref('indem')] : null,
      R.benef ? ['Vacaciones', `${pc(cfg.vac)} del jornal × días pagados`, `${n2(jb)} × ${pc(cfg.vac)} × ${nn(R.dias)}`, ref('vac')] : null,
      R.benef && R.grat ? ['Gratificación', '40 jornales ÷ meses del semestre ÷ 30 × (días + 1)', `${n2(jb)} × 40 ÷ ${mesFin <= 7 ? 7 : 5} ÷ 30 × (${nn(R.dias)} + 1)`, ref('grat')] : null,
      R.benef && R.bext ? ['Bonif. extraordinaria', `${pc(cfg.bonExtra)} de la gratificación (Ley 30334)`, `${n2(R.grat)} × ${pc(cfg.bonExtra)}`, ref('bext')] : null,
      R.benef && R.asig ? ['Asignación escolar', 'Jornal ÷ 12 × días × hijos', `${n2(jb)} ÷ 12 × ${nn(dA)} × ${R.hijos}`, ref('asig')] : null,
      ['TOTAL BRUTO', 'Suma de todos los ingresos', '', ref('bruto'), 'tot'],
      R.tard ? ['Tardanzas', 'Hora simple × horas de tardanza', `${n2(hora)} × ${nfH.format(R.tardH != null ? +R.tardH : R.tardMin / 60)} h (${R.tardMin} min)`, ref('tard')] : null,
      ['Remuneración afecta', 'Jornal + DSO + BUC + BAE + extras + domingo + asig. familiar + vacaciones − tardanzas', '', ref('afecto')],
      R.onp ? ['ONP', `${pc(cfg.onp)} de la remuneración afecta`, `${n2(R.afecto)} × ${pc(cfg.onp)}`, ref('onp')] : null,
      R.afpAp ? ['AFP aporte', 'Aporte obligatorio × remuneración afecta (redondeado)', `${n2(R.afecto)} × ${pc(afp.ap)}`, ref('afpAp')] : null,
      R.afpPr ? ['AFP prima de seguro', 'Prima × remuneración afecta (redondeada)', `${n2(R.afecto)} × ${pc(afp.pr)}`, ref('afpPr')] : null,
      R.afpCo ? ['AFP comisión', 'Comisión sobre la remuneración (flujo)', `${n2(R.afecto)} × ${pc(afp.co)}`, ref('afpCo')] : null,
      ['CONAFOVICER', cfg.conafBase === 'planilla' ? `${pc(cfg.conaf)} de (jornal + DSO + extras + domingo + vacaciones − tardanzas)` : `${pc(cfg.conaf)} de (jornal + DSO − tardanzas)`,
        cfg.conafBase === 'planilla' ? '' : `(${n2(R.jb)} + ${n2(R.dso)}${R.tard ? ' − ' + n2(R.tard) : ''}) × ${pc(cfg.conaf)}`, ref('conaf')],
      R.r5 ? ['Renta de 5ta', R.r5Manual ? 'Monto puesto a mano en el tareo' : R.r5Det ? 'Ver la hoja Renta de 5ta' : 'Monto de la semana cerrada', '', ref('r5')] : null,
      R.sind ? ['Cuota sindical', 'Monto de la ficha', '', ref('sind')] : null,
      R.jud ? ['Retención judicial', `${pc(o.jud)} de (bruto − descuentos de ley)`, '', ref('jud')] : null,
      R.esv ? ['EsSalud + Vida', 'Monto de la ficha', '', ref('esv')] : null,
      R.ade ? ['Adelantos', 'Monto del tareo', '', ref('ade')] : null,
      R.od ? ['Otros descuentos', 'Monto del tareo', '', ref('od')] : null,
      ['TOTAL DESCUENTOS', 'Suma de descuentos y retenciones', '', ref('desc'), 'tot'],
      ['NETO A PAGAR', 'Total bruto − total descuentos', `${n2(R.bruto)} − ${n2(R.desc)}`, ref('neto'), 'neto']].filter(Boolean);
    lin.forEach(([a, b, c, v, tipo]) => { [a, b, c].forEach((s, j) => { const z = DT.getCell(rr, 2 + j); z.value = s;
        z.font = {name:j === 2 ? 'Consolas' : 'Calibri', size:j === 2 ? 9.5 : 10, bold:!!tipo && tipo !== 'n' && !j, color:{argb:argb(j ? C.slate : C.ink)}}; });
      const m = DT.getCell(rr, 5); m.value = v; m.numFmt = tipo === 'n' ? XF.n : XF.mon0; m.font = rxFont({b:tipo && tipo !== 'n', c:tipo === 'neto' ? '2E7D4F' : C.ink});
      if (tipo === 'tot' || tipo === 'neto') for (let j = 2; j <= 5; j++) DT.getCell(rr, j).fill = rxFill(tipo === 'neto' ? 'E7F4EC' : 'F1F3F6');
      for (let j = 2; j <= 5; j++) DT.getCell(rr, j).border = {bottom:{style:'hair', color:{argb:argb(C.line)}}}; rr++; });
    rr += 2; });
  const buf = await wb.xlsx.writeBuffer();
  await guardarArchivo(D.meta.archivo.replace(' CALCULOS ', ' RADIOGRAFIA ') + '.xlsx', buf, MIME.xlsx);
  return D;
}

// ---------- Entrada ----------
const MIME = {xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation', pdf:'application/pdf', html:'text/html'};
async function generar(alcance, tipo, formato) {
  if (tipo === 'radiografia') return aRadiografia();
  const D = armar(alcance, tipo);
  const data = formato === 'xlsx' ? await aExcel(D) : formato === 'pptx' ? await aPpt(D) : formato === 'pdf' ? await aPdf(D) : new TextEncoder().encode(aHtml(D));
  await guardarArchivo(D.meta.archivo + '.' + formato, data, MIME[formato]);
  return D;
}
window.KipuRep = {generar, armar, svgChart, aHtml};
})();
