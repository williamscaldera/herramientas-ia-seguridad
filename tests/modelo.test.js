const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const test = require("node:test");

const raiz = path.resolve(__dirname, "..");
const riesgo = require(path.join(raiz, "js/riesgo-modelo.js"));
const cctv = require(path.join(raiz, "js/cctv-modelo.js"));
const informe = require(path.join(raiz, "js/informe-modelo.js"));

function leer(relativo) {
  return fs.readFileSync(path.join(raiz, relativo), "utf8");
}

test("cada producto 1..5 cae en una sola banda", function () {
  for (let p = 1; p <= 5; p += 1) {
    for (let i = 1; i <= 5; i += 1) {
      const nivel = riesgo.nivelDe(p, i);
      assert.ok(nivel);
      assert.equal(nivel.puntuacion, p * i);
      const coincidencias = riesgo.BANDAS.filter(function (banda) {
        return nivel.puntuacion >= banda.desde && nivel.puntuacion <= banda.hasta;
      });
      assert.equal(coincidencias.length, 1);
      assert.equal(nivel.clave, coincidencias[0].clave);
      assert.equal(nivel.etiqueta, coincidencias[0].etiqueta);
    }
  }
  assert.equal(riesgo.nivelDe(1, 1).etiqueta, "Bajo");
  assert.equal(riesgo.nivelDe(1, 4).etiqueta, "Bajo");
  assert.equal(riesgo.nivelDe(1, 5).etiqueta, "Medio");
  assert.equal(riesgo.nivelDe(3, 3).etiqueta, "Medio");
  assert.equal(riesgo.nivelDe(2, 5).etiqueta, "Alto");
  assert.equal(riesgo.nivelDe(4, 4).etiqueta, "Alto");
  assert.equal(riesgo.nivelDe(4, 5).etiqueta, "Crítico");
  assert.equal(riesgo.nivelDe(5, 5).puntuacion, 25);
  assert.equal(riesgo.nivelDe(0, 3), null);
  assert.equal(riesgo.nivelDe(1.5, 2), null);
  assert.equal(riesgo.nivelDe("6", "1"), null);
});

test("la prioridad ordena crítico, alto y bajo, y el nombre desempata", function () {
  const lista = [
    { id: 1, nombre: "Beta", probabilidad: 1, impacto: 1, creado: 1 },
    { id: 2, nombre: "Alfa", probabilidad: 5, impacto: 5, creado: 2 },
    { id: 3, nombre: "Gamma", probabilidad: 2, impacto: 5, creado: 3 },
    { id: 4, nombre: "alfa menor", probabilidad: 1, impacto: 1, creado: 4 }
  ];
  const porPrioridad = riesgo.ordenarRiesgos(lista, "prioridad").map(function (item) { return item.nombre; });
  assert.deepEqual(porPrioridad, ["Alfa", "Gamma", "alfa menor", "Beta"]);
  const porNombre = riesgo.ordenarRiesgos(lista, "nombre").map(function (item) { return item.nombre; });
  assert.deepEqual(porNombre, ["Alfa", "alfa menor", "Beta", "Gamma"]);
});

test("el CSV escapa fórmulas y usa punto y coma", function () {
  const csv = riesgo.riesgosACsv([
    { id: 1, nombre: "=1+1", probabilidad: 5, impacto: 5, notas: 'dice; "hola"', creado: 1 },
    { id: 2, nombre: "Puerta", probabilidad: 1, impacto: 2, notas: "", creado: 2 }
  ]);
  assert.ok(csv.charCodeAt(0) === 0xfeff);
  assert.match(csv, /nombre;probabilidad;etiqueta_probabilidad;impacto;etiqueta_impacto;puntuacion;nivel;notas/);
  assert.match(csv, /'=1\+1;5;Casi segura;5;Grave;25;Crítico;"dice; ""hola"""/);
  assert.match(csv, /Puerta;1;Rara;2;Menor;2;Bajo;/);
  const lineas = csv.trim().split(/\r\n/);
  assert.equal(lineas[1].startsWith("'=1+1"), true);
  assert.equal(lineas[2].startsWith("Puerta"), true);
});

test("un riesgo sin nombre no se acepta", function () {
  const vacio = riesgo.validarRiesgo({ nombre: "  ", probabilidad: 2, impacto: 2, notas: "" });
  assert.equal(vacio.ok, false);
  assert.ok(vacio.invalidos.includes("nombre"));
  const ok = riesgo.validarRiesgo({ nombre: "Acceso sin cerrar", probabilidad: "4", impacto: "5", notas: "Nota" });
  assert.equal(ok.ok, true);
  assert.equal(ok.riesgo.probabilidad, 4);
  assert.equal(ok.riesgo.impacto, 5);
});

test("los datos de ejemplo son ficticios y el archivo coincide con el modelo", function () {
  const archivo = leer("tablero-cctv/datos-de-ejemplo.csv");
  assert.equal(archivo, cctv.DATOS_DE_EJEMPLO);
  assert.match(archivo, /datos de ejemplo/i);
  assert.match(archivo, /instalación ficticia/i);
  const analisis = cctv.analizarCsv(archivo);
  assert.equal(analisis.errores.length, 0);
  assert.equal(analisis.filas.length, 12);
  const resumen = cctv.resumenCctv(analisis.filas, cctv.UMBRALES_INICIALES);
  assert.equal(resumen.total, 12);
  assert.equal(resumen.operativas, 8);
  assert.equal(resumen.noOperativas, 2);
  assert.equal(resumen.falla, 2);
  assert.equal(resumen.estado.etiqueta, "CRÍTICO");
  assert.equal(cctv.formatearPorcentaje(resumen.porcentaje), "66,7 %");
  const pasillo = resumen.zonas.find(function (zona) { return zona.zona === "Pasillo de oficinas"; });
  const bodega = resumen.zonas.find(function (zona) { return zona.zona === "Bodega"; });
  assert.equal(pasillo.estado.etiqueta, "ÓPTIMO");
  assert.equal(pasillo.operativas, 3);
  assert.equal(bodega.estado.etiqueta, "CRÍTICO");
  assert.equal(bodega.operativas, 0);
  assert.deepEqual(resumen.zonas.map(function (zona) { return zona.zona; }), [
    "Acceso norte",
    "Bodega",
    "Estacionamiento",
    "Pasillo de oficinas",
    "Perímetro"
  ]);
});

test("el CSV acepta punto y coma, comillas y estados equivalentes", function () {
  const texto = [
    "cámara;zona;estado",
    "\"Recepción, planta\";CAM-1;Avería",
    "CAM-2;Acceso;en línea",
    "CAM-3;Acceso;no-operativa",
    "CAM-2;Acceso;operativa"
  ].join("\n");
  const analisis = cctv.analizarCsv(texto);
  assert.equal(analisis.errores.length, 0);
  assert.equal(analisis.filas.length, 4);
  assert.equal(analisis.filas[0].zona, "CAM-1");
  assert.equal(analisis.filas[0].camara, "Recepción, planta");
  assert.equal(analisis.filas[0].estado, "falla");
  assert.equal(analisis.filas[1].estado, "operativa");
  assert.equal(analisis.filas[2].estado, "no operativa");
  assert.equal(analisis.avisos.length, 1);
  const malo = cctv.analizarCsv("zona,camara,estado\nNorte,CAM-9,pendiente\n");
  assert.equal(malo.filas.length, 0);
  assert.match(malo.errores[0], /estado no reconocido/);
});

test("sin cámaras la etiqueta es Sin datos y los umbrales se validan", function () {
  const vacio = cctv.resumenCctv([], cctv.UMBRALES_INICIALES);
  assert.equal(vacio.total, 0);
  assert.equal(vacio.porcentaje, null);
  assert.equal(vacio.estado.etiqueta, "Sin datos");
  assert.notEqual(vacio.estado.etiqueta, "ÓPTIMO");
  assert.equal(cctv.estadoOperativo(95, cctv.UMBRALES_INICIALES).etiqueta, "ÓPTIMO");
  assert.equal(cctv.estadoOperativo(94.999, cctv.UMBRALES_INICIALES).etiqueta, "ACEPTABLE");
  assert.equal(cctv.estadoOperativo(80, cctv.UMBRALES_INICIALES).etiqueta, "ACEPTABLE");
  assert.equal(cctv.estadoOperativo(79.999, cctv.UMBRALES_INICIALES).etiqueta, "CRÍTICO");
  assert.equal(cctv.validarUmbrales({ optimo: 95, aceptable: 95 }).ok, false);
  assert.equal(cctv.validarUmbrales({ optimo: 80, aceptable: 90 }).ok, false);
  assert.equal(cctv.validarUmbrales({ optimo: 101, aceptable: 80 }).ok, false);
  assert.equal(cctv.validarUmbrales({ optimo: "90", aceptable: "70" }).ok, true);
  const manual = cctv.validarCamara({ zona: "Bodega", camara: "CAM-1", estado: "Fallo" });
  assert.equal(manual.ok, true);
  assert.equal(manual.registro.estado, "falla");
});

test("el archivo enorme se rechaza antes de incorporarlo", function () {
  let texto = "zona,camara,estado\n";
  for (let i = 0; i < 5001; i += 1) texto += "Zona,CAM-" + i + ",operativa\n";
  const analisis = cctv.analizarCsv(texto);
  assert.equal(analisis.filas.length, 0);
  assert.match(analisis.errores[0], /5000/);
});

test("el informe copia los campos y la plantilla local viene aparte", function () {
  const base = {
    fecha: "2026-03-08",
    hora: "07:05:30",
    lugar: "Acceso de ejemplo",
    tipo: "Intrusión",
    descripcion: "Se encontró una puerta abierta.",
    personas: "",
    acciones: "Se cerró la puerta.",
    evidencias: "",
    recomendaciones: ""
  };
  const validacion = informe.validarInforme(base);
  assert.equal(validacion.ok, true);
  assert.equal(validacion.datos.hora, "07:05");
  assert.equal(informe.referencia(validacion.datos), "INC-20260308-0705");
  assert.match(informe.formatearFecha("2026-03-08"), /marzo de 2026/);
  assert.match(informe.formatearFecha("2026-03-08"), /8/);
  const plano = informe.textoInforme(base, { redaccionLocal: false });
  assert.match(plano, /Se encontró una puerta abierta\./);
  assert.match(plano, /Acceso de ejemplo/);
  assert.match(plano, /Se cerró la puerta\./);
  assert.doesNotMatch(plano, /REDACCIÓN FORMAL/);
  assert.match(plano, /PERSONAS\nNo indicado/);
  const conPlantilla = informe.textoInforme(base, { redaccionLocal: true });
  assert.match(conPlantilla, /REDACCIÓN FORMAL \(plantilla local, sin servicios externos\)/);
  assert.match(conPlantilla, /Se encontró una puerta abierta\./);
  assert.match(conPlantilla, /Acciones tomadas:\nSe cerró la puerta\./);
  assert.doesNotMatch(conPlantilla, /Personas indicadas/);
  assert.match(conPlantilla, /no se envió a ningún servidor ni a ningún servicio de IA/);
  const vacio = informe.redaccionLocal(informe.normalizar({}));
  assert.match(vacio, /no completa huecos/);
  assert.equal(informe.validarInforme({ fecha: "2026-02-31", hora: "10:00", lugar: "X", tipo: "Otro", descripcion: "Y" }).ok, false);
  assert.equal(informe.validarInforme(Object.assign({}, base, { tipo: "Inventado" })).ok, false);
});

test("las páginas enlazan las tres herramientas y el pie pedido", function () {
  const paginas = ["index.html", "matriz-de-riesgo/index.html", "tablero-cctv/index.html", "informe-de-incidente/index.html"];
  const pie = "Williams Caldera · Consultoría en seguridad corporativa";
  paginas.forEach(function (relativo) {
    const html = leer(relativo);
    assert.match(html, /<html lang="es">/);
    assert.match(html, /https:\/\/williamscaldera\.github\.io/);
    assert.ok(html.includes(pie));
    const urls = html.match(/https?:\/\/[^"'\s<]+/g) || [];
    urls.forEach(function (url) {
      assert.equal(url, "https://williamscaldera.github.io", url + " en " + relativo);
    });
  });
  const inicio = leer("index.html");
  assert.match(inicio, /href="matriz-de-riesgo\/"/);
  assert.match(inicio, /href="tablero-cctv\/"/);
  assert.match(inicio, /href="informe-de-incidente\/"/);
  assert.match(leer("css/styles.css"), /#F8FAFC/);
  assert.match(leer("css/styles.css"), /#0F172A/);
  assert.match(leer("css/styles.css"), /#334155/);
  assert.match(leer("css/styles.css"), /#D97706/);
  assert.match(leer("css/styles.css"), /Inter/);
  assert.equal(fs.existsSync(path.join(raiz, ".nojekyll")), true);
  assert.match(leer("informe-de-incidente/index.html"), /id="redaccion-local"/);
  assert.doesNotMatch(leer("informe-de-incidente/index.html"), /id="redaccion-local"[^>]*checked/);
});

test("el código de las herramientas no llama a la red", function () {
  const fuentes = [
    "js/dom.js",
    "js/almacen.js",
    "js/riesgo-modelo.js",
    "js/cctv-modelo.js",
    "js/informe-modelo.js",
    "matriz-de-riesgo/app.js",
    "tablero-cctv/app.js",
    "informe-de-incidente/app.js",
    "index.html",
    "matriz-de-riesgo/index.html",
    "tablero-cctv/index.html",
    "informe-de-incidente/index.html",
    "css/styles.css"
  ];
  fuentes.forEach(function (relativo) {
    const texto = leer(relativo);
    assert.doesNotMatch(texto, /\bfetch\s*\(/);
    assert.doesNotMatch(texto, /XMLHttpRequest/);
    assert.doesNotMatch(texto, /WebSocket/);
    assert.doesNotMatch(texto, /sendBeacon/);
    assert.doesNotMatch(texto, /fonts\.googleapis|googletagmanager|google-analytics|cdn\.jsdelivr/i);
    if (relativo.endsWith(".js")) {
      execFileSync(process.execPath, ["--check", path.join(raiz, relativo)], { stdio: "pipe" });
    }
  });
});

test("el repositorio no nombra clientes, sitios ni personas ajenas al autor", function () {
  function palabra(codigos) {
    return String.fromCharCode.apply(null, codigos);
  }
  const prohibido = [
    palabra([100, 105, 116, 101, 99, 115, 101, 105, 110]),
    "meli" + "a",
    "meli" + "\u00e1"
  ].map(function (texto) { return new RegExp(texto, "i"); });
  const pendientes = [raiz];
  const vistos = [];
  while (pendientes.length) {
    const actual = pendientes.pop();
    fs.readdirSync(actual, { withFileTypes: true }).forEach(function (entrada) {
      if (entrada.name === ".git" || entrada.name === "node_modules") return;
      const completo = path.join(actual, entrada.name);
      if (entrada.isDirectory()) pendientes.push(completo);
      else if (!/\.woff2$/i.test(entrada.name)) vistos.push(completo);
    });
  }
  vistos.forEach(function (archivo) {
    const texto = fs.readFileSync(archivo, "utf8");
    prohibido.forEach(function (regla) {
      assert.equal(regla.test(texto), false, path.relative(raiz, archivo));
    });
  });
});
