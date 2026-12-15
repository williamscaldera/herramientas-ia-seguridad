(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ModeloCctv = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const ESTADOS = {
    operativa: "Operativa",
    "no operativa": "No operativa",
    falla: "Falla"
  };

  const UMBRALES_INICIALES = { optimo: 95, aceptable: 80 };
  const MAX_FILAS = 5000;

  const DATOS_DE_EJEMPLO = [
    "# datos de ejemplo. Instalación ficticia. No corresponde a ningún sitio real.",
    "zona,camara,estado",
    "Acceso norte,CAM-EJ-01,operativa",
    "Acceso norte,CAM-EJ-02,operativa",
    "Acceso norte,CAM-EJ-03,no operativa",
    "Estacionamiento,CAM-EJ-04,operativa",
    "Estacionamiento,CAM-EJ-05,falla",
    "Pasillo de oficinas,CAM-EJ-06,operativa",
    "Pasillo de oficinas,CAM-EJ-07,operativa",
    "Pasillo de oficinas,CAM-EJ-08,operativa",
    "Bodega,CAM-EJ-09,falla",
    "Perímetro,CAM-EJ-10,operativa",
    "Perímetro,CAM-EJ-11,no operativa",
    "Perímetro,CAM-EJ-12,operativa",
    ""
  ].join("\n");

  function quitarAcentos(texto) {
    return String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function compactar(texto) {
    return quitarAcentos(texto).toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  }

  function normalizarEstado(valor) {
    const texto = compactar(valor);
    const operativa = ["operativa", "operativo", "ok", "en linea", "online", "activa", "activo"];
    const noOperativa = ["no operativa", "no operativo", "inoperativa", "inoperativo", "fuera de servicio", "offline", "inactiva", "inactivo"];
    const falla = ["falla", "fallo", "averia", "con falla", "defectuosa", "defectuoso"];
    if (operativa.indexOf(texto) !== -1) return "operativa";
    if (noOperativa.indexOf(texto) !== -1) return "no operativa";
    if (falla.indexOf(texto) !== -1) return "falla";
    return null;
  }

  function detectarDelimitador(linea) {
    let comas = 0;
    let puntos = 0;
    let tabs = 0;
    let entreComillas = false;
    for (let i = 0; i < linea.length; i += 1) {
      const caracter = linea[i];
      if (caracter === '"') {
        if (entreComillas && linea[i + 1] === '"') {
          i += 1;
          continue;
        }
        entreComillas = !entreComillas;
        continue;
      }
      if (entreComillas) continue;
      if (caracter === ",") comas += 1;
      else if (caracter === ";") puntos += 1;
      else if (caracter === "\t") tabs += 1;
    }
    if (puntos > comas && puntos >= tabs) return ";";
    if (tabs > comas && tabs > puntos) return "\t";
    return ",";
  }

  function partirCsv(texto, delimitador) {
    const filas = [];
    let fila = [];
    let celda = "";
    let entreComillas = false;
    for (let i = 0; i < texto.length; i += 1) {
      const caracter = texto[i];
      if (entreComillas) {
        if (caracter === '"') {
          if (texto[i + 1] === '"') {
            celda += '"';
            i += 1;
          } else entreComillas = false;
        } else celda += caracter;
      } else if (caracter === '"') entreComillas = true;
      else if (caracter === delimitador) {
        fila.push(celda);
        celda = "";
      } else if (caracter === "\n") {
        fila.push(celda);
        filas.push(fila);
        fila = [];
        celda = "";
      } else celda += caracter;
    }
    if (celda.length || fila.length) {
      fila.push(celda);
      filas.push(fila);
    }
    return filas;
  }

  function indiceColumna(claves, nombres) {
    for (let i = 0; i < nombres.length; i += 1) {
      const posicion = claves.indexOf(nombres[i]);
      if (posicion !== -1) return posicion;
    }
    return -1;
  }

  function analizarCsv(texto) {
    const bruto = String(texto ?? "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const sinComentarios = bruto.split("\n").filter(function (linea) {
      return !/^\s*#/.test(linea);
    }).join("\n");
    if (!sinComentarios.trim()) {
      return { filas: [], errores: ["El CSV está vacío."], avisos: [] };
    }

    const primera = sinComentarios.split("\n").find(function (linea) { return linea.trim() !== ""; }) || "";
    const delimitador = detectarDelimitador(primera);
    const crudas = partirCsv(sinComentarios, delimitador).filter(function (fila) {
      return fila.some(function (celda) { return String(celda).trim() !== ""; });
    });
    if (!crudas.length) return { filas: [], errores: ["No hay filas de datos."], avisos: [] };

    const claves = crudas[0].map(function (celda) { return compactar(celda); });
    const mapa = {
      zona: indiceColumna(claves, ["zona", "area", "sector"]),
      camara: indiceColumna(claves, ["camara", "camera"]),
      estado: indiceColumna(claves, ["estado", "status", "condicion"])
    };
    const hayCabecera = mapa.zona !== -1 && mapa.camara !== -1 && mapa.estado !== -1;
    let datos = crudas;
    if (hayCabecera) datos = crudas.slice(1);
    else if (crudas[0].length >= 3) {
      mapa.zona = 0;
      mapa.camara = 1;
      mapa.estado = 2;
    } else {
      return { filas: [], errores: ["Faltan columnas. Se necesitan zona, cámara y estado."], avisos: [] };
    }

    if (datos.length > MAX_FILAS) {
      return {
        filas: [],
        errores: ["El CSV supera " + MAX_FILAS + " filas de datos. Divídalo antes de cargarlo."],
        avisos: []
      };
    }

    const filas = [];
    const errores = [];
    datos.forEach(function (columnas) {
      const zona = String(columnas[mapa.zona] ?? "").trim();
      const camara = String(columnas[mapa.camara] ?? "").trim();
      const estadoBruto = String(columnas[mapa.estado] ?? "").trim();
      if (!zona && !camara && !estadoBruto) return;
      if (!zona || !camara) {
        errores.push("Hay una fila incompleta: zona y cámara son obligatorias.");
        return;
      }
      if (zona.length > 200 || camara.length > 200) {
        errores.push("«" + camara.slice(0, 80) + "» supera el máximo de 200 caracteres en zona o cámara.");
        return;
      }
      const estado = normalizarEstado(estadoBruto);
      if (!estado) {
        errores.push("«" + camara.slice(0, 80) + "»: estado no reconocido («" + estadoBruto.slice(0, 40) + "»). Use operativa, no operativa o falla.");
        return;
      }
      filas.push({ zona: zona, camara: camara, estado: estado });
    });

    const avisos = [];
    const vistos = new Map();
    filas.forEach(function (fila) {
      const clave = compactar(fila.zona) + "\u0000" + compactar(fila.camara);
      vistos.set(clave, (vistos.get(clave) || 0) + 1);
    });
    let grupos = 0;
    vistos.forEach(function (cantidad) { if (cantidad > 1) grupos += 1; });
    if (grupos) {
      avisos.push("Hay " + grupos + (grupos === 1 ? " grupo de nombres repetidos" : " grupos de nombres repetidos") + " dentro de una misma zona. Se conservan todas las filas.");
    }
    if (!filas.length && !errores.length) errores.push("No hay filas de datos.");
    return { filas: filas, errores: errores, avisos: avisos };
  }

  function validarCamara(entrada) {
    const zona = String(entrada.zona ?? "").trim();
    const camara = String(entrada.camara ?? "").trim();
    const estado = normalizarEstado(entrada.estado);
    const errores = [];
    if (!zona) errores.push("Indique la zona.");
    if (!camara) errores.push("Indique la cámara.");
    if (zona.length > 200 || camara.length > 200) errores.push("Zona y cámara admiten hasta 200 caracteres.");
    if (!estado) errores.push("Seleccione un estado: operativa, no operativa o falla.");
    return {
      ok: errores.length === 0,
      errores: errores,
      registro: errores.length ? null : { zona: zona, camara: camara, estado: estado }
    };
  }

  function validarUmbrales(entrada) {
    const optimo = Number(entrada.optimo);
    const aceptable = Number(entrada.aceptable);
    const errores = [];
    if (!Number.isFinite(optimo) || !Number.isFinite(aceptable)) errores.push("Los umbrales deben ser números.");
    else {
      if (optimo < 0 || optimo > 100 || aceptable < 0 || aceptable > 100) {
        errores.push("Los umbrales deben estar entre 0 y 100.");
      }
      if (optimo <= aceptable) errores.push("El umbral de ÓPTIMO debe ser mayor que el de ACEPTABLE.");
    }
    return {
      ok: errores.length === 0,
      errores: errores,
      umbrales: errores.length ? null : { optimo: optimo, aceptable: aceptable }
    };
  }

  function estadoOperativo(porcentaje, umbrales) {
    if (porcentaje == null) return { clave: "vacio", etiqueta: "Sin datos" };
    if (porcentaje >= umbrales.optimo) return { clave: "optimo", etiqueta: "ÓPTIMO" };
    if (porcentaje >= umbrales.aceptable) return { clave: "aceptable", etiqueta: "ACEPTABLE" };
    return { clave: "critico", etiqueta: "CRÍTICO" };
  }

  function porcentaje(operativas, total) {
    if (!total) return null;
    return (operativas / total) * 100;
  }

  function resumirGrupo(nombre, camaras, umbrales) {
    const total = camaras.length;
    const operativas = camaras.filter(function (cam) { return cam.estado === "operativa"; }).length;
    const noOperativas = camaras.filter(function (cam) { return cam.estado === "no operativa"; }).length;
    const falla = camaras.filter(function (cam) { return cam.estado === "falla"; }).length;
    const pct = porcentaje(operativas, total);
    return {
      zona: nombre,
      total: total,
      operativas: operativas,
      noOperativas: noOperativas,
      falla: falla,
      porcentaje: pct,
      estado: estadoOperativo(pct, umbrales)
    };
  }

  function resumenCctv(camaras, umbrales) {
    const grupos = new Map();
    camaras.forEach(function (cam) {
      if (!grupos.has(cam.zona)) grupos.set(cam.zona, []);
      grupos.get(cam.zona).push(cam);
    });
    const zonas = Array.from(grupos.entries()).map(function (par) {
      return resumirGrupo(par[0], par[1], umbrales);
    }).sort(function (a, b) {
      return a.zona.localeCompare(b.zona, "es", { sensitivity: "base" });
    });
    const global = resumirGrupo("", camaras, umbrales);
    return {
      total: global.total,
      operativas: global.operativas,
      noOperativas: global.noOperativas,
      falla: global.falla,
      porcentaje: global.porcentaje,
      estado: global.estado,
      zonas: zonas
    };
  }

  function formatearPorcentaje(valor) {
    if (valor == null || !Number.isFinite(valor)) return "—";
    const redondo = Math.round(valor * 10) / 10;
    return new Intl.NumberFormat("es-ES", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1
    }).format(redondo) + " %";
  }

  return {
    ESTADOS: ESTADOS,
    UMBRALES_INICIALES: UMBRALES_INICIALES,
    DATOS_DE_EJEMPLO: DATOS_DE_EJEMPLO,
    normalizarEstado: normalizarEstado,
    analizarCsv: analizarCsv,
    validarCamara: validarCamara,
    validarUmbrales: validarUmbrales,
    estadoOperativo: estadoOperativo,
    resumenCctv: resumenCctv,
    formatearPorcentaje: formatearPorcentaje
  };
});
