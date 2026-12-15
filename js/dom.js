(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Dom = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function h(tag, attrs, children) {
    const node = document.createElement(tag);
    const atributos = attrs || {};
    Object.keys(atributos).forEach(function (clave) {
      const valor = atributos[clave];
      if (valor == null || valor === false) return;
      if (clave === "class") node.className = String(valor);
      else if (clave === "text") node.textContent = String(valor);
      else if (clave === "html") throw new Error("No se inserta HTML crudo.");
      else node.setAttribute(clave, valor === true ? "" : String(valor));
    });
    (children || []).forEach(function (hijo) {
      if (hijo == null || hijo === false) return;
      node.append(hijo.nodeType ? hijo : document.createTextNode(String(hijo)));
    });
    return node;
  }

  function vaciar(node) {
    node.replaceChildren();
  }

  function llenarLista(contenedor, mensajes) {
    vaciar(contenedor);
    if (!mensajes || !mensajes.length) return;
    contenedor.append(h("ul", {}, mensajes.map(function (mensaje) {
      return h("li", { text: mensaje });
    })));
  }

  return { h: h, vaciar: vaciar, llenarLista: llenarLista };
});
