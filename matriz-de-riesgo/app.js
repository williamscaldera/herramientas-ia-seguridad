(function () {
  const M = window.ModeloRiesgo;
  const D = window.Dom;
  const A = window.AlmacenLocal;
  const CLAVE = "wc.matrizRiesgo.v1";

  const form = document.getElementById("form-riesgo");
  const nombre = document.getElementById("nombre");
  const probabilidad = document.getElementById("probabilidad");
  const impacto = document.getElementById("impacto");
  const notas = document.getElementById("notas");
  const errores = document.getElementById("errores-form");
  const vista = document.getElementById("vista-nivel");
  const btnGuardar = document.getElementById("btn-guardar");
  const btnCancelar = document.getElementById("btn-cancelar");
  const resumen = document.getElementById("resumen");
  const leyenda = document.getElementById("leyenda");
  const mapa = document.getElementById("mapa");
  const lista = document.getElementById("lista");
  const orden = document.getElementById("orden");
  const vivo = document.getElementById("vivo");
  const avisoGuardado = document.getElementById("aviso-guardado");
  const confirmarVaciar = document.getElementById("confirmar-vaciar");

  let riesgos = [];
  let filtro = null;
  let editId = null;
  let confirmarId = null;

  function anunciar(mensaje) {
    vivo.textContent = mensaje;
  }

  function cargar() {
    const data = A.leer(CLAVE);
    if (!data || !Array.isArray(data.riesgos)) return;
    riesgos = data.riesgos.filter(function (riesgo) {
      return riesgo && typeof riesgo.nombre === "string" && M.nivelDe(riesgo.probabilidad, riesgo.impacto);
    });
  }

  function persistir() {
    const ok = A.guardar(CLAVE, { riesgos: riesgos });
    avisoGuardado.textContent = ok
      ? "Lista guardada en este navegador."
      : "No se pudo guardar en este navegador. La lista sigue en esta pestaña.";
  }

  function llenarSelect(select, items) {
    items.forEach(function (item) {
      select.append(D.h("option", { value: String(item.valor), text: item.valor + " — " + item.etiqueta }));
    });
  }

  function marcarInvalidos(invalidos) {
    [nombre, probabilidad, impacto, notas].forEach(function (campo) {
      campo.removeAttribute("aria-invalid");
    });
    (invalidos || []).forEach(function (clave) {
      const campo = document.getElementById(clave);
      if (campo) campo.setAttribute("aria-invalid", "true");
    });
  }

  function actualizarVista() {
    const nivel = M.nivelDe(probabilidad.value, impacto.value);
    D.vaciar(vista);
    if (!nivel) {
      vista.textContent = "Elija probabilidad e impacto del 1 al 5.";
      return;
    }
    vista.append(
      "Nivel previsto: ",
      D.h("span", { class: "pill nivel-" + nivel.clave, text: nivel.etiqueta }),
      " · puntuación " + nivel.puntuacion + " (" + nivel.probabilidad + " × " + nivel.impacto + ")"
    );
  }

  function limpiarFormulario() {
    editId = null;
    form.reset();
    probabilidad.value = "3";
    impacto.value = "3";
    btnGuardar.textContent = "Agregar riesgo";
    btnCancelar.hidden = true;
    D.vaciar(errores);
    marcarInvalidos([]);
    actualizarVista();
  }

  function nuevoId() {
    return riesgos.reduce(function (max, riesgo) {
      return Math.max(max, Number(riesgo.id) || 0);
    }, 0) + 1;
  }

  function onSubmit(evento) {
    evento.preventDefault();
    const validacion = M.validarRiesgo({
      nombre: nombre.value,
      probabilidad: probabilidad.value,
      impacto: impacto.value,
      notas: notas.value
    });
    if (!validacion.ok) {
      D.llenarLista(errores, validacion.errores);
      marcarInvalidos(validacion.invalidos);
      anunciar(validacion.errores[0]);
      return;
    }
    const previo = editId == null ? null : riesgos.find(function (riesgo) { return riesgo.id === editId; });
    const item = {
      id: previo ? previo.id : nuevoId(),
      nombre: validacion.riesgo.nombre,
      probabilidad: validacion.riesgo.probabilidad,
      impacto: validacion.riesgo.impacto,
      notas: validacion.riesgo.notas,
      creado: previo ? (previo.creado || Date.now()) : Date.now()
    };
    if (previo) riesgos = riesgos.map(function (riesgo) { return riesgo.id === item.id ? item : riesgo; });
    else riesgos.push(item);
    persistir();
    const nivel = M.nivelDe(item.probabilidad, item.impacto);
    anunciar((previo ? "Se actualizó «" : "Se agregó «") + item.nombre + "», nivel " + nivel.etiqueta + ".");
    limpiarFormulario();
    pintar();
    nombre.focus();
  }

  function pintarLeyenda() {
    D.vaciar(leyenda);
    const tabla = D.h("table", { class: "tabla-bandas" });
    tabla.append(D.h("caption", { class: "sr-only", text: "Escala de la calculadora según la puntuación probabilidad por impacto." }));
    const cuerpo = D.h("tbody");
    M.BANDAS.forEach(function (banda) {
      cuerpo.append(D.h("tr", {}, [
        D.h("th", { scope: "row" }, [D.h("span", { class: "pill nivel-" + banda.clave, text: banda.etiqueta })]),
        D.h("td", { text: banda.desde + " a " + banda.hasta })
      ]));
    });
    tabla.append(cuerpo);
    leyenda.append(tabla);
  }

  function pintarResumen() {
    const cuentas = M.resumirNiveles(riesgos);
    D.vaciar(resumen);
    const tarjetas = [
      ["total", String(cuentas.total), "En la lista"],
      ["bajo", String(cuentas.bajo), "Bajo"],
      ["medio", String(cuentas.medio), "Medio"],
      ["alto", String(cuentas.alto), "Alto"],
      ["critico", String(cuentas.critico), "Crítico"]
    ];
    resumen.append(D.h("div", { class: "stats stats-5" }, tarjetas.map(function (tarjeta) {
      return D.h("article", { class: "stat nivel-" + tarjeta[0] }, [
        D.h("p", { class: "stat-value", text: tarjeta[1] }),
        D.h("p", { class: "stat-label", text: tarjeta[2] })
      ]);
    })));
  }

  function contarCelda(p, i) {
    return riesgos.filter(function (riesgo) {
      return Number(riesgo.probabilidad) === p && Number(riesgo.impacto) === i;
    }).length;
  }

  function pintarMapa() {
    D.vaciar(mapa);
    const tabla = D.h("table", { class: "heat" });
    tabla.append(D.h("caption", {
      text: "Filas: probabilidad, de 5 (arriba) a 1 (abajo). Columnas: impacto, de 1 a 5. El número es la cantidad de riesgos de la lista en esa celda."
    }));
    const head = D.h("thead");
    const filaHead = D.h("tr", {}, [D.h("th", { scope: "col", text: "Probabilidad \\ Impacto" })]);
    M.IMPACTO.forEach(function (item) {
      filaHead.append(D.h("th", { scope: "col", text: item.valor + " " + item.etiqueta }));
    });
    head.append(filaHead);
    const body = D.h("tbody");
    [5, 4, 3, 2, 1].forEach(function (p) {
      const etiquetaP = M.etiquetaProbabilidad(p);
      const fila = D.h("tr", {}, [D.h("th", { scope: "row", text: p + " " + etiquetaP })]);
      M.IMPACTO.forEach(function (item) {
        const i = item.valor;
        const nivel = M.nivelDe(p, i);
        const cantidad = contarCelda(p, i);
        const activo = filtro && filtro.p === p && filtro.i === i;
        const boton = D.h("button", {
          type: "button",
          class: "heat-btn",
          "aria-pressed": activo ? "true" : "false",
          "aria-label": "Probabilidad " + p + " (" + etiquetaP + "), impacto " + i + " (" + item.etiqueta + "), puntuación " + nivel.puntuacion + ", nivel " + nivel.etiqueta + ", " + cantidad + (cantidad === 1 ? " riesgo" : " riesgos") + ". " + (activo ? "Quitar filtro" : "Filtrar la lista")
        }, [
          D.h("span", { class: "heat-count", text: String(cantidad) }),
          D.h("span", { class: "heat-nivel", text: nivel.etiqueta })
        ]);
        boton.addEventListener("click", function () {
          if (filtro && filtro.p === p && filtro.i === i) {
            filtro = null;
            anunciar("Filtro quitado. Se muestra la lista completa.");
          } else {
            filtro = { p: p, i: i };
            anunciar("Filtro: probabilidad " + p + " e impacto " + i + ".");
          }
          pintar();
        });
        fila.append(D.h("td", { class: "nivel-" + nivel.clave }, [boton]));
      });
      body.append(fila);
    });
    tabla.append(head, body);
    mapa.append(D.h("div", { class: "heat-scroll" }, [tabla]));
  }

  function visibles() {
    let listaOrdenada = M.ordenarRiesgos(riesgos, orden.value || "prioridad");
    if (filtro) {
      listaOrdenada = listaOrdenada.filter(function (riesgo) {
        return Number(riesgo.probabilidad) === filtro.p && Number(riesgo.impacto) === filtro.i;
      });
    }
    return listaOrdenada;
  }

  function pintarLista() {
    D.vaciar(lista);
    const items = visibles();
    const titulo = D.h("div", { class: "toolbar" }, [
      D.h("h2", { id: "titulo-lista", text: "Riesgos por prioridad" }),
      filtro ? D.h("button", { type: "button", class: "btn btn-steel", id: "btn-quitar-filtro", text: "Quitar filtro del mapa" }) : null
    ]);
    const quitar = titulo.querySelector("#btn-quitar-filtro");
    if (quitar) {
      quitar.addEventListener("click", function () {
        filtro = null;
        anunciar("Filtro quitado. Se muestra la lista completa.");
        pintar();
      });
    }
    lista.append(titulo);

    if (!riesgos.length) {
      lista.append(D.h("p", { class: "vacio", text: "Todavía no hay riesgos en este navegador. Agregue el primero con el formulario." }));
      return;
    }
    if (!items.length) {
      lista.append(D.h("p", { class: "vacio", text: "No hay riesgos en la celda seleccionada." }));
      return;
    }

    const tabla = D.h("table");
    tabla.append(D.h("caption", { class: "sr-only", text: "Riesgos cargados, ordenados según el criterio elegido." }));
    tabla.append(D.h("thead", {}, [
      D.h("tr", {}, ["Riesgo", "Probabilidad", "Impacto", "Puntuación", "Nivel", "Notas", "Acciones"].map(function (texto) {
        return D.h("th", { scope: "col", text: texto });
      }))
    ]));
    const cuerpo = D.h("tbody");
    items.forEach(function (riesgo) {
      const nivel = M.nivelDe(riesgo.probabilidad, riesgo.impacto);
      const acciones = D.h("div", { class: "acciones-fila" });
      if (confirmarId === riesgo.id) {
        const si = D.h("button", { type: "button", class: "btn btn-danger", text: "Sí, eliminar" });
        const no = D.h("button", { type: "button", class: "btn btn-steel", text: "Cancelar" });
        si.addEventListener("click", function () {
          riesgos = riesgos.filter(function (item) { return item.id !== riesgo.id; });
          if (editId === riesgo.id) limpiarFormulario();
          confirmarId = null;
          persistir();
          anunciar("Se eliminó «" + riesgo.nombre + "».");
          pintar();
        });
        no.addEventListener("click", function () {
          confirmarId = null;
          pintar();
        });
        acciones.append(D.h("span", { text: "¿Eliminar este riesgo?" }), si, no);
      } else {
        const editar = D.h("button", { type: "button", class: "btn btn-steel", text: "Editar" });
        const eliminar = D.h("button", { type: "button", class: "btn btn-danger", text: "Eliminar" });
        editar.addEventListener("click", function () {
          editId = riesgo.id;
          confirmarId = null;
          nombre.value = riesgo.nombre;
          probabilidad.value = String(riesgo.probabilidad);
          impacto.value = String(riesgo.impacto);
          notas.value = riesgo.notas || "";
          btnGuardar.textContent = "Guardar cambios";
          btnCancelar.hidden = false;
          actualizarVista();
          nombre.focus();
          anunciar("Editando «" + riesgo.nombre + "».");
        });
        eliminar.addEventListener("click", function () {
          confirmarId = riesgo.id;
          pintar();
        });
        acciones.append(editar, eliminar);
      }
      cuerpo.append(D.h("tr", {}, [
        D.h("th", { scope: "row", text: riesgo.nombre }),
        D.h("td", { text: riesgo.probabilidad + " — " + M.etiquetaProbabilidad(Number(riesgo.probabilidad)) }),
        D.h("td", { text: riesgo.impacto + " — " + M.etiquetaImpacto(Number(riesgo.impacto)) }),
        D.h("td", { text: String(nivel.puntuacion) }),
        D.h("td", {}, [D.h("span", { class: "pill nivel-" + nivel.clave, text: nivel.etiqueta })]),
        D.h("td", { text: riesgo.notas || "—" }),
        D.h("td", {}, [acciones])
      ]));
    });
    tabla.append(cuerpo);
    lista.append(D.h("div", { class: "table-wrap" }, [tabla]));
  }

  function pintar() {
    pintarResumen();
    pintarMapa();
    pintarLista();
  }

  function exportar() {
    if (!M.resumirNiveles(riesgos).total) {
      anunciar("No hay riesgos para exportar.");
      return;
    }
    const csv = M.riesgosACsv(riesgos);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const enlace = D.h("a", { href: url });
    const hoy = new Date();
    const marca = hoy.getFullYear() + "-" + String(hoy.getMonth() + 1).padStart(2, "0") + "-" + String(hoy.getDate()).padStart(2, "0");
    enlace.download = "matriz-riesgo-" + marca + ".csv";
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
    anunciar("Se descargó el CSV, ordenado por prioridad. Separador: punto y coma. Codificación: UTF-8.");
  }

  llenarSelect(probabilidad, M.PROBABILIDAD);
  llenarSelect(impacto, M.IMPACTO);
  pintarLeyenda();
  cargar();
  limpiarFormulario();
  pintar();

  form.addEventListener("submit", onSubmit);
  probabilidad.addEventListener("change", actualizarVista);
  impacto.addEventListener("change", actualizarVista);
  orden.addEventListener("change", function () {
    pintar();
    anunciar("Lista ordenada por " + orden.options[orden.selectedIndex].text + ".");
  });
  btnCancelar.addEventListener("click", function () {
    limpiarFormulario();
    anunciar("Edición cancelada.");
    nombre.focus();
  });
  document.getElementById("btn-exportar").addEventListener("click", exportar);
  document.getElementById("btn-limpiar").addEventListener("click", function () {
    if (!riesgos.length) {
      anunciar("La lista ya está vacía.");
      return;
    }
    confirmarVaciar.hidden = false;
  });
  document.getElementById("btn-vaciar-si").addEventListener("click", function () {
    riesgos = [];
    filtro = null;
    confirmarId = null;
    confirmarVaciar.hidden = true;
    limpiarFormulario();
    persistir();
    pintar();
    anunciar("Se vació la lista de este navegador.");
  });
  document.getElementById("btn-vaciar-no").addEventListener("click", function () {
    confirmarVaciar.hidden = true;
  });
})();
