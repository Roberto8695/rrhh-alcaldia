/* ==========================================================================
   components.js — Helpers de UI: iconos, badges, tablas, modales, toasts.
   Iconos en SVG embebido (sin CDN), así la interfaz funciona sin conexión.
   ========================================================================== */
(function (root) {
  'use strict';

  /** Escapa texto para insertarlo en HTML. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Iconos (trazos estilo Lucide) ---------- */
  var ICONOS = {
    dashboard: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
    personal: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    asistencia: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    permisos: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 14l2 2 4-4"/>',
    vacaciones: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    planillas: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    configuracion: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    archivo: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    contrato: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    cerrar: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    refrescar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    buscar: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    obras: '<path d="M2 20h20M5 20V9l7-5 7 5v11"/><path d="M10 20v-6h4v6"/>'
  };
  /** Devuelve un <svg> del icono pedido. */
  function icono(nombre, tam) {
    tam = tam || 18;
    return '<svg class="ico" width="' + tam + '" height="' + tam + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONOS[nombre] || ICONOS.archivo) + '</svg>';
  }

  /* ---------- Badges de estado (consistentes en todo el sistema) ---------- */
  var BADGES = {
    // estado: [clase, texto]
    activo: ['ok', 'Activo'], inactivo: ['neutro', 'Inactivo'],
    vigente: ['ok', 'Vigente'], por_vencer: ['warn', 'Por vencer'], vencido: ['bad', 'Vencido'], sin_vencimiento: ['neutro', 'Sin vencimiento'],
    aprobado: ['ok', 'Aprobado'], rechazado: ['bad', 'Rechazado'],
    pendiente_jefe: ['warn', 'Pendiente jefe'], pendiente_rrhh: ['warn', 'Pendiente RR.HH.'],
    borrador: ['info', 'Borrador'], cerrada: ['ok', 'Cerrada'],
    puntual: ['ok', 'Puntual'], atraso: ['warn', 'Atraso'], falta: ['bad', 'Falta'], abandono: ['bad', 'Abandono'],
    justificado: ['info', 'Justificado'], extra: ['info', 'Hora extra'], no_laboral: ['neutro', 'No laboral'],
    planta: ['info', 'Planta'], 'plazo fijo': ['warn', 'Plazo fijo'], 'consultoría en línea': ['violeta', 'Consultoría en línea'], eventual: ['neutro', 'Eventual']
  };
  /** <span class="badge ..."> para un estado conocido (o texto libre). */
  function badge(estado, textoAlt) {
    var b = BADGES[estado] || ['neutro', textoAlt || estado];
    return '<span class="badge badge-' + b[0] + '">' + esc(textoAlt || b[1]) + '</span>';
  }

  /** Estado de un documento según su vencimiento y la fecha de referencia. */
  function estadoDocumento(venc, hoy) {
    if (!venc) return 'sin_vencimiento';
    var d = Calc.difDias(hoy, venc);
    if (d < 0) return 'vencido';
    if (d <= 30) return 'por_vencer';
    return 'vigente';
  }

  /* ---------- Tablas con buscador ---------- */
  /**
   * Tabla HTML con encabezado fijo, filas cebra y buscador opcional.
   * @param {{columnas:Array<{t:string,cls?:string,r:function(row):string}>, filas:Array, buscar?:boolean,
   *          vacio?:string, pie?:string, filtros?:string}} o  (r devuelve HTML ya escapado)
   */
  function tabla(o) {
    var h = '<div class="tabla-wrap">';
    if (o.buscar !== false || o.filtros) {
      h += '<div class="tabla-barra">';
      if (o.buscar !== false) {
        h += '<label class="buscador"><span class="sr-only">Buscar</span>' + icono('buscar', 16) +
             '<input type="search" class="tabla-buscar" placeholder="Buscar…" autocomplete="off"></label>';
      }
      h += (o.filtros || '') + '</div>';
    }
    h += '<div class="tabla-scroll"><table class="tabla"><thead><tr>';
    o.columnas.forEach(function (c) { h += '<th scope="col" class="' + (c.cls || '') + '">' + esc(c.t) + '</th>'; });
    h += '</tr></thead><tbody>';
    if (!o.filas.length) {
      h += '<tr><td colspan="' + o.columnas.length + '" class="vacio">' + esc(o.vacio || 'Sin registros.') + '</td></tr>';
    }
    o.filas.forEach(function (f) {
      h += '<tr>';
      o.columnas.forEach(function (c) { h += '<td class="' + (c.cls || '') + '">' + c.r(f) + '</td>'; });
      h += '</tr>';
    });
    h += '</tbody>' + (o.pie ? '<tfoot>' + o.pie + '</tfoot>' : '') + '</table></div></div>';
    return h;
  }
  // Buscador: filtra filas de la tabla más cercana (delegación de eventos)
  document.addEventListener('input', function (ev) {
    if (!ev.target.classList || !ev.target.classList.contains('tabla-buscar')) return;
    var q = ev.target.value.trim().toLowerCase();
    var wrap = ev.target.closest('.tabla-wrap');
    wrap.querySelectorAll('tbody tr').forEach(function (tr) {
      tr.hidden = q && tr.textContent.toLowerCase().indexOf(q) === -1;
    });
  });

  /* ---------- Toasts ---------- */
  function toast(msg, tipo) {
    var cont = document.getElementById('toasts');
    if (!cont) { cont = document.createElement('div'); cont.id = 'toasts'; cont.setAttribute('aria-live', 'polite'); document.body.appendChild(cont); }
    var t = document.createElement('div');
    t.className = 'toast toast-' + (tipo || 'ok');
    t.innerHTML = icono(tipo === 'error' ? 'alerta' : 'check', 18) + '<span>' + esc(msg) + '</span>';
    cont.appendChild(t);
    setTimeout(function () { t.classList.add('sale'); setTimeout(function () { t.remove(); }, 300); }, 3500);
  }

  /* ---------- Modales ---------- */
  var ultimoFoco = null;
  /** Abre un modal con título y contenido HTML. Cierra con Esc, fondo o botón. */
  function modal(titulo, html, pie) {
    cerrarModal();
    ultimoFoco = document.activeElement;
    var fondo = document.createElement('div');
    fondo.className = 'modal-fondo'; fondo.id = 'modal-fondo';
    fondo.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-tit">' +
      '<div class="modal-cab"><h2 id="modal-tit">' + esc(titulo) + '</h2>' +
      '<button class="btn-icono" data-cerrar-modal aria-label="Cerrar">' + icono('cerrar') + '</button></div>' +
      '<div class="modal-cuerpo">' + html + '</div>' + (pie ? '<div class="modal-pie">' + pie + '</div>' : '') + '</div>';
    document.body.appendChild(fondo);
    var f = fondo.querySelector('input,select,textarea,button:not([data-cerrar-modal])') || fondo.querySelector('button');
    if (f) f.focus();
    return fondo;
  }
  function cerrarModal() {
    var m = document.getElementById('modal-fondo');
    if (m) { m.remove(); if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus(); }
  }
  document.addEventListener('click', function (ev) {
    if (ev.target.closest('[data-cerrar-modal]') || ev.target.id === 'modal-fondo') cerrarModal();
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') cerrarModal(); });

  /* ---------- Piezas varias ---------- */
  /** Tarjeta KPI. tono: '', 'warn', 'bad', 'ok' */
  function kpi(titulo, valor, detalle, tono, href) {
    var tag = href ? 'a href="' + esc(href) + '"' : 'div';
    return '<' + tag + ' class="kpi ' + (tono ? 'kpi-' + tono : '') + '"><span class="kpi-tit">' + esc(titulo) + '</span>' +
      '<span class="kpi-val">' + valor + '</span><span class="kpi-det">' + esc(detalle || '') + '</span></' + (href ? 'a' : 'div') + '>';
  }
  /** Cabecera de página con título y acciones. */
  function cabeceraPagina(titulo, sub, acciones) {
    return '<div class="pag-cab"><div><h1>' + esc(titulo) + '</h1>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') +
      '</div><div class="pag-acc">' + (acciones || '') + '</div></div>';
  }
  /** Iniciales para avatar. */
  function iniciales(nombre) {
    return nombre.replace(/^(Lic\.|Ing\.|Dr\.)\s+/, '').split(/\s+/).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase();
  }

  root.UI = { esc: esc, icono: icono, badge: badge, estadoDocumento: estadoDocumento, tabla: tabla, toast: toast,
    modal: modal, cerrarModal: cerrarModal, kpi: kpi, cabeceraPagina: cabeceraPagina, iniciales: iniciales };
})(window);
