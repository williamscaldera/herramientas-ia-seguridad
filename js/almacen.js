(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AlmacenLocal = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function leer(clave) {
    try {
      const crudo = localStorage.getItem(clave);
      if (!crudo) return null;
      return JSON.parse(crudo);
    } catch (error) {
      return null;
    }
  }

  function guardar(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
      return true;
    } catch (error) {
      return false;
    }
  }

  function borrar(clave) {
    try {
      localStorage.removeItem(clave);
      return true;
    } catch (error) {
      return false;
    }
  }

  return { leer: leer, guardar: guardar, borrar: borrar };
});
