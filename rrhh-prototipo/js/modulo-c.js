/* ==========================================================================
   modulo-c.js — Módulo C: Permisos, Vacaciones y Regularizaciones
   Rutas: #/permisos (bandeja), #/permisos/nueva, #/permisos/regularizaciones, #/vacaciones
   ========================================================================== */
(function () {
  'use strict';
  var esc = UI.esc, fmtFecha = Calc.fmtFecha;
  var fb = { cat: 'todas', estado: '' };            // filtros de la bandeja
  var vac = { emp: null, anio: 2026 };              // estado de la vista de vacaciones
  var MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  var SUBTIPOS = ['Personal', 'Médico', 'Comisión de servicio', 'Licencia por matrimonio', 'Licencia por duelo', 'Licencia por paternidad', 'Licencia por maternidad'];
  var REGUL = ['Falla biométrica', 'Corte de energía', 'Salida de emergencia'];

  function emp(id) { return App.idx.emp[id]; }
  function nombre(id) { return App.nombreCompleto(emp(id)); }
  function pend(r) { return r.estado_aprobacion === 'pendiente_jefe' || r.estado_aprobacion === 'pendiente_rrhh'; }
  function alcance() { var o = {}; App.empleadosVisibles().forEach(function (e) { o[e.id] = true; }); return o; }
  function optsEmp(sel) {
    return App.empleadosVisibles().map(function (e) { return '<option value="' + e.id + '"' + (String(e.id) === String(sel) ? ' selected' : '') + '>' + esc(App.nombreCompleto(e)) + '</option>'; }).join('');
  }
  function tabs(activa) {
    var t = [['', 'Bandeja'], ['nueva', 'Nueva solicitud'], ['regularizaciones', 'Regularizaciones en el día']];
    return '<div class="tabs" role="tablist">' + t.map(function (x) {
      return '<a role="tab" class="tab' + (x[0] === activa ? ' activa' : '') + '" aria-selected="' + (x[0] === activa) + '" href="#/permisos' + (x[0] ? '/' + x[0] : '') + '">' + x[1] + '</a>';
    }).join('') + '</div>';
  }

  /* ---------- Días hábiles y saldos ---------- */
  function diasHabiles(ini, fin) {
    var n = 0;
    for (var f = ini; f <= fin; f = Calc.sumarDias(f, 1)) { var d = Calc.diaSemana(f); if (d >= 1 && d <= 5 && !App.idx.feriado[f]) n++; }
    return n;
  }
  /** Saldo de una gestión: usa el kardex o lo calcula si la gestión aún no existe. */
  function saldoGestion(empId, anio) {
    var e = emp(empId), row = App.datos.saldos_vacaciones.filter(function (s) { return s.empleado_id === empId && s.gestion === anio; })[0];
    var corr, tom;
    if (row) { corr = row.dias_correspondientes; tom = row.dias_tomados; }
    else { corr = Calc.diasVacacionCorrespondientes(Calc.calcularAntiguedad(e.fecha_ingreso, anio + '-12-31', e.cas).anios); tom = 0; }
    var comprometidos = App.datos.regularizaciones_permisos.filter(function (r) {
      return r.empleado_id === empId && r.tipo === 'vacacion' && pend(r) && r.fecha_inicio.slice(0, 4) === String(anio);
    }).reduce(function (s, r) { return s + r.dias; }, 0);
    return { row: row, corr: corr, tomados: tom, saldo: corr - tom, comprometidos: comprometidos, disponible: corr - tom - comprometidos };
  }

  /* ---------- Flujo de aprobación ---------- */
  function flujo(r) {
    var s = r.estado_aprobacion, rech = s === 'rechazado', en = r.rechazado_en || 'jefe';
    var pasos = [
      ['Solicitado', 'hecho'],
      ['Jefe inmediato', s === 'pendiente_jefe' ? 'actual' : (rech && en === 'jefe' ? 'mal' : (s === 'pendiente_rrhh' || s === 'aprobado' || (rech && en === 'rrhh') ? 'hecho' : 'pend'))],
      ['RR.HH.', s === 'pendiente_rrhh' ? 'actual' : (s === 'aprobado' ? 'hecho' : (rech && en === 'rrhh' ? 'mal' : 'pend'))],
      [rech ? 'Rechazado' : 'Aprobado', rech ? 'mal' : (s === 'aprobado' ? 'hecho' : 'pend')]
    ];
    return '<ol class="flujo" aria-label="Flujo de aprobación">' + pasos.map(function (p, i) {
      return '<li class="paso paso-' + p[1] + '"><span class="paso-ico">' + (p[1] === 'hecho' ? '✓' : p[1] === 'mal' ? '✕' : i + 1) + '</span><span class="paso-txt">' + p[0] + '</span></li>';
    }).join('') + '</ol>';
  }
  function puedeActuar(r) {
    if (!pend(r)) return false;
    if (App.rol === 'admin') return true;
    if (App.rol === 'jefe') return r.estado_aprobacion === 'pendiente_jefe' && !!alcance()[r.empleado_id];
    return false;
  }
  function accionesHtml(r) {
    if (!puedeActuar(r)) {
      return pend(r) ? '<small class="muted">Esperando a ' + (r.estado_aprobacion === 'pendiente_jefe' ? 'el jefe inmediato' : 'RR.HH.') + '</small>' : '';
    }
    var jefePaso = r.estado_aprobacion === 'pendiente_jefe';
    return '<button class="btn btn-ok" data-acc="aprobar" data-id="' + r.id + '">' + UI.icono('check', 16) + (jefePaso ? ' Dar visto bueno' : ' Aprobar') + '</button>' +
      '<button class="btn btn-peligro" data-acc="rechazar" data-id="' + r.id + '">' + UI.icono('cerrar', 16) + ' Rechazar</button>';
  }

  /** Aplica la decisión sobre una solicitud (cambia el estado en vivo). */
  function resolver(id, accion, motivo) {
    var r = App.datos.regularizaciones_permisos.filter(function (x) { return x.id === id; })[0];
    if (!r || !pend(r)) return;
    var quien = App.usuario().usuario, hist = r.historial = r.historial || [];
    if (accion === 'rechazar') {
      r.rechazado_en = r.estado_aprobacion === 'pendiente_jefe' ? 'jefe' : 'rrhh';
      r.estado_aprobacion = 'rechazado'; r.motivo_rechazo = motivo || '';
      hist.push({ fecha: HOY, usuario: quien, accion: 'Rechazó' + (motivo ? ': ' + motivo : '') });
      UI.toast('Solicitud rechazada', 'info');
    } else if (r.estado_aprobacion === 'pendiente_jefe') {
      r.estado_aprobacion = 'pendiente_rrhh'; hist.push({ fecha: HOY, usuario: quien, accion: 'Visto bueno del jefe' });
      UI.toast('Visto bueno registrado: pasa a RR.HH.');
    } else {
      if (r.tipo === 'vacacion') {
        var anio = +r.fecha_inicio.slice(0, 4), s = saldoGestion(r.empleado_id, anio);
        if (r.dias > s.saldo) { UI.toast('No se puede aprobar: la solicitud (' + r.dias + ' días) supera el saldo (' + s.saldo + ' días)', 'error'); return; }
        var D = App.datos, row = s.row;
        if (!row) { row = { id: D.saldos_vacaciones.length + 1, empleado_id: r.empleado_id, gestion: anio, dias_correspondientes: s.corr, dias_tomados: 0, saldo: s.corr }; D.saldos_vacaciones.push(row); }
        row.dias_tomados += r.dias; row.saldo = row.dias_correspondientes - row.dias_tomados;
      }
      r.estado_aprobacion = 'aprobado'; hist.push({ fecha: HOY, usuario: quien, accion: 'Aprobó (RR.HH.)' });
      UI.toast('Solicitud aprobada');
    }
    App.guardar(); App.render();
  }
  function modalRechazo(id) {
    UI.modal('Rechazar solicitud', '<div class="campo"><label for="rz-mot">Motivo del rechazo</label><textarea id="rz-mot" rows="3" placeholder="Opcional"></textarea></div>',
      '<button class="btn" data-cerrar-modal>Cancelar</button><button class="btn btn-peligro" id="rz-ok">Confirmar rechazo</button>');
    document.getElementById('rz-ok').addEventListener('click', function () { var m = document.getElementById('rz-mot').value.trim(); UI.cerrarModal(); resolver(id, 'rechazar', m); });
  }
  function bindAcciones(ctx) {
    var cont = document.getElementById(ctx); if (!cont) return;
    cont.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-acc]'); if (!b) return;
      var id = +b.dataset.id;
      if (b.dataset.acc === 'rechazar') modalRechazo(id); else resolver(id, 'aprobar');
    });
  }

  /* ======================= BANDEJA ======================= */
  function tarjeta(r) {
    var e = emp(r.empleado_id), ult = r.historial && r.historial.length ? r.historial[r.historial.length - 1] : null;
    var det = r.tipo === 'vacacion' ? UI.badge('violeta', 'Vacación') : r.tipo === 'regularizacion' ? UI.badge('info', 'Regularización') : UI.badge('neutro', 'Permiso');
    return '<article class="solic">' +
      '<div class="solic-cab"><div><strong>' + esc(App.nombreCompleto(e)) + '</strong><small> · ' + esc(App.idx.unidad[e.unidad_id].nombre) + '</small><br>' +
      det + ' <span class="solic-tipo">' + esc(r.subtipo) + '</span></div><div>' + UI.badge(r.estado_aprobacion) + '</div></div>' +
      '<div class="solic-cuerpo"><div><span class="et">Período</span>' + fmtFecha(r.fecha_inicio) + (r.fecha_fin !== r.fecha_inicio ? ' al ' + fmtFecha(r.fecha_fin) : '') + ' <small>(' + r.dias + ' día' + (r.dias > 1 ? 's' : '') + ')</small></div>' +
      '<div><span class="et">Motivo</span>' + esc(r.motivo) + (r.adjunto ? ' <small>' + UI.icono('archivo', 13) + ' ' + esc(r.adjunto) + '</small>' : '') + '</div>' +
      '<div><span class="et">Solicitado</span>' + fmtFecha(r.fecha_solicitud) + '</div></div>' + flujo(r) +
      (r.motivo_rechazo ? '<p class="rechazo">Motivo del rechazo: ' + esc(r.motivo_rechazo) + '</p>' : '') +
      '<div class="solic-pie"><small class="muted">' + (ult ? esc(ult.usuario) + ' · ' + esc(ult.accion) : '') + '</small><div class="pag-acc">' + accionesHtml(r) + '</div></div></article>';
  }
  function listaBandeja() {
    var al = alcance();
    var rs = App.datos.regularizaciones_permisos.filter(function (r) {
      if (!al[r.empleado_id] || r.tipo === 'regularizacion') return false;
      if (fb.cat !== 'todas' && r.tipo !== fb.cat) return false;
      if (fb.estado === 'pendientes') return pend(r);
      if (fb.estado) return r.estado_aprobacion === fb.estado;
      return true;
    }).sort(function (a, b) { return (pend(b) - pend(a)) || (a.fecha_inicio < b.fecha_inicio ? 1 : -1); });
    return rs.length ? rs.map(tarjeta).join('') : '<div class="tarjeta vacio-card"><h2>Sin solicitudes</h2><p>No hay solicitudes con ese filtro.</p></div>';
  }
  function vistaBandeja() {
    var al = alcance();
    var porMi = App.datos.regularizaciones_permisos.filter(function (r) { return al[r.empleado_id] && r.tipo !== 'regularizacion' && puedeActuar(r); }).length;
    var titulo = App.rol === 'funcionario' ? 'Mis solicitudes' : 'Permisos y vacaciones';
    var sub = App.rol === 'funcionario' ? 'Seguimiento de tus permisos y vacaciones' : (porMi ? porMi + ' solicitud(es) esperan tu decisión' : 'No tienes solicitudes por decidir');
    var cats = [['todas', 'Todas'], ['permiso', 'Permisos'], ['vacacion', 'Vacaciones']];
    return UI.cabeceraPagina(titulo, sub, '<a class="btn btn-primario" href="#/permisos/nueva">+ Nueva solicitud</a>') + tabs('') +
      '<div class="filtros-fila"><div class="chips" role="group" aria-label="Tipo">' + cats.map(function (c) {
        return '<button class="chip' + (fb.cat === c[0] ? ' activo' : '') + '" data-cat="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      '<div class="campo"><label for="b-estado">Estado</label><select id="b-estado"><option value="">Todos</option><option value="pendientes"' + (fb.estado === 'pendientes' ? ' selected' : '') + '>Pendientes</option>' +
        ['aprobado', 'rechazado'].map(function (s) { return '<option value="' + s + '"' + (fb.estado === s ? ' selected' : '') + '>' + (s === 'aprobado' ? 'Aprobadas' : 'Rechazadas') + '</option>'; }).join('') + '</select></div></div>' +
      '<div id="bandeja" class="bandeja">' + listaBandeja() + '</div>';
  }
  function postBandeja() {
    bindAcciones('bandeja');
    document.querySelectorAll('.chip').forEach(function (c) {
      c.addEventListener('click', function () { fb.cat = c.dataset.cat; App.render(); });
    });
    document.getElementById('b-estado').addEventListener('change', function () { fb.estado = this.value; document.getElementById('bandeja').innerHTML = listaBandeja(); });
  }

  /* ======================= NUEVA SOLICITUD ======================= */
  function crearSolicitud(o) {
    var D = App.datos, id = D.regularizaciones_permisos.reduce(function (m, r) { return Math.max(m, r.id); }, 0) + 1;
    var dias = o.tipo === 'vacacion' ? diasHabiles(o.ini, o.fin) : Calc.difDias(o.ini, o.fin) + 1;
    D.regularizaciones_permisos.push({ id: id, empleado_id: o.emp, tipo: o.tipo, subtipo: o.subtipo, fecha_inicio: o.ini, fecha_fin: o.fin, dias: dias,
      estado_aprobacion: 'pendiente_jefe', motivo: o.motivo, adjunto: o.adjunto || null, fecha_solicitud: HOY,
      historial: [{ fecha: HOY, usuario: App.usuario().usuario, accion: 'Registró la solicitud' }] });
    App.guardar();
  }
  function vistaNueva() {
    var unico = App.empleadosVisibles().length === 1;
    return UI.cabeceraPagina('Solicitud de permiso / boleta', 'Se envía al jefe inmediato y luego a RR.HH.', '<a class="btn" href="#/permisos">Cancelar</a>') + tabs('nueva') +
      '<form class="tarjeta" id="form-perm" novalidate><div class="form-grid">' +
      '<div class="campo"><label for="p-emp">Funcionario *</label><select id="p-emp"' + (unico ? ' disabled' : '') + '>' + optsEmp(App.rol === 'funcionario' ? App.usuario().empleado_id : '') + '</select></div>' +
      '<div class="campo"><label for="p-tipo">Tipo de permiso *</label><select id="p-tipo">' + SUBTIPOS.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo" id="pc-ini"><label for="p-ini">Desde *</label><input id="p-ini" type="date" value="' + HOY + '"><span class="error" id="pe-ini" role="alert"></span></div>' +
      '<div class="campo" id="pc-fin"><label for="p-fin">Hasta *</label><input id="p-fin" type="date" value="' + HOY + '"><span class="error" id="pe-fin" role="alert"></span></div></div>' +
      '<div class="campo" id="pc-mot"><label for="p-mot">Motivo *</label><textarea id="p-mot" rows="3"></textarea><span class="error" id="pe-mot" role="alert"></span></div>' +
      '<div class="campo"><label for="p-adj">Adjunto <small id="p-adj-n"></small></label><input id="p-adj" type="file"></div>' +
      '<p class="muted" id="p-res"></p><div class="form-acc"><button type="submit" class="btn btn-primario">Enviar solicitud</button></div></form>';
  }
  function marcar(k, msg) { document.getElementById('pc-' + k).classList.toggle('invalido', !!msg); document.getElementById('pe-' + k).textContent = msg || ''; return !msg; }
  function postNueva() {
    var f = document.getElementById('form-perm');
    function resumen() {
      var i = document.getElementById('p-ini').value, e = document.getElementById('p-fin').value;
      document.getElementById('p-res').textContent = i && e && e >= i ? 'Duración: ' + (Calc.difDias(i, e) + 1) + ' día(s) calendario.' : '';
      document.getElementById('p-adj-n').textContent = document.getElementById('p-tipo').value === 'Médico' ? '(recomendado: certificado médico)' : '';
    }
    ['p-ini', 'p-fin', 'p-tipo'].forEach(function (id) { document.getElementById(id).addEventListener('change', resumen); });
    resumen();
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var i = document.getElementById('p-ini').value, e = document.getElementById('p-fin').value, m = document.getElementById('p-mot').value.trim();
      var ok = marcar('ini', i ? '' : 'Indica la fecha de inicio.');
      ok = marcar('fin', !e ? 'Indica la fecha final.' : (i && e < i ? 'No puede ser anterior al inicio.' : '')) && ok;
      ok = marcar('mot', m.length < 5 ? 'Describe el motivo (mínimo 5 caracteres).' : '') && ok;
      if (!ok) { UI.toast('Revisa los campos marcados', 'error'); return; }
      var adj = document.getElementById('p-adj').files[0];
      crearSolicitud({ emp: +document.getElementById('p-emp').value, tipo: 'permiso', subtipo: document.getElementById('p-tipo').value, ini: i, fin: e, motivo: m, adjunto: adj ? adj.name : null });
      UI.toast('Solicitud enviada al jefe inmediato'); location.hash = '#/permisos';
    });
  }

  /* ======================= REGULARIZACIONES ======================= */
  function tablaRegul() {
    var al = alcance();
    var rs = App.datos.regularizaciones_permisos.filter(function (r) { return r.tipo === 'regularizacion' && al[r.empleado_id]; })
      .sort(function (a, b) { return a.fecha_inicio < b.fecha_inicio ? 1 : -1; });
    return UI.tabla({
      filas: rs, vacio: 'Sin regularizaciones registradas.',
      columnas: [
        { t: 'Fecha', r: function (r) { return fmtFecha(r.fecha_inicio); } },
        { t: 'Funcionario', r: function (r) { return esc(nombre(r.empleado_id)); } },
        { t: 'Tipo', r: function (r) { return esc(r.subtipo); } },
        { t: 'Justificación', r: function (r) { return esc(r.motivo); } },
        { t: 'Cierre diario', r: function (r) {
          if (!pend(r)) return '<small class="muted">Resuelta</small>';
          return r.fecha_inicio < HOY ? UI.badge('bad', 'Pasó el cierre') : UI.badge('warn', 'Aprobar antes de las 18:30'); } },
        { t: 'Estado', r: function (r) { return UI.badge(r.estado_aprobacion); } },
        { t: 'Acción', r: function (r) { return '<div class="pag-acc">' + accionesHtml(r) + '</div>'; } }
      ]
    });
  }
  function vistaRegul() {
    return UI.cabeceraPagina('Regularizaciones en el día', 'Justifican fallas que no son culpa del funcionario y evitan descuentos indebidos') + tabs('regularizaciones') +
      '<p class="aviso">' + UI.icono('reloj', 16) + ' Toda regularización debe aprobarse <strong>antes del cierre diario</strong> (18:30). Las no aprobadas a tiempo se descuentan en planilla.</p>' +
      '<form class="tarjeta" id="form-reg" novalidate><h3>Registrar incidencia</h3><div class="form-grid">' +
      '<div class="campo"><label for="g-emp">Funcionario *</label><select id="g-emp"' + (App.empleadosVisibles().length === 1 ? ' disabled' : '') + '>' + optsEmp(App.rol === 'funcionario' ? App.usuario().empleado_id : '') + '</select></div>' +
      '<div class="campo"><label for="g-tipo">Tipo de incidencia *</label><select id="g-tipo">' + REGUL.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo"><label for="g-fecha">Fecha *</label><input id="g-fecha" type="date" max="' + HOY + '" value="' + HOY + '"></div></div>' +
      '<div class="campo" id="gc-mot"><label for="g-mot">Justificación *</label><textarea id="g-mot" rows="2"></textarea><span class="error" id="ge-mot" role="alert"></span></div>' +
      '<div class="form-acc"><button type="submit" class="btn btn-primario">Registrar regularización</button></div></form>' +
      '<h2 class="mt">Incidencias registradas</h2><div id="regul">' + tablaRegul() + '</div>';
  }
  function postRegul() {
    bindAcciones('regul');
    document.getElementById('form-reg').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var m = document.getElementById('g-mot').value.trim(), bad = m.length < 5;
      document.getElementById('gc-mot').classList.toggle('invalido', bad); document.getElementById('ge-mot').textContent = bad ? 'Describe la justificación.' : '';
      if (bad) return;
      var f = document.getElementById('g-fecha').value || HOY;
      crearSolicitud({ emp: +document.getElementById('g-emp').value, tipo: 'regularizacion', subtipo: document.getElementById('g-tipo').value, ini: f, fin: f, motivo: m });
      UI.toast('Regularización registrada: pendiente de aprobación'); App.render();
    });
  }

  /* ======================= VACACIONES ======================= */
  function calMes(anio, mes, marcas) {
    var dias = Calc.diasEnMes(anio, mes), ini = (Calc.diaSemana(anio + '-' + Calc.pad(mes) + '-01') + 6) % 7;
    var h = '<div class="cal"><h4>' + MESES[mes] + '</h4><div class="cal-g">' + ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(function (d) { return '<b>' + d + '</b>'; }).join('');
    for (var i = 0; i < ini; i++) h += '<span></span>';
    for (var d = 1; d <= dias; d++) {
      var f = anio + '-' + Calc.pad(mes) + '-' + Calc.pad(d), fin = (ini + d - 1) % 7 >= 5, m = marcas[f], fer = App.idx.feriado[f];
      h += '<span class="' + (m ? (m === 'aprobado' ? 'vac-ap' : 'vac-pe') : (fer ? 'fer-nac' : (fin ? 'fin' : ''))) + '"' + (m ? ' title="Vacación ' + m + '"' : (fer ? ' title="' + esc(fer.nombre) + '"' : '')) + '>' + d + '</span>';
    }
    return h + '</div></div>';
  }
  function resumenSolicitud() {
    var e = +document.getElementById('v-emp').value, i = document.getElementById('v-ini').value, f = document.getElementById('v-fin').value;
    var out = document.getElementById('v-res'), btn = document.getElementById('v-enviar');
    if (!i || !f || f < i) { out.className = 'bloqueo bloqueo-info'; out.textContent = 'Selecciona un rango de fechas válido.'; btn.disabled = true; return; }
    var dias = diasHabiles(i, f), s = saldoGestion(e, +i.slice(0, 4));
    if (dias === 0) { out.className = 'bloqueo bloqueo-info'; out.textContent = 'El rango no incluye días hábiles.'; btn.disabled = true; return; }
    if (dias > s.disponible) {
      out.className = 'bloqueo bloqueo-bad';
      out.innerHTML = UI.icono('alerta', 18) + ' <span><strong>Solicitud bloqueada:</strong> pides ' + dias + ' días hábiles y el saldo disponible es ' + s.disponible + ' (gestión ' + i.slice(0, 4) + ').</span>';
      btn.disabled = true;
    } else {
      out.className = 'bloqueo bloqueo-ok'; out.innerHTML = UI.icono('check', 18) + ' <span>Pides <strong>' + dias + '</strong> días hábiles. Saldo restante tras la solicitud: <strong>' + (s.disponible - dias) + '</strong> días.</span>';
      btn.disabled = false;
    }
  }
  function vistaVacaciones() {
    var emps = App.empleadosVisibles();
    if (!vac.emp || !emps.some(function (e) { return e.id === vac.emp; })) vac.emp = emps[0].id;
    var e = emp(vac.emp), a = Calc.calcularAntiguedad(e.fecha_ingreso, HOY, e.cas), P = App.datos.parametros;
    var s = saldoGestion(e.id, 2026), corr = Calc.diasVacacionCorrespondientes(a.anios);
    var marcas = {};
    App.datos.regularizaciones_permisos.forEach(function (r) {
      if (r.empleado_id !== e.id || r.tipo !== 'vacacion' || r.estado_aprobacion === 'rechazado') return;
      for (var f = r.fecha_inicio; f <= r.fecha_fin; f = Calc.sumarDias(f, 1)) marcas[f] = r.estado_aprobacion === 'aprobado' ? 'aprobado' : 'pendiente';
    });
    var cal = ''; for (var m = 1; m <= 12; m++) cal += calMes(vac.anio, m, marcas);
    var tramos = [['1 a 4 años', 15, 1, 4], ['5 a 9 años', 20, 5, 9], ['10 años o más', 30, 10, 999]].map(function (t) {
      var act = a.anios >= t[2] && a.anios <= t[3];
      return '<li class="' + (act ? 'tramo-act' : '') + '"><span>' + t[0] + '</span><strong>' + t[1] + ' días</strong></li>'; }).join('');
    var selEmp = emps.length > 1 ? '<div class="campo"><label for="v-emp-sel">Funcionario</label><select id="v-emp-sel">' + optsEmp(vac.emp) + '</select></div>' : '';
    var lista = emps.filter(function (x) { return true; });
    var al = alcance(), prog = App.datos.regularizaciones_permisos.filter(function (r) { return r.tipo === 'vacacion' && al[r.empleado_id]; })
      .sort(function (x, y) { return x.fecha_inicio < y.fecha_inicio ? -1 : 1; });
    return UI.cabeceraPagina(App.rol === 'funcionario' ? 'Mis vacaciones' : 'Control de vacaciones', 'Escala legal: 15 días (1–5 años), 20 días (5–10 años), 30 días (10 o más)') +
      (selEmp ? '<div class="filtros-fila">' + selEmp + '</div>' : '') +
      '<div class="kpis">' + UI.kpi('Antigüedad', a.anios + ' años', a.texto) + UI.kpi('Días ganados por gestión', corr + ' días', 'Según escala de antigüedad') +
        UI.kpi('Tomados en 2026', s.tomados + ' días', s.comprometidos ? s.comprometidos + ' días en trámite' : 'Sin trámites pendientes') +
        UI.kpi('Saldo disponible 2026', s.disponible + ' días', s.disponible <= 0 ? 'Saldo agotado' : 'De ' + s.corr + ' correspondientes', s.disponible <= 0 ? 'bad' : 'ok') + '</div>' +
      '<div class="grid-2e"><form class="tarjeta" id="form-vac"><h2>Solicitar vacación</h2><input type="hidden" id="v-emp" value="' + e.id + '">' +
        '<div class="form-grid"><div class="campo"><label for="v-ini">Desde</label><input id="v-ini" type="date" min="' + HOY + '" value="2027-01-04"></div>' +
        '<div class="campo"><label for="v-fin">Hasta</label><input id="v-fin" type="date" min="' + HOY + '" value="2027-01-15"></div></div>' +
        '<div id="v-res" class="bloqueo" role="status" aria-live="polite"></div>' +
        '<div class="form-acc"><button class="btn btn-primario" id="v-enviar" type="submit">Enviar solicitud</button></div>' +
        '<p class="muted nota-ref">Se cuentan solo días hábiles (sin sábados, domingos ni feriados). Si supera el saldo, la solicitud se bloquea.</p></form>' +
      '<section class="tarjeta"><h2>Escala de vacaciones</h2><ul class="tramos escala">' + tramos + '</ul>' +
        '<p class="muted"><small>Bono de antigüedad vigente para este funcionario: ' + Calc.porcentajeBonoAntiguedad(a.anios, P.escala_bono) + ' %</small></p></section></div>' +
      '<section class="tarjeta mt"><div class="barra-sec"><h2>Programación anual de ' + esc(App.nombreCompleto(e)) + '</h2><div class="campo" style="margin:0"><label for="v-anio" class="sr-only">Gestión</label>' +
        '<select id="v-anio"><option' + (vac.anio === 2026 ? ' selected' : '') + '>2026</option><option' + (vac.anio === 2027 ? ' selected' : '') + '>2027</option></select></div></div>' +
        '<ul class="leyenda sup"><li><i class="sw sw-ok"></i>Aprobada</li><li><i class="sw sw-warn"></i>En trámite</li><li><i class="sw sw-nac"></i>Feriado</li></ul><div class="cals">' + cal + '</div></section>' +
      '<h2 class="mt">Programación de vacaciones' + (emps.length > 1 ? ' del personal' : '') + '</h2>' + UI.tabla({
        filas: prog, vacio: 'Sin vacaciones programadas.',
        columnas: [{ t: 'Funcionario', r: function (r) { return esc(nombre(r.empleado_id)); } }, { t: 'Desde', r: function (r) { return fmtFecha(r.fecha_inicio); } },
          { t: 'Hasta', r: function (r) { return fmtFecha(r.fecha_fin); } }, { t: 'Días', cls: 'num', r: function (r) { return r.dias; } }, { t: 'Estado', r: function (r) { return UI.badge(r.estado_aprobacion); } }]
      });
  }
  function postVacaciones() {
    var sel = document.getElementById('v-emp-sel');
    if (sel) sel.addEventListener('change', function () { vac.emp = +this.value; App.render(); });
    document.getElementById('v-anio').addEventListener('change', function () { vac.anio = +this.value; App.render(); });
    ['v-ini', 'v-fin'].forEach(function (id) { document.getElementById(id).addEventListener('change', resumenSolicitud); });
    resumenSolicitud();
    document.getElementById('form-vac').addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (document.getElementById('v-enviar').disabled) { UI.toast('La solicitud supera el saldo disponible', 'error'); return; }
      crearSolicitud({ emp: vac.emp, tipo: 'vacacion', subtipo: 'Vacación', ini: document.getElementById('v-ini').value, fin: document.getElementById('v-fin').value, motivo: 'Vacaciones solicitadas' });
      UI.toast('Solicitud de vacación enviada al jefe inmediato'); App.render();
    });
  }

  /* ======================= Registro ======================= */
  App.vistas.permisos = function (param) {
    if (param === 'nueva') return vistaNueva();
    if (param === 'regularizaciones') return vistaRegul();
    return vistaBandeja();
  };
  App.vistasPost.permisos = function (param) {
    if (param === 'nueva') return postNueva();
    if (param === 'regularizaciones') return postRegul();
    return postBandeja();
  };
  App.vistas.vacaciones = vistaVacaciones;
  App.vistasPost.vacaciones = postVacaciones;
})();
