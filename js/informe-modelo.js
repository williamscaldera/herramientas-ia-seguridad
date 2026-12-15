(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ModeloInforme = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const TIPOS = [
    "Intrusión",
    "Robo o hurto",
    "Vandalismo",
    "Agresión",
    "Accidente",
    "Incendio o conato",
    "Falla de sistema de seguridad",
    "Hallazgo en ronda",
    "Otro"
  ];

  const CAMPOS_LARGOS = ["descripcion", "personas", "acciones", "evidencias", "recomendaciones"];

  function limpiar(valor) {
    return String(valor ?? "").replace(/\r\n/g, "\n").trim();
  }

  function fechaValida(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    const partes = iso.split("-").map(Number);
    const fecha = new Date(partes[0], partes[1] - 1, partes[2]);
    return fecha.getFullYear() === partes[0] && fecha.getMonth() === partes[1] - 1 && fecha.getDate() === partes[2];
  }

  function normalizarHora(valor) {
    const texto = limpiar(valor);
    const coincidencia = texto.match(/^(\d{2}):(\d{2})(?::\d{2})?$/);
    if (!coincidencia) return "";
    const horas = Number(coincidencia[1]);
    const minutos = Number(coincidencia[2]);
    if (horas > 23 || minutos > 59) return "";
    return coincidencia[1] + ":" + coincidencia[2];
  }

  function normalizar(entrada) {
    return {
      fecha: limpiar(entrada.fecha),
      hora: normalizarHora(entrada.hora),
      lugar: limpiar(entrada.lugar),
      tipo: limpiar(entrada.tipo),
      descripcion: limpiar(entrada.descripcion),
      personas: limpiar(entrada.personas),
      acciones: limpiar(entrada.acciones),
      evidencias: limpiar(entrada.evidencias),
      recomendaciones: limpiar(entrada.recomendaciones),
      redaccionLocal: Boolean(entrada.redaccionLocal)
    };
  }

  function validarInforme(entrada) {
    const datos = normalizar(entrada);
    const errores = [];
    const invalidos = [];
    if (!fechaValida(datos.fecha)) {
      errores.push("Indique una fecha válida.");
      invalidos.push("fecha");
    }
    if (!datos.hora) {
      errores.push("Indique la hora.");
      invalidos.push("hora");
    }
    if (!datos.lugar) {
      errores.push("Indique el lugar.");
      invalidos.push("lugar");
    } else if (datos.lugar.length > 200) {
      errores.push("El lugar admite hasta 200 caracteres.");
      invalidos.push("lugar");
    }
    if (TIPOS.indexOf(datos.tipo) === -1) {
      errores.push("Seleccione el tipo de incidente.");
      invalidos.push("tipo");
    }
    if (!datos.descripcion) {
      errores.push("Indique la descripción.");
      invalidos.push("descripcion");
    }
    CAMPOS_LARGOS.forEach(function (campo) {
      if (datos[campo].length > 8000) {
        errores.push("Cada texto admite hasta 8000 caracteres.");
        invalidos.push(campo);
      }
    });
    return { ok: errores.length === 0, errores: errores, invalidos: invalidos, datos: datos };
  }

  function formatearFecha(iso) {
    if (!fechaValida(iso)) return "No indicada";
    const partes = iso.split("-").map(Number);
    return new Intl.DateTimeFormat("es-ES", { dateStyle: "long" }).format(new Date(partes[0], partes[1] - 1, partes[2]));
  }

  function referencia(datos) {
    if (!fechaValida(datos.fecha) || !datos.hora) return "INC-SIN-FECHA";
    return "INC-" + datos.fecha.replace(/-/g, "") + "-" + datos.hora.replace(":", "");
  }

  function redaccionLocal(datos) {
    const hayDatos = datos.tipo || fechaValida(datos.fecha) || datos.hora || datos.lugar || datos.descripcion || datos.personas || datos.acciones || datos.evidencias || datos.recomendaciones;
    if (!hayDatos) {
      return "La plantilla no completa huecos. Escriba en el formulario y vuelva a generar la vista.";
    }
    const partes = [];
    const tiempo = [];
    if (fechaValida(datos.fecha)) tiempo.push("el " + formatearFecha(datos.fecha));
    if (datos.hora) tiempo.push("a las " + datos.hora);
    let apertura = "Quedó registrado un incidente";
    if (datos.tipo) apertura += " de tipo " + datos.tipo;
    if (tiempo.length) apertura += " " + tiempo.join(" ");
    if (datos.lugar) apertura += " en " + datos.lugar;
    apertura += ".";
    partes.push(apertura);
    if (datos.descripcion) partes.push(datos.descripcion);
    if (datos.personas) partes.push("Personas indicadas en el registro:\n" + datos.personas);
    if (datos.acciones) partes.push("Acciones tomadas:\n" + datos.acciones);
    if (datos.evidencias) partes.push("Evidencias:\n" + datos.evidencias);
    if (datos.recomendaciones) partes.push("Recomendaciones:\n" + datos.recomendaciones);
    return partes.join("\n\n");
  }

  function textoInforme(entrada, opciones) {
    const datos = normalizar(entrada);
    const conRedaccion = Boolean(opciones && opciones.redaccionLocal);
    function bloque(titulo, texto) {
      return titulo + "\n" + (texto || "No indicado");
    }
    const lineas = [
      "INFORME DE INCIDENTE",
      "Referencia local: " + referencia(datos),
      "",
      "Fecha: " + formatearFecha(datos.fecha),
      "Hora: " + (datos.hora || "No indicada"),
      "Lugar: " + (datos.lugar || "No indicado"),
      "Tipo: " + (datos.tipo || "No indicado"),
      "",
      bloque("DESCRIPCIÓN", datos.descripcion),
      "",
      bloque("PERSONAS", datos.personas),
      "",
      bloque("ACCIONES TOMADAS", datos.acciones),
      "",
      bloque("EVIDENCIAS", datos.evidencias),
      "",
      bloque("RECOMENDACIONES", datos.recomendaciones)
    ];
    if (conRedaccion) {
      lineas.push("");
      lineas.push("REDACCIÓN FORMAL (plantilla local, sin servicios externos)");
      lineas.push(redaccionLocal(datos));
    }
    lineas.push("");
    lineas.push("—");
    lineas.push("Plantilla de Williams Caldera · Consultoría en seguridad corporativa");
    lineas.push("Generado en el navegador. Este texto no se envió a ningún servidor ni a ningún servicio de IA.");
    return lineas.join("\n");
  }

  return {
    TIPOS: TIPOS,
    normalizar: normalizar,
    validarInforme: validarInforme,
    formatearFecha: formatearFecha,
    referencia: referencia,
    redaccionLocal: redaccionLocal,
    textoInforme: textoInforme
  };
});
