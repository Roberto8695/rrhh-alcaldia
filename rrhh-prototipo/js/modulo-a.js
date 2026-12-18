/* ==========================================================================
   modulo-a.js — Módulo A: Carpetas del Personal (File Digital)
   Rutas: #/personal (listado), #/personal/12 (ficha), #/personal/nuevo (alta)
   ========================================================================== */
(function () {
  'use strict';
  var esc = UI.esc, fmtFecha = Calc.fmtFecha, fmtBs = Calc.fmtBs;
  var filtros = { unidad: '', tipo: '', estado: '' };
  var tabActiva = 'datos';

  function nombre(e) { return App.nombreCompleto(e); }
  function edad(nac) { return Calc.calcularAntiguedad(nac, HOY).anios; }
  function tipoDoc(id) { return App.datos.tipos_documento.filter(function (t) { return t.id === id; })[0]; }
  function antig(e) { return Calc.calcularAntiguedad(e.fecha_ingreso, HOY, e.cas); }
  function badgeContrato(c) {
    if (!c.fecha_fin) return UI.badge('sin_vencimiento', 'Indefinido');
    return UI.badge(UI.estadoDocumento(c.fecha_fin, HOY)) + ' <small>' + fmtFecha(c.fecha_fin) + '</small>';
  }
  function selectOpts(items, sel, todos) {
    return (todos !== undefined ? '<option value="">' + esc(todos) + '</option>' : '') +
      items.map(function (i) { return '<option value="' + esc(i.v) + '"' + (String(i.v) === String(sel) ? ' selected' : '') + '>' + esc(i.t) + '</option>'; }).join('');
  }
  var TIPOS = ['planta', 'plazo fijo', 'consultoría en línea', 'eventual'];

  /* ======================= LISTADO ======================= */
  function tablaPersonal() {
    var emps = App.empleadosVisibles().filter(function (e) {
      var c = App.contratoVigente(e.id);
      return (!filtros.unidad || String(e.unidad_id) === filtros.unidad) &&
             (!filtros.tipo || c.tipo_contrato === filtros.tipo) &&
             (!filtros.estado || e.estado === filtros.estado);
    });
    return UI.tabla({
      filas: emps, vacio: 'Ningún funcionario coincide con los filtros.',
      columnas: [
        { t: 'Funcionario', r: function (e) { return '<a href="#/personal/' + e.id + '"><strong>' + esc(nombre(e)) + '</strong></a><br><small>CI ' + esc(e.ci) + '</small>'; } },
        { t: 'Unidad', r: function (e) { return esc(App.idx.unidad[e.unidad_id].nombre); } },
        { t: 'Cargo', r: function (e) { return esc(App.idx.cargo[App.contratoVigente(e.id).cargo_id].nombre); } },
        { t: 'Contrato', r: function (e) { return UI.badge(App.contratoVigente(e.id).tipo_contrato); } },
        { t: 'Vigencia', r: function (e) { return badgeContrato(App.contratoVigente(e.id)); } },
        { t: 'Ingreso', r: function (e) { return fmtFecha(e.fecha_ingreso); } },
        { t: 'Antigüedad', r: function (e) { return esc(antig(e).texto); } },
        { t: 'Estado', r: function (e) { return UI.badge(e.estado); } }
      ]
    }) + '<p class="muted pie-tabla">' + emps.length + ' funcionario(s) mostrados</p>';
  }
  function listado() {
    if (filtros.rol !== App.rol) filtros = { unidad: '', tipo: '', estado: '', rol: App.rol }; // evita filtros heredados de otro rol
    var u = App.datos.unidades.map(function (x) { return { v: x.id, t: x.nombre }; });
    var jefe = App.rol === 'jefe';
    var acc = App.esAdmin() ? '<a class="btn btn-primario" href="#/personal/nuevo">' + UI.icono('personal', 16) + ' Nuevo funcionario</a>' : '';
    return UI.cabeceraPagina('Carpetas del Personal', jefe ? 'Funcionarios de tu unidad' : 'File digital de todos los funcionarios', acc) +
      '<div class="filtros-fila">' +
        (jefe ? '' : '<div class="campo"><label for="f-unidad">Unidad</label><select id="f-unidad">' + selectOpts(u, filtros.unidad, 'Todas las unidades') + '</select></div>') +
        '<div class="campo"><label for="f-tipo">Tipo de contrato</label><select id="f-tipo">' +
          selectOpts(TIPOS.map(function (t) { return { v: t, t: t.charAt(0).toUpperCase() + t.slice(1) }; }), filtros.tipo, 'Todos los tipos') + '</select></div>' +
        '<div class="campo"><label for="f-estado">Estado</label><select id="f-estado">' +
          selectOpts([{ v: 'activo', t: 'Activo' }, { v: 'inactivo', t: 'Inactivo' }], filtros.estado, 'Todos los estados') + '</select></div>' +
      '</div><div id="lista-personal">' + tablaPersonal() + '</div>';
  }
  function postListado() {
    ['unidad', 'tipo', 'estado'].forEach(function (k) {
      var el = document.getElementById('f-' + k);
      if (el) el.addEventListener('change', function () { filtros[k] = el.value; document.getElementById('lista-personal').innerHTML = tablaPersonal(); });
    });
  }

  /* ======================= FICHA ======================= */
  function campo(et, val) { return '<div class="dato"><dt>' + esc(et) + '</dt><dd>' + (val === '' || val === null ? '—' : val) + '</dd></div>'; }

  function pestDatos(e, c) {
    var h = App.idx.horario[e.horario_id];
    return '<div class="grid-2e"><section><h3>Datos personales</h3><dl class="datos">' +
      campo('Nombres', esc(e.nombres)) + campo('Apellidos', esc(e.apellidos)) + campo('Cédula de identidad', esc(e.ci)) +
      campo('Fecha de nacimiento', fmtFecha(e.fecha_nacimiento) + ' (' + edad(e.fecha_nacimiento) + ' años)') +
      campo('NIT', esc(e.nit)) + campo('NUA / CUA', esc(e.nua_cua)) + campo('N.º asegurado CNS', esc(e.cns)) +
      campo('Banco', esc(e.banco)) + campo('Cuenta bancaria', esc(e.cuenta)) +
      '</dl></section><section><h3>Datos contractuales</h3><dl class="datos">' +
      campo('Cargo', esc(App.idx.cargo[c.cargo_id].nombre)) + campo('Unidad', esc(App.idx.unidad[c.unidad_id].nombre)) +
      campo('Tipo de contrato', UI.badge(c.tipo_contrato)) + campo('Haber básico', '<strong>' + fmtBs(c.haber_basico) + '</strong>') +
      campo('Inicio de contrato', fmtFecha(c.fecha_inicio)) + campo('Fin de contrato', badgeContrato(c)) +
      campo('Fecha de ingreso', fmtFecha(e.fecha_ingreso)) +
      campo('Horario', esc(h.nombre) + ' <small>(' + h.entrada_1 + '–' + (h.salida_2 || h.salida_1) + ', tol. ' + h.tolerancia_min + ' min)</small>') +
      '</dl></section></div>';
  }

  function pestDocs(e) {
    var docs = App.datos.carpetas_documentos.filter(function (d) { return d.empleado_id === e.id; })
      .sort(function (a, b) { return a.fecha_emision < b.fecha_emision ? 1 : -1; });
    var btn = App.esAdmin() ? '<button class="btn btn-primario" id="btn-subir">' + UI.icono('archivo', 16) + ' Subir documento</button>' : '';
    return '<div class="barra-sec"><h3>Repositorio documental <small>(' + docs.length + ' documentos)</small></h3>' + btn + '</div>' +
      UI.tabla({
        filas: docs, vacio: 'Sin documentos cargados.',
        columnas: [
          { t: 'Documento', r: function (d) { return '<strong>' + esc(tipoDoc(d.tipo_doc_id).nombre) + '</strong>'; } },
          { t: 'Archivo', r: function (d) { return UI.icono('archivo', 14) + ' <small>' + esc(d.ruta_archivo.split('/').pop()) + '</small>'; } },
          { t: 'Emisión', r: function (d) { return fmtFecha(d.fecha_emision); } },
          { t: 'Vencimiento', r: function (d) { return fmtFecha(d.fecha_vencimiento); } },
          { t: 'Estado', r: function (d) { return UI.badge(UI.estadoDocumento(d.fecha_vencimiento, HOY)); } }
        ]
      });
  }

  function pestHistorial(e) {
    var cs = App.datos.contratos.filter(function (c) { return c.empleado_id === e.id; })
      .sort(function (a, b) { return a.fecha_inicio < b.fecha_inicio ? -1 : 1; });
    var items = cs.map(function (c, i) {
      var sig = cs[i + 1], evento = i === 0 ? 'Ingreso a la institución' : (c.tipo_contrato !== cs[i - 1].tipo_contrato ? 'Cambio de contrato' :
        (c.unidad_id !== cs[i - 1].unidad_id ? 'Transferencia de unidad' : 'Ascenso / cambio de cargo'));
      var aumento = i > 0 ? c.haber_basico - cs[i - 1].haber_basico : 0;
      return '<li class="tl-item' + (c.vigente ? ' tl-act' : '') + '"><span class="tl-punto"></span><div class="tl-cuerpo">' +
        '<span class="tl-fecha">' + fmtFecha(c.fecha_inicio) + ' → ' + (c.vigente ? (c.fecha_fin ? fmtFecha(c.fecha_fin) : 'a la fecha') : fmtFecha(c.fecha_fin)) + '</span>' +
        '<strong>' + esc(evento) + ': ' + esc(App.idx.cargo[c.cargo_id].nombre) + '</strong> ' + (c.vigente ? UI.badge('vigente') : '') +
        '<div>' + esc(App.idx.unidad[c.unidad_id].nombre) + ' · ' + UI.badge(c.tipo_contrato) + ' · Haber ' + fmtBs(c.haber_basico) +
        (aumento > 0 ? ' <span class="aumento">▲ ' + fmtBs(aumento) + '</span>' : '') + '</div>' +
        (c.nota ? '<small>' + esc(c.nota) + '</small>' : '') + '</div></li>';
    }).join('');
    return '<div class="grid-2e"><section><h3>Línea de tiempo laboral</h3><ol class="timeline">' + items + '</ol></section>' +
      '<section><h3>Escala salarial histórica</h3>' + UI.tabla({
        buscar: false, filas: cs.slice().reverse(),
        columnas: [
          { t: 'Desde', r: function (c) { return fmtFecha(c.fecha_inicio); } },
          { t: 'Cargo', r: function (c) { return esc(App.idx.cargo[c.cargo_id].nombre); } },
          { t: 'Haber básico', cls: 'num', r: function (c) { return fmtBs(c.haber_basico); } }
        ]
      }) + '</section></div>';
  }

  /** Fecha aproximada en que alcanzará el siguiente tramo del bono. */
  function proximoTramo(a) {
    var esc_ = App.datos.parametros.escala_bono;
    for (var i = 0; i < esc_.length; i++) {
      if (esc_[i].desde > a.anios) {
        var faltan = esc_[i].desde * 360 - a.totalDias;
        return { desde: esc_[i].desde, pct: esc_[i].pct, fecha: Calc.sumarDias(HOY, Math.round(faltan * 365 / 360)) };
      }
    }
    return null;
  }
  function pestAntig(e) {
    var P = App.datos.parametros, a = antig(e), base = Calc.calcularAntiguedad(e.fecha_ingreso, HOY);
    var pct = Calc.porcentajeBonoAntiguedad(a.anios, P.escala_bono), bono = Calc.calcularBonoAntiguedad(a.anios, P.smn, P.escala_bono, P.bono_multiplicador);
    var cas = e.cas.anios || e.cas.meses;
    var prox = proximoTramo(a);
    return '<div class="cifras">' +
      '<div class="cifra"><b>' + a.anios + '</b><span>años</span></div><div class="cifra"><b>' + a.meses + '</b><span>meses</span></div><div class="cifra"><b>' + a.dias + '</b><span>días</span></div>' +
      '</div><p class="centro muted">Antigüedad total al ' + fmtFecha(HOY) + (cas ? ' (incluye CAS)' : '') + '</p>' +
      '<div class="grid-2e"><section><h3>Detalle del cómputo</h3><dl class="datos">' +
      campo('Fecha de ingreso', fmtFecha(e.fecha_ingreso)) +
      campo('Servicio en la institución', esc(base.texto)) +
      campo('Años previos reconocidos (CAS)', cas ? esc(e.cas.anios + ' años, ' + e.cas.meses + ' meses') + ' ' + UI.badge('info', 'Con CAS') : 'No aplica') +
      campo('Total reconocido', '<strong>' + esc(a.texto) + '</strong>') + '</dl></section>' +
      '<section><h3>Bono de antigüedad y vacaciones</h3><dl class="datos">' +
      campo('Porcentaje vigente', '<strong>' + pct + ' %</strong>') +
      campo('Base de cálculo', P.bono_multiplicador + ' SMN = ' + fmtBs(P.bono_multiplicador * P.smn)) +
      campo('Bono mensual', '<strong>' + fmtBs(bono) + '</strong>') +
      campo('Próximo tramo', prox ? prox.pct + ' % a los ' + prox.desde + ' años (aprox. ' + fmtFecha(prox.fecha) + ')' : 'Ya en el tramo máximo') +
      campo('Días de vacación por gestión', Calc.diasVacacionCorrespondientes(a.anios) + ' días') + '</dl>' +
      '<p class="muted nota-ref">Valores de ejemplo, verificar normativa vigente.</p></section></div>';
  }

  function pestVacaciones(e) {
    var ks = App.datos.saldos_vacaciones.filter(function (s) { return s.empleado_id === e.id; }).sort(function (a, b) { return b.gestion - a.gestion; });
    var sol = App.datos.regularizaciones_permisos.filter(function (r) { return r.empleado_id === e.id && r.tipo === 'vacacion'; });
    return '<h3>Kardex de vacaciones por gestión</h3>' + UI.tabla({
      buscar: false, filas: ks, vacio: 'Aún no genera vacaciones (menos de 1 año de servicio).',
      columnas: [
        { t: 'Gestión', r: function (s) { return '<strong>' + s.gestion + '</strong>'; } },
        { t: 'Días correspondientes', cls: 'num', r: function (s) { return s.dias_correspondientes; } },
        { t: 'Días tomados', cls: 'num', r: function (s) { return s.dias_tomados; } },
        { t: 'Saldo', cls: 'num', r: function (s) { return '<strong>' + s.saldo + '</strong>'; } },
        { t: 'Uso', r: function (s) { var p = s.dias_correspondientes ? Math.round(s.dias_tomados / s.dias_correspondientes * 100) : 0;
          return '<div class="progreso" title="' + p + ' % utilizado"><span style="width:' + p + '%"></span></div>' + (s.saldo === 0 ? ' ' + UI.badge('bad', 'Agotado') : ''); } }
      ]
    }) + '<h3 class="mt">Solicitudes de vacación</h3>' + UI.tabla({
      buscar: false, filas: sol, vacio: 'Sin solicitudes de vacación.',
      columnas: [
        { t: 'Desde', r: function (r) { return fmtFecha(r.fecha_inicio); } }, { t: 'Hasta', r: function (r) { return fmtFecha(r.fecha_fin); } },
        { t: 'Días', cls: 'num', r: function (r) { return r.dias; } }, { t: 'Estado', r: function (r) { return UI.badge(r.estado_aprobacion); } }
      ]
    });
  }

  var PESTANAS = [['datos', 'Datos personales y contractuales'], ['docs', 'Documentos'], ['historial', 'Historial laboral'], ['antig', 'Antigüedad'], ['vac', 'Vacaciones']];

  function ficha(id) {
    var e = App.idx.emp[id];
    if (!e) return UI.cabeceraPagina('Funcionario no encontrado') + '<div class="tarjeta"><a href="#/personal">Volver al listado</a></div>';
    var visible = App.empleadosVisibles().some(function (x) { return x.id === e.id; });
    if (!visible) return UI.cabeceraPagina('Acceso restringido', 'Solo puedes ver a funcionarios de tu alcance.') + '<div class="tarjeta"><a href="#/personal">Volver</a></div>';
    var c = App.contratoVigente(e.id);
    var paneles = { datos: pestDatos(e, c), docs: pestDocs(e), historial: pestHistorial(e), antig: pestAntig(e), vac: pestVacaciones(e) };
    var volver = App.rol === 'funcionario' ? '' : '<a class="btn" href="#/personal">← Volver al listado</a>';
    return UI.cabeceraPagina(App.rol === 'funcionario' ? 'Mi ficha' : 'Ficha del funcionario', '', volver) +
      '<div class="tarjeta ficha-cab"><span class="avatar grande" aria-hidden="true">' + esc(UI.iniciales(nombre(e))) + '</span><div class="ficha-tit">' +
      '<h2>' + esc(nombre(e)) + '</h2><p>' + esc(App.idx.cargo[c.cargo_id].nombre) + ' · ' + esc(App.idx.unidad[c.unidad_id].nombre) + '</p>' +
      '<p>' + UI.badge(e.estado) + ' ' + UI.badge(c.tipo_contrato) + ' ' + badgeContrato(c) + '</p></div>' +
      '<div class="ficha-res"><span>Antigüedad</span><strong>' + esc(antig(e).texto) + '</strong></div></div>' +
      '<div class="tabs" role="tablist" aria-label="Secciones de la ficha">' + PESTANAS.map(function (p) {
        return '<button role="tab" class="tab' + (p[0] === tabActiva ? ' activa' : '') + '" id="tab-' + p[0] + '" data-tab="' + p[0] + '" aria-selected="' + (p[0] === tabActiva) +
          '" aria-controls="panel-' + p[0] + '">' + esc(p[1]) + '</button>';
      }).join('') + '</div>' + PESTANAS.map(function (p) {
        return '<div class="tarjeta panel" role="tabpanel" id="panel-' + p[0] + '" aria-labelledby="tab-' + p[0] + '"' + (p[0] === tabActiva ? '' : ' hidden') + '>' + paneles[p[0]] + '</div>';
      }).join('');
  }

  function modalSubir(e) {
    var tipos = App.datos.tipos_documento.map(function (t) { return { v: t.id, t: t.nombre }; });
    UI.modal('Subir documento — ' + nombre(e),
      '<p class="muted">Carga simulada: el archivo no sale de tu equipo.</p>' +
      '<div class="campo"><label for="d-tipo">Tipo de documento</label><select id="d-tipo">' + selectOpts(tipos, 1) + '</select></div>' +
      '<div class="campo"><label for="d-arch">Archivo</label><input id="d-arch" type="file"></div>' +
      '<div class="campo"><label for="d-emi">Fecha de emisión</label><input id="d-emi" type="date" value="' + HOY + '"></div>' +
      '<div class="campo"><label for="d-ven">Fecha de vencimiento <small>(opcional)</small></label><input id="d-ven" type="date"></div>',
      '<button class="btn" data-cerrar-modal>Cancelar</button><button class="btn btn-primario" id="d-guardar">Guardar documento</button>');
    document.getElementById('d-guardar').addEventListener('click', function () {
      var arch = document.getElementById('d-arch').files[0], emi = document.getElementById('d-emi').value;
      if (!emi) { UI.toast('Indica la fecha de emisión', 'error'); return; }
      var D = App.datos, nid = D.carpetas_documentos.reduce(function (m, d) { return Math.max(m, d.id); }, 0) + 1;
      D.carpetas_documentos.push({ id: nid, empleado_id: e.id, tipo_doc_id: +document.getElementById('d-tipo').value,
        ruta_archivo: '/archivo/' + e.id + '/' + (arch ? arch.name : 'documento-' + nid + '.pdf'), fecha_emision: emi,
        fecha_vencimiento: document.getElementById('d-ven').value || null });
      App.guardar(); UI.cerrarModal(); tabActiva = 'docs'; App.render(); UI.toast('Documento agregado a la carpeta');
    });
  }
  function postFicha(id) {
    var e = App.idx.emp[id]; if (!e) return;
    var tabs = document.querySelectorAll('.tab');
    function activar(k) {
      tabActiva = k;
      tabs.forEach(function (t) { var on = t.dataset.tab === k; t.classList.toggle('activa', on); t.setAttribute('aria-selected', on); });
      PESTANAS.forEach(function (p) { var el = document.getElementById('panel-' + p[0]); if (el) el.hidden = p[0] !== k; });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { activar(t.dataset.tab); });
      t.addEventListener('keydown', function (ev) { // navegación con flechas
        var n = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : null;
        if (n === null) return; n = (n + tabs.length) % tabs.length; tabs[n].focus(); activar(tabs[n].dataset.tab);
      });
    });
    var b = document.getElementById('btn-subir'); if (b) b.addEventListener('click', function () { modalSubir(e); });
  }

  /* ======================= NUEVO FUNCIONARIO ======================= */
  var CAMPOS = [
    ['nombres', 'Nombres', 'text'], ['apellidos', 'Apellidos', 'text'], ['ci', 'Cédula de identidad', 'text'],
    ['nacimiento', 'Fecha de nacimiento', 'date'], ['nit', 'NIT', 'text'], ['nua', 'NUA / CUA', 'text'], ['cns', 'N.º asegurado CNS', 'text'],
    ['cuenta', 'Cuenta bancaria', 'text']
  ];
  function formNuevo() {
    if (!App.esAdmin()) return UI.cabeceraPagina('Acceso restringido', 'Solo el Administrador RR.HH. puede registrar funcionarios.');
    var D = App.datos;
    function inp(k, et, t, extra) { return '<div class="campo" id="c-' + k + '"><label for="n-' + k + '">' + et + ' <span class="req" aria-hidden="true">*</span></label>' +
      '<input id="n-' + k + '" type="' + t + '" ' + (extra || '') + ' required aria-describedby="e-' + k + '"><span class="error" id="e-' + k + '" role="alert"></span></div>'; }
    function sel(k, et, items) { return '<div class="campo" id="c-' + k + '"><label for="n-' + k + '">' + et + ' <span class="req" aria-hidden="true">*</span></label><select id="n-' + k + '" required aria-describedby="e-' + k + '">' +
      selectOpts(items, '', 'Seleccionar…') + '</select><span class="error" id="e-' + k + '" role="alert"></span></div>'; }
    return UI.cabeceraPagina('Nuevo funcionario', 'Los campos con * son obligatorios', '<a class="btn" href="#/personal">Cancelar</a>') +
      '<form class="tarjeta" id="form-nuevo" novalidate>' +
      '<h3>Datos personales</h3><div class="form-grid">' + inp('nombres', 'Nombres', 'text') + inp('apellidos', 'Apellidos', 'text') + inp('ci', 'Cédula de identidad', 'text', 'placeholder="Ej. 4567890 LP"') +
        inp('nacimiento', 'Fecha de nacimiento', 'date', 'max="' + HOY + '"') + inp('nit', 'NIT', 'text', 'inputmode="numeric"') + inp('nua', 'NUA / CUA', 'text', 'inputmode="numeric"') +
        inp('cns', 'N.º asegurado CNS', 'text') + sel('banco', 'Banco', ['Banco Unión', 'Banco Mercantil Santa Cruz', 'Banco Nacional de Bolivia'].map(function (b) { return { v: b, t: b }; })) +
        inp('cuenta', 'Cuenta bancaria', 'text', 'inputmode="numeric"') + '</div>' +
      '<h3 class="mt">Datos contractuales</h3><div class="form-grid">' +
        sel('unidad', 'Unidad', D.unidades.map(function (u) { return { v: u.id, t: u.nombre }; })) + sel('cargo', 'Cargo', D.cargos.map(function (c) { return { v: c.id, t: c.nombre }; })) +
        sel('tipo', 'Tipo de contrato', TIPOS.map(function (t) { return { v: t, t: t.charAt(0).toUpperCase() + t.slice(1) }; })) +
        inp('haber', 'Haber básico (Bs)', 'number', 'min="0" step="0.01"') + inp('ingreso', 'Fecha de ingreso', 'date') +
        '<div class="campo" id="c-fin"><label for="n-fin">Fecha de fin de contrato <span class="req" id="req-fin" aria-hidden="true"></span></label><input id="n-fin" type="date" aria-describedby="e-fin"><span class="error" id="e-fin" role="alert"></span></div>' +
        sel('horario', 'Horario', D.horarios_turnos.map(function (h) { return { v: h.id, t: h.nombre }; })) + '</div>' +
      '<div class="form-acc"><a class="btn" href="#/personal">Cancelar</a><button type="submit" class="btn btn-primario">Registrar funcionario</button></div></form>';
  }
  var REGLAS = {
    nombres: function (v) { return v.trim().length < 2 ? 'Ingresa los nombres.' : ''; },
    apellidos: function (v) { return v.trim().length < 2 ? 'Ingresa los apellidos.' : ''; },
    ci: function (v) { return /^[0-9]{5,9}(\s?[A-Za-z0-9]{1,3})?$/.test(v.trim()) ? '' : 'CI inválido (5 a 9 dígitos, complemento opcional).'; },
    nacimiento: function (v) { if (!v) return 'Indica la fecha de nacimiento.'; return edad(v) < 18 ? 'Debe ser mayor de 18 años.' : ''; },
    nit: function (v) { return /^\d{6,13}$/.test(v.trim()) ? '' : 'NIT: solo dígitos (6 a 13).'; },
    nua: function (v) { return /^\d{6,12}$/.test(v.trim()) ? '' : 'NUA/CUA: solo dígitos (6 a 12).'; },
    cns: function (v) { return v.trim().length < 4 ? 'Ingresa el n.º de asegurado.' : ''; },
    banco: function (v) { return v ? '' : 'Selecciona un banco.'; },
    cuenta: function (v) { return /^\d{8,16}$/.test(v.trim()) ? '' : 'Cuenta: solo dígitos (8 a 16).'; },
    unidad: function (v) { return v ? '' : 'Selecciona la unidad.'; },
    cargo: function (v) { return v ? '' : 'Selecciona el cargo.'; },
    tipo: function (v) { return v ? '' : 'Selecciona el tipo de contrato.'; },
    haber: function (v) { if (v === '' || +v <= 0) return 'Ingresa un haber mayor a 0.'; return +v < App.datos.parametros.smn ? 'El haber no puede ser menor al SMN (' + fmtBs(App.datos.parametros.smn) + ').' : ''; },
    ingreso: function (v) { return v ? '' : 'Indica la fecha de ingreso.'; },
    horario: function (v) { return v ? '' : 'Selecciona el horario.'; },
    fin: function (v) {
      var t = document.getElementById('n-tipo').value, ing = document.getElementById('n-ingreso').value;
      if (t && t !== 'planta' && !v) return 'Obligatoria para contratos que no son de planta.';
      if (v && ing && v <= ing) return 'Debe ser posterior a la fecha de ingreso.';
      return '';
    }
  };
  function validar(k) {
    var el = document.getElementById('n-' + k), msg = REGLAS[k](el.value);
    document.getElementById('c-' + k).classList.toggle('invalido', !!msg);
    document.getElementById('e-' + k).textContent = msg; el.setAttribute('aria-invalid', !!msg);
    return !msg;
  }
  function postNuevo() {
    var f = document.getElementById('form-nuevo'); if (!f) return;
    Object.keys(REGLAS).forEach(function (k) {
      var el = document.getElementById('n-' + k);
      el.addEventListener('blur', function () { validar(k); });
      el.addEventListener('input', function () { if (document.getElementById('c-' + k).classList.contains('invalido')) validar(k); });
    });
    document.getElementById('n-tipo').addEventListener('change', function () {
      document.getElementById('req-fin').textContent = this.value && this.value !== 'planta' ? '*' : '';
      validar('fin');
    });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ok = true, primero = null;
      Object.keys(REGLAS).forEach(function (k) { if (!validar(k)) { ok = false; if (!primero) primero = k; } });
      if (!ok) { UI.toast('Revisa los campos marcados en rojo', 'error'); document.getElementById('n-' + primero).focus(); return; }
      var D = App.datos, v = function (k) { return document.getElementById('n-' + k).value.trim(); };
      var id = D.empleados.reduce(function (m, e) { return Math.max(m, e.id); }, 0) + 1;
      D.empleados.push({ id: id, ci: v('ci').toUpperCase(), nombres: v('nombres'), apellidos: v('apellidos'), fecha_ingreso: v('ingreso'), fecha_nacimiento: v('nacimiento'),
        estado: 'activo', nit: v('nit'), nua_cua: v('nua'), cns: v('cns'), banco: v('banco'), cuenta: v('cuenta'), unidad_id: +v('unidad'), horario_id: +v('horario'), cas: { anios: 0, meses: 0, dias: 0 } });
      var cid = D.contratos.reduce(function (m, c) { return Math.max(m, c.id); }, 0) + 1;
      D.contratos.push({ id: cid, empleado_id: id, cargo_id: +v('cargo'), unidad_id: +v('unidad'), haber_basico: +v('haber'), tipo_contrato: v('tipo'),
        fecha_inicio: v('ingreso'), fecha_fin: v('fin') || null, vigente: true });
      var nd = D.carpetas_documentos.reduce(function (m, d) { return Math.max(m, d.id); }, 0) + 1;
      D.carpetas_documentos.push({ id: nd, empleado_id: id, tipo_doc_id: 6, ruta_archivo: '/archivo/' + id + '/contrato.pdf', fecha_emision: v('ingreso'), fecha_vencimiento: v('fin') || null });
      App.reindexar(); App.guardar(); UI.toast('Funcionario registrado: ' + v('nombres') + ' ' + v('apellidos'));
      tabActiva = 'datos'; location.hash = '#/personal/' + id;
    });
  }

  /* ======================= Registro de vistas ======================= */
  App.vistas.personal = function (param) {
    if (App.rol === 'funcionario') return ficha(App.usuario().empleado_id);
    if (param === 'nuevo') return formNuevo();
    if (param) return ficha(+param);
    return listado();
  };
  App.vistasPost.personal = function (param) {
    if (App.rol === 'funcionario') return postFicha(App.usuario().empleado_id);
    if (param === 'nuevo') return postNuevo();
    if (param) return postFicha(+param);
    return postListado();
  };
})();
