(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ModeloRiesgo = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const PROBABILIDAD = [
    { valor: 1, etiqueta: "Rara" },
    { valor: 2, etiqueta: "Improbable" },
    { valor: 3, etiqueta: "Posible" },
    { valor: 4, etiqueta: "Probable" },
    { valor: 5, etiqueta: "Casi segura" }
  ];

  const IMPACTO = [
    { valor: 1, etiqueta: "Insignificante" },
    { valor: 2, etiqueta: "Menor" },
    { valor: 3, etiqueta: "Moderado" },
    { valor: 4, etiqueta: "Mayor" },
    { valor: 5, etiqueta: "Grave" }
  ];

  // Escala propia de la calculadora. Con enteros del 1 al 5 no existen
  // las puntuaciones 17, 18 ni 19; crítico queda en 20 y 25.
  const BANDAS = [
    { desde: 1, hasta: 4, clave: "bajo", etiqueta: "Bajo", orden: 1 },
    { desde: 5, hasta: 9, clave: "medio", etiqueta: "Medio", orden: 2 },
    { desde: 10, hasta: 16, clave: "alto", etiqueta: "Alto", orden: 3 },
    { desde: 17, hasta: 25, clave: "critico", etiqueta: "Crítico", orden: 4 }
  ];

  function enteroEnRango(valor) {
    const numero = Number(valor);
    if (!Number.isInteger(numero) || numero < 1 || numero > 5) return null;
    return numero;
  }

  function nivelDe(probabilidad, impacto) {
    const p = enteroEnRango(probabilidad);
    const i = enteroEnRango(impacto);
    if (p == null || i == null) return null;
    const puntuacion = p * i;
    const banda = BANDAS.find(function (item) {
      return puntuacion >= item.desde && puntuacion <= item.hasta;
    });
    if (!banda) return null;
    return {
      probabilidad: p,
      impacto: i,
      puntuacion: puntuacion,
      clave: banda.clave,
      etiqueta: banda.etiqueta,
      orden: banda.orden
    };
  }

  function validarRiesgo(entrada) {
    const errores = [];
    const invalidos = [];
    const nombre = String(entrada.nombre ?? "").trim();
    if (!nombre) {
      errores.push("Indique el nombre del riesgo.");
      invalidos.push("nombre");
    } else if (nombre.length > 160) {
      errores.push("El nombre admite hasta 160 caracteres.");
      invalidos.push("nombre");
    }

    const nivel = nivelDe(entrada.probabilidad, entrada.impacto);
    if (!nivel) {
      errores.push("Probabilidad e impacto deben ser enteros del 1 al 5.");
      invalidos.push("probabilidad");
      invalidos.push("impacto");
    }

    const notas = String(entrada.notas ?? "").trim();
    if (notas.length > 2000) {
      errores.push("Las notas admiten hasta 2000 caracteres.");
      invalidos.push("notas");
    }

    return {
      ok: errores.length === 0,
      errores: errores,
      invalidos: invalidos,
      riesgo: errores.length ? null : {
        nombre: nombre,
        probabilidad: nivel.probabilidad,
        impacto: nivel.impacto,
        notas: notas
      }
    };
  }

  function etiquetaDe(lista, valor) {
    const item = lista.find(function (entrada) { return entrada.valor === valor; });
    return item ? item.etiqueta : String(valor);
  }

  function compararTexto(a, b) {
    return String(a).localeCompare(String(b), "es", { sensitivity: "base" });
  }

  function ordenarRiesgos(riesgos, modo) {
    const lista = riesgos.slice();
    lista.sort(function (a, b) {
      const na = nivelDe(a.probabilidad, a.impacto);
      const nb = nivelDe(b.probabilidad, b.impacto);
      if (modo === "nombre") return compararTexto(a.nombre, b.nombre) || (a.id - b.id);
      if (modo === "recientes") return (b.creado || 0) - (a.creado || 0) || (b.id - a.id);
      if (modo === "puntuacion") {
        return ((nb && nb.puntuacion) || 0) - ((na && na.puntuacion) || 0) || compararTexto(a.nombre, b.nombre);
      }
      const ordenA = na ? na.orden : 0;
      const ordenB = nb ? nb.orden : 0;
      if (ordenB !== ordenA) return ordenB - ordenA;
      const puntA = na ? na.puntuacion : 0;
      const puntB = nb ? nb.puntuacion : 0;
      if (puntB !== puntA) return puntB - puntA;
      return compararTexto(a.nombre, b.nombre) || (a.id - b.id);
    });
    return lista;
  }

  function csvCelda(valor) {
    let texto = String(valor ?? "");
    if (/^[=+\-@\t\r]/.test(texto)) texto = "'" + texto;
    if (/[";\r\n]/.test(texto)) texto = '"' + texto.replace(/"/g, '""') + '"';
    return texto;
  }

  function riesgosACsv(riesgos) {
    const encabezado = [
      "nombre",
      "probabilidad",
      "etiqueta_probabilidad",
      "impacto",
      "etiqueta_impacto",
      "puntuacion",
      "nivel",
      "notas"
    ];
    const lineas = [encabezado.join(";")];
    ordenarRiesgos(riesgos, "prioridad").forEach(function (riesgo) {
      const nivel = nivelDe(riesgo.probabilidad, riesgo.impacto);
      if (!nivel) return;
      lineas.push([
        riesgo.nombre,
        nivel.probabilidad,
        etiquetaDe(PROBABILIDAD, nivel.probabilidad),
        nivel.impacto,
        etiquetaDe(IMPACTO, nivel.impacto),
        nivel.puntuacion,
        nivel.etiqueta,
        riesgo.notas || ""
      ].map(csvCelda).join(";"));
    });
    return "\uFEFF" + lineas.join("\r\n") + "\r\n";
  }

  function resumirNiveles(riesgos) {
    const resumen = { bajo: 0, medio: 0, alto: 0, critico: 0, total: 0 };
    riesgos.forEach(function (riesgo) {
      const nivel = nivelDe(riesgo.probabilidad, riesgo.impacto);
      if (!nivel) return;
      resumen[nivel.clave] += 1;
      resumen.total += 1;
    });
    return resumen;
  }

  return {
    PROBABILIDAD: PROBABILIDAD,
    IMPACTO: IMPACTO,
    BANDAS: BANDAS,
    nivelDe: nivelDe,
    validarRiesgo: validarRiesgo,
    etiquetaProbabilidad: function (valor) { return etiquetaDe(PROBABILIDAD, valor); },
    etiquetaImpacto: function (valor) { return etiquetaDe(IMPACTO, valor); },
    ordenarRiesgos: ordenarRiesgos,
    riesgosACsv: riesgosACsv,
    resumirNiveles: resumirNiveles
  };
});
