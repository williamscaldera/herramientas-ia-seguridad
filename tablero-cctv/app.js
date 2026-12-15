(function () {
  const M = window.ModeloCctv;
  const D = window.Dom;
  const A = window.AlmacenLocal;
  const CLAVE = "wc.cctv.v1";

  const form = document.getElementById("form-camara");
  const zona = document.getElementById("zona");
  const camara = document.getElementById("camara");
  const estado = document.getElementById("estado");
  const erroresForm = document.getElementById("errores-form");
  const pegado = document.getElementById("pegado");
  const archivo = document.getElementById("archivo");
  const resultado = document.getElementById("import-resultado");
  const umbralOptimo = document.getElementById("umbral-optimo");
  const umbralAceptable = document.getElementById("umbral-aceptable");
  const erroresUmbral = document.getElementById("errores-umbral");
  const banner = document.getElementById("banner");
  const panel = document.getElementById("panel");
  const grafico = document.getElementById("grafico");
  const zonasTabla = document.getElementById("zonas-tabla");
  const detalle = document.getElementById("detalle");
  const filtroZona = document.getElementById("filtro-zona");
  const filtroEstado = document.getElementById("filtro-estado");
  const vivo = document.getElementById("vivo");
  const avisoGuardado = document.getElementById("aviso-guardado");
  const confirmarVaciar = document.getElementById("confirmar-vaciar");

  let camaras = [];
  let umbrales = { optimo: M.UMBRALES_INICIALES.optimo, aceptable: M.UMBRALES_INICIALES.aceptable };
  let incluyeEjemplo = false;
  let confirmarId = null;
  let firmaZonas = null;

  function anunciar(mensaje) {
    vivo.textContent = mensaje;
  }

  function fraseCamaras(cantidad) {
    return cantidad === 1 ? "Se incorporó 1 cámara." : "Se incorporaron " + cantidad + " cámaras.";
  }

  function nuevoId() {
    return camaras.reduce(function (max, cam) {
      return Math.max(max, Number(cam.id) || 0);
    }, 0) + 1;
  }

  function cargar() {
    const data = A.leer(CLAVE);
    if (!data) return;
    if (Array.isArray(data.camaras)) {
      camaras = data.camaras.map(function (cam) {
        const estadoNormal = M.normalizarEstado(cam && cam.estado);
        if (!cam || !estadoNormal) return null;
        const zonaTexto = String(cam.zona || "").trim();
        const camaraTexto = String(cam.camara || "").trim();
        if (!zonaTexto || !camaraTexto) return null;
        return { id: Number(cam.id) || 0, zona: zonaTexto, camara: camaraTexto, estado: estadoNormal };
      }).filter(Boolean);
    }
    const validacion = M.validarUmbrales(data.umbrales || {});
    if (validacion.ok) umbrales = validacion.umbrales;
    incluyeEjemplo = Boolean(data.incluyeEjemplo);
  }

  function persistir() {
    const ok = A.guardar(CLAVE, { camaras: camaras, umbrales: umbrales, incluyeEjemplo: incluyeEjemplo });
    avisoGuardado.textContent = ok
      ? "Tablero guardado en este navegador."
      : "No se pudo guardar en este navegador. El tablero sigue en esta pestaña.";
  }

  function modoImportacion() {
    const elegido = document.querySelector('input[name="modo"]:checked');
    return elegido ? elegido.value : "reemplazar";
  }

  function mostrarResultado(analisis, incorporadas) {
    D.vaciar(resultado);
    const mensajes = [];
    if (analisis) {
      mensajes.push("Filas válidas: " + analisis.filas.length + ". Descartadas: " + analisis.errores.length + ".");
      analisis.avisos.forEach(function (aviso) { mensajes.push(aviso); });
      analisis.errores.slice(0, 8).forEach(function (error) { mensajes.push(error); });
      if (analisis.errores.length > 8) mensajes.push("Hay " + (analisis.errores.length - 8) + " avisos más.");
    }
    if (incorporadas != null) mensajes.unshift(fraseCamaras(incorporadas));
    resultado.append(D.h("div", { class: analisis && analisis.errores.length ? "banner banner-error" : "banner" }, [
      D.h("ul", {}, mensajes.map(function (mensaje) { return D.h("li", { text: mensaje }); }))
    ]));
  }

  function incorporar(analisis, esEjemplo) {
    if (!analisis.filas.length) {
      mostrarResultado(analisis, 0);
      anunciar(analisis.errores[0] || "No se incorporaron filas.");
      return;
    }
    const modo = esEjemplo ? "reemplazar" : modoImportacion();
    if (modo === "reemplazar") {
      camaras = [];
      incluyeEjemplo = false;
      confirmarId = null;
    }
    analisis.filas.forEach(function (fila) {
      camaras.push({ id: nuevoId(), zona: fila.zona, camara: fila.camara, estado: fila.estado });
    });
    if (esEjemplo) incluyeEjemplo = true;
    persistir();
    pintar();
    mostrarResultado(analisis, analisis.filas.length);
    anunciar(fraseCamaras(analisis.filas.length));
  }

  function leerArchivo(file) {
    const lector = new FileReader();
    lector.onload = function () {
      incorporar(M.analizarCsv(String(lector.result || "")), false);
      archivo.value = "";
      document.getElementById("archivo-nombre").textContent = "Ningún archivo seleccionado";
    };
    lector.onerror = function () {
      anunciar("No se pudo leer el archivo.");
    };
    lector.readAsText(file, "UTF-8");
  }

  function pintarBanner() {
    D.vaciar(banner);
    if (!incluyeEjemplo) return;
    banner.append(D.h("p", {
      class: "banner banner-ejemplo",
      text: "La lista incluye datos de ejemplo de una instalación ficticia. No son un inventario real."
    }));
  }

  function pill(estado) {
    return D.h("span", { class: "pill estado-" + estado.clave, text: estado.etiqueta });
  }

  function fraccion(operativas, total) {
    return operativas + " de " + total;
  }

  function pintarPanel(resumen) {
    D.vaciar(panel);
    panel.append(D.h("div", { class: "stats" }, [
      ["Cámaras", resumen.total],
      ["Operativas", resumen.operativas],
      ["No operativas", resumen.noOperativas],
      ["En falla", resumen.falla]
    ].map(function (par) {
      return D.h("article", { class: "stat" }, [
        D.h("p", { class: "stat-value", text: String(par[1]) }),
        D.h("p", { class: "stat-label", text: par[0] })
      ]);
    })));

    const figura = resumen.total
      ? fraccion(resumen.operativas, resumen.total) + " cámaras operativas · " + M.formatearPorcentaje(resumen.porcentaje)
      : "Sin cámaras cargadas";
    panel.append(D.h("article", { class: "status-panel estado-" + resumen.estado.clave }, [
      D.h("p", { class: "kicker", text: "Operatividad global" }),
      D.h("p", { class: "status-label", text: resumen.estado.etiqueta }),
      D.h("p", { class: "status-figure", text: figura }),
      D.h("p", {
        class: "hint",
        text: "Operatividad = cámaras operativas ÷ total. La fracción es el dato exacto; el porcentaje se muestra redondeado a un decimal. La etiqueta compara el porcentaje exacto con los umbrales de este tablero."
      })
    ]));
  }

  function pintarGrafico(resumen) {
    D.vaciar(grafico);
    if (!resumen.zonas.length) {
      grafico.append(D.h("p", { class: "vacio", text: "El gráfico aparece cuando hay cámaras cargadas." }));
      return;
    }
    const figura = D.h("div", { class: "chart" });
    resumen.zonas.forEach(function (zonaItem) {
      const ancho = zonaItem.porcentaje == null ? 0 : Math.max(0, Math.min(100, zonaItem.porcentaje));
      const pista = D.h("div", {
        class: "bar-track",
        role: "img",
        "aria-label": zonaItem.zona + ": " + M.formatearPorcentaje(zonaItem.porcentaje) + ", " + fraccion(zonaItem.operativas, zonaItem.total) + " operativas, " + zonaItem.estado.etiqueta
      }, [D.h("div", { class: "bar-fill", "aria-hidden": "true" })]);
      pista.firstChild.style.width = ancho + "%";
      figura.append(D.h("div", { class: "bar-row" }, [
        D.h("div", { class: "bar-label", text: zonaItem.zona }),
        pista,
        D.h("div", { class: "bar-value" }, [
          M.formatearPorcentaje(zonaItem.porcentaje) + " · " + zonaItem.operativas + "/" + zonaItem.total + " ",
          pill(zonaItem.estado)
        ])
      ]));
    });
    grafico.append(figura);
  }

  function tablaZonas(resumen) {
    D.vaciar(zonasTabla);
    if (!resumen.zonas.length) return;
    const tabla = D.h("table");
    tabla.append(D.h("caption", { class: "sr-only", text: "Operatividad por zona, con totales y etiqueta." }));
    tabla.append(D.h("thead", {}, [D.h("tr", {}, [
      "Zona", "Total", "Operativas", "No operativas", "En falla", "Operatividad", "Etiqueta"
    ].map(function (texto) { return D.h("th", { scope: "col", text: texto }); }))]));
    const cuerpo = D.h("tbody");
    resumen.zonas.forEach(function (zonaItem) {
      cuerpo.append(D.h("tr", {}, [
        D.h("th", { scope: "row", text: zonaItem.zona }),
        D.h("td", { text: String(zonaItem.total) }),
        D.h("td", { text: String(zonaItem.operativas) }),
        D.h("td", { text: String(zonaItem.noOperativas) }),
        D.h("td", { text: String(zonaItem.falla) }),
        D.h("td", { text: M.formatearPorcentaje(zonaItem.porcentaje) + " (" + fraccion(zonaItem.operativas, zonaItem.total) + ")" }),
        D.h("td", {}, [pill(zonaItem.estado)])
      ]));
    });
    tabla.append(cuerpo);
    zonasTabla.append(D.h("div", { class: "table-wrap" }, [tabla]));
  }

  function sincronizarFiltroZonas(resumen) {
    const firma = resumen.zonas.map(function (zonaItem) { return zonaItem.zona; }).join("\n");
    if (firma === firmaZonas) return;
    firmaZonas = firma;
    const actual = filtroZona.value;
    D.vaciar(filtroZona);
    filtroZona.append(D.h("option", { value: "", text: "Todas las zonas" }));
    resumen.zonas.forEach(function (zonaItem) {
      filtroZona.append(D.h("option", { value: zonaItem.zona, text: zonaItem.zona }));
    });
    const sigue = Array.from(filtroZona.options).some(function (opcion) { return opcion.value === actual; });
    filtroZona.value = sigue ? actual : "";
  }

  function pintarDetalle() {
    D.vaciar(detalle);
    let filas = camaras.slice().sort(function (a, b) {
      const zonaCmp = a.zona.localeCompare(b.zona, "es", { sensitivity: "base" });
      if (zonaCmp) return zonaCmp;
      return a.camara.localeCompare(b.camara, "es", { sensitivity: "base" });
    });
    if (filtroZona.value) filas = filas.filter(function (cam) { return cam.zona === filtroZona.value; });
    if (filtroEstado.value) filas = filas.filter(function (cam) { return cam.estado === filtroEstado.value; });

    if (!camaras.length) {
      detalle.append(D.h("p", { class: "vacio", text: "No hay cámaras en este navegador. Pegue un CSV, suba un archivo, cargue los datos de ejemplo o agregue una fila." }));
      return;
    }
    if (!filas.length) {
      detalle.append(D.h("p", { class: "vacio", text: "Ninguna cámara coincide con el filtro." }));
      return;
    }

    const tabla = D.h("table");
    tabla.append(D.h("caption", { class: "sr-only", text: "Cámaras del tablero. Zona, nombre y estado se pueden corregir en la fila." }));
    tabla.append(D.h("thead", {}, [D.h("tr", {}, ["Zona", "Cámara", "Estado", "Acciones"].map(function (texto) {
      return D.h("th", { scope: "col", text: texto });
    }))]));
    const cuerpo = D.h("tbody");
    filas.forEach(function (cam) {
      const inputZona = D.h("input", { id: "zona-" + cam.id, value: cam.zona, maxlength: "200", "aria-label": "Zona de " + cam.camara });
      const inputCamara = D.h("input", { id: "cam-" + cam.id, value: cam.camara, maxlength: "200", "aria-label": "Nombre de la cámara " + cam.camara });
      const select = D.h("select", { id: "estado-" + cam.id, "aria-label": "Estado de " + cam.camara });
      Object.keys(M.ESTADOS).forEach(function (clave) {
        const opcion = D.h("option", { value: clave, text: M.ESTADOS[clave] });
        select.append(opcion);
      });
      select.value = cam.estado;
      inputZona.addEventListener("change", function () {
        const valor = inputZona.value.trim();
        if (!valor) {
          inputZona.value = cam.zona;
          anunciar("La zona no puede quedar vacía.");
          return;
        }
        cam.zona = valor;
        persistir();
        pintar("zona-" + cam.id);
      });
      inputCamara.addEventListener("change", function () {
        const valor = inputCamara.value.trim();
        if (!valor) {
          inputCamara.value = cam.camara;
          anunciar("La cámara no puede quedar vacía.");
          return;
        }
        cam.camara = valor;
        persistir();
        pintar("cam-" + cam.id);
      });
      select.addEventListener("change", function () {
        const normal = M.normalizarEstado(select.value);
        if (!normal) return;
        cam.estado = normal;
        persistir();
        pintar("estado-" + cam.id);
        anunciar(cam.camara + " quedó en estado " + M.ESTADOS[normal] + ".");
      });

      const acciones = D.h("div", { class: "acciones-fila" });
      if (confirmarId === cam.id) {
        const si = D.h("button", { type: "button", class: "btn btn-danger", text: "Sí, quitar" });
        const no = D.h("button", { type: "button", class: "btn btn-steel", text: "Cancelar" });
        si.addEventListener("click", function () {
          camaras = camaras.filter(function (item) { return item.id !== cam.id; });
          confirmarId = null;
          persistir();
          pintar();
          anunciar("Se quitó «" + cam.camara + "».");
        });
        no.addEventListener("click", function () {
          confirmarId = null;
          pintar();
        });
        acciones.append(si, no);
      } else {
        const quitar = D.h("button", { type: "button", class: "btn btn-danger", text: "Quitar" });
        quitar.addEventListener("click", function () {
          confirmarId = cam.id;
          pintar();
        });
        acciones.append(quitar);
      }
      cuerpo.append(D.h("tr", {}, [
        D.h("td", {}, [inputZona]),
        D.h("td", {}, [inputCamara]),
        D.h("td", {}, [select]),
        D.h("td", {}, [acciones])
      ]));
    });
    tabla.append(cuerpo);
    detalle.append(D.h("div", { class: "table-wrap" }, [tabla]));
  }

  function pintar(focoId) {
    const resumen = M.resumenCctv(camaras, umbrales);
    pintarBanner();
    pintarPanel(resumen);
    pintarGrafico(resumen);
    tablaZonas(resumen);
    sincronizarFiltroZonas(resumen);
    pintarDetalle();
    if (focoId) {
      const nodo = document.getElementById(focoId);
      if (nodo) nodo.focus();
    }
  }

  Object.keys(M.ESTADOS).forEach(function (clave) {
    estado.append(D.h("option", { value: clave, text: M.ESTADOS[clave] }));
    filtroEstado.append(D.h("option", { value: clave, text: M.ESTADOS[clave] }));
  });

  cargar();
  umbralOptimo.value = String(umbrales.optimo);
  umbralAceptable.value = String(umbrales.aceptable);
  pintar();

  form.addEventListener("submit", function (evento) {
    evento.preventDefault();
    const validacion = M.validarCamara({ zona: zona.value, camara: camara.value, estado: estado.value });
    if (!validacion.ok) {
      D.llenarLista(erroresForm, validacion.errores);
      anunciar(validacion.errores[0]);
      return;
    }
    D.vaciar(erroresForm);
    camaras.push({ id: nuevoId(), zona: validacion.registro.zona, camara: validacion.registro.camara, estado: validacion.registro.estado });
    persistir();
    form.reset();
    estado.value = "operativa";
    pintar();
    anunciar("Se agregó «" + validacion.registro.camara + "».");
    zona.focus();
  });

  document.getElementById("btn-pegar").addEventListener("click", function () {
    incorporar(M.analizarCsv(pegado.value), false);
  });
  document.getElementById("btn-ejemplo").addEventListener("click", function () {
    incorporar(M.analizarCsv(M.DATOS_DE_EJEMPLO), true);
  });
  archivo.addEventListener("change", function () {
    if (archivo.files && archivo.files[0]) {
      document.getElementById("archivo-nombre").textContent = archivo.files[0].name;
      leerArchivo(archivo.files[0]);
    }
  });
  document.getElementById("form-umbrales").addEventListener("submit", function (evento) {
    evento.preventDefault();
    const validacion = M.validarUmbrales({ optimo: umbralOptimo.value, aceptable: umbralAceptable.value });
    if (!validacion.ok) {
      D.llenarLista(erroresUmbral, validacion.errores);
      anunciar(validacion.errores[0]);
      return;
    }
    D.vaciar(erroresUmbral);
    umbrales = validacion.umbrales;
    persistir();
    pintar();
    anunciar("Umbrales aplicados: ÓPTIMO desde " + umbrales.optimo + " % y ACEPTABLE desde " + umbrales.aceptable + " %.");
  });
  filtroZona.addEventListener("change", function () { pintar(); });
  filtroEstado.addEventListener("change", function () { pintar(); });
  document.getElementById("btn-limpiar").addEventListener("click", function () {
    if (!camaras.length) {
      anunciar("El tablero ya está vacío.");
      return;
    }
    confirmarVaciar.hidden = false;
  });
  document.getElementById("btn-vaciar-si").addEventListener("click", function () {
    camaras = [];
    incluyeEjemplo = false;
    confirmarId = null;
    firmaZonas = "";
    filtroZona.value = "";
    filtroEstado.value = "";
    confirmarVaciar.hidden = true;
    D.vaciar(resultado);
    persistir();
    pintar();
    anunciar("Se vació el tablero de este navegador.");
  });
  document.getElementById("btn-vaciar-no").addEventListener("click", function () {
    confirmarVaciar.hidden = true;
  });
})();
