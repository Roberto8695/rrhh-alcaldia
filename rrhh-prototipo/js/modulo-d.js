/* ==========================================================================
   modulo-d.js — Módulo D: Antigüedad, Bonos y Planillas
   Rutas: #/planillas (listado), #/planillas/2026-11 (planilla + asistente de cierre),
          #/planillas/2026-11/boleta/5 (boleta imprimible)
   RC-IVA, solidario y recargos son REFERENCIALES para el prototipo.
   ========================================================================== */
(function () {
  'use strict';
  var esc = UI.esc, fmtFecha = Calc.fmtFecha, fmtBs = Calc.fmtBs;
  var MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  var tabP = 'haberes';
  // Datos ficticios de ejemplo para otros ingresos, anticipos y saldo a favor (Formulario 110)
  var OTROS_FIJOS = { 9: 500, 15: 350, 25: 400 };      // viáticos / bonos de producción
  var ANTICIPOS = { 7: 500, 12: 800, 22: 600 };
  var SALDO_F110 = { 1: 900, 4: 600, 5: 300, 14: 500 };
  var FACTOR_EXTRA = { dia: 2, noc: 2.5, dom: 2, fer: 2 }; // recargos referenciales sobre la hora ordinaria

  function num(n) { return fmtBs(n).replace('Bs ', ''); }
  function planilla(id) { return App.datos.planillas.filter(function (p) { return p.id === id; })[0]; }
  function detalle(p) { return App.datos.planilla_detalle.filter(function (d) { return d.planilla_id === p.id; }); }
  function nomMes(p) { return MESES[p.periodo_mes] + ' ' + p.periodo_anio; }
  function periodo(p) {
    var ini = p.periodo_anio + '-' + Calc.pad(p.periodo_mes) + '-01', fin = p.periodo_anio + '-' + Calc.pad(p.periodo_mes) + '-' + Calc.pad(Calc.diasEnMes(p.periodo_anio, p.periodo_mes));
    return { ini: ini, fin: fin };
  }
  function ultimoHabil(fin) { var f = fin; while (Calc.diaSemana(f) === 0 || Calc.diaSemana(f) === 6 || App.idx.feriado[f]) f = Calc.sumarDias(f, -1); return f; }
  function descargar(nombre, texto, mime) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + texto], { type: mime || 'text/plain;charset=utf-8' }));
    a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- Asistencia consolidada del mes ---------- */
  function asistenciaMes(e, p) {
    var per = periodo(p), r = { atraso_min: 0, faltas: 0, justificados: 0, laborables: 0, dia: 0, noc: 0, dom: 0, fer: 0 };
    var hayDatos = App.datos.marcaciones.some(function (m) { return m.fecha_hora.indexOf(p.id) === 0; });
    var fin = per.fin > HOY ? HOY : per.fin;
    for (var f = per.ini; f <= fin; f = Calc.sumarDias(f, 1)) {
      if (f < e.fecha_ingreso) continue;
      var dow = Calc.diaSemana(f);
      if (dow >= 1 && dow <= 5 && !App.idx.feriado[f]) r.laborables++;
      if (!hayDatos) continue;
      var n = App.novedadDia(e.id, f);
      r.atraso_min += n.atrasoMin; if (n.estado === 'falta') r.faltas++; if (n.estado === 'justificado') r.justificados++;
      r.dia += n.extra.diurna; r.noc += n.extra.nocturna; r.dom += n.extra.dominical; r.fer += n.extra.feriado;
    }
    return r;
  }

  /* ---------- Generación de planilla_detalle ---------- */
  function generarDetalle(p) {
    var D = App.datos, P = D.parametros, per = periodo(p), id0 = D.planilla_detalle.reduce(function (m, d) { return Math.max(m, d.id); }, 0);
    D.planilla_detalle = D.planilla_detalle.filter(function (d) { return d.planilla_id !== p.id; });
    D.empleados.filter(function (e) { return e.estado === 'activo' && e.fecha_ingreso <= per.fin; }).forEach(function (e) {
      var c = App.contratoVigente(e.id), a = Calc.calcularAntiguedad(e.fecha_ingreso, per.fin, e.cas), as = asistenciaMes(e, p);
      var vh = c.haber_basico / 30 / 8;
      var extra = Calc.r2(vh * (as.dia / 60 * FACTOR_EXTRA.dia + as.noc / 60 * FACTOR_EXTRA.noc + as.dom / 60 * FACTOR_EXTRA.dom + as.fer / 60 * FACTOR_EXTRA.fer));
      var calc = Calc.calcularPlanillaEmpleado({ haber_basico: c.haber_basico, anios_antiguedad: a.anios, dias_falta: as.faltas, atraso_min: as.atraso_min,
        otros_ingresos: Calc.r2(extra + (OTROS_FIJOS[e.id] || 0)), anticipos: ANTICIPOS[e.id] || 0, saldo_f110: SALDO_F110[e.id] || 0 },
        { smn: p.smn_vigente, bono_multiplicador: P.bono_multiplicador, escala_bono: P.escala_bono, gestora_pct: P.gestora_pct, solidario: P.solidario, rc_iva_pct: P.rc_iva_pct, rc_iva_minimo_smn: P.rc_iva_minimo_smn });
      D.planilla_detalle.push(Object.assign({ id: ++id0, planilla_id: p.id, empleado_id: e.id, anios_antiguedad: a.anios, atraso_min: as.atraso_min, dias_falta: as.faltas,
        horas_extra_pago: extra, saldo_f110: SALDO_F110[e.id] || 0 }, calc));
    });
    App.guardar();
  }
  function asegurarDetalle(p) { if (!detalle(p).length) generarDetalle(p); }

  /* ---------- Listado de planillas ---------- */
  function listado() {
    var D = App.datos, admin = App.esAdmin();
    if (App.rol === 'funcionario') {
      var cerradas = D.planillas.filter(function (p) { return p.estado === 'cerrada'; });
      cerradas.forEach(asegurarDetalle);
      var yo = App.usuario().empleado_id;
      return UI.cabeceraPagina('Mi boleta de pago', 'Boletas de los períodos cerrados') + UI.tabla({
        buscar: false, filas: cerradas, vacio: 'Aún no hay boletas emitidas.',
        columnas: [{ t: 'Período', r: function (p) { return '<strong>' + nomMes(p) + '</strong>'; } },
          { t: 'Líquido pagable', cls: 'num', r: function (p) { var d = detalle(p).filter(function (x) { return x.empleado_id === yo; })[0]; return d ? fmtBs(d.liquido_pagable) : '—'; } },
          { t: 'Boleta', r: function (p) { return '<a class="btn" href="#/planillas/' + p.id + '/boleta/' + yo + '">Ver boleta</a>'; } }]
      });
    }
    var cards = D.planillas.slice().reverse().map(function (p) {
      var det = detalle(p), tot = det.reduce(function (s, d) { return s + d.liquido_pagable; }, 0);
      return '<a class="tarjeta plan-card" href="#/planillas/' + p.id + '"><div class="barra-sec"><h2>' + nomMes(p) + '</h2>' + UI.badge(p.estado) + '</div>' +
        '<p class="muted">SMN de referencia: ' + fmtBs(p.smn_vigente) + '</p><p>' + (det.length ? '<strong>' + fmtBs(tot) + '</strong> líquido pagable · ' + det.length + ' funcionarios' : 'Pre-planilla aún no generada') + '</p>' +
        '<p class="muted"><small>' + (p.estado === 'cerrada' ? 'Período bloqueado' : 'Asistente de cierre: paso ' + p.paso + ' de 4') + '</small></p></a>';
    }).join('');
    var existe = D.planillas.some(function (p) { return p.id === '2026-12'; });
    var acc = admin && !existe ? '<button class="btn btn-primario" id="btn-nuevo-periodo">+ Abrir período Diciembre 2026</button>' : '';
    return UI.cabeceraPagina('Planillas y bonos', App.rol === 'contabilidad' ? 'Revisión y visto bueno (solo lectura)' : 'Cierre mensual, planillas y boletas', acc) + '<div class="grid-3">' + cards + '</div>' +
      '<p class="muted nota-ref mt">Parámetros (SMN, escalas, aportes y RC-IVA) son valores de ejemplo, verificar normativa vigente. Se editan en Configuración.</p>';
  }
  function postListado() {
    var b = document.getElementById('btn-nuevo-periodo');
    if (b) b.addEventListener('click', function () {
      App.datos.planillas.push({ id: '2026-12', periodo_mes: 12, periodo_anio: 2026, smn_vigente: App.datos.parametros.smn, estado: 'borrador', paso: 1 });
      App.guardar(); UI.toast('Período Diciembre 2026 abierto'); App.render();
    });
  }

  /* ---------- Asistente de cierre ---------- */
  function stepper(p) {
    var nombres = ['Corte de novedades', 'Consolidación de asistencia', 'Pre-planilla y revisión', 'Cierre y emisión'], cerr = p.estado === 'cerrada';
    return '<ol class="flujo wiz" aria-label="Asistente de cierre mensual">' + nombres.map(function (n, i) {
      var k = i + 1, est = cerr || k < p.paso ? 'hecho' : (k === p.paso ? 'actual' : 'pend');
      return '<li class="paso paso-' + est + '"><span class="paso-ico">' + (est === 'hecho' ? '✓' : k) + '</span><span class="paso-txt">' + n + '</span></li>';
    }).join('') + '</ol>';
  }
  function pendientesPeriodo(p) {
    var per = periodo(p);
    return App.datos.regularizaciones_permisos.filter(function (r) {
      return (r.estado_aprobacion === 'pendiente_jefe' || r.estado_aprobacion === 'pendiente_rrhh') && r.fecha_inicio <= per.fin && r.fecha_fin >= per.ini;
    });
  }
  function pasoCorte(p) {
    var per = periodo(p), pend = pendientesPeriodo(p), admin = App.esAdmin();
    return '<h3>Paso 1 · Corte de novedades</h3><p class="muted">Cierre de recepción de regularizaciones, permisos y boletas de vacación hasta el último día hábil del período (<strong>' + fmtFecha(ultimoHabil(per.fin)) + '</strong>).</p>' +
      (pend.length ? '<p class="bloqueo bloqueo-bad">' + UI.icono('alerta', 18) + ' <span>Hay ' + pend.length + ' solicitud(es) pendientes en el período. Si cortas ahora no se considerarán como aprobadas.</span></p>' +
        UI.tabla({ buscar: false, filas: pend, columnas: [{ t: 'Funcionario', r: function (r) { return esc(App.nombreCompleto(App.idx.emp[r.empleado_id])); } }, { t: 'Tipo', r: function (r) { return esc(r.subtipo); } },
          { t: 'Fecha', r: function (r) { return fmtFecha(r.fecha_inicio); } }, { t: 'Estado', r: function (r) { return UI.badge(r.estado_aprobacion); } }] })
        : '<p class="bloqueo bloqueo-ok">' + UI.icono('check', 18) + ' <span>No hay solicitudes pendientes en ' + nomMes(p) + '.</span></p>') +
      (admin ? '<div class="form-acc"><button class="btn btn-primario" data-wiz="corte">Ejecutar corte de novedades</button></div>' : '');
  }
  function pasoConsolidacion(p) {
    var emps = App.datos.empleados.filter(function (e) { return e.estado === 'activo' && e.fecha_ingreso <= periodo(p).fin; });
    var tot = { at: 0, fa: 0 };
    var filas = emps.map(function (e) { var a = asistenciaMes(e, p); tot.at += a.atraso_min; tot.fa += a.faltas; return { e: e, a: a }; });
    return '<h3>Paso 2 · Consolidación de asistencia</h3><p class="muted">Cruza marcaciones contra horarios y regularizaciones aprobadas para obtener los días efectivamente trabajados y los minutos de atraso.</p>' +
      UI.tabla({ filas: filas, columnas: [
        { t: 'Funcionario', r: function (f) { return esc(App.nombreCompleto(f.e)); } },
        { t: 'Días laborables', cls: 'num', r: function (f) { return f.a.laborables; } },
        { t: 'Justificados', cls: 'num', r: function (f) { return f.a.justificados || '—'; } },
        { t: 'Faltas', cls: 'num', r: function (f) { return f.a.faltas ? '<span class="txt-bad">' + f.a.faltas + '</span>' : '—'; } },
        { t: 'Días trabajados', cls: 'num', r: function (f) { return 30 - f.a.faltas; } },
        { t: 'Atraso (min)', cls: 'num', r: function (f) { return f.a.atraso_min || '—'; } }],
        pie: '<tr><td colspan="3">Totales</td><td class="num">' + tot.fa + '</td><td></td><td class="num">' + tot.at + '</td></tr>' }) +
      (App.esAdmin() ? '<div class="form-acc"><button class="btn btn-primario" data-wiz="consolidar">Confirmar consolidación</button></div>' : '');
  }
  function pasoPre(p) {
    var det = detalle(p), admin = App.esAdmin(), cont = App.rol === 'contabilidad';
    var h = '<h3>Paso 3 · Pre-planilla y revisión <span class="badge badge-info">Borrador</span></h3><p class="muted">Borrador de planilla con antigüedad, bono y aportes para auditoría de RR.HH. y Contabilidad.</p>';
    if (!det.length) return h + (admin ? '<div class="form-acc"><button class="btn btn-primario" data-wiz="generar">Generar pre-planilla</button></div>' : '<p class="bloqueo bloqueo-info">RR.HH. aún no genera la pre-planilla.</p>');
    h += '<div class="vb-panel"><div>' + (p.vb_contabilidad ? UI.badge('ok', 'Visto bueno de Contabilidad: ' + fmtFecha(p.vb_contabilidad)) : UI.badge('warn', 'Pendiente de visto bueno de Contabilidad')) + '</div><div class="pag-acc">';
    if ((cont || admin) && !p.vb_contabilidad) h += '<button class="btn btn-ok" data-wiz="vb">' + UI.icono('check', 16) + ' Dar visto bueno' + (admin ? ' (simulado)' : '') + '</button>';
    if (admin) h += '<button class="btn" data-wiz="generar">' + UI.icono('refrescar', 16) + ' Regenerar</button><button class="btn btn-primario" data-wiz="avanzar"' + (p.vb_contabilidad ? '' : ' disabled title="Requiere visto bueno de Contabilidad"') + '>Continuar al cierre →</button>';
    return h + '</div></div>';
  }
  function pasoCierre(p) {
    var det = detalle(p), tot = det.reduce(function (s, d) { return s + d.liquido_pagable; }, 0);
    return '<h3>Paso 4 · Cierre y emisión</h3><p class="muted">Bloquea el período, genera las boletas de pago y habilita la exportación de reportes legales.</p>' +
      '<ul class="resumen"><li><span>Funcionarios</span><strong>' + det.length + '</strong></li><li><span>Líquido pagable total</span><strong>' + fmtBs(tot) + '</strong></li><li><span>Boletas a emitir</span><strong>' + det.length + '</strong></li></ul>' +
      '<p class="bloqueo bloqueo-info">' + UI.icono('alerta', 18) + ' <span>Al cerrar, el período queda bloqueado y la planilla pasa de “borrador” a “cerrada”.</span></p>' +
      (App.esAdmin() ? '<div class="form-acc"><button class="btn btn-primario" data-wiz="cerrar">Cerrar período y emitir boletas</button></div>' : '');
  }
  function wizPanel(p) {
    if (p.estado === 'cerrada') return '<p class="bloqueo bloqueo-ok">' + UI.icono('check', 18) + ' <span>Período cerrado y bloqueado. Boletas emitidas.</span></p>';
    return [pasoCorte, pasoConsolidacion, pasoPre, pasoCierre][p.paso - 1](p);
  }
  function wizAccion(p, a) {
    var hist = p.historial = p.historial || [];
    if (a === 'corte') { p.paso = 2; p.corte = HOY; UI.toast('Corte de novedades ejecutado'); }
    else if (a === 'consolidar') { p.paso = 3; UI.toast('Asistencia consolidada'); }
    else if (a === 'generar') { generarDetalle(p); p.vb_contabilidad = null; UI.toast('Pre-planilla generada (borrador)'); }
    else if (a === 'vb') { p.vb_contabilidad = HOY; UI.toast('Visto bueno de Contabilidad registrado'); }
    else if (a === 'avanzar') { p.paso = 4; }
    else if (a === 'cerrar') { generarDetalle(p); p.estado = 'cerrada'; p.paso = 4; p.fecha_cierre = HOY; UI.toast('Período cerrado: boletas emitidas'); }
    hist.push({ fecha: HOY, accion: a, usuario: App.usuario().usuario });
    App.guardar(); App.render();
  }

  /* ---------- Planillas (tablas) ---------- */
  function tot(det, k) { return det.reduce(function (s, d) { return s + (d[k] || 0); }, 0); }
  function nombreEmp(id) { return esc(App.nombreCompleto(App.idx.emp[id])); }
  function tablaHaberes(p, det) {
    return UI.tabla({ filas: det, columnas: [
      { t: 'Funcionario', r: function (d) { return nombreEmp(d.empleado_id); } },
      { t: 'Días trab.', cls: 'num', r: function (d) { return d.dias_trabajados; } },
      { t: 'Haber básico', cls: 'num', r: function (d) { return num(d.haber_basico); } },
      { t: 'Bono antig.', cls: 'num', r: function (d) { return num(d.bono_antiguedad); } },
      { t: 'Otros ingresos', cls: 'num', r: function (d) { return num(d.otros_ingresos); } },
      { t: 'Total ganado', cls: 'num', r: function (d) { return '<strong>' + num(d.total_ganado) + '</strong>'; } },
      { t: 'Gestora + solid.', cls: 'num', r: function (d) { return '<span title="Gestora ' + num(d.descuento_gestora) + ' + solidario ' + num(d.descuento_solidario) + '">' + num(d.descuento_gestora + d.descuento_solidario) + '</span>'; } },
      { t: 'RC-IVA', cls: 'num', r: function (d) { return num(d.descuento_rc_iva); } },
      { t: 'Atrasos/faltas', cls: 'num', r: function (d) { return num(d.descuento_atrasos); } },
      { t: 'Anticipos', cls: 'num', r: function (d) { return num(d.anticipos); } },
      { t: 'Líquido pagable', cls: 'num', r: function (d) { return '<strong>' + num(d.liquido_pagable) + '</strong>'; } },
      { t: 'Boleta', r: function (d) { return '<a href="#/planillas/' + p.id + '/boleta/' + d.empleado_id + '">Ver</a>'; } }],
      pie: '<tr><td>TOTALES (Bs)</td><td></td><td class="num">' + num(tot(det, 'haber_basico')) + '</td><td class="num">' + num(tot(det, 'bono_antiguedad')) + '</td><td class="num">' + num(tot(det, 'otros_ingresos')) +
        '</td><td class="num">' + num(tot(det, 'total_ganado')) + '</td><td class="num">' + num(tot(det, 'descuento_gestora') + tot(det, 'descuento_solidario')) + '</td><td class="num">' + num(tot(det, 'descuento_rc_iva')) +
        '</td><td class="num">' + num(tot(det, 'descuento_atrasos')) + '</td><td class="num">' + num(tot(det, 'anticipos')) + '</td><td class="num">' + num(tot(det, 'liquido_pagable')) + '</td><td></td></tr>' });
  }
  function tablaTributaria(p, det) {
    var P = App.datos.parametros, minimo = P.rc_iva_minimo_smn * p.smn_vigente;
    function base(d) { return Math.max(0, d.total_ganado - d.descuento_gestora - d.descuento_solidario - minimo); }
    return '<p class="aviso">' + UI.icono('alerta', 16) + ' Cálculo referencial para el prototipo: ' + P.rc_iva_pct + ' % sobre el ingreso neto de aportes, menos ' + P.rc_iva_minimo_smn + ' SMN no imponibles y el saldo a favor del Formulario 110.</p>' +
      UI.tabla({ filas: det, columnas: [
        { t: 'Funcionario', r: function (d) { return nombreEmp(d.empleado_id); } },
        { t: 'NIT', r: function (d) { return esc(App.idx.emp[d.empleado_id].nit); } },
        { t: 'Total ganado', cls: 'num', r: function (d) { return num(d.total_ganado); } },
        { t: 'Aportes laborales', cls: 'num', r: function (d) { return num(d.descuento_gestora + d.descuento_solidario); } },
        { t: 'Mínimo no imponible', cls: 'num', r: function () { return num(minimo); } },
        { t: 'Base imponible', cls: 'num', r: function (d) { return num(base(d)); } },
        { t: 'Impuesto ' + P.rc_iva_pct + ' %', cls: 'num', r: function (d) { return num(base(d) * P.rc_iva_pct / 100); } },
        { t: 'Crédito F-110', cls: 'num', r: function (d) { return d.saldo_f110 ? num(d.saldo_f110) : '—'; } },
        { t: 'RC-IVA retenido', cls: 'num', r: function (d) { return '<strong>' + num(d.descuento_rc_iva) + '</strong>'; } }],
        pie: '<tr><td colspan="2">TOTALES (Bs)</td><td class="num">' + num(tot(det, 'total_ganado')) + '</td><td class="num">' + num(tot(det, 'descuento_gestora') + tot(det, 'descuento_solidario')) + '</td><td></td><td class="num">' +
          num(det.reduce(function (s, d) { return s + base(d); }, 0)) + '</td><td class="num">' + num(det.reduce(function (s, d) { return s + base(d) * P.rc_iva_pct / 100; }, 0)) + '</td><td class="num">' + num(tot(det, 'saldo_f110')) + '</td><td class="num">' + num(tot(det, 'descuento_rc_iva')) + '</td></tr>' });
  }
  function tablaPatronal(p, det) {
    var q = App.datos.parametros.patronal;
    function v(d, k) { return Calc.r2(d.total_ganado * q[k] / 100); }
    function tp(d) { return v(d, 'cns') + v(d, 'riesgo') + v(d, 'vivienda') + v(d, 'solidario'); }
    function sum(k) { return det.reduce(function (s, d) { return s + v(d, k); }, 0); }
    return '<p class="aviso">' + UI.icono('alerta', 16) + ' Tasas de ejemplo editables en Configuración: CNS ' + q.cns + ' %, riesgo profesional ' + q.riesgo + ' %, pro vivienda ' + q.vivienda + ' %, solidario patronal ' + q.solidario + ' %. Cálculo referencial.</p>' +
      UI.tabla({ filas: det, columnas: [
        { t: 'Funcionario', r: function (d) { return nombreEmp(d.empleado_id); } },
        { t: 'Total ganado', cls: 'num', r: function (d) { return num(d.total_ganado); } },
        { t: 'CNS', cls: 'num', r: function (d) { return num(v(d, 'cns')); } },
        { t: 'Riesgo prof.', cls: 'num', r: function (d) { return num(v(d, 'riesgo')); } },
        { t: 'Pro vivienda', cls: 'num', r: function (d) { return num(v(d, 'vivienda')); } },
        { t: 'Solidario patronal', cls: 'num', r: function (d) { return num(v(d, 'solidario')); } },
        { t: 'Total aporte patronal', cls: 'num', r: function (d) { return '<strong>' + num(tp(d)) + '</strong>'; } }],
        pie: '<tr><td>TOTALES (Bs)</td><td class="num">' + num(tot(det, 'total_ganado')) + '</td><td class="num">' + num(sum('cns')) + '</td><td class="num">' + num(sum('riesgo')) + '</td><td class="num">' + num(sum('vivienda')) +
          '</td><td class="num">' + num(sum('solidario')) + '</td><td class="num">' + num(det.reduce(function (s, d) { return s + tp(d); }, 0)) + '</td></tr>' });
  }

  /** Archivo plano de pago masivo (layout de ejemplo; el real lo define el banco). */
  function exportarBanco(p) {
    var det = detalle(p), lin = ['NRO;BANCO;CUENTA;CI;NOMBRE;MONTO_BS;GLOSA'];
    det.forEach(function (d, i) {
      var e = App.idx.emp[d.empleado_id];
      lin.push([i + 1, e.banco, e.cuenta, e.ci.split(' ')[0], (e.apellidos + ' ' + e.nombres).toUpperCase(), d.liquido_pagable.toFixed(2), 'HABERES ' + MESES[p.periodo_mes].toUpperCase() + ' ' + p.periodo_anio].join(';'));
    });
    descargar('pago_haberes_' + p.id + '.csv', lin.join('\r\n'), 'text/csv;charset=utf-8');
    UI.toast('Archivo bancario generado: ' + det.length + ' pagos');
  }

  function vistaPlanilla(id) {
    var p = planilla(id);
    if (!p) return UI.cabeceraPagina('Planilla no encontrada') + '<a class="btn" href="#/planillas">Volver</a>';
    if (App.rol === 'funcionario') return UI.cabeceraPagina('Acceso restringido', 'Solo puedes ver tu boleta.') + '<a class="btn" href="#/planillas">Ir a Mi boleta</a>';
    if (p.estado === 'cerrada') asegurarDetalle(p);
    var det = detalle(p), cerrada = p.estado === 'cerrada';
    var acciones = '<a class="btn" href="#/planillas">← Planillas</a>';
    if (det.length) acciones += '<button class="btn btn-primario" id="btn-banco"' + (cerrada ? '' : ' disabled title="Disponible al cerrar el período"') + '>' + UI.icono('archivo', 16) + ' Exportar archivo bancario</button>';
    var h = UI.cabeceraPagina('Planilla de haberes — ' + nomMes(p), 'Estado: ' + (cerrada ? 'cerrada (período bloqueado)' : 'borrador') + ' · SMN de referencia ' + fmtBs(p.smn_vigente), acciones);
    h += '<section class="tarjeta">' + stepper(p) + '<div class="wiz-cuerpo" id="wiz">' + wizPanel(p) + '</div></section>';
    if (det.length) {
      var T = [['haberes', 'Planilla de Haberes'], ['tributaria', 'Planilla Tributaria'], ['patronal', 'Aportes Patronales']];
      h += '<div class="tabs mt" role="tablist">' + T.map(function (t) { return '<button class="tab' + (tabP === t[0] ? ' activa' : '') + '" role="tab" aria-selected="' + (tabP === t[0]) + '" data-ptab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        (tabP === 'haberes' ? tablaHaberes(p, det) : tabP === 'tributaria' ? tablaTributaria(p, det) : tablaPatronal(p, det));
      h += '<p class="muted nota-ref">RC-IVA, aporte solidario y recargos de horas extra: cálculo referencial para el prototipo. Valores de ejemplo, verificar normativa vigente.</p>';
    }
    return h;
  }
  function postPlanilla(id) {
    var p = planilla(id); if (!p) return;
    var w = document.getElementById('wiz');
    if (w) w.addEventListener('click', function (ev) { var b = ev.target.closest('[data-wiz]'); if (b && !b.disabled) wizAccion(p, b.dataset.wiz); });
    document.querySelectorAll('[data-ptab]').forEach(function (b) { b.addEventListener('click', function () { tabP = b.dataset.ptab; App.render(); }); });
    var bb = document.getElementById('btn-banco'); if (bb) bb.addEventListener('click', function () { if (!bb.disabled) exportarBanco(p); });
  }

  /* ---------- Boleta de pago ---------- */
  var U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
  var DE = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
  var CE = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
  function menosMil(n) {
    if (n === 100) return 'cien';
    var c = Math.floor(n / 100), r = n % 100, s = CE[c];
    if (r) s += (s ? ' ' : '') + (r < 30 ? U[r] : DE[Math.floor(r / 10)] + (r % 10 ? ' y ' + U[r % 10] : ''));
    return s;
  }
  function letras(n) {
    var ent = Math.floor(n), cent = Math.round((n - ent) * 100);
    var m = Math.floor(ent / 1000), r = ent % 1000, s = '';
    if (m) s = m === 1 ? 'mil' : menosMil(m).replace(/uno$/, 'un') + ' mil';
    if (r) s += (s ? ' ' : '') + menosMil(r);
    if (!s) s = 'cero';
    return s.charAt(0).toUpperCase() + s.slice(1) + ' ' + Calc.pad(cent) + '/100 bolivianos';
  }
  function codigoVerif(p, d) {
    var s = p.id + '|' + d.empleado_id + '|' + d.liquido_pagable.toFixed(2), h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return 'RRHH-' + p.id + '-' + String(d.empleado_id).padStart(4, '0') + '-' + h.toString(16).toUpperCase().padStart(8, '0');
  }
  function vistaBoleta(id, empId) {
    var p = planilla(id), eid = +empId;
    if (!p) return UI.cabeceraPagina('Planilla no encontrada');
    if (App.rol === 'funcionario' && eid !== App.usuario().empleado_id) return UI.cabeceraPagina('Acceso restringido', 'Solo puedes ver tu propia boleta.');
    if (App.rol === 'jefe') return UI.cabeceraPagina('Acceso restringido');
    if (p.estado === 'cerrada') asegurarDetalle(p);
    var d = detalle(p).filter(function (x) { return x.empleado_id === eid; })[0];
    if (!d) return UI.cabeceraPagina('Boleta no disponible', 'Aún no se generó la pre-planilla de este período.') + '<a class="btn" href="#/planillas">Volver</a>';
    var e = App.idx.emp[eid], c = App.contratoVigente(eid), a = Calc.calcularAntiguedad(e.fecha_ingreso, periodo(p).fin, e.cas), cod = codigoVerif(p, d);
    var ing = [['Haber básico', d.haber_basico], ['Bono de antigüedad (' + Calc.porcentajeBonoAntiguedad(a.anios, App.datos.parametros.escala_bono) + ' %)', d.bono_antiguedad], ['Otros ingresos (horas extra, viáticos)', d.otros_ingresos]];
    var des = [['Aporte laboral Gestora Pública (' + App.datos.parametros.gestora_pct + ' %)', d.descuento_gestora], ['Aporte nacional solidario', d.descuento_solidario], ['Retención RC-IVA', d.descuento_rc_iva],
      ['Descuento por atrasos y faltas', d.descuento_atrasos], ['Anticipos', d.anticipos]];
    function filas(x) { return x.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num">' + num(r[1]) + '</td></tr>'; }).join(''); }
    var volver = App.rol === 'funcionario' ? '#/planillas' : '#/planillas/' + p.id;
    return '<div class="pag-cab no-print"><div><h1>Boleta de pago</h1></div><div class="pag-acc"><a class="btn" href="' + volver + '">← Volver</a><button class="btn btn-primario" id="btn-imprimir">Imprimir boleta</button></div></div>' +
      '<article class="boleta">' + (p.estado !== 'cerrada' ? '<div class="marca-agua">BORRADOR</div>' : '') +
      '<header class="bol-cab"><div><strong>' + esc(INSTITUCION.nombre) + '</strong><br><span>Boleta de pago de haberes</span></div><div class="bol-per"><strong>' + nomMes(p).toUpperCase() + '</strong><br><small>Emitida: ' + fmtFecha(p.fecha_cierre || HOY) + '</small></div></header>' +
      '<dl class="bol-datos"><div><dt>Funcionario</dt><dd>' + esc(App.nombreCompleto(e)) + '</dd></div><div><dt>CI</dt><dd>' + esc(e.ci) + '</dd></div><div><dt>Cargo</dt><dd>' + esc(App.idx.cargo[c.cargo_id].nombre) + '</dd></div>' +
      '<div><dt>Unidad</dt><dd>' + esc(App.idx.unidad[c.unidad_id].nombre) + '</dd></div><div><dt>Fecha de ingreso</dt><dd>' + fmtFecha(e.fecha_ingreso) + '</dd></div><div><dt>Antigüedad</dt><dd>' + esc(a.texto) + '</dd></div>' +
      '<div><dt>Días trabajados</dt><dd>' + d.dias_trabajados + '</dd></div><div><dt>Banco / cuenta</dt><dd>' + esc(e.banco) + ' · ' + esc(e.cuenta) + '</dd></div></dl>' +
      '<div class="bol-cols"><table class="tabla"><thead><tr><th>Ingresos</th><th class="num">Bs</th></tr></thead><tbody>' + filas(ing) + '</tbody><tfoot><tr><td>Total ganado</td><td class="num">' + num(d.total_ganado) + '</td></tr></tfoot></table>' +
      '<table class="tabla"><thead><tr><th>Descuentos</th><th class="num">Bs</th></tr></thead><tbody>' + filas(des) + '</tbody><tfoot><tr><td>Total descuentos</td><td class="num">' + num(d.total_ganado - d.liquido_pagable) + '</td></tr></tfoot></table></div>' +
      '<div class="bol-liquido"><span>LÍQUIDO PAGABLE</span><strong>' + fmtBs(d.liquido_pagable) + '</strong></div><p class="bol-son">Son: ' + letras(d.liquido_pagable) + '</p>' +
      '<footer class="bol-pie"><div class="bol-firma"><span></span><small>Firma digital RR.HH.</small></div><div class="bol-qr"><div id="qr"></div><small>Verificación: <code>' + cod + '</code></small></div></footer>' +
      '<p class="muted nota-ref">Cálculo referencial para el prototipo. Valores de ejemplo, verificar normativa vigente.</p></article>';
  }
  /** QR real si la librería por CDN cargó; si no, un patrón decorativo de respaldo. */
  function dibujarQR(texto) {
    var el = document.getElementById('qr'); if (!el) return;
    if (window.QRCode) { try { new window.QRCode(el, { text: 'VERIF|' + texto, width: 96, height: 96 }); return; } catch (e) { /* respaldo */ } }
    var h = 7, s = 0; for (var i = 0; i < texto.length; i++) s = (s * 31 + texto.charCodeAt(i)) >>> 0;
    var celdas = ''; for (var y = 0; y < 21; y++) for (var x = 0; x < 21; x++) {
      var buscador = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      s = (s * 1103515245 + 12345) >>> 0;
      var on = buscador ? ((x % 6 === 0 || y % 6 === 0 || (x % 7 > 1 && x % 7 < 5 && y % 7 > 1 && y % 7 < 5)) ) : (s >>> 16) % 2 === 0;
      if (on) celdas += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
    }
    el.innerHTML = '<svg viewBox="0 0 21 21" width="96" height="96" role="img" aria-label="Código QR de verificación (demostración)" fill="#111">' + celdas + '</svg>';
  }
  function postBoleta(id, emp) {
    var b = document.getElementById('btn-imprimir'); if (b) b.addEventListener('click', function () { window.print(); });
    var p = planilla(id), d = p && detalle(p).filter(function (x) { return x.empleado_id === +emp; })[0]; if (d) dibujarQR(codigoVerif(p, d));
  }

  /* ---------- Registro de vistas ---------- */
  App.vistas.planillas = function (param, extra) {
    if (!param) return listado();
    if (extra && extra[0] === 'boleta') return vistaBoleta(param, extra[1]);
    return vistaPlanilla(param);
  };
  App.vistasPost.planillas = function (param, extra) {
    if (!param) return postListado();
    if (extra && extra[0] === 'boleta') return postBoleta(param, extra[1]);
    return postPlanilla(param);
  };
})();
