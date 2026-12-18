/* ==========================================================================
   calculos.js — Funciones PURAS (sin DOM, sin estado global).
   Reglas según "Sistema de RR.HH.pdf". Valores normativos = ejemplo,
   verificar normativa vigente.
   ========================================================================== */
(function (root) {
  'use strict';

  /* ---------- Utilidades de fecha (todo en UTC para evitar desfases) ---------- */

  /** Convierte 'AAAA-MM-DD' en objeto {y,m,d}. */
  function parseISO(s) {
    var p = String(s).slice(0, 10).split('-');
    return { y: +p[0], m: +p[1], d: +p[2] };
  }
  /** Date UTC a partir de 'AAAA-MM-DD'. */
  function aDate(s) { var o = parseISO(s); return new Date(Date.UTC(o.y, o.m - 1, o.d)); }
  /** Date UTC -> 'AAAA-MM-DD'. */
  function aISO(dt) { return dt.toISOString().slice(0, 10); }
  /** Suma n días a una fecha ISO. */
  function sumarDias(s, n) { var d = aDate(s); d.setUTCDate(d.getUTCDate() + n); return aISO(d); }
  /** Diferencia en días (b - a) entre dos fechas ISO. */
  function difDias(a, b) { return Math.round((aDate(b) - aDate(a)) / 86400000); }
  /** Día de la semana: 0=domingo ... 6=sábado. */
  function diaSemana(s) { return aDate(s).getUTCDay(); }
  /** Días que tiene un mes (m: 1-12). */
  function diasEnMes(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  /** 'HH:MM' -> minutos desde medianoche. */
  function aMin(hhmm) { var p = String(hhmm).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  /* ---------- Antigüedad ---------- */

  /**
   * Antigüedad exacta en años, meses y días entre fechaIngreso y fechaCorte.
   * Suma opcionalmente el CAS (Certificado de Calificación de Años de Servicio).
   * @param {string} fechaIngreso 'AAAA-MM-DD'
   * @param {string} fechaCorte   'AAAA-MM-DD'
   * @param {{anios:number,meses:number,dias:number}} [cas] años reconocidos previos
   * @returns {{anios,meses,dias,totalDias,texto}}
   */
  function calcularAntiguedad(fechaIngreso, fechaCorte, cas) {
    var a = parseISO(fechaIngreso), b = parseISO(fechaCorte);
    var y = b.y - a.y, m = b.m - a.m, d = b.d - a.d;
    if (d < 0) {                       // pedimos prestado el mes anterior al de corte
      m -= 1;
      var mesPrev = b.m === 1 ? 12 : b.m - 1, anioPrev = b.m === 1 ? b.y - 1 : b.y;
      d += diasEnMes(anioPrev, mesPrev);
    }
    if (m < 0) { y -= 1; m += 12; }
    if (y < 0) { y = 0; m = 0; d = 0; }  // aún no ingresa
    cas = cas || {};
    y += cas.anios || 0; m += cas.meses || 0; d += cas.dias || 0;
    while (d >= 30) { d -= 30; m += 1; }
    while (m >= 12) { m -= 12; y += 1; }
    var partes = [];
    if (y) partes.push(y + (y === 1 ? ' año' : ' años'));
    if (m) partes.push(m + (m === 1 ? ' mes' : ' meses'));
    if (d || !partes.length) partes.push(d + (d === 1 ? ' día' : ' días'));
    return { anios: y, meses: m, dias: d, totalDias: y * 360 + m * 30 + d, texto: partes.join(', ') };
  }

  /* ---------- Vacaciones ---------- */

  /**
   * Días de vacación por gestión según escala legal del PDF:
   * 1 a <5 años = 15 días; 5 a <10 = 20; 10 o más = 30. Menos de 1 año = 0.
   */
  function diasVacacionCorrespondientes(anios) {
    if (anios < 1) return 0;
    if (anios < 5) return 15;
    if (anios < 10) return 20;
    return 30;
  }

  /* ---------- Bono de antigüedad ---------- */

  /**
   * Porcentaje del bono según años de servicio y escala configurable.
   * @param {number} anios años cumplidos
   * @param {Array<{desde:number,hasta:(number|null),pct:number}>} escala
   */
  function porcentajeBonoAntiguedad(anios, escala) {
    for (var i = 0; i < escala.length; i++) {
      var t = escala[i];
      if (anios >= t.desde && (t.hasta === null || anios <= t.hasta)) return t.pct;
    }
    return 0;
  }

  /**
   * Bono de antigüedad = (multiplicador × SMN) × porcentaje. Base legal: 3 SMN.
   */
  function calcularBonoAntiguedad(anios, smn, escala, multiplicador) {
    var pct = porcentajeBonoAntiguedad(anios, escala);
    return r2((multiplicador || 3) * smn * pct / 100);
  }

  /* ---------- Asistencia ---------- */

  /**
   * Novedades de UN día de un funcionario cruzando marcaciones con el horario.
   * @param {Array<{hora:string,tipo:'entrada'|'salida'}>} marcas del día (cualquier orden)
   * @param {object} horario {entrada_1,salida_1,entrada_2,salida_2,tolerancia_min}
   * @param {{laborable:boolean, esFeriado:boolean, esDomingo:boolean, justificado:boolean}} ctx
   * @returns {{estado:string, atrasoMin:number, salidaAntMin:number,
   *            extra:{diurna:number,nocturna:number,dominical:number,feriado:number}}}
   */
  function calcularAtrasos(marcas, horario, ctx) {
    var res = { estado: 'puntual', atrasoMin: 0, salidaAntMin: 0,
                extra: { diurna: 0, nocturna: 0, dominical: 0, feriado: 0 } };
    marcas = (marcas || []).slice().sort(function (x, y) { return aMin(x.hora) - aMin(y.hora); });
    var ent = marcas.filter(function (x) { return x.tipo === 'entrada'; }).map(function (x) { return aMin(x.hora); });
    var sal = marcas.filter(function (x) { return x.tipo === 'salida'; }).map(function (x) { return aMin(x.hora); });

    // Día no laborable: todo lo marcado es hora extra recargada
    if (!ctx.laborable) {
      res.estado = 'no_laboral';
      var trabajado = 0;
      for (var i = 0; i < Math.min(ent.length, sal.length); i++) trabajado += Math.max(0, sal[i] - ent[i]);
      if (trabajado > 0) {
        res.estado = 'extra';
        if (ctx.esFeriado) res.extra.feriado = trabajado;
        else if (ctx.esDomingo) res.extra.dominical = trabajado;
        else res.extra.diurna = trabajado;
      }
      return res;
    }
    if (!marcas.length) { res.estado = ctx.justificado ? 'justificado' : 'falta'; return res; }
    if (ctx.justificado) { res.estado = 'justificado'; return res; }

    var tol = horario.tolerancia_min || 0;
    var tramos = [[aMin(horario.entrada_1), aMin(horario.salida_1)]];
    if (horario.entrada_2) tramos.push([aMin(horario.entrada_2), aMin(horario.salida_2)]);

    // Atrasos: pasada la tolerancia se cuentan los minutos desde la hora oficial
    tramos.forEach(function (t, i) {
      if (ent[i] !== undefined && ent[i] > t[0] + tol) res.atrasoMin += ent[i] - t[0];
    });

    // Salida anticipada / abandono: falta la última salida o salió >30 min antes
    var finOficial = tramos[tramos.length - 1][1];
    var ultimaSal = sal.length ? sal[sal.length - 1] : null;
    var abandono = false;
    if (ultimaSal === null) abandono = true;
    else if (ultimaSal < finOficial - tol) {
      res.salidaAntMin = finOficial - ultimaSal;
      if (res.salidaAntMin >= 30) abandono = true;
    }

    // Horas extra: pasados 30 min de la salida oficial; separa nocturna (22:00–06:00)
    if (ultimaSal !== null && ultimaSal >= finOficial + 30) {
      var ini = finOficial, fin = ultimaSal, noct = 0;
      for (var m = ini; m < fin; m++) { var h = m % 1440; if (h >= 1320 || h < 360) noct++; }
      res.extra.nocturna = noct;
      res.extra.diurna = (fin - ini) - noct;
    }

    res.estado = abandono ? 'abandono' : (res.atrasoMin > 0 ? 'atraso' : 'puntual');
    return res;
  }

  /* ---------- Planilla ---------- */

  /**
   * Aporte nacional solidario (simplificado): porcentaje marginal por tramos
   * sobre el excedente. params.solidario = [{desde,pct}], ordenado por 'desde'.
   */
  function calcularSolidario(totalGanado, tramos) {
    var total = 0;
    for (var i = 0; i < tramos.length; i++) {
      var desde = tramos[i].desde, hasta = i + 1 < tramos.length ? tramos[i + 1].desde : Infinity;
      if (totalGanado > desde) total += (Math.min(totalGanado, hasta) - desde) * tramos[i].pct / 100;
    }
    return r2(total);
  }

  /**
   * Cálculo de UNA línea de planilla (campos de planilla_detalle).
   * RC-IVA y solidario son REFERENCIALES para el prototipo.
   * @param {object} e {haber_basico, anios_antiguedad, dias_falta, atraso_min,
   *                    otros_ingresos, anticipos, saldo_f110, dias_trabajados}
   * @param {object} p parámetros {smn, bono_multiplicador, escala_bono, gestora_pct,
   *                    solidario, rc_iva_pct, rc_iva_minimo_smn}
   */
  function calcularPlanillaEmpleado(e, p) {
    var haber = e.haber_basico;
    var bono = calcularBonoAntiguedad(e.anios_antiguedad, p.smn, p.escala_bono, p.bono_multiplicador);
    var otros = e.otros_ingresos || 0;
    var totalGanado = r2(haber + bono + otros);
    var gestora = r2(totalGanado * p.gestora_pct / 100);
    var solidario = calcularSolidario(totalGanado, p.solidario);
    // RC-IVA referencial: tasa × (ingreso neto de aportes − mínimo no imponible) − saldo F-110
    var base = totalGanado - gestora - solidario - p.rc_iva_minimo_smn * p.smn;
    var rc = r2(Math.max(0, base * p.rc_iva_pct / 100 - (e.saldo_f110 || 0)));
    // Atrasos: valor minuto = haber / 30 días / 8 horas / 60 min; falta = 1 día de haber
    var valorMin = haber / 30 / 8 / 60;
    var atrasos = r2((e.atraso_min || 0) * valorMin + (e.dias_falta || 0) * haber / 30);
    var anticipos = e.anticipos || 0;
    var liquido = r2(totalGanado - gestora - solidario - rc - atrasos - anticipos);
    return {
      dias_trabajados: e.dias_trabajados !== undefined ? e.dias_trabajados : 30 - (e.dias_falta || 0),
      haber_basico: haber, bono_antiguedad: bono, otros_ingresos: otros,
      total_ganado: totalGanado, descuento_gestora: gestora, descuento_solidario: solidario,
      descuento_rc_iva: rc, descuento_atrasos: atrasos, anticipos: anticipos, liquido_pagable: liquido
    };
  }

  /* ---------- Formato ---------- */

  /** 1234.5 -> 'Bs 1.234,50' */
  function fmtBs(n) {
    var neg = n < 0; n = Math.abs(r2(n || 0));
    var partes = n.toFixed(2).split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + 'Bs ' + partes[0] + ',' + partes[1];
  }
  /** 'AAAA-MM-DD' -> 'dd/mm/aaaa' */
  function fmtFecha(s) { if (!s) return '—'; var o = parseISO(s); return pad(o.d) + '/' + pad(o.m) + '/' + o.y; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  root.Calc = {
    parseISO: parseISO, aDate: aDate, aISO: aISO, sumarDias: sumarDias, difDias: difDias,
    diaSemana: diaSemana, diasEnMes: diasEnMes, aMin: aMin, r2: r2, pad: pad,
    calcularAntiguedad: calcularAntiguedad,
    diasVacacionCorrespondientes: diasVacacionCorrespondientes,
    porcentajeBonoAntiguedad: porcentajeBonoAntiguedad,
    calcularBonoAntiguedad: calcularBonoAntiguedad,
    calcularAtrasos: calcularAtrasos,
    calcularSolidario: calcularSolidario,
    calcularPlanillaEmpleado: calcularPlanillaEmpleado,
    fmtBs: fmtBs, fmtFecha: fmtFecha
  };
})(typeof window !== 'undefined' ? window : globalThis);
