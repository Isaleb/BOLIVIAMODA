// Punto de entrada de BOLIVIAMODA

import {
  CATEGORIAS_PRINCIPALES,
  SUBCATEGORIAS_CATALOGO,
  actualizarCantidadItem,
  actualizarFiltros,
  agregarAlCarrito,
  aplicarCupon,
  cargarProductos,
  eliminarItemCarrito,
  limpiarFiltros,
  obtenerFiltros,
  obtenerProductosFiltrados,
  obtenerTotalUnidadesCarrito,
  quitarCupon,
  recargarCarritoDesdeStorage
} from "./store.js";
import {
  abrirDrawerCarrito,
  abrirModalCheckout,
  abrirModalProducto,
  actualizarContadorCarrito,
  cerrarDrawerCarrito,
  cerrarModalCheckout,
  cerrarModalProducto,
  renderizarBarraFiltros,
  renderizarCatalogo,
  renderizarDrawerCarrito,
  renderizarEstadoCatalogo
} from "./ui.js";

function crearDebounce(fn, esperaMs = 130) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), esperaMs);
  };
}

const handlersCarrito = {
  onCambiarCantidad: (idx, nuevaCant) => {
    actualizarCantidadItem(idx, nuevaCant);
    actualizarContadorCarrito(obtenerTotalUnidadesCarrito());
    renderizarDrawerCarrito(handlersCarrito);
  },
  onEliminarItem: (idx) => {
    eliminarItemCarrito(idx);
    actualizarContadorCarrito(obtenerTotalUnidadesCarrito());
    renderizarDrawerCarrito(handlersCarrito);
  },
  onAplicarCupon: (codigo) => {
    const res = aplicarCupon(codigo);
    renderizarDrawerCarrito(handlersCarrito, res.mensaje, !res.ok);
  },
  onQuitarCupon: () => {
    quitarCupon();
    renderizarDrawerCarrito(handlersCarrito, "Cupón removido.", false);
  },
  onIrCheckout: () => {
    cerrarDrawerCarrito();
    abrirModalCheckout(() => {
      actualizarContadorCarrito(obtenerTotalUnidadesCarrito());
      renderizarDrawerCarrito(handlersCarrito);
    });
  }
};

function sincronizarCamposFiltrosEnDOM(filtros) {
  const inputBuscador = document.getElementById("inputBuscador");
  const btnLimpiarBusqueda = document.getElementById("btnLimpiarBusqueda");
  const inputMin = document.getElementById("filtroPrecioMin");
  const inputMax = document.getElementById("filtroPrecioMax");
  const checkDisp = document.getElementById("filtroSoloDisponibles");

  if (inputBuscador && inputBuscador.value !== filtros.busqueda) {
    inputBuscador.value = filtros.busqueda;
  }
  if (btnLimpiarBusqueda) {
    btnLimpiarBusqueda.classList.toggle("hidden", !filtros.busqueda);
  }
  if (inputMin && (inputMin.value || "") !== (filtros.precioMin ?? "")) {
    inputMin.value = filtros.precioMin ?? "";
  }
  if (inputMax && (inputMax.value || "") !== (filtros.precioMax ?? "")) {
    inputMax.value = filtros.precioMax ?? "";
  }
  if (checkDisp && checkDisp.checked !== Boolean(filtros.soloDisponibles)) {
    checkDisp.checked = Boolean(filtros.soloDisponibles);
  }
}

function refrescarVistaCatalogo() {
  const filtros = obtenerFiltros();
  sincronizarCamposFiltrosEnDOM(filtros);
  actualizarContadorCarrito(obtenerTotalUnidadesCarrito());

  renderizarBarraFiltros({
    categorias: CATEGORIAS_PRINCIPALES,
    subcategorias: SUBCATEGORIAS_CATALOGO,
    filtros,
    onCambiarCategoria: (categoria) => {
      actualizarFiltros({ categoria });
      refrescarVistaCatalogo();
    },
    onCambiarSubcategoria: (subcategoria) => {
      actualizarFiltros({ subcategoria });
      refrescarVistaCatalogo();
    }
  });

  const filtrados = obtenerProductosFiltrados();
  renderizarCatalogo(
    filtrados,
    (producto) => {
      abrirModalProducto(producto, (prod, color, talla, cantidad) => {
        const res = agregarAlCarrito(prod, color, talla, cantidad);
        if (res.ok) {
          actualizarContadorCarrito(obtenerTotalUnidadesCarrito());
        }
        return res;
      });
    },
    () => {
      limpiarFiltros();
      refrescarVistaCatalogo();
    }
  );
}

function registrarEventosGlobales() {
  const inputBuscador = document.getElementById("inputBuscador");
  const btnLimpiarBusqueda = document.getElementById("btnLimpiarBusqueda");
  const inputMin = document.getElementById("filtroPrecioMin");
  const inputMax = document.getElementById("filtroPrecioMax");
  const checkDisp = document.getElementById("filtroSoloDisponibles");
  const btnLimpiarFiltros = document.getElementById("btnLimpiarFiltros");
  const btnAbrirCarrito = document.getElementById("btnAbrirCarritoHeader");
  const modalProd = document.getElementById("modalProducto");
  const drawer = document.getElementById("drawerCarrito");
  const modalCheck = document.getElementById("modalCheckout");

  const refrescarDebounced = crearDebounce(() => refrescarVistaCatalogo(), 130);

  if (inputBuscador) {
    inputBuscador.addEventListener("input", (e) => {
      actualizarFiltros({ busqueda: e.target.value });
      refrescarDebounced();
    });
  }

  if (btnLimpiarBusqueda) {
    btnLimpiarBusqueda.addEventListener("click", () => {
      actualizarFiltros({ busqueda: "" });
      refrescarVistaCatalogo();
      inputBuscador?.focus();
    });
  }

  if (inputMin) {
    inputMin.addEventListener("input", (e) => {
      const val = e.target.value === "" ? null : Number(e.target.value);
      actualizarFiltros({ precioMin: val });
      refrescarDebounced();
    });
  }

  if (inputMax) {
    inputMax.addEventListener("input", (e) => {
      const val = e.target.value === "" ? null : Number(e.target.value);
      actualizarFiltros({ precioMax: val });
      refrescarDebounced();
    });
  }

  if (checkDisp) {
    checkDisp.addEventListener("change", (e) => {
      actualizarFiltros({ soloDisponibles: e.target.checked });
      refrescarVistaCatalogo();
    });
  }

  if (btnLimpiarFiltros) {
    btnLimpiarFiltros.addEventListener("click", () => {
      limpiarFiltros();
      refrescarVistaCatalogo();
    });
  }

  if (btnAbrirCarrito) {
    btnAbrirCarrito.addEventListener("click", () => {
      abrirDrawerCarrito(handlersCarrito);
    });
  }

  if (modalProd) {
    modalProd.addEventListener("click", (e) => {
      if (e.target === modalProd) {
        cerrarModalProducto();
      }
    });
  }

  if (drawer) {
    drawer.addEventListener("click", (e) => {
      if (e.target === drawer) {
        cerrarDrawerCarrito();
      }
    });
  }

  if (modalCheck) {
    modalCheck.addEventListener("click", (e) => {
      if (e.target === modalCheck) {
        cerrarModalCheckout();
      }
    });
  }

  window.addEventListener("storage", (e) => {
    if (e.key === "boliviamoda_carrito_v1") {
      recargarCarritoDesdeStorage();
      actualizarContadorCarrito(obtenerTotalUnidadesCarrito());
      renderizarDrawerCarrito(handlersCarrito);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      cerrarModalProducto();
      cerrarDrawerCarrito();
      cerrarModalCheckout();
    }
  });
}

async function iniciarAplicacion() {
  if (window.lucide) {
    window.lucide.createIcons();
  }

  registrarEventosGlobales();
  refrescarVistaCatalogo();

  renderizarEstadoCatalogo({
    tipo: "info",
    mensaje: "Cargando catálogo de ropa y calzado en Bolivianos (Bs.)...",
    mostrar: true
  });

  try {
    await cargarProductos();
    renderizarEstadoCatalogo({ mostrar: false });
    refrescarVistaCatalogo();
  } catch (error) {
    renderizarEstadoCatalogo({
      tipo: "error",
      mensaje: `${error.message} Recuerda servir el proyecto desde un servidor local (por ejemplo, VS Code Live Server o python -m http.server).`,
      mostrar: true
    });
    renderizarCatalogo([], null, () => {
      limpiarFiltros();
      refrescarVistaCatalogo();
    });
  }
}

document.addEventListener("DOMContentLoaded", iniciarAplicacion);
