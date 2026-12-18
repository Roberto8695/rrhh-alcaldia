/* ==========================================================================
   data.js — Datos mock 100% ficticios. Entidades y campos según el PDF.
   Los datos se generan por código con semilla fija (siempre iguales).
   ========================================================================== */

/** Nombre de la institución: se edita SOLO aquí. */
var INSTITUCION = { nombre: 'GOBIERNO AUTÓNOMO MUNICIPAL DE QUILLACOLLO', sistema: 'Sistema Integral de RR.HH. y Planillas' };

/** Fecha "de hoy" fija para que la demo sea reproducible. */
var HOY = '2026-12-18';

/** Roles simulados y usuario ficticio asociado a cada uno. */
var ROLES = {
  admin:        { nombre: 'Administrador RR.HH.', usuario: 'Lic. Carmen Rojas Vda. de Pinto', empleado_id: null },
  jefe:         { nombre: 'Jefe de Unidad',       usuario: 'Ing. Néstor Guzmán Rivero',        empleado_id: 8 },
  funcionario:  { nombre: 'Funcionario',          usuario: 'Daniel Cussi Mendoza',             empleado_id: 5 },
  contabilidad: { nombre: 'Contabilidad',         usuario: 'Lic. Ximena Flores Aliaga',        empleado_id: 4 }
};

/** Crea el conjunto inicial completo de datos (llamado al iniciar o reiniciar). */
function crearDatosIniciales() {
  var C = window.Calc;

  // Generador pseudoaleatorio con semilla (mulberry32): mismos datos siempre
  var seed = 20261218;
  function rnd() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  function ent(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function hh(min) { return C.pad(Math.floor(min / 60)) + ':' + C.pad(min % 60); }

  var D = {};

  /* ---- Catálogos ---- */
  D.unidades = [
    { id: 1, nombre: 'Secretaría General' }, { id: 2, nombre: 'Finanzas' },
    { id: 3, nombre: 'Obras Públicas' },     { id: 4, nombre: 'Desarrollo Humano' },
    { id: 5, nombre: 'Catastro' },           { id: 6, nombre: 'Tesorería' },
    { id: 7, nombre: 'Sistemas' },           { id: 8, nombre: 'Asesoría Legal' }
  ];
  var cargosNombres = ['Secretario Municipal', 'Director', 'Jefe de Unidad', 'Profesional', 'Técnico',
    'Auxiliar Administrativo', 'Chofer', 'Operario', 'Serenazgo', 'Consultor en Línea'];
  D.cargos = cargosNombres.map(function (n, i) { return { id: i + 1, nombre: n }; });
  function cargoId(n) { return D.cargos.filter(function (c) { return c.nombre === n; })[0].id; }

  D.tipos_documento = [
    { id: 1, nombre: 'Memorándum', vence: false }, { id: 2, nombre: 'Título profesional', vence: false },
    { id: 3, nombre: 'Certificado de nacimiento', vence: false }, { id: 4, nombre: 'Declaración jurada de bienes', vence: true },
    { id: 5, nombre: 'Evaluación de desempeño', vence: true }, { id: 6, nombre: 'Contrato', vence: true },
    { id: 7, nombre: 'Certificado CAS', vence: false }, { id: 8, nombre: 'Antecedentes policiales', vence: true }
  ];

  D.dispositivos = [
    { id: 1, nombre: 'Reloj Central – Palacio Municipal', tipo: 'Biométrico', ip: '192.168.10.21' },
    { id: 2, nombre: 'Reloj Obras – Barracón', tipo: 'Biométrico', ip: '192.168.10.22' },
    { id: 3, nombre: 'Reloj Tesorería', tipo: 'Biométrico', ip: '192.168.10.23' },
    { id: 4, nombre: 'Marcación Web', tipo: 'Web', ip: '—' },
    { id: 5, nombre: 'Marcación Móvil (GPS)', tipo: 'Móvil', ip: '—' }
  ];

  D.horarios_turnos = [
    { id: 1, nombre: 'Continuo', descripcion: 'Jornada corrida de 8 horas', entrada_1: '08:00', salida_1: '16:00', entrada_2: null, salida_2: null, tolerancia_min: 10 },
    { id: 2, nombre: 'Discontinuo (mañana/tarde)', descripcion: 'Mañana y tarde con pausa de almuerzo', entrada_1: '08:30', salida_1: '12:30', entrada_2: '14:30', salida_2: '18:30', tolerancia_min: 10 },
    { id: 3, nombre: 'Rotativo (turno mañana)', descripcion: 'Serenazgo y guardias, rota semanalmente', entrada_1: '06:00', salida_1: '14:00', entrada_2: null, salida_2: null, tolerancia_min: 5 }
  ];

  // Feriados 2026 (nacionales y departamentales de ejemplo)
  D.feriados = [
    { fecha: '2026-01-01', nombre: 'Año Nuevo', ambito: 'Nacional' },
    { fecha: '2026-02-16', nombre: 'Carnaval (lunes)', ambito: 'Nacional' },
    { fecha: '2026-02-17', nombre: 'Carnaval (martes)', ambito: 'Nacional' },
    { fecha: '2026-04-03', nombre: 'Viernes Santo', ambito: 'Nacional' },
    { fecha: '2026-05-01', nombre: 'Día del Trabajo', ambito: 'Nacional' },
    { fecha: '2026-06-04', nombre: 'Corpus Christi', ambito: 'Nacional' },
    { fecha: '2026-06-21', nombre: 'Año Nuevo Andino Amazónico', ambito: 'Nacional' },
    { fecha: '2026-08-06', nombre: 'Día de la Patria', ambito: 'Nacional' },
    { fecha: '2026-09-14', nombre: 'Aniversario departamental (ejemplo)', ambito: 'Departamental' },
    { fecha: '2026-11-02', nombre: 'Todos Santos', ambito: 'Nacional' },
    { fecha: '2026-12-25', nombre: 'Navidad', ambito: 'Nacional' }
  ];

  /* ---- Parámetros editables (valores de EJEMPLO, verificar normativa vigente) ---- */
  D.parametros = {
    smn: 2750,
    bono_multiplicador: 3,
    escala_bono: [
      { desde: 2,  hasta: 4,    pct: 5 },  { desde: 5,  hasta: 7,    pct: 11 },
      { desde: 8,  hasta: 10,   pct: 18 }, { desde: 11, hasta: 14,   pct: 26 },
      { desde: 15, hasta: 19,   pct: 34 }, { desde: 20, hasta: 24,   pct: 42 },
      { desde: 25, hasta: null, pct: 50 }
    ],
    gestora_pct: 12.71,
    solidario: [ { desde: 13000, pct: 1 }, { desde: 25000, pct: 5 }, { desde: 35000, pct: 10 } ],
    rc_iva_pct: 13,
    rc_iva_minimo_smn: 2,
    patronal: { cns: 10, riesgo: 1.71, vivienda: 2, solidario: 3 }
  };

  /* ---- Empleados + contratos ----
     [nombres, apellidos, unidad, cargo, tipo, ingreso, nacimiento, haber, fin, horario, casAnios, casMeses] */
  var E = [
    ['Marcelo','Ticona Quispe',1,'Secretario Municipal','planta','1998-03-02','1971-05-14',12500,null,2],
    ['Rosario','Mamani Choque',1,'Técnico','planta','2009-08-17','1980-11-02',5200,null,2],
    ['Julio César','Vargas Peña',1,'Auxiliar Administrativo','plazo fijo','2026-06-01','2001-02-19',3600,'2027-01-10',2],
    ['Ximena','Flores Aliaga',2,'Director','planta','2004-02-09','1976-09-23',11000,null,2],
    ['Daniel','Cussi Mendoza',2,'Profesional','planta','2012-05-21','1985-07-30',7200,null,2, 3, 0],
    ['Patricia','Rocabado Soria',2,'Técnico','plazo fijo','2024-02-01','1992-04-11',4800,'2026-12-31',2],
    ['Wilder','Condori Apaza',2,'Auxiliar Administrativo','eventual','2026-09-15','2000-12-05',3300,'2027-01-14',2],
    ['Néstor','Guzmán Rivero',3,'Director','planta','2001-07-10','1974-01-27',11500,null,1],
    ['Ariel','Saavedra Terrazas',3,'Consultor en Línea','consultoría en línea','2023-03-01','1988-08-15',8500,'2027-02-28',1],
    ['Lucio','Fernández Choque',3,'Operario','planta','1996-01-15','1969-06-09',4100,null,1],
    ['Hugo','Salvatierra Mamani',3,'Chofer','planta','2015-04-06','1983-03-18',3900,null,1],
    ['Mirtha','Callisaya Yujra',3,'Técnico','plazo fijo','2025-01-02','1990-10-21',4900,'2026-12-28',1],
    ['Elías','Quiroga Barrientos',3,'Operario','eventual','2026-07-01','1996-05-07',3200,'2026-12-31',1],
    ['Sandra','Villarroel Arce',4,'Director','planta','2007-10-22','1978-12-12',10800,null,2],
    ['Karen','Medrano Salas',4,'Profesional','planta','2018-02-12','1989-02-26',6500,null,2],
    ['Óscar','Lijerón Paz',4,'Consultor en Línea','consultoría en línea','2025-04-01','1991-09-04',6000,'2027-03-31',2],
    ['Beatriz','Cáceres Moya',4,'Profesional','plazo fijo','2025-08-01','1994-06-17',6200,'2027-07-31',2],
    ['Freddy','Paredes Lazo',5,'Jefe de Unidad','planta','2003-11-03','1975-04-02',8800,null,1],
    ['Lourdes','Choque Huanca',5,'Técnico','planta','2019-09-02','1993-01-29',4700,null,1],
    ['Marco Antonio','Ríos Dávalos',5,'Auxiliar Administrativo','plazo fijo','2026-06-15','2002-07-13',3400,'2027-06-14',1],
    ['Claudia','Arteaga Montaño',6,'Jefe de Unidad','planta','2010-01-18','1982-10-08',8200,null,2],
    ['Iván','Salinas Gutiérrez',6,'Técnico','planta','2016-06-13','1987-11-25',4900,null,2],
    ['Gladys','Poma Limachi',6,'Auxiliar Administrativo','planta','2022-03-07','1995-03-03',3700,null,2],
    ['Rodrigo','Aguilar Ustariz',7,'Jefe de Unidad','planta','2014-09-01','1986-08-20',8600,null,2, 2, 6],
    ['Valeria','Mendizábal Toro',7,'Consultor en Línea','consultoría en línea','2024-07-01','1996-01-14',7500,'2027-06-30',2],
    ['Jhonny','Loayza Ramos',7,'Técnico','plazo fijo','2025-11-03','1998-09-09',4600,'2027-01-02',2],
    ['Silvia','Becerra Tapia',8,'Profesional','planta','2008-05-05','1979-05-22',9400,null,2],
    ['Emilio','Terán Coronado',8,'Profesional','plazo fijo','2025-03-10','1993-12-01',6800,'2027-03-09',2],
    ['Pedro','Mollo Arias',1,'Serenazgo','planta','2011-02-14','1984-02-14',3600,null,3],
    ['Juan Carlos','Lima Ortiz',1,'Serenazgo','eventual','2026-05-18','1999-08-30',3300,'2026-12-30',3]
  ];
  var bancos = ['Banco Unión', 'Banco Mercantil Santa Cruz', 'Banco Nacional de Bolivia'];
  D.empleados = []; D.contratos = [];
  E.forEach(function (f, i) {
    var id = i + 1;
    D.empleados.push({
      id: id, ci: String(4000000 + id * 137311 % 5000000 + 1000000) + ' ' + ['LP','CB','SC','OR'][i % 4],
      nombres: f[0], apellidos: f[1], fecha_ingreso: f[5], fecha_nacimiento: f[6], estado: 'activo',
      nit: String(1020000000 + id * 7919), nua_cua: String(900000000 + id * 15731),
      cns: 'CNS-' + (700000 + id * 311), banco: bancos[i % 3], cuenta: '10' + String(40000000 + id * 90173).slice(0, 8) + String(id).padStart(2, '0'),
      unidad_id: f[2], horario_id: f[9],
      cas: { anios: f[10] || 0, meses: f[11] || 0, dias: 0 }
    });
    D.contratos.push({
      id: id, empleado_id: id, cargo_id: cargoId(f[3]), unidad_id: f[2], haber_basico: f[7],
      tipo_contrato: f[4], fecha_inicio: f[4] === 'planta' ? f[5] : f[5], fecha_fin: f[8], vigente: true
    });
  });
  // Historial laboral (contratos anteriores) para algunos funcionarios
  var hist = [
    [5, 5, 4, 5400, 'planta', '2012-05-21', '2017-12-31', 'Técnico (ascenso a Profesional 2018)'],
    [4, 3, 2, 8200, 'planta', '2004-02-09', '2012-12-31', 'Profesional (ascenso a Director 2013)'],
    [8, 4, 3, 7800, 'planta', '2001-07-10', '2009-12-31', 'Profesional (ascenso a Director 2010)'],
    [18, 5, 5, 4900, 'planta', '2003-11-03', '2011-12-31', 'Técnico (ascenso a Jefe de Unidad 2012)'],
    [15, 4, 4, 4200, 'plazo fijo', '2018-02-12', '2019-02-11', 'Contrato inicial a plazo fijo'],
    [22, 5, 6, 3800, 'plazo fijo', '2016-06-13', '2017-06-12', 'Contrato inicial a plazo fijo'],
    [10, 8, 3, 2300, 'planta', '1996-01-15', '2008-12-31', 'Peón (ascenso a Operario 2009)']
  ];
  hist.forEach(function (h, i) {
    D.contratos.push({ id: 100 + i, empleado_id: h[0], cargo_id: h[1], unidad_id: h[2], haber_basico: h[3],
      tipo_contrato: h[4], fecha_inicio: h[5], fecha_fin: h[6], vigente: false, nota: h[7] });
  });

  /* ---- Documentos (carpetas_documentos) ---- */
  D.carpetas_documentos = [];
  var docId = 1;
  function addDoc(emp, tipo, emision, venc) {
    D.carpetas_documentos.push({ id: docId++, empleado_id: emp, tipo_doc_id: tipo,
      ruta_archivo: '/archivo/' + emp + '/' + tipo + '-' + emision.slice(0, 4) + '.pdf', fecha_emision: emision, fecha_vencimiento: venc });
  }
  D.empleados.forEach(function (e) {
    var c = D.contratos[e.id - 1];
    addDoc(e.id, 3, '2000-01-10', null);
    addDoc(e.id, 6, c.fecha_inicio, c.fecha_fin);
    addDoc(e.id, 1, e.fecha_ingreso, null);
    if (e.id % 2 === 1 || c.cargo_id === 4 || c.cargo_id === 2) addDoc(e.id, 2, '2008-12-15', null);
    if (e.cas.anios || e.cas.meses) addDoc(e.id, 7, '2012-03-01', null);
    // DD.JJ. y antecedentes: vencidas en algunos casos a propósito
    var emis = e.id % 5 === 0 ? '2025-03-15' : '2026-03-15';
    addDoc(e.id, 4, emis, C.sumarDias(emis, 365));
    var emis2 = e.id % 7 === 0 ? '2025-11-20' : '2026-07-' + C.pad(1 + e.id % 27);
    addDoc(e.id, 8, emis2, C.sumarDias(emis2, 365));
    if (C.difDias(e.fecha_ingreso, HOY) > 400) addDoc(e.id, 5, '2026-01-20', '2027-01-19');
  });
  // Casos forzados para la demo
  D.carpetas_documentos.forEach(function (d) {
    if (d.empleado_id === 6 && d.tipo_doc_id === 4) { d.fecha_emision = '2025-12-01'; d.fecha_vencimiento = '2026-11-30'; }
    if (d.empleado_id === 14 && d.tipo_doc_id === 8) { d.fecha_emision = '2025-12-28'; d.fecha_vencimiento = '2026-12-28'; }
    if (d.empleado_id === 23 && d.tipo_doc_id === 5) { d.fecha_emision = '2025-12-20'; d.fecha_vencimiento = '2026-12-19'; }
  });

  /* ---- Permisos, vacaciones y regularizaciones ----
     estado_aprobacion: pendiente_jefe | pendiente_rrhh | aprobado | rechazado */
  var P = [
    // [emp, tipo, subtipo, inicio, fin, estado, motivo]
    [11,'permiso','Personal','2026-12-21','2026-12-21','pendiente_jefe','Trámite personal en Derechos Reales'],
    [19,'permiso','Médico','2026-12-19','2026-12-19','pendiente_jefe','Control médico programado'],
    [15,'permiso','Comisión de servicio','2026-12-22','2026-12-23','pendiente_rrhh','Inspección en comunidades rurales'],
    [22,'vacacion','Vacación','2027-01-04','2027-01-15','pendiente_rrhh','Vacaciones de fin de gestión'],
    [27,'permiso','Licencia por duelo','2026-12-14','2026-12-16','aprobado','Fallecimiento de familiar directo'],
    [2,'permiso','Médico','2026-12-09','2026-12-09','aprobado','Consulta con especialista'],
    [26,'permiso','Personal','2026-12-10','2026-12-10','rechazado','Sin justificación suficiente'],
    [5,'vacacion','Vacación','2026-11-23','2026-11-27','aprobado','Descanso anual'],
    [10,'vacacion','Vacación','2026-02-02','2026-03-13','aprobado','Descanso anual (30 días)'],
    [14,'vacacion','Vacación','2026-12-28','2027-01-08','pendiente_jefe','Vacaciones de fin de gestión'],
    [21,'permiso','Licencia por paternidad','2026-11-16','2026-11-20','aprobado','Nacimiento de hijo'],
    [24,'permiso','Comisión de servicio','2026-12-15','2026-12-15','aprobado','Capacitación en MEF'],
    [17,'permiso','Licencia por matrimonio','2027-01-18','2027-01-22','pendiente_jefe','Matrimonio civil'],
    [10,'vacacion','Vacación','2026-12-28','2027-01-05','pendiente_jefe','Solicitud adicional (saldo agotado)'],
    // Regularizaciones en el día
    [7,'regularizacion','Falla biométrica','2026-12-17','2026-12-17','pendiente_jefe','El reloj no leyó la huella al ingreso'],
    [16,'regularizacion','Corte de energía','2026-12-16','2026-12-16','aprobado','Corte de luz en edificio anexo'],
    [20,'regularizacion','Salida de emergencia','2026-12-18','2026-12-18','pendiente_rrhh','Salida por emergencia familiar']
  ];
  D.regularizaciones_permisos = P.map(function (p, i) {
    var dias = C.difDias(p[3], p[4]) + 1;
    return { id: i + 1, empleado_id: p[0], tipo: p[1], subtipo: p[2], fecha_inicio: p[3], fecha_fin: p[4], dias: dias,
      estado_aprobacion: p[5], motivo: p[6], adjunto: p[2] === 'Médico' ? 'certificado_medico.pdf' : null,
      fecha_solicitud: C.sumarDias(p[3], p[1] === 'vacacion' ? -15 : -2) };
  });
  // Pasos del flujo para la vista de bandeja
  D.regularizaciones_permisos.forEach(function (r) {
    var s = r.estado_aprobacion;
    r.flujo = { solicitado: true, jefe: s !== 'pendiente_jefe', rrhh: s === 'aprobado' };
    if (s === 'rechazado') r.flujo = { solicitado: true, jefe: true, rrhh: false };
  });

  /* ---- Saldos de vacaciones (kardex) ---- */
  D.saldos_vacaciones = [];
  var sid = 1;
  D.empleados.forEach(function (e) {
    [2025, 2026].forEach(function (g) {
      var corte = g + '-12-31';
      var a = C.calcularAntiguedad(e.fecha_ingreso, corte, e.cas);
      var corr = C.diasVacacionCorrespondientes(a.anios);
      if (C.difDias(e.fecha_ingreso, corte) < 0) return;
      var tomados = g === 2025 ? Math.round(corr * (0.5 + rnd() * 0.5)) : 0;
      D.regularizaciones_permisos.forEach(function (r) {
        if (r.empleado_id === e.id && r.tipo === 'vacacion' && r.estado_aprobacion === 'aprobado' && r.fecha_inicio.slice(0, 4) === String(g)) {
          tomados += r.dias;
        }
      });
      if (g === 2026 && e.id !== 10) tomados += Math.round(corr * rnd() * 0.3);
      if (g === 2026 && e.id === 10) tomados = corr; // saldo agotado a propósito
      tomados = Math.min(tomados, corr);
      D.saldos_vacaciones.push({ id: sid++, empleado_id: e.id, gestion: g, dias_correspondientes: corr, dias_tomados: tomados, saldo: corr - tomados });
    });
  });

  /* ---- Marcaciones (generadas por código: 01/11/2026 a hoy) ---- */
  D.marcaciones = [];
  var mid = 1;
  var feriadoSet = {}; D.feriados.forEach(function (f) { feriadoSet[f.fecha] = true; });
  var idxHorario = {}; D.horarios_turnos.forEach(function (h) { idxHorario[h.id] = h; });
  // fechas cubiertas por permiso/vacación aprobada (no se generan marcas)
  function cubierto(emp, f) {
    return D.regularizaciones_permisos.some(function (r) {
      return r.empleado_id === emp && r.estado_aprobacion === 'aprobado' && r.tipo !== 'regularizacion' && f >= r.fecha_inicio && f <= r.fecha_fin;
    });
  }
  // Perfil de comportamiento: algunos funcionarios llegan tarde con más frecuencia
  var perfilAtraso = { 7: 0.35, 13: 0.3, 20: 0.25, 3: 0.2, 26: 0.2, 11: 0.15 };
  function marca(emp, f, hora, tipo, disp, origen, geo) {
    var m = { id: mid++, empleado_id: emp, fecha_hora: f + 'T' + hora, dispositivo_id: disp, tipo_evento: tipo, origen: origen };
    if (geo) m.geo = geo;
    D.marcaciones.push(m);
  }
  for (var f = '2026-11-01'; f <= HOY; f = C.sumarDias(f, 1)) {
    var dow = C.diaSemana(f);
    var laborable = dow >= 1 && dow <= 5 && !feriadoSet[f];
    D.empleados.forEach(function (e) {
      if (f < e.fecha_ingreso) return;
      var hor = idxHorario[e.horario_id];
      var disp = e.unidad_id === 3 ? 2 : (e.unidad_id === 6 ? 3 : 1);
      var campo = e.unidad_id === 3 || e.unidad_id === 4;
      var rot = e.horario_id === 3;
      // Serenazgo (rotativo): trabaja también sábados/domingos/feriados alternados
      var trabajaFeriado = rot && !laborable && ((C.difDias('2026-11-01', f) + e.id) % 3 !== 0);
      if (!laborable && !trabajaFeriado) {
        // Ocasional: horas extra voluntarias en sábado/domingo (Obras)
        if (e.unidad_id === 3 && (dow === 0 || dow === 6) && e.id % 4 === 0 && rnd() < 0.12) {
          marca(e.id, f, '08:' + C.pad(ent(0, 20)), 'entrada', 2, 'biometrico');
          marca(e.id, f, '12:' + C.pad(ent(0, 30)), 'salida', 2, 'biometrico');
        }
        return;
      }
      if (cubierto(e.id, f)) return;
      // Demo: el reloj de Tesorería aún no se sincronizó hoy (se resuelve importando el archivo .dat/.csv)
      if (f === HOY && e.unidad_id === 6) return;
      var pAtr = perfilAtraso[e.id] || 0.05;
      var r = rnd();
      if (r < 0.015) return; // falta injustificada
      var origen = 'biometrico', dev = disp, geo = null;
      if (campo && rnd() < 0.15) { origen = 'movil'; dev = 5; geo = { lat: -16.49 + rnd() * 0.04, lon: -68.13 + rnd() * 0.04 }; }
      else if (rnd() < 0.04) { origen = 'web'; dev = 4; }
      var tol = hor.tolerancia_min;
      var e1 = C.aMin(hor.entrada_1);
      var atrasado = rnd() < pAtr;
      var minE = atrasado ? e1 + tol + ent(3, 40) : e1 - ent(0, 12) + (rnd() < 0.3 ? ent(0, tol) : 0);
      marca(e.id, f, hh(minE), 'entrada', dev, origen, geo);
      var abandono = rnd() < 0.01, extra = rnd() < 0.05;
      if (hor.entrada_2) {
        marca(e.id, f, hh(C.aMin(hor.salida_1) + ent(0, 6)), 'salida', dev, origen, geo);
        var e2 = C.aMin(hor.entrada_2) + (rnd() < pAtr * 0.5 ? tol + ent(2, 25) : ent(-5, 4));
        marca(e.id, f, hh(e2), 'entrada', dev, origen, geo);
        if (abandono) { marca(e.id, f, hh(C.aMin(hor.salida_2) - ent(60, 150)), 'salida', dev, origen, geo); return; }
        marca(e.id, f, hh(C.aMin(hor.salida_2) + (extra ? ent(40, 330) : ent(0, 12))), 'salida', dev, origen, geo);
      } else {
        if (abandono) { marca(e.id, f, hh(C.aMin(hor.salida_1) - ent(60, 180)), 'salida', dev, origen, geo); return; }
        marca(e.id, f, hh(C.aMin(hor.salida_1) + (extra ? ent(40, 240) : ent(0, 15))), 'salida', dev, origen, geo);
      }
    });
  }

  /* ---- Planillas ---- */
  D.planillas = [
    { id: '2026-10', periodo_mes: 10, periodo_anio: 2026, smn_vigente: D.parametros.smn, estado: 'cerrada', paso: 4 },
    { id: '2026-11', periodo_mes: 11, periodo_anio: 2026, smn_vigente: D.parametros.smn, estado: 'borrador', paso: 1 }
  ];
  D.planilla_detalle = []; // se calcula al generar la pre-planilla (Módulo D)

  return D;
}
