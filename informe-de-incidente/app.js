(function () {
  const M = window.ModeloInforme;
  const D = window.Dom;
  const A = window.AlmacenLocal;
  const CLAVE = "wc.informe.v1";

  const form = document.getElementById("form-informe");
  const campos = {
    fecha: document.getElementById("fecha"),
    hora: document.getElementById("hora"),
    lugar: document.getElementById("lugar"),
    tipo: document.getElementById("tipo"),
    descripcion: document.getElementById("descripcion"),
    personas: document.getElementById("personas"),
    acciones: document.getElementById("acciones"),
    evidencias: document.getElementById("evidencias"),
    recomendaciones: document.getElementById("recomendaciones")
  };
  const redaccion = document.getElementById("redaccion-local");
  const errores = document.getElementById("errores-form");
  const informe = document.getElementById("informe");
  const vivo = document.getElementById("vivo");
  const avisoGuardado = document.getElementById("aviso-guardado");

  let temporizador = null;
  let tocado = false;

  function anunciar(mensaje) {
    vivo.textContent = mensaje;
  }

  function leer() {
    return {
      fecha: campos.fecha.value,
      hora: campos.hora.value,
      lugar: campos.lugar.value,
      tipo: campos.tipo.value,
      descripcion: campos.descripcion.value,
      personas: campos.personas.value,
      acciones: campos.acciones.value,
      evidencias: campos.evidencias.value,
      recomendaciones: campos.recomendaciones.value,
      redaccionLocal: redaccion.checked
    };
  }

  function parrafo(texto) {
    const fragmento = document.createDocumentFragment();
    String(texto || "No indicado").split("\n").forEach(function (linea, indice) {
      if (indice) fragmento.append(D.h("br"));
      fragmento.append(document.createTextNode(linea));
    });
    return D.h("p", {}, [fragmento]);
  }

  function seccion(titulo, texto) {
    return D.h("section", {}, [
      D.h("h3", { text: titulo }),
      parrafo(texto)
    ]);
  }

  function pintar() {
    const validacion = M.validarInforme(leer());
    const datos = validacion.datos;
    D.llenarLista(errores, tocado && !validacion.ok ? validacion.errores : []);
    Object.keys(campos).forEach(function (clave) {
      if (tocado && validacion.invalidos.indexOf(clave) !== -1) campos[clave].setAttribute("aria-invalid", "true");
      else campos[clave].removeAttribute("aria-invalid");
    });

    const meta = [
      ["Fecha", M.formatearFecha(datos.fecha)],
      ["Hora", datos.hora || "No indicada"],
      ["Lugar", datos.lugar || "No indicado"],
      ["Tipo", datos.tipo || "No indicado"]
    ];
    D.vaciar(informe);
    informe.append(
      D.h("header", { class: "report-head" }, [
        D.h("p", { class: "kicker", text: "Informe de incidente" }),
        D.h("h2", { text: datos.tipo || "Registro" }),
        D.h("p", { text: "Referencia local: " + M.referencia(datos) })
      ]),
      D.h("dl", { class: "meta" }, meta.flatMap(function (par) {
        return [D.h("dt", { text: par[0] }), D.h("dd", { text: par[1] })];
      })),
      seccion("Descripción", datos.descripcion),
      seccion("Personas", datos.personas),
      seccion("Acciones tomadas", datos.acciones),
      seccion("Evidencias", datos.evidencias),
      seccion("Recomendaciones", datos.recomendaciones)
    );
    if (datos.redaccionLocal) {
      informe.append(D.h("section", { class: "redaccion" }, [
        D.h("h3", { text: "Redacción formal" }),
        D.h("p", { class: "hint", text: "Plantilla local. No es texto de un servicio de IA y no sale de este navegador." }),
        parrafo(M.redaccionLocal(datos))
      ]));
    }
    informe.append(D.h("footer", { class: "report-foot" }, [
      D.h("p", { text: validacion.ok ? "Registro completo, listo para imprimir." : "Borrador. Revise los campos marcados antes de dar el registro por cerrado." }),
      D.h("p", { text: "Plantilla de Williams Caldera · Consultoría en seguridad corporativa. Generado en el navegador." })
    ]));
  }

  function programarGuardado() {
    window.clearTimeout(temporizador);
    temporizador = window.setTimeout(function () {
      const ok = A.guardar(CLAVE, leer());
      avisoGuardado.textContent = ok
        ? "Borrador guardado en este navegador."
        : "No se pudo guardar el borrador en este navegador.";
    }, 250);
  }

  function restaurar() {
    const data = A.leer(CLAVE);
    if (!data || typeof data !== "object") return false;
    Object.keys(campos).forEach(function (clave) {
      if (typeof data[clave] === "string") campos[clave].value = data[clave];
    });
    redaccion.checked = Boolean(data.redaccionLocal);
    const hayAlgo = Object.keys(campos).some(function (clave) { return String(campos[clave].value || "").trim() !== ""; }) || redaccion.checked;
    return hayAlgo;
  }

  function limpiar() {
    tocado = false;
    form.reset();
    redaccion.checked = false;
    A.borrar(CLAVE);
    avisoGuardado.textContent = "Borrador borrado de este navegador.";
    pintar();
    anunciar("Formulario limpio.");
    campos.fecha.focus();
  }

  async function copiar() {
    const datos = leer();
    const texto = M.textoInforme(datos, { redaccionLocal: datos.redaccionLocal });
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texto);
        anunciar("Texto del informe copiado.");
        return;
      }
    } catch (error) {
      /* El navegador puede negar el portapapeles; se intenta el método clásico. */
    }
    const area = D.h("textarea", { readonly: "readonly" });
    area.value = texto;
    area.className = "sr-only";
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (error) { ok = false; }
    area.remove();
    anunciar(ok ? "Texto del informe copiado." : "No se pudo copiar de forma automática. Seleccione el texto de la vista previa.");
  }

  M.TIPOS.forEach(function (tipo) {
    campos.tipo.append(D.h("option", { value: tipo, text: tipo }));
  });

  const habiaBorrador = restaurar();
  tocado = habiaBorrador;
  pintar();
  if (habiaBorrador) anunciar("Se recuperó un borrador guardado en este navegador.");

  form.addEventListener("submit", function (evento) { evento.preventDefault(); });
  form.addEventListener("input", function () {
    tocado = true;
    pintar();
    programarGuardado();
  });
  form.addEventListener("change", function () {
    tocado = true;
    pintar();
    programarGuardado();
  });
  document.getElementById("btn-imprimir").addEventListener("click", function () {
    window.print();
  });
  document.getElementById("btn-copiar").addEventListener("click", function () {
    copiar();
  });
  document.getElementById("btn-limpiar").addEventListener("click", limpiar);
})();
