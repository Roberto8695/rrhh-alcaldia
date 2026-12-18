/* ==========================================================================
   app.js — Estado, roles, shell (sidebar/topbar), router por hash y dashboard.
   Los módulos A–D se registran en App.vistas desde sus propios archivos.
   ========================================================================== */
(function (root) {
  'use strict';
  var esc = UI.esc, fmtFecha = Calc.fmtFecha;
  var LS_KEY = 'rrhh_demo_v2';

  var App = { datos: null, rol: 'admin', vistas: {}, idx: {} };

  /* ---------- Estado y persistencia ---------- */
  function cargar() {
    try {
      var s = localStorage.getItem(LS_KEY);
      if (s) { var o = JSON.parse(s); if (o && o.datos) { App.datos = o.datos; return; } }
    } catch (e) { /* localStorage no disponible: se sigue en memoria */ }
    App.datos = crearDatosIniciales();
  }
  /** Guarda el estado (se llama tras cada cambio). */
  App.guardar = function () {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ datos: App.datos })); } catch (e) { /* cuota o modo privado */ }
  };
  App.reiniciar = function () {
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* nada */ }
    App.datos = crearDatosIniciales(); App.reindexar(); App.guardar();
    UI.toast('Demo reiniciada: datos iniciales restaurados');
    App.render();
  };
  function rolGuardado() {
    var m = /[?&]rol=(\w+)/.exec(location.search);
    var r = m ? m[1] : null;
    try { if (!r) r = localStorage.getItem('rrhh_rol'); } catch (e) { /* nada */ }
    return ROLES[r] ? r : 'admin';
  }
  function guardarRol(r) { try { localStorage.setItem('rrhh_rol', r); } catch (e) { /* nada */ } }

  /* ---------- Índices y consultas ---------- */
  /** Reconstruye índices (marcaciones por empleado|fecha, empleados por id). */
  App.reindexar = function () {
    var D = App.datos, ix = { marcas: {}, emp: {}, unidad: {}, cargo: {}, horario: {}, feriado: {} };
    D.marcaciones.forEach(function (m) {
      var k = m.empleado_id + '|' + m.fecha_hora.slice(0, 10);
      (ix.marcas[k] = ix.marcas[k] || []).push({ hora: m.fecha_hora.slice(11, 16), tipo: m.tipo_evento });
    });
    D.empleados.forEach(function (e) { ix.emp[e.id] = e; });
    D.unidades.forEach(function (u) { ix.unidad[u.id] = u; });
    D.cargos.forEach(function (c) { ix.cargo[c.id] = c; });
    D.horarios_turnos.forEach(function (h) { ix.horario[h.id] = h; });
    D.feriados.forEach(function (f) { ix.feriado[f.fecha] = f; });
    App.idx = ix;
  };
  App.usuario = function () { return ROLES[App.rol]; };
  App.contratoVigente = function (empId) {
    return App.datos.contratos.filter(function (c) { return c.empleado_id === empId && c.vigente; })[0];
  };
  /** Empleados visibles según el rol (admin/contabilidad: todos; jefe: su unidad; funcionario: él mismo). */
  App.empleadosVisibles = function () {
    var D = App.datos, u = App.usuario();
    if (App.rol === 'funcionario') return D.empleados.filter(function (e) { return e.id === u.empleado_id; });
    if (App.rol === 'jefe') {
      var un = App.idx.emp[u.empleado_id].unidad_id;
      return D.empleados.filter(function (e) { return e.unidad_id === un; });
    }
    return D.empleados;
  };
  /** ¿Tiene permiso/vacación o regularización aprobada ese día? */
  App.justificado = function (empId, fecha) {
    return App.datos.regularizaciones_permisos.some(function (r) {
      return r.empleado_id === empId && r.estado_aprobacion === 'aprobado' && fecha >= r.fecha_inicio && fecha <= r.fecha_fin;
    });
  };
  /** Novedad calculada de un funcionario en una fecha (usa Calc.calcularAtrasos). */
  App.novedadDia = function (empId, fecha) {
    var e = App.idx.emp[empId], dow = Calc.diaSemana(fecha), fer = !!App.idx.feriado[fecha];
    var ctx = { laborable: dow >= 1 && dow <= 5 && !fer, esFeriado: fer, esDomingo: dow === 0, justificado: App.justificado(empId, fecha) };
    // El personal rotativo (serenazgo) trabaja en días no laborables: se valora como jornada normal si marcó
    var marcas = App.idx.marcas[empId + '|' + fecha] || [];
    return Calc.calcularAtrasos(marcas, App.idx.horario[e.horario_id], ctx);
  };
  /** Suma de novedades de un mes (aaaa-mm) hasta HOY para una lista de empleados. */
  App.resumenMes = function (emps, anioMes) {
    var r = { atrasoMin: 0, faltas: 0, abandonos: 0, extraMin: 0 };
    var ult = anioMes + '-' + Calc.pad(Calc.diasEnMes(+anioMes.slice(0, 4), +anioMes.slice(5)));
    if (ult > HOY) ult = HOY;
    emps.forEach(function (e) {
      for (var f = anioMes + '-01'; f <= ult; f = Calc.sumarDias(f, 1)) {
        if (f < e.fecha_ingreso) continue;
        var n = App.novedadDia(e.id, f);
        r.atrasoMin += n.atrasoMin;
        if (n.estado === 'falta') r.faltas++;
        if (n.estado === 'abandono') r.abandonos++;
        r.extraMin += n.extra.diurna + n.extra.nocturna + n.extra.dominical + n.extra.feriado;
      }
    });
    return r;
  };
  App.nombreCompleto = function (e) { return e.nombres + ' ' + e.apellidos; };

  /* ---------- Menú y permisos por rol ---------- */
  var MENU = {
    dashboard:     { t: 'Dashboard',            ic: 'dashboard',     roles: ['admin', 'jefe', 'funcionario', 'contabilidad'] },
    personal:      { t: 'Personal',             ic: 'personal',      roles: ['admin', 'jefe', 'funcionario'] },
    asistencia:    { t: 'Asistencia',           ic: 'asistencia',    roles: ['admin', 'jefe', 'funcionario'] },
    permisos:      { t: 'Permisos',             ic: 'permisos',      roles: ['admin', 'jefe', 'funcionario'] },
    vacaciones:    { t: 'Vacaciones',           ic: 'vacaciones',    roles: ['admin', 'jefe', 'funcionario'] },
    planillas:     { t: 'Planillas',            ic: 'planillas',     roles: ['admin', 'funcionario', 'contabilidad'] },
    configuracion: { t: 'Configuración',        ic: 'configuracion', roles: ['admin'] }
  };
  // Etiquetas alternativas para el funcionario
  var ETIQ_FUNC = { personal: 'Mi ficha', asistencia: 'Mis marcaciones', permisos: 'Mis solicitudes', vacaciones: 'Mis vacaciones', planillas: 'Mi boleta' };
  App.puede = function (seccion) { return MENU[seccion] && MENU[seccion].roles.indexOf(App.rol) !== -1; };
  /** Atajo para vistas: ¿el rol puede ejecutar acciones de gestión (aprobar, editar…)? */
  App.esAdmin = function () { return App.rol === 'admin'; };

  function etiqueta(sec) { return App.rol === 'funcionario' && ETIQ_FUNC[sec] ? ETIQ_FUNC[sec] : MENU[sec].t; }
  function hrefMenu(sec) {
    if (App.rol === 'funcionario' && sec === 'personal') return '#/personal/' + App.usuario().empleado_id;
    return '#/' + sec;
  }

  /* ---------- Shell ---------- */
  function renderShell() {
    var u = App.usuario();
    var nav = Object.keys(MENU).filter(App.puede).map(function (sec) {
      return '<a class="nav-item" data-sec="' + sec + '" href="' + hrefMenu(sec) + '">' + UI.icono(MENU[sec].ic) + '<span>' + esc(etiqueta(sec)) + '</span></a>';
    }).join('');
    var opts = Object.keys(ROLES).map(function (k) {
      return '<option value="' + k + '"' + (k === App.rol ? ' selected' : '') + '>' + esc(ROLES[k].nombre) + '</option>';
    }).join('');
    document.getElementById('app').innerHTML =
      '<aside class="sidebar" id="sidebar" aria-label="Menú principal">' +
        '<div class="marca"><span class="marca-logo">' + UI.icono('personal', 22) + '</span><div><strong>RR.HH. y Planillas</strong><small>Suite municipal</small></div></div>' +
        '<nav class="nav">' + nav + '</nav>' +
        '<div class="side-pie"><button class="btn btn-lado" id="btn-reiniciar">' + UI.icono('refrescar', 16) + ' Reiniciar demo</button>' +
        '<a class="btn btn-lado" href="index.html">' + UI.icono('salir', 16) + ' Salir</a></div>' +
      '</aside>' +
      '<div class="side-fondo" id="side-fondo"></div>' +
      '<div class="principal">' +
        '<header class="topbar">' +
          '<button class="btn-icono menu-btn" id="btn-menu" aria-label="Abrir menú">' + UI.icono('menu') + '</button>' +
          '<div class="top-inst"><strong>' + esc(INSTITUCION.nombre) + '</strong><small>' + esc(INSTITUCION.sistema) + '</small></div>' +
          '<div class="top-der">' +
            '<label class="rol-sel"><span>Ver como</span><select id="sel-rol" aria-label="Cambiar rol">' + opts + '</select></label>' +
            '<div class="usuario"><span class="avatar" aria-hidden="true">' + esc(UI.iniciales(u.usuario)) + '</span>' +
            '<div><strong>' + esc(u.usuario) + '</strong><small>' + esc(u.nombre) + '</small></div></div>' +
          '</div>' +
        '</header>' +
        '<main class="contenido" id="contenido" tabindex="-1"></main>' +
      '</div>';

    document.getElementById('sel-rol').addEventListener('change', function (ev) {
      App.rol = ev.target.value; guardarRol(App.rol);
      if (!rutaPermitida(parseRuta())) { location.hash = '#/dashboard'; }
      renderShell(); renderVista();
      UI.toast('Vista cambiada a: ' + ROLES[App.rol].nombre, 'info');
    });
    document.getElementById('btn-reiniciar').addEventListener('click', function () {
      if (confirm('¿Reiniciar la demo y restaurar los datos iniciales?')) App.reiniciar();
    });
    var sb = document.getElementById('sidebar');
    document.getElementById('btn-menu').addEventListener('click', function () { document.body.classList.toggle('menu-abierto'); });
    document.getElementById('side-fondo').addEventListener('click', function () { document.body.classList.remove('menu-abierto'); });
    sb.addEventListener('click', function (ev) { if (ev.target.closest('a')) document.body.classList.remove('menu-abierto'); });
  }

  /* ---------- Router ---------- */
  function parseRuta() {
    var h = (location.hash || '#/dashboard').replace(/^#\/?/, '');
    var partes = h.split('/').filter(Boolean);
    return { seccion: partes[0] || 'dashboard', param: partes[1] || null, extra: partes.slice(2) };
  }
  function rutaPermitida(r) { return !!MENU[r.seccion] && App.puede(r.seccion); }

  function renderVista() {
    var r = parseRuta(), cont = document.getElementById('contenido');
    if (!MENU[r.seccion]) { location.hash = '#/dashboard'; return; }
    if (!App.puede(r.seccion)) {
      cont.innerHTML = UI.cabeceraPagina('Acceso restringido', 'Tu rol (' + ROLES[App.rol].nombre + ') no tiene acceso a esta sección.') +
        '<div class="tarjeta"><p>Usa el selector “Ver como” de la barra superior para cambiar de rol.</p></div>';
      marcarMenu(r.seccion); return;
    }
    var fn = App.vistas[r.seccion];
    try {
      cont.innerHTML = fn ? fn(r.param, r.extra) : vistaPendiente(r.seccion);
      if (fn && App.vistasPost[r.seccion]) App.vistasPost[r.seccion](r.param, r.extra);
    } catch (e) {
      cont.innerHTML = '<div class="tarjeta"><h2>Error al mostrar la vista</h2><p>' + esc(e.message) + '</p></div>';
      if (root.console) console.error(e);
    }
    marcarMenu(r.seccion);
    cont.scrollTop = 0; window.scrollTo(0, 0);
  }
  App.vistasPost = {};
  function marcarMenu(sec) {
    document.querySelectorAll('.nav-item').forEach(function (a) {
      var act = a.getAttribute('data-sec') === sec;
      a.classList.toggle('activo', act);
      if (act) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  App.render = function () { renderShell(); renderVista(); };

  var PENDIENTES = {
    personal: ['Carpetas del Personal', 'Módulo A: listado, ficha con 5 pestañas y alta de funcionario.'],
    asistencia: ['Control de Marcaciones', 'Módulo B: marcaciones, horarios, feriados y novedades.'],
    permisos: ['Permisos y Regularizaciones', 'Módulo C: solicitudes, bandeja de aprobación y regularizaciones.'],
    vacaciones: ['Vacaciones', 'Módulo C: saldos, kardex, programación y bloqueo por saldo.'],
    planillas: ['Planillas y Bonos', 'Módulo D: cierre mensual, planillas, boletas y archivo bancario.'],
    configuracion: ['Configuración', 'Parámetros de planilla, catálogos y dispositivos.']
  };
  function vistaPendiente(sec) {
    var p = PENDIENTES[sec];
    return UI.cabeceraPagina(p[0], 'Esta sección se construye en el siguiente paso del plan.') +
      '<div class="tarjeta vacio-card">' + UI.icono('archivo', 40) + '<h2>En construcción</h2><p>' + esc(p[1]) + '</p></div>';
  }

  /* ---------- Dashboard ---------- */
  function ultimosDiasHabiles(n) {
    var out = [], f = HOY;
    while (out.length < n) { var d = Calc.diaSemana(f); if (d >= 1 && d <= 5 && !App.idx.feriado[f]) out.unshift(f); f = Calc.sumarDias(f, -1); }
    return out;
  }
  var DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

  /** Gráfico de barras apiladas CSS: asistencia de los últimos 7 días hábiles. */
  function graficoAsistencia(emps) {
    var dias = ultimosDiasHabiles(7), maxTotal = Math.max(emps.length, 1);
    var cols = dias.map(function (f) {
      var c = { puntual: 0, atraso: 0, falta: 0, justificado: 0 };
      emps.forEach(function (e) {
        if (f < e.fecha_ingreso) return;
        var n = App.novedadDia(e.id, f).estado;
        if (n === 'puntual' || n === 'extra') c.puntual++;
        else if (n === 'atraso') c.atraso++;
        else if (n === 'falta' || n === 'abandono') c.falta++;
        else if (n === 'justificado') c.justificado++;
      });
      var seg = function (k, cls) { return c[k] ? '<span class="seg seg-' + cls + '" style="height:' + (c[k] / maxTotal * 100) + '%" title="' + k + ': ' + c[k] + '"><b>' + c[k] + '</b></span>' : ''; };
      var o = Calc.parseISO(f);
      return '<div class="col"><div class="barra">' + seg('falta', 'bad') + seg('atraso', 'warn') + seg('justificado', 'info') + seg('puntual', 'ok') + '</div>' +
        '<span class="col-et">' + DIAS[Calc.diaSemana(f)] + ' ' + Calc.pad(o.d) + '/' + Calc.pad(o.m) + '</span></div>';
    }).join('');
    return '<div class="grafico" role="img" aria-label="Asistencia de los últimos 7 días hábiles, barras apiladas por estado">' + cols + '</div>' +
      '<ul class="leyenda"><li><i class="sw sw-ok"></i>Puntual</li><li><i class="sw sw-warn"></i>Atraso</li><li><i class="sw sw-info"></i>Justificado</li><li><i class="sw sw-bad"></i>Falta / abandono</li></ul>';
  }

  /** Alertas del dashboard según los empleados visibles. */
  function alertas(emps) {
    var D = App.datos, ids = {}, out = [];
    emps.forEach(function (e) { ids[e.id] = true; });
    D.contratos.forEach(function (c) {
      if (!c.vigente || !c.fecha_fin || !ids[c.empleado_id]) return;
      var d = Calc.difDias(HOY, c.fecha_fin);
      if (d >= 0 && d <= 30) out.push({ n: d, tono: d <= 15 ? 'bad' : 'warn', ic: 'contrato', link: '#/personal/' + c.empleado_id,
        txt: 'Contrato ' + c.tipo_contrato + ' de ' + App.nombreCompleto(App.idx.emp[c.empleado_id]) + ' vence el ' + fmtFecha(c.fecha_fin) + ' (en ' + d + ' días)' });
    });
    D.carpetas_documentos.forEach(function (d) {
      if (!ids[d.empleado_id] || !d.fecha_vencimiento || d.tipo_doc_id === 6) return;
      var est = UI.estadoDocumento(d.fecha_vencimiento, HOY);
      if (est === 'vigente') return;
      var tipo = D.tipos_documento.filter(function (t) { return t.id === d.tipo_doc_id; })[0].nombre;
      out.push({ n: est === 'vencido' ? 200 - Calc.difDias(HOY, d.fecha_vencimiento) / 1000 : 100 + Calc.difDias(HOY, d.fecha_vencimiento), tono: est === 'vencido' ? 'bad' : 'warn', ic: 'archivo',
        link: '#/personal/' + d.empleado_id, txt: tipo + ' de ' + App.nombreCompleto(App.idx.emp[d.empleado_id]) + (est === 'vencido' ? ' venció el ' : ' vence el ') + fmtFecha(d.fecha_vencimiento) });
    });
    D.regularizaciones_permisos.forEach(function (r) {
      if (!ids[r.empleado_id]) return;
      var mia = (App.rol === 'admin' && (r.estado_aprobacion === 'pendiente_rrhh' || r.estado_aprobacion === 'pendiente_jefe')) ||
                (App.rol === 'jefe' && r.estado_aprobacion === 'pendiente_jefe');
      if (!mia) return;
      out.push({ n: 40, tono: 'info', ic: 'permisos', link: '#/permisos',
        txt: 'Solicitud por aprobar: ' + r.subtipo + ' de ' + App.nombreCompleto(App.idx.emp[r.empleado_id]) + ' (' + fmtFecha(r.fecha_inicio) + ')' });
    });
    return out.sort(function (a, b) { return a.n - b.n; });
  }
  function listaAlertas(items, max) {
    if (!items.length) return '<p class="muted">Sin alertas por ahora.</p>';
    return '<ul class="alertas">' + items.slice(0, max).map(function (a) {
      return '<li class="alerta alerta-' + a.tono + '"><a href="' + esc(a.link) + '">' + UI.icono(a.ic, 18) + '<span>' + esc(a.txt) + '</span></a></li>';
    }).join('') + '</ul>' + (items.length > max ? '<p class="muted">… y ' + (items.length - max) + ' alertas más.</p>' : '');
  }

  App.vistas.dashboard = function () {
    var D = App.datos, emps = App.empleadosVisibles(), ids = {}, mes = HOY.slice(0, 7);
    emps.forEach(function (e) { ids[e.id] = true; });
    var activos = emps.filter(function (e) { return e.estado === 'activo'; }).length;
    var rm = App.resumenMes(emps, mes);
    var pend = D.regularizaciones_permisos.filter(function (r) {
      if (!ids[r.empleado_id]) return false;
      if (App.rol === 'jefe') return r.estado_aprobacion === 'pendiente_jefe';
      return r.estado_aprobacion === 'pendiente_jefe' || r.estado_aprobacion === 'pendiente_rrhh';
    }).length;
    var contratosPV = D.contratos.filter(function (c) {
      if (!c.vigente || !c.fecha_fin || !ids[c.empleado_id]) return false;
      var d = Calc.difDias(HOY, c.fecha_fin); return d >= 0 && d <= 30;
    }).length;
    var docsVenc = D.carpetas_documentos.filter(function (d) {
      return ids[d.empleado_id] && d.tipo_doc_id !== 6 && d.fecha_vencimiento && d.fecha_vencimiento < HOY;
    }).length;
    var mesTxt = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+mes.slice(5)];

    // Dashboard de Contabilidad: enfocado en planillas
    if (App.rol === 'contabilidad') {
      var pl = D.planillas[D.planillas.length - 1];
      var totalHaberes = D.contratos.filter(function (c) { return c.vigente; }).reduce(function (s, c) { return s + c.haber_basico; }, 0);
      return UI.cabeceraPagina('Dashboard de Contabilidad', 'Resumen del período en proceso') +
        '<div class="kpis">' +
          UI.kpi('Período en proceso', pl.periodo_mes + '/' + pl.periodo_anio, 'Estado: ' + (pl.estado === 'borrador' ? 'borrador' : 'cerrada'), 'warn', '#/planillas/' + pl.id) +
          UI.kpi('Funcionarios en planilla', activos, 'Activos al ' + fmtFecha(HOY)) +
          UI.kpi('Haberes básicos del mes', Calc.fmtBs(totalHaberes), 'Sin bonos ni descuentos') +
          UI.kpi('SMN vigente (ejemplo)', Calc.fmtBs(D.parametros.smn), 'Verificar normativa vigente') +
        '</div><div class="tarjeta"><h2>Pendiente de visto bueno</h2>' +
        '<ul class="alertas"><li class="alerta alerta-warn"><a href="#/planillas/' + pl.id + '">' + UI.icono('planillas', 18) + '<span>La pre-planilla ' + pl.id + ' está en borrador y espera revisión de Contabilidad.</span></a></li></ul></div>';
    }

    var titulo = App.rol === 'funcionario' ? 'Mi resumen' : (App.rol === 'jefe' ? 'Dashboard de mi unidad' : 'Dashboard general');
    var kpis;
    if (App.rol === 'funcionario') {
      var e = emps[0], ant = Calc.calcularAntiguedad(e.fecha_ingreso, HOY, e.cas);
      var sv = D.saldos_vacaciones.filter(function (s) { return s.empleado_id === e.id && s.gestion === 2026; })[0];
      kpis = UI.kpi('Mi antigüedad', ant.anios + ' años', ant.texto) +
        UI.kpi('Atrasos de ' + mesTxt, rm.atrasoMin + ' min', 'Acumulado del mes', rm.atrasoMin > 30 ? 'warn' : '') +
        UI.kpi('Faltas del mes', rm.faltas, 'Injustificadas', rm.faltas ? 'bad' : 'ok') +
        UI.kpi('Saldo de vacaciones 2026', (sv ? sv.saldo : 0) + ' días', sv ? 'De ' + sv.dias_correspondientes + ' correspondientes' : '', '', '#/vacaciones') +
        UI.kpi('Mis solicitudes pendientes', pend, 'Permisos y vacaciones', pend ? 'warn' : '', '#/permisos') +
        UI.kpi('Mis documentos vencidos', docsVenc, 'En mi file digital', docsVenc ? 'bad' : 'ok', '#/personal/' + e.id);
    } else {
      kpis = UI.kpi('Funcionarios activos', activos, App.rol === 'jefe' ? 'En mi unidad' : 'En ' + D.unidades.length + ' unidades', '', '#/personal') +
        UI.kpi('Atrasos de ' + mesTxt, rm.atrasoMin + ' min', 'Acumulado del mes', 'warn', '#/asistencia') +
        UI.kpi('Faltas del mes', rm.faltas, 'Injustificadas', rm.faltas ? 'bad' : 'ok', '#/asistencia') +
        UI.kpi('Permisos pendientes', pend, App.rol === 'jefe' ? 'Esperan tu aprobación' : 'Jefe inmediato o RR.HH.', pend ? 'warn' : 'ok', '#/permisos') +
        UI.kpi('Contratos por vencer', contratosPV, 'En los próximos 30 días', contratosPV ? 'bad' : 'ok', '#/personal') +
        UI.kpi('Documentos vencidos', docsVenc, 'En carpetas del personal', docsVenc ? 'bad' : 'ok', '#/personal');
    }
    var al = alertas(emps);
    return UI.cabeceraPagina(titulo, 'Hoy es ' + DIAS[Calc.diaSemana(HOY)] + ' ' + fmtFecha(HOY) + ' · datos de demostración') +
      '<div class="kpis">' + kpis + '</div>' +
      '<div class="grid-2">' +
        '<section class="tarjeta"><h2>Asistencia — últimos 7 días hábiles</h2>' + graficoAsistencia(emps) + '</section>' +
        '<section class="tarjeta"><h2>Alertas <span class="contador">' + al.length + '</span></h2>' + listaAlertas(al, 9) + '</section>' +
      '</div>';
  };

  /* ---------- Arranque ---------- */
  App.iniciar = function () {
    cargar(); App.reindexar(); App.rol = rolGuardado();
    if (!location.hash) location.hash = '#/dashboard';
    renderShell(); renderVista();
    window.addEventListener('hashchange', renderVista);
  };
  root.App = App;
})(window);
