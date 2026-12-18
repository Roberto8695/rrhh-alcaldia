/* ==========================================================================
   modulo-b.js — Módulo B: Control de Marcaciones
   Rutas: #/asistencia (marcaciones), #/asistencia/horarios, #/asistencia/novedades
   ========================================================================== */
(function () {
  'use strict';
  var esc = UI.esc, fmtFecha = Calc.fmtFecha;
  var MAX_FILAS = 150;
  var fm = { emp: '', fecha: '', origen: '' };      // filtros de marcaciones
  var nov = { modo: 'dia', fecha: HOY, mes: HOY.slice(0, 7) };
  var MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  function nombre(id) { return App.nombreCompleto(App.idx.emp[id]); }
  function hm(min) { return min ? (Math.floor(min / 60) ? Math.floor(min / 60) + ' h ' : '') + (min % 60 ? min % 60 + ' min' : '') : '—'; }
  function ids() { var o = {}; App.empleadosVisibles().forEach(function (e) { o[e.id] = true; }); return o; }

  function tabs(activa) {
    var t = [['', 'Marcaciones'], ['horarios', 'Horarios y feriados'], ['novedades', 'Novedades']];
    return '<div class="tabs" role="tablist">' + t.map(function (x) {
      return '<a role="tab" class="tab' + (x[0] === activa ? ' activa' : '') + '" aria-selected="' + (x[0] === activa) + '" href="#/asistencia' + (x[0] ? '/' + x[0] : '') + '">' + x[1] + '</a>';
    }).join('') + '</div>';
  }

  /* ======================= MARCACIONES ======================= */
  var ORIGEN = { biometrico: ['info', 'Biométrico'], web: ['neutro', 'Web'], movil: ['violeta', 'Móvil'] };
  function tablaMarcaciones() {
    var vis = ids();
    var todas = App.datos.marcaciones.filter(function (m) {
      return vis[m.empleado_id] && (!fm.emp || String(m.empleado_id) === fm.emp) &&
        (!fm.fecha || m.fecha_hora.slice(0, 10) === fm.fecha) && (!fm.origen || m.origen === fm.origen);
    }).sort(function (a, b) { return a.fecha_hora < b.fecha_hora ? 1 : a.fecha_hora > b.fecha_hora ? -1 : b.id - a.id; });
    var filas = todas.slice(0, MAX_FILAS);
    var disp = {}; App.datos.dispositivos.forEach(function (d) { disp[d.id] = d; });
    return UI.tabla({
      filas: filas, vacio: 'No hay marcaciones con esos filtros.',
      columnas: [
        { t: 'Fecha y hora', r: function (m) { return '<strong>' + fmtFecha(m.fecha_hora) + '</strong> ' + m.fecha_hora.slice(11, 16); } },
        { t: 'Funcionario', r: function (m) { return esc(nombre(m.empleado_id)); } },
        { t: 'Dispositivo', r: function (m) { return esc(disp[m.dispositivo_id].nombre); } },
        { t: 'Evento', r: function (m) { return UI.badge(m.tipo_evento === 'entrada' ? 'ok' : 'info', m.tipo_evento === 'entrada' ? 'Entrada' : 'Salida'); } },
        { t: 'Origen', r: function (m) {
          var o = ORIGEN[m.origen] || ['neutro', m.origen];
          var geo = m.geo ? ' <span class="geo" title="Lat ' + m.geo.lat.toFixed(4) + ', Lon ' + m.geo.lon.toFixed(4) + '">' + UI.icono('pin', 15) + '<small>GPS</small></span>' : '';
          return UI.badge(o[0], o[1]) + geo; } }
      ]
    }) + '<p class="muted pie-tabla">Mostrando ' + filas.length + ' de ' + todas.length + ' marcaciones (más recientes primero).</p>';
  }
  function vistaMarcaciones() {
    var emps = App.empleadosVisibles();
    var opts = '<option value="">Todos los funcionarios</option>' + emps.map(function (e) {
      return '<option value="' + e.id + '"' + (String(e.id) === fm.emp ? ' selected' : '') + '>' + esc(App.nombreCompleto(e)) + '</option>'; }).join('');
    var acc = App.esAdmin() ? '<button class="btn btn-primario" id="btn-importar">' + UI.icono('archivo', 16) + ' Importar archivo .dat / .csv</button>' : '';
    return UI.cabeceraPagina(App.rol === 'funcionario' ? 'Mis marcaciones' : 'Control de Marcaciones', 'Registro crudo de biométricos, web y móvil', acc) + tabs('') +
      '<div class="filtros-fila">' +
        (emps.length > 1 ? '<div class="campo"><label for="m-emp">Funcionario</label><select id="m-emp">' + opts + '</select></div>' : '') +
        '<div class="campo"><label for="m-fecha">Fecha</label><input id="m-fecha" type="date" max="' + HOY + '" value="' + fm.fecha + '"></div>' +
        '<div class="campo"><label for="m-origen">Origen</label><select id="m-origen"><option value="">Todos</option>' +
          ['biometrico', 'web', 'movil'].map(function (o) { return '<option value="' + o + '"' + (fm.origen === o ? ' selected' : '') + '>' + ORIGEN[o][1] + '</option>'; }).join('') + '</select></div>' +
      '</div><div id="lista-marc">' + tablaMarcaciones() + '</div>';
  }
  function postMarcaciones() {
    function bind(id, k) { var el = document.getElementById(id); if (el) el.addEventListener('change', function () { fm[k] = el.value; document.getElementById('lista-marc').innerHTML = tablaMarcaciones(); }); }
    bind('m-emp', 'emp'); bind('m-fecha', 'fecha'); bind('m-origen', 'origen');
    var b = document.getElementById('btn-importar'); if (b) b.addEventListener('click', modalImportar);
  }

  /** Lee un archivo CSV/.dat con líneas "CI,AAAA-MM-DD HH:MM,E|S" (separador , ; tab o |). */
  function parsear(texto) {
    var res = [];
    texto.split(/\r?\n/).forEach(function (ln) {
      var p = ln.trim().split(/[,;\t|]/).map(function (x) { return x.trim(); });
      if (p.length < 3) return;
      var emp = App.datos.empleados.filter(function (e) { return e.ci.split(' ')[0] === p[0].split(' ')[0]; })[0];
      var m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(p[1]);
      if (!emp || !m) return;
      res.push({ empleado_id: emp.id, fecha_hora: m[1] + 'T' + m[2], tipo_evento: /^s/i.test(p[2]) ? 'salida' : 'entrada' });
    });
    return res;
  }
  /** Archivo de ejemplo: lectura del reloj de Tesorería del día de hoy. */
  function ejemplo() {
    var res = [];
    App.datos.empleados.filter(function (e) { return e.unidad_id === 6; }).forEach(function (e, i) {
      var h = App.idx.horario[e.horario_id], t = [['entrada', 0], ['salida', 1], ['entrada', 2], ['salida', 3]];
      var hs = [h.entrada_1, h.salida_1, h.entrada_2, h.salida_2];
      var atraso = i === 1 ? 17 : 0; // un atraso para que se vea en novedades
      hs.forEach(function (x, k) {
        var mm = Calc.aMin(x) + (k === 0 ? atraso - 3 : k === 2 ? 1 : 2);
        res.push({ empleado_id: e.id, fecha_hora: HOY + 'T' + Calc.pad(Math.floor(mm / 60)) + ':' + Calc.pad(mm % 60), tipo_evento: t[k][0] });
      });
    });
    return res;
  }
  function importar(filas, nombreArch) {
    var D = App.datos, ya = {}, nuevas = 0, dup = 0;
    D.marcaciones.forEach(function (m) { ya[m.empleado_id + m.fecha_hora + m.tipo_evento] = 1; });
    var mid = D.marcaciones.reduce(function (m, x) { return Math.max(m, x.id); }, 0);
    filas.forEach(function (f) {
      if (ya[f.empleado_id + f.fecha_hora + f.tipo_evento]) { dup++; return; }
      D.marcaciones.push({ id: ++mid, empleado_id: f.empleado_id, fecha_hora: f.fecha_hora, dispositivo_id: 3, tipo_evento: f.tipo_evento, origen: 'biometrico' });
      nuevas++;
    });
    App.reindexar(); App.guardar(); UI.cerrarModal(); fm = { emp: '', fecha: '', origen: '' }; App.render();
    UI.toast(nuevas + ' marcaciones importadas' + (nombreArch ? ' de ' + nombreArch : '') + (dup ? ' (' + dup + ' duplicadas omitidas)' : ''));
  }
  function modalImportar() {
    UI.modal('Importar marcaciones del biométrico',
      '<p class="muted">Formato: una línea por marcación, <code>CI,AAAA-MM-DD HH:MM,E|S</code>. Carga simulada: el archivo se procesa solo en tu navegador.</p>' +
      '<div class="campo"><label for="i-arch">Archivo .dat / .csv</label><input id="i-arch" type="file" accept=".dat,.csv,.txt"></div>' +
      '<p class="muted">¿No tienes un archivo a mano? Usa el de ejemplo: lectura del <strong>Reloj Tesorería</strong> de hoy (' + fmtFecha(HOY) + '), que aún no se sincronizó.</p>',
      '<button class="btn" data-cerrar-modal>Cancelar</button><button class="btn" id="i-ej">Importar archivo de ejemplo</button><button class="btn btn-primario" id="i-ok">Importar archivo</button>');
    document.getElementById('i-ej').addEventListener('click', function () { importar(ejemplo(), 'reloj_tesoreria.dat'); });
    document.getElementById('i-ok').addEventListener('click', function () {
      var f = document.getElementById('i-arch').files[0];
      if (!f) { UI.toast('Selecciona un archivo o usa el de ejemplo', 'error'); return; }
      var rd = new FileReader();
      rd.onload = function () {
        var filas = parsear(String(rd.result));
        if (!filas.length) { UI.toast('No se reconoció ninguna marcación válida en el archivo', 'error'); return; }
        importar(filas, f.name);
      };
      rd.readAsText(f);
    });
  }

  /* ======================= HORARIOS Y FERIADOS ======================= */
  function tarjetaHorario(h) {
    var asig = App.datos.empleados.filter(function (e) { return e.horario_id === h.id; });
    var tramos = '<li><span>Mañana / tramo 1</span><strong>' + h.entrada_1 + ' – ' + h.salida_1 + '</strong></li>' +
      (h.entrada_2 ? '<li><span>Tarde / tramo 2</span><strong>' + h.entrada_2 + ' – ' + h.salida_2 + '</strong></li>' : '');
    return '<article class="tarjeta horario"><h3>' + esc(h.nombre) + '</h3><p class="muted">' + esc(h.descripcion) + '</p><ul class="tramos">' + tramos +
      '<li><span>Tolerancia de ingreso</span><strong>' + h.tolerancia_min + ' min</strong></li></ul>' +
      '<p class="muted"><small>' + asig.length + ' funcionarios asignados' + (h.id === 3 ? ' · trabaja también fines de semana y feriados (recargo)' : '') + '</small></p></article>';
  }
  function calendarioMes(anio, mes) {
    var fers = {}; App.datos.feriados.forEach(function (f) { fers[f.fecha] = f; });
    var dias = Calc.diasEnMes(anio, mes), ini = (Calc.diaSemana(anio + '-' + Calc.pad(mes) + '-01') + 6) % 7; // lunes=0
    var h = '<div class="cal"><h4>' + MESES[mes] + '</h4><div class="cal-g">' + ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(function (d) { return '<b>' + d + '</b>'; }).join('');
    for (var i = 0; i < ini; i++) h += '<span></span>';
    for (var d = 1; d <= dias; d++) {
      var f = anio + '-' + Calc.pad(mes) + '-' + Calc.pad(d), fer = fers[f], fin = (ini + d - 1) % 7 >= 5;
      h += '<span class="' + (fer ? (fer.ambito === 'Nacional' ? 'fer-nac' : 'fer-dep') : (fin ? 'fin' : '')) + '"' + (fer ? ' title="' + esc(fer.nombre) + '"' : '') + '>' + d + '</span>';
    }
    return h + '</div></div>';
  }
  function vistaHorarios() {
    var cal = ''; for (var m = 1; m <= 12; m++) cal += calendarioMes(2026, m);
    return UI.cabeceraPagina('Horarios, turnos y feriados', 'Reglas de jornada que usa el cálculo de novedades') + tabs('horarios') +
      '<div class="grid-3">' + App.datos.horarios_turnos.map(tarjetaHorario).join('') + '</div>' +
      '<section class="tarjeta mt"><h2>Calendario de feriados 2026</h2><ul class="leyenda sup"><li><i class="sw sw-nac"></i>Nacional</li><li><i class="sw sw-dep"></i>Departamental</li><li><i class="sw sw-fin"></i>Fin de semana</li></ul>' +
      '<div class="cals">' + cal + '</div></section>' +
      '<section class="mt"><h2>Listado de feriados</h2>' + UI.tabla({
        buscar: false, filas: App.datos.feriados,
        columnas: [{ t: 'Fecha', r: function (f) { return fmtFecha(f.fecha); } }, { t: 'Feriado', r: function (f) { return esc(f.nombre); } },
          { t: 'Ámbito', r: function (f) { return UI.badge(f.ambito === 'Nacional' ? 'info' : 'warn', f.ambito); } }]
      }) + '</section>';
  }

  /* ======================= NOVEDADES ======================= */
  function filaDia(e) {
    var n = App.novedadDia(e.id, nov.fecha), marcas = (App.idx.marcas[e.id + '|' + nov.fecha] || []).slice().sort(function (a, b) { return a.hora < b.hora ? -1 : 1; });
    return { e: e, n: n, marcas: marcas };
  }
  function tablaDia() {
    var filas = App.empleadosVisibles().filter(function (e) { return nov.fecha >= e.fecha_ingreso; }).map(filaDia);
    var dow = Calc.diaSemana(nov.fecha), fer = App.idx.feriado[nov.fecha];
    var aviso = fer ? '<p class="aviso">' + UI.icono('alerta', 16) + ' ' + esc(fer.nombre) + ': día feriado, todo lo trabajado se computa como hora extra.</p>' :
      (dow === 0 || dow === 6 ? '<p class="aviso">' + UI.icono('alerta', 16) + ' Día no laborable: lo trabajado se computa como hora extra recargada.</p>' : '');
    var tot = { at: 0, ex: 0 }; filas.forEach(function (f) { tot.at += f.n.atrasoMin; tot.ex += f.n.extra.diurna + f.n.extra.nocturna + f.n.extra.dominical + f.n.extra.feriado; });
    return aviso + UI.tabla({
      filas: filas,
      columnas: [
        { t: 'Funcionario', r: function (f) { return '<a href="#/personal/' + f.e.id + '">' + esc(App.nombreCompleto(f.e)) + '</a>'; } },
        { t: 'Horario', r: function (f) { return '<small>' + esc(App.idx.horario[f.e.horario_id].nombre.split(' ')[0]) + '</small>'; } },
        { t: 'Marcaciones', r: function (f) { return f.marcas.length ? f.marcas.map(function (m) { return '<span class="hora hora-' + m.tipo + '" title="' + m.tipo + '">' + m.hora + '</span>'; }).join(' ') : '<span class="muted">sin marcas</span>'; } },
        { t: 'Estado', r: function (f) { return UI.badge(f.n.estado); } },
        { t: 'Atraso', cls: 'num', r: function (f) { return f.n.atrasoMin ? f.n.atrasoMin + ' min' : '—'; } },
        { t: 'Salida anticipada', cls: 'num', r: function (f) { return f.n.salidaAntMin ? f.n.salidaAntMin + ' min' : '—'; } },
        { t: 'Extra diurna', cls: 'num', r: function (f) { return hm(f.n.extra.diurna); } },
        { t: 'Extra nocturna', cls: 'num', r: function (f) { return hm(f.n.extra.nocturna); } },
        { t: 'Dominical', cls: 'num', r: function (f) { return hm(f.n.extra.dominical); } },
        { t: 'Feriado', cls: 'num', r: function (f) { return hm(f.n.extra.feriado); } }
      ],
      pie: '<tr><td colspan="4">Totales del día</td><td class="num">' + (tot.at ? tot.at + ' min' : '—') + '</td><td colspan="5" class="num">Horas extra: ' + hm(tot.ex) + '</td></tr>'
    });
  }
  function tablaMes() {
    var anio = +nov.mes.slice(0, 4), mes = +nov.mes.slice(5), ult = nov.mes + '-' + Calc.pad(Calc.diasEnMes(anio, mes));
    if (ult > HOY) ult = HOY;
    var filas = App.empleadosVisibles().map(function (e) {
      var r = { e: e, punt: 0, atr: 0, atrMin: 0, falt: 0, aband: 0, just: 0, dia: 0, noc: 0, dom: 0, fer: 0 };
      for (var f = nov.mes + '-01'; f <= ult; f = Calc.sumarDias(f, 1)) {
        if (f < e.fecha_ingreso) continue;
        var n = App.novedadDia(e.id, f);
        if (n.estado === 'puntual' || n.estado === 'extra') r.punt++;
        else if (n.estado === 'atraso') { r.atr++; }
        else if (n.estado === 'falta') r.falt++; else if (n.estado === 'abandono') r.aband++; else if (n.estado === 'justificado') r.just++;
        r.atrMin += n.atrasoMin; r.dia += n.extra.diurna; r.noc += n.extra.nocturna; r.dom += n.extra.dominical; r.fer += n.extra.feriado;
      }
      return r;
    });
    var T = { punt: 0, atr: 0, atrMin: 0, falt: 0, aband: 0, just: 0, dia: 0, noc: 0, dom: 0, fer: 0 };
    filas.forEach(function (r) { Object.keys(T).forEach(function (k) { T[k] += r[k]; }); });
    return UI.tabla({
      filas: filas,
      columnas: [
        { t: 'Funcionario', r: function (r) { return '<a href="#/personal/' + r.e.id + '">' + esc(App.nombreCompleto(r.e)) + '</a>'; } },
        { t: 'Puntual', cls: 'num', r: function (r) { return r.punt; } },
        { t: 'Atrasos (días)', cls: 'num', r: function (r) { return r.atr || '—'; } },
        { t: 'Atraso (min)', cls: 'num', r: function (r) { return r.atrMin ? '<span class="' + (r.atrMin > 60 ? 'txt-bad' : '') + '">' + r.atrMin + '</span>' : '—'; } },
        { t: 'Faltas', cls: 'num', r: function (r) { return r.falt ? '<span class="txt-bad">' + r.falt + '</span>' : '—'; } },
        { t: 'Abandonos', cls: 'num', r: function (r) { return r.aband ? '<span class="txt-bad">' + r.aband + '</span>' : '—'; } },
        { t: 'Justificados', cls: 'num', r: function (r) { return r.just || '—'; } },
        { t: 'Extra diurna', cls: 'num', r: function (r) { return hm(r.dia); } },
        { t: 'Extra nocturna', cls: 'num', r: function (r) { return hm(r.noc); } },
        { t: 'Dominical', cls: 'num', r: function (r) { return hm(r.dom); } },
        { t: 'Feriado', cls: 'num', r: function (r) { return hm(r.fer); } }
      ],
      pie: '<tr><td>Totales</td><td class="num">' + T.punt + '</td><td class="num">' + T.atr + '</td><td class="num">' + T.atrMin + '</td><td class="num">' + T.falt + '</td><td class="num">' + T.aband +
        '</td><td class="num">' + T.just + '</td><td class="num">' + hm(T.dia) + '</td><td class="num">' + hm(T.noc) + '</td><td class="num">' + hm(T.dom) + '</td><td class="num">' + hm(T.fer) + '</td></tr>'
    });
  }
  function vistaNovedades() {
    var meses = ['2026-11', '2026-12'];
    return UI.cabeceraPagina('Novedades de asistencia', 'Cálculo automático cruzando marcaciones, horarios, feriados y permisos aprobados') + tabs('novedades') +
      '<div class="filtros-fila"><div class="campo"><label for="n-modo">Ver por</label><select id="n-modo"><option value="dia"' + (nov.modo === 'dia' ? ' selected' : '') + '>Día</option><option value="mes"' + (nov.modo === 'mes' ? ' selected' : '') + '>Mes</option></select></div>' +
      '<div class="campo" id="n-c-dia"' + (nov.modo === 'dia' ? '' : ' hidden') + '><label for="n-fecha">Fecha</label><input id="n-fecha" type="date" min="2026-11-01" max="' + HOY + '" value="' + nov.fecha + '"></div>' +
      '<div class="campo" id="n-c-mes"' + (nov.modo === 'mes' ? '' : ' hidden') + '><label for="n-mes">Mes</label><select id="n-mes">' + meses.map(function (m) { return '<option value="' + m + '"' + (m === nov.mes ? ' selected' : '') + '>' + MESES[+m.slice(5)] + ' ' + m.slice(0, 4) + '</option>'; }).join('') + '</select></div></div>' +
      '<div id="tabla-nov">' + (nov.modo === 'dia' ? tablaDia() : tablaMes()) + '</div>' +
      '<p class="muted nota-ref">Reglas: pasada la tolerancia, el atraso se cuenta desde la hora oficial. Salida ≥ 30 min antes de lo oficial o sin marcar la última salida = abandono. Hora extra: desde 30 min después de la salida oficial; nocturna entre 22:00 y 06:00. Un día sin marcas ni permiso aprobado es falta.</p>';
  }
  function postNovedades() {
    function pintar() { document.getElementById('tabla-nov').innerHTML = nov.modo === 'dia' ? tablaDia() : tablaMes(); }
    document.getElementById('n-modo').addEventListener('change', function () {
      nov.modo = this.value; document.getElementById('n-c-dia').hidden = nov.modo !== 'dia'; document.getElementById('n-c-mes').hidden = nov.modo !== 'mes'; pintar();
    });
    document.getElementById('n-fecha').addEventListener('change', function () { if (this.value) { nov.fecha = this.value; pintar(); } });
    document.getElementById('n-mes').addEventListener('change', function () { nov.mes = this.value; pintar(); });
  }

  /* ======================= Registro ======================= */
  App.vistas.asistencia = function (param) {
    if (param === 'horarios') return vistaHorarios();
    if (param === 'novedades') return vistaNovedades();
    return vistaMarcaciones();
  };
  App.vistasPost.asistencia = function (param) {
    if (param === 'novedades') return postNovedades();
    if (!param) return postMarcaciones();
  };
})();
