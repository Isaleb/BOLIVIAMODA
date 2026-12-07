// Renderizado unificado de catálogo, filtros, modal de variantes, carrito y checkout para BOLIVIAMODA

import {
  CUPONES_DISPONIBLES,
  calcularPrecioFinalBs,
  calcularResumenFinanciero,
  formatearBs,
  obtenerCantidadEnCarrito,
  obtenerCarrito,
  obtenerStockDisponibleRestante,
  obtenerStockVariante,
  sanearColorHex
} from "./store.js";
import {
  DEPARTAMENTOS_BOLIVIA,
  METODOS_PAGO_BOLIVIA,
  obtenerTarifaEnvio,
  procesarOrdenCompra
} from "./checkout.js";

function crearElemento(tag, className = "", textContent = "") {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent) el.textContent = textContent;
  return el;
}

function crearRespaldoImagen(nombreProducto, subcategoria) {
  const respaldo = crearElemento(
    "div",
    "respaldo-imagen w-full h-full flex flex-col items-center justify-center p-4 text-center select-none"
  );

  const icono = crearElemento("i", "w-8 h-8 mb-2 text-terracotta/80");
  icono.setAttribute("data-lucide", "shirt");

  const etiqueta = crearElemento(
    "span",
    "text-[11px] font-semibold uppercase tracking-wider text-muted mb-1",
    subcategoria || "BOLIVIAMODA"
  );

  const titulo = crearElemento(
    "span",
    "text-xs font-medium text-ink/90 line-clamp-2",
    nombreProducto
  );

  respaldo.append(icono, etiqueta, titulo);
  return respaldo;
}

export function actualizarContadorCarrito(totalUnidades) {
  const badge = document.getElementById("contadorCarritoHeader");
  if (badge) {
    badge.textContent = String(Number(totalUnidades) || 0);
  }
}

export function renderizarBarraFiltros({
  categorias,
  subcategorias,
  filtros,
  onCambiarCategoria,
  onCambiarSubcategoria
}) {
  const contCat = document.getElementById("contenedorCategorias");
  const contSub = document.getElementById("contenedorSubcategorias");

  if (contCat) {
    contCat.innerHTML = "";
    categorias.forEach((cat) => {
      const activa = filtros.categoria === cat;
      const btn = crearElemento(
        "button",
        `px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition ${
          activa
            ? "bg-ink text-white shadow-sm"
            : "bg-editorialBg text-ink border border-borderSoft hover:border-terracotta"
        }`,
        cat
      );
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(activa));
      btn.addEventListener("click", () => onCambiarCategoria(cat));
      contCat.appendChild(btn);
    });
  }

  if (contSub) {
    contSub.innerHTML = "";
    subcategorias.forEach((sub) => {
      const activa = filtros.subcategoria === sub;
      const btn = crearElemento(
        "button",
        `px-3 py-1 rounded-lg text-xs font-medium transition ${
          activa
            ? "bg-terracotta text-white"
            : "bg-editorialBg text-muted border border-borderSoft hover:text-ink hover:border-terracotta/60"
        }`,
        sub
      );
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(activa));
      btn.addEventListener("click", () => onCambiarSubcategoria(sub));
      contSub.appendChild(btn);
    });
  }
}

export function renderizarEstadoCatalogo({ tipo = "info", mensaje = "", mostrar = false }) {
  const contenedor = document.getElementById("estadoCatalogo");
  if (!contenedor) return;

  contenedor.innerHTML = "";
  if (!mostrar || !mensaje) {
    contenedor.classList.add("hidden");
    return;
  }

  contenedor.classList.remove("hidden");

  const estilos =
    tipo === "error"
      ? "bg-red-50 border-red-200 text-red-900"
      : "bg-amber-50 border-amber-200 text-amber-950";

  const caja = crearElemento(
    "div",
    `rounded-xl border p-4 text-sm flex items-start gap-3 ${estilos}`
  );

  const icono = crearElemento("i", "w-5 h-5 shrink-0 mt-0.5");
  icono.setAttribute("data-lucide", tipo === "error" ? "alert-circle" : "info");

  const texto = crearElemento("p", "leading-relaxed", mensaje);

  caja.append(icono, texto);
  contenedor.appendChild(caja);

  if (window.lucide) {
    window.lucide.createIcons({ root: contenedor });
  }
}

export function renderizarCatalogo(productos, onSeleccionarProducto, onLimpiarFiltros) {
  const grilla = document.getElementById("grillaProductos");
  const contador = document.getElementById("totalProductosVisibles");

  if (!grilla) return;
  grilla.innerHTML = "";

  if (contador) {
    contador.textContent = String(productos.length);
  }

  if (productos.length === 0) {
    const vacio = crearElemento(
      "div",
      "col-span-full bg-surface border border-borderSoft rounded-2xl p-10 text-center"
    );
    vacio.appendChild(
      crearElemento(
        "p",
        "font-serif text-xl text-ink mb-1",
        "No encontramos productos con esos filtros"
      )
    );
    vacio.appendChild(
      crearElemento(
        "p",
        "text-sm text-muted mb-4",
        "Prueba ajustando el rango de precio en Bs., cambiando de categoría o limpiando la búsqueda."
      )
    );

    if (typeof onLimpiarFiltros === "function") {
      const btnReset = crearElemento(
        "button",
        "px-4 py-2 rounded-lg bg-terracotta text-white text-xs font-semibold hover:bg-terracottaDark transition",
        "Restablecer todos los filtros"
      );
      btnReset.type = "button";
      btnReset.addEventListener("click", onLimpiarFiltros);
      vacio.appendChild(btnReset);
    }

    grilla.appendChild(vacio);
    return;
  }

  productos.forEach((producto) => {
    const tieneDescuento = Number(producto.descuentoPorcentaje) > 0;
    const precioFinal = calcularPrecioFinalBs(producto.precioBs, producto.descuentoPorcentaje);
    const sinStock = Number(producto.stockTotal) <= 0;

    const tarjeta = crearElemento(
      "article",
      "tarjeta-producto bg-surface border border-borderSoft rounded-2xl overflow-hidden flex flex-col"
    );

    const marco = crearElemento("div", "imagen-marco relative");

    const img = crearElemento("img", "foto-activa");
    img.src = producto.imagenUrl;
    img.alt = `${producto.nombre} — ${producto.categoria}, ${producto.subcategoria}`;
    img.loading = "lazy";
    img.decoding = "async";

    img.addEventListener("error", () => {
      img.remove();
      marco.prepend(crearRespaldoImagen(producto.nombre, producto.subcategoria));
      if (window.lucide) {
        window.lucide.createIcons({ root: marco });
      }
    });

    marco.appendChild(img);

    if (producto.etiqueta || sinStock) {
      const textoEtiqueta = sinStock ? "Agotado" : producto.etiqueta;
      const claseEtiqueta =
        sinStock || tieneDescuento
          ? "bg-coral text-white"
          : "bg-ink/90 text-white";

      const badge = crearElemento(
        "span",
        `absolute top-3 left-3 text-[11px] font-semibold tracking-wide px-2.5 py-1 rounded-full ${claseEtiqueta}`,
        textoEtiqueta
      );
      marco.appendChild(badge);
    }

    const cuerpo = crearElemento("div", "p-4 flex-1 flex flex-col justify-between gap-4");

    const superior = crearElemento("div");
    const meta = crearElemento(
      "p",
      "text-[11px] font-semibold uppercase tracking-wider text-muted mb-1",
      `${producto.categoria} · ${producto.subcategoria}`
    );

    const titulo = crearElemento(
      "h2",
      "font-serif text-lg font-semibold text-ink leading-snug line-clamp-1",
      producto.nombre
    );

    const descripcion = crearElemento(
      "p",
      "text-xs text-muted mt-1 line-clamp-2 leading-relaxed",
      producto.descripcion
    );

    const filaColores = crearElemento("div", "flex items-center gap-2 mt-3");
    (producto.colores || []).forEach((color) => {
      const swatch = crearElemento("span", "swatch-color");
      swatch.style.backgroundColor = sanearColorHex(color.hex);
      swatch.title = color.nombre;
      swatch.setAttribute("aria-label", color.nombre);
      filaColores.appendChild(swatch);
    });

    const textoStock = crearElemento(
      "span",
      `text-[11px] ml-auto font-medium tabular-nums ${
        sinStock ? "text-coral" : "text-muted"
      }`,
      sinStock ? "Sin stock" : `${producto.stockTotal} und.`
    );
    filaColores.appendChild(textoStock);

    superior.append(meta, titulo, descripcion, filaColores);

    const inferior = crearElemento("div", "pt-3 border-t border-borderSoft flex items-center justify-between gap-2");

    const bloquePrecio = crearElemento("div", "flex items-baseline gap-2 tabular-nums");
    const precioActualEl = crearElemento(
      "span",
      "text-base font-bold text-ink",
      formatearBs(precioFinal)
    );
    bloquePrecio.appendChild(precioActualEl);

    if (tieneDescuento) {
      const precioTachadoEl = crearElemento(
        "span",
        "text-xs text-muted line-through",
        formatearBs(producto.precioBs)
      );
      bloquePrecio.appendChild(precioTachadoEl);
    }

    const btnDetalle = crearElemento(
      "button",
      "px-3 py-1.5 rounded-lg text-xs font-semibold border border-borderSoft hover:border-terracotta hover:text-terracotta transition",
      "Ver detalle"
    );
    btnDetalle.type = "button";
    btnDetalle.addEventListener("click", () => {
      if (typeof onSeleccionarProducto === "function") {
        onSeleccionarProducto(producto);
      }
    });

    inferior.append(bloquePrecio, btnDetalle);
    cuerpo.append(superior, inferior);
    tarjeta.append(marco, cuerpo);
    grilla.appendChild(tarjeta);
  });

  if (window.lucide) {
    window.lucide.createIcons({ root: grilla });
  }
}

export function cerrarModalProducto() {
  const modal = document.getElementById("modalProducto");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.classList.remove("flex");
}

export function abrirModalProducto(producto, onAgregarAlCarrito) {
  const modal = document.getElementById("modalProducto");
  const contenido = document.getElementById("modalProductoContenido");
  if (!modal || !contenido || !producto) return;

  const colores = producto.colores || [];
  const tallas = producto.tallas || [];

  let colorSeleccionado =
    colores.find((c) => tallas.some((t) => obtenerStockVariante(producto, c.nombre, t) > 0)) ||
    colores[0] ||
    null;

  let tallaSeleccionada =
    colorSeleccionado
      ? tallas.find((t) => obtenerStockVariante(producto, colorSeleccionado.nombre, t) > 0) || null
      : null;

  let cantidadElegida = 1;

  function dibujarModal(mensajeFeedback = "", esErrorFeedback = false) {
    contenido.innerHTML = "";

    const grid = crearElemento("div", "grid grid-cols-1 md:grid-cols-2");

    const colImg = crearElemento("div", "imagen-marco md:min-h-[420px] relative");
    const img = crearElemento("img", "");
    img.src = producto.imagenUrl;
    img.alt = producto.nombre;
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      img.remove();
      colImg.prepend(crearRespaldoImagen(producto.nombre, producto.subcategoria));
      if (window.lucide) window.lucide.createIcons({ root: colImg });
    });
    colImg.appendChild(img);

    if (producto.descuentoPorcentaje > 0) {
      colImg.appendChild(
        crearElemento(
          "span",
          "absolute top-3 left-3 bg-coral text-white text-xs font-semibold px-2.5 py-1 rounded-full",
          `${producto.descuentoPorcentaje}% OFF`
        )
      );
    }

    const colInfo = crearElemento("div", "p-6 flex flex-col justify-between gap-5");

    const cabecera = crearElemento("div", "flex items-start justify-between gap-3");
    const titulos = crearElemento("div");
    titulos.appendChild(
      crearElemento(
        "p",
        "text-[11px] font-semibold uppercase tracking-wider text-muted",
        `${producto.categoria} · ${producto.subcategoria}`
      )
    );
    const h2 = crearElemento("h2", "font-serif text-2xl font-semibold text-ink mt-0.5", producto.nombre);
    h2.id = "modalProductoTitulo";
    titulos.appendChild(h2);

    const btnCerrar = crearElemento(
      "button",
      "p-1.5 rounded-lg text-muted hover:text-ink hover:bg-editorialBg transition",
      ""
    );
    btnCerrar.type = "button";
    btnCerrar.setAttribute("aria-label", "Cerrar detalle del producto");
    const iconX = crearElemento("i", "w-5 h-5");
    iconX.setAttribute("data-lucide", "x");
    btnCerrar.appendChild(iconX);
    btnCerrar.addEventListener("click", cerrarModalProducto);

    cabecera.append(titulos, btnCerrar);

    const precioFinal = calcularPrecioFinalBs(producto.precioBs, producto.descuentoPorcentaje);
    const filaPrecio = crearElemento("div", "flex items-baseline gap-2.5 tabular-nums");
    filaPrecio.appendChild(crearElemento("span", "text-xl font-bold text-ink", formatearBs(precioFinal)));
    if (producto.descuentoPorcentaje > 0) {
      filaPrecio.appendChild(
        crearElemento("span", "text-sm text-muted line-through", formatearBs(producto.precioBs))
      );
    }

    const descEl = crearElemento("p", "text-sm text-muted leading-relaxed", producto.descripcion);

    const bloqueColor = crearElemento("div");
    const labelColor = crearElemento(
      "p",
      "text-xs font-semibold uppercase tracking-wider text-ink mb-2",
      `Color: ${colorSeleccionado ? colorSeleccionado.nombre : "No disponible"}`
    );
    const listaColores = crearElemento("div", "flex flex-wrap items-center gap-2.5");

    colores.forEach((color) => {
      const stockEnColor = tallas.reduce(
        (sum, t) => sum + obtenerStockVariante(producto, color.nombre, t),
        0
      );
      const activo = colorSeleccionado && colorSeleccionado.nombre === color.nombre;

      const btnColor = crearElemento(
        "button",
        `swatch-selector ${activo ? "swatch-selector-activo" : ""} ${
          stockEnColor <= 0 ? "opacity-35 cursor-not-allowed" : "cursor-pointer"
        }`,
        ""
      );
      btnColor.type = "button";
      btnColor.style.backgroundColor = sanearColorHex(color.hex);
      btnColor.title = `${color.nombre}${stockEnColor <= 0 ? " (Agotado)" : ""}`;
      btnColor.setAttribute("aria-label", color.nombre);
      btnColor.setAttribute("aria-pressed", String(activo));
      btnColor.disabled = stockEnColor <= 0;

      btnColor.addEventListener("click", () => {
        colorSeleccionado = color;
        if (
          !tallaSeleccionada ||
          obtenerStockVariante(producto, colorSeleccionado.nombre, tallaSeleccionada) <= 0
        ) {
          tallaSeleccionada =
            tallas.find((t) => obtenerStockVariante(producto, colorSeleccionado.nombre, t) > 0) ||
            null;
        }
        cantidadElegida = 1;
        dibujarModal();
      });

      listaColores.appendChild(btnColor);
    });
    bloqueColor.append(labelColor, listaColores);

    const bloqueTalla = crearElemento("div");
    const esCalzado = producto.subcategoria === "Calzado";
    bloqueTalla.appendChild(
      crearElemento(
        "p",
        "text-xs font-semibold uppercase tracking-wider text-ink mb-2",
        esCalzado ? "Numeración de calzado" : "Talla"
      )
    );
    const listaTallas = crearElemento("div", "flex flex-wrap gap-2");

    tallas.forEach((talla) => {
      const stockVar = colorSeleccionado
        ? obtenerStockVariante(producto, colorSeleccionado.nombre, talla)
        : 0;
      const agotada = stockVar <= 0;
      const activa = tallaSeleccionada === talla && !agotada;

      const btnTalla = crearElemento(
        "button",
        `min-w-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition tabular-nums ${
          activa
            ? "btn-variante-activa"
            : agotada
            ? "border-borderSoft bg-editorialBg text-muted/50 line-through cursor-not-allowed"
            : "border-borderSoft bg-surface text-ink hover:border-terracotta"
        }`,
        talla
      );
      btnTalla.type = "button";
      btnTalla.setAttribute("aria-pressed", String(activa));
      btnTalla.disabled = agotada;

      btnTalla.addEventListener("click", () => {
        tallaSeleccionada = talla;
        cantidadElegida = 1;
        dibujarModal();
      });

      listaTallas.appendChild(btnTalla);
    });
    bloqueTalla.appendChild(listaTallas);

    const stockVarianteActual =
      colorSeleccionado && tallaSeleccionada
        ? obtenerStockVariante(producto, colorSeleccionado.nombre, tallaSeleccionada)
        : 0;
    const enCarritoActual =
      colorSeleccionado && tallaSeleccionada
        ? obtenerCantidadEnCarrito(producto.id, colorSeleccionado.nombre, tallaSeleccionada)
        : 0;
    const stockRestante =
      colorSeleccionado && tallaSeleccionada
        ? obtenerStockDisponibleRestante(producto, colorSeleccionado.nombre, tallaSeleccionada)
        : 0;

    if (cantidadElegida > Math.max(1, stockRestante)) {
      cantidadElegida = Math.max(1, stockRestante);
    }

    const estadoStockEl = crearElemento(
      "p",
      `text-xs font-medium tabular-nums ${
        stockRestante > 0 ? "text-emerald-700" : "text-coral"
      }`,
      !colorSeleccionado || !tallaSeleccionada
        ? "Sin variantes disponibles para este producto."
        : stockVarianteActual <= 0
        ? "Variante sin stock."
        : stockRestante <= 0
        ? `Stock de variante: ${stockVarianteActual} und. (ya tienes ${enCarritoActual} en el carrito)`
        : `Disponible: ${stockRestante} und. para agregar (stock variante: ${stockVarianteActual})`
    );

    const filaAccion = crearElemento("div", "flex items-center gap-3 pt-2");

    const controlCant = crearElemento(
      "div",
      "inline-flex items-center border border-borderSoft rounded-lg bg-editorialBg"
    );
    const btnMenos = crearElemento("button", "px-3 py-2 text-sm font-bold text-ink hover:text-terracotta", "−");
    btnMenos.type = "button";
    const spanCant = crearElemento("span", "px-3 py-2 text-sm font-semibold tabular-nums", String(cantidadElegida));
    const btnMas = crearElemento("button", "px-3 py-2 text-sm font-bold text-ink hover:text-terracotta", "+");
    btnMas.type = "button";

    btnMenos.disabled = stockRestante <= 0 || cantidadElegida <= 1;
    btnMas.disabled = stockRestante <= 0 || cantidadElegida >= stockRestante;

    btnMenos.addEventListener("click", () => {
      if (cantidadElegida > 1) {
        cantidadElegida -= 1;
        dibujarModal();
      }
    });

    btnMas.addEventListener("click", () => {
      if (cantidadElegida < stockRestante) {
        cantidadElegida += 1;
        dibujarModal();
      }
    });

    controlCant.append(btnMenos, spanCant, btnMas);

    const btnAgregar = crearElemento(
      "button",
      `flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 ${
        stockRestante > 0 && colorSeleccionado && tallaSeleccionada
          ? "bg-terracotta hover:bg-terracottaDark text-white cursor-pointer"
          : "bg-gray-200 text-gray-500 cursor-not-allowed"
      }`,
      stockRestante > 0 ? "Añadir al carrito" : "Sin stock disponible"
    );
    btnAgregar.type = "button";
    btnAgregar.disabled = stockRestante <= 0 || !colorSeleccionado || !tallaSeleccionada;

    btnAgregar.addEventListener("click", () => {
      if (!colorSeleccionado || !tallaSeleccionada) {
        dibujarModal("Debes seleccionar color y talla.", true);
        return;
      }
      if (typeof onAgregarAlCarrito === "function") {
        const res = onAgregarAlCarrito(producto, colorSeleccionado, tallaSeleccionada, cantidadElegida);
        dibujarModal(res.mensaje, !res.ok);
      }
    });

    filaAccion.append(controlCant, btnAgregar);

    const superiorInfo = crearElemento("div", "space-y-3.5");
    superiorInfo.append(cabecera, filaPrecio, descEl, bloqueColor, bloqueTalla, estadoStockEl);

    const inferiorInfo = crearElemento("div", "space-y-2");
    inferiorInfo.appendChild(filaAccion);

    if (mensajeFeedback) {
      inferiorInfo.appendChild(
        crearElemento(
          "p",
          `text-xs font-medium px-3 py-2 rounded-lg ${
            esErrorFeedback
              ? "bg-red-50 text-red-700 border border-red-200"
              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
          }`,
          mensajeFeedback
        )
      );
    }

    colInfo.append(superiorInfo, inferiorInfo);
    grid.append(colImg, colInfo);
    contenido.appendChild(grid);

    if (window.lucide) {
      window.lucide.createIcons({ root: contenido });
    }
  }

  dibujarModal();
  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

export function cerrarDrawerCarrito() {
  const drawer = document.getElementById("drawerCarrito");
  if (!drawer) return;
  drawer.classList.add("hidden");
  drawer.classList.remove("flex");
}

export function abrirDrawerCarrito(handlers) {
  const drawer = document.getElementById("drawerCarrito");
  if (!drawer) return;
  drawer.classList.remove("hidden");
  drawer.classList.add("flex");
  renderizarDrawerCarrito(handlers, "", false);
}

export function renderizarDrawerCarrito(
  handlers = {},
  mensajeCupon = "",
  esErrorCupon = false
) {
  const contenedor = document.getElementById("drawerCarritoContenido");
  if (!contenedor) return;

  const carrito = obtenerCarrito();
  const resumen = calcularResumenFinanciero(0);
  contenedor.innerHTML = "";

  const header = crearElemento(
    "div",
    "p-5 border-b border-borderSoft flex items-center justify-between"
  );
  header.appendChild(
    crearElemento("h2", "font-serif text-xl font-semibold text-ink", "Tu Carrito")
  );

  const btnCerrar = crearElemento(
    "button",
    "p-1.5 rounded-lg text-muted hover:text-ink hover:bg-editorialBg",
    ""
  );
  btnCerrar.type = "button";
  btnCerrar.setAttribute("aria-label", "Cerrar carrito");
  const iconClose = crearElemento("i", "w-5 h-5");
  iconClose.setAttribute("data-lucide", "x");
  btnCerrar.appendChild(iconClose);
  btnCerrar.addEventListener("click", cerrarDrawerCarrito);
  header.appendChild(btnCerrar);

  const body = crearElemento("div", "flex-1 overflow-y-auto p-5 space-y-4");

  if (carrito.items.length === 0) {
    const vacio = crearElemento("div", "text-center py-12 space-y-2");
    vacio.appendChild(
      crearElemento("p", "font-serif text-lg text-ink", "Tu carrito está vacío")
    );
    vacio.appendChild(
      crearElemento(
        "p",
        "text-xs text-muted",
        "Explora el catálogo y elige color y talla para añadir productos."
      )
    );
    body.appendChild(vacio);
  } else {
    carrito.items.forEach((item, idx) => {
      const fila = crearElemento(
        "div",
        "flex gap-3 p-3 rounded-xl border border-borderSoft bg-editorialBg/60"
      );

      const miniatura = crearElemento("img", "w-16 h-20 rounded-lg object-cover shrink-0 bg-gray-200");
      miniatura.src = item.imagenUrl;
      miniatura.alt = item.nombre;
      miniatura.loading = "lazy";
      miniatura.decoding = "async";
      miniatura.addEventListener("error", () => {
        miniatura.src = "";
        miniatura.classList.add("hidden");
      });

      const info = crearElemento("div", "flex-1 min-w-0");
      const topRow = crearElemento("div", "flex items-start justify-between gap-2");
      topRow.appendChild(
        crearElemento("p", "text-sm font-semibold text-ink truncate", item.nombre)
      );

      const btnEliminar = crearElemento(
        "button",
        "text-muted hover:text-coral p-0.5 shrink-0",
        ""
      );
      btnEliminar.type = "button";
      btnEliminar.setAttribute("aria-label", `Eliminar ${item.nombre}`);
      const iconTrash = crearElemento("i", "w-4 h-4");
      iconTrash.setAttribute("data-lucide", "trash-2");
      btnEliminar.appendChild(iconTrash);
      btnEliminar.addEventListener("click", () => handlers.onEliminarItem?.(idx));
      topRow.appendChild(btnEliminar);

      const varianteTxt = crearElemento(
        "p",
        "text-[11px] text-muted mt-0.5",
        `${item.colorNombre} · Talla ${item.talla}`
      );

      const bottomRow = crearElemento("div", "flex items-center justify-between mt-2.5");

      const cantBox = crearElemento(
        "div",
        "inline-flex items-center border border-borderSoft rounded-lg bg-surface"
      );
      const btnMenos = crearElemento("button", "px-2 py-1 text-xs font-bold text-ink", "−");
      btnMenos.type = "button";
      btnMenos.addEventListener("click", () =>
        handlers.onCambiarCantidad?.(idx, item.cantidad - 1)
      );

      const cantVal = crearElemento(
        "span",
        "px-2.5 py-1 text-xs font-semibold tabular-nums",
        String(item.cantidad)
      );

      const btnMas = crearElemento("button", "px-2 py-1 text-xs font-bold text-ink", "+");
      btnMas.type = "button";
      btnMas.disabled = item.cantidad >= item.stockMaximo;
      if (item.cantidad >= item.stockMaximo) {
        btnMas.classList.add("opacity-40", "cursor-not-allowed");
      }
      btnMas.addEventListener("click", () =>
        handlers.onCambiarCantidad?.(idx, item.cantidad + 1)
      );

      cantBox.append(btnMenos, cantVal, btnMas);

      const subtotalItem = crearElemento(
        "span",
        "text-xs font-bold text-ink tabular-nums",
        formatearBs(item.precioUnitarioBs * item.cantidad)
      );

      bottomRow.append(cantBox, subtotalItem);
      info.append(topRow, varianteTxt, bottomRow);
      fila.append(miniatura, info);
      body.appendChild(fila);
    });
  }

  const footer = crearElemento("div", "p-5 border-t border-borderSoft bg-surface space-y-4");

  if (carrito.items.length > 0) {
    const bloqueCupon = crearElemento("div", "space-y-1.5");
    bloqueCupon.appendChild(
      crearElemento(
        "label",
        "block text-xs font-semibold text-ink",
        "Cupón de descuento (ej. BOLIVIA10, MODA20)"
      )
    );

    if (carrito.cuponAplicado) {
      const tagCupon = crearElemento(
        "div",
        "flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900"
      );
      tagCupon.appendChild(
        crearElemento(
          "span",
          "font-semibold",
          `Activo: ${carrito.cuponAplicado.codigo} (-${carrito.cuponAplicado.porcentaje}%)`
        )
      );
      const btnQuitar = crearElemento(
        "button",
        "text-emerald-800 underline font-medium",
        "Quitar"
      );
      btnQuitar.type = "button";
      btnQuitar.addEventListener("click", () => handlers.onQuitarCupon?.());
      tagCupon.appendChild(btnQuitar);
      bloqueCupon.appendChild(tagCupon);
    } else {
      const formCupon = crearElemento("div", "flex gap-2");
      const inputCupon = crearElemento(
        "input",
        "flex-1 px-3 py-2 text-xs uppercase border border-borderSoft rounded-lg bg-editorialBg text-ink focus:outline-none focus:border-terracotta"
      );
      inputCupon.type = "text";
      inputCupon.maxLength = 25;
      inputCupon.placeholder = "Código de cupón";
      inputCupon.setAttribute("aria-label", "Código de cupón");

      const btnAplicar = crearElemento(
        "button",
        "px-3.5 py-2 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 transition",
        "Aplicar"
      );
      btnAplicar.type = "button";
      btnAplicar.addEventListener("click", () => handlers.onAplicarCupon?.(inputCupon.value));

      formCupon.append(inputCupon, btnAplicar);
      bloqueCupon.appendChild(formCupon);
    }

    if (mensajeCupon) {
      bloqueCupon.appendChild(
        crearElemento(
          "p",
          `text-[11px] font-medium ${esErrorCupon ? "text-coral" : "text-emerald-700"}`,
          mensajeCupon
        )
      );
    }

    const pistas = CUPONES_DISPONIBLES.map((c) => `${c.codigo}: ${c.descripcion}`).join(" · ");
    bloqueCupon.appendChild(crearElemento("p", "text-[11px] text-muted", pistas));
    footer.appendChild(bloqueCupon);
  }

  const resumenBox = crearElemento("div", "space-y-1.5 text-sm tabular-nums pt-2 border-t border-borderSoft");

  const filaSub = crearElemento("div", "flex justify-between text-muted");
  filaSub.appendChild(crearElemento("span", "", "Subtotal"));
  filaSub.appendChild(
    crearElemento("span", "font-medium text-ink", formatearBs(resumen.subtotalProductosBs))
  );
  resumenBox.appendChild(filaSub);

  if (resumen.descuentoCuponBs > 0) {
    const filaDesc = crearElemento("div", "flex justify-between text-emerald-700");
    filaDesc.appendChild(
      crearElemento("span", "", `Descuento cupón (${resumen.codigoCupon})`)
    );
    filaDesc.appendChild(
      crearElemento("span", "font-semibold", `−${formatearBs(resumen.descuentoCuponBs)}`)
    );
    resumenBox.appendChild(filaDesc);
  }

  const filaTotal = crearElemento("div", "flex justify-between text-base font-bold text-ink pt-1.5 border-t border-borderSoft");
  filaTotal.appendChild(crearElemento("span", "", "Subtotal estimado"));
  filaTotal.appendChild(crearElemento("span", "", formatearBs(resumen.totalPagarBs)));
  resumenBox.appendChild(filaTotal);

  footer.appendChild(resumenBox);

  const btnCheckout = crearElemento(
    "button",
    `w-full py-3 px-4 rounded-xl text-sm font-semibold transition ${
      carrito.items.length > 0
        ? "bg-terracotta hover:bg-terracottaDark text-white cursor-pointer"
        : "bg-gray-200 text-gray-500 cursor-not-allowed"
    }`,
    "Continuar a Orden de Compra (Bolivia)"
  );
  btnCheckout.type = "button";
  btnCheckout.disabled = carrito.items.length === 0;
  btnCheckout.addEventListener("click", () => handlers.onIrCheckout?.());
  footer.appendChild(btnCheckout);

  contenedor.append(header, body, footer);
  if (window.lucide) {
    window.lucide.createIcons({ root: contenedor });
  }
}

export function cerrarModalCheckout() {
  const modal = document.getElementById("modalCheckout");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.classList.remove("flex");
}

function renderizarComprobanteOrden(contenedor, orden, onFinalizar) {
  contenedor.innerHTML = "";

  const top = crearElemento("div", "flex items-start justify-between gap-3 border-b border-borderSoft pb-4");
  const tit = crearElemento("div");
  tit.appendChild(
    crearElemento(
      "span",
      "inline-block text-[11px] font-semibold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full mb-1",
      "Orden Registrada en LocalStorage"
    )
  );
  tit.appendChild(
    crearElemento("h2", "font-serif text-2xl font-semibold text-ink", `Comprobante ${orden.numeroOrden}`)
  );
  top.appendChild(tit);

  const btnX = crearElemento("button", "p-1.5 rounded-lg text-muted hover:text-ink", "");
  btnX.type = "button";
  const ic = crearElemento("i", "w-5 h-5");
  ic.setAttribute("data-lucide", "x");
  btnX.appendChild(ic);
  btnX.addEventListener("click", () => {
    cerrarModalCheckout();
    onFinalizar?.();
  });
  top.appendChild(btnX);

  const detalleCliente = crearElemento(
    "div",
    "grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-editorialBg p-4 rounded-xl border border-borderSoft mt-4"
  );
  detalleCliente.appendChild(crearElemento("p", "", `Cliente: ${orden.cliente.nombreCompleto}`));
  detalleCliente.appendChild(crearElemento("p", "", `NIT / CI: ${orden.cliente.nitCi}`));
  detalleCliente.appendChild(crearElemento("p", "", `Teléfono/WhatsApp: ${orden.cliente.telefonoWhatsApp}`));
  detalleCliente.appendChild(crearElemento("p", "", `Correo: ${orden.cliente.correo}`));
  detalleCliente.appendChild(
    crearElemento("p", "", `Entrega: ${orden.envio.departamento} (${formatearBs(orden.envio.costoEnvioBs)})`)
  );
  detalleCliente.appendChild(
    crearElemento("p", "", `Pago: ${orden.pago.metodo} · Ref: ${orden.pago.referenciaSimulada}`)
  );

  const listaItems = crearElemento("div", "mt-4 divide-y divide-borderSoft border border-borderSoft rounded-xl px-4");
  orden.items.forEach((it) => {
    const row = crearElemento("div", "py-2.5 flex justify-between text-xs gap-2");
    row.appendChild(
      crearElemento("span", "text-ink", `${it.cantidad} × ${it.nombre} (${it.colorNombre}, ${it.talla})`)
    );
    row.appendChild(
      crearElemento("span", "font-semibold text-ink tabular-nums", formatearBs(it.subtotalLineaBs))
    );
    listaItems.appendChild(row);
  });

  const r = orden.resumenFinanciero;
  const totales = crearElemento("div", "mt-4 space-y-1 text-sm tabular-nums");
  const fSub = crearElemento("div", "flex justify-between text-muted");
  fSub.append(crearElemento("span", "", "Subtotal"), crearElemento("span", "", formatearBs(r.subtotalProductosBs)));

  const fEnv = crearElemento("div", "flex justify-between text-muted");
  fEnv.append(crearElemento("span", "", "Envío"), crearElemento("span", "", formatearBs(r.costoEnvioBs)));

  const fTot = crearElemento("div", "flex justify-between text-base font-bold text-ink pt-2 border-t border-borderSoft");
  fTot.append(crearElemento("span", "", "Total pagado"), crearElemento("span", "", formatearBs(r.totalPagarBs)));

  totales.append(fSub);
  if (r.descuentoCuponBs > 0) {
    const fCup = crearElemento("div", "flex justify-between text-emerald-700");
    fCup.append(
      crearElemento("span", "", `Cupón (${r.codigoCupon})`),
      crearElemento("span", "", `−${formatearBs(r.descuentoCuponBs)}`)
    );
    totales.appendChild(fCup);
  }
  totales.append(fEnv, fTot);

  const btnListo = crearElemento(
    "button",
    "mt-6 w-full py-2.5 px-4 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-ink/90 transition",
    "Volver al catálogo"
  );
  btnListo.type = "button";
  btnListo.addEventListener("click", () => {
    cerrarModalCheckout();
    onFinalizar?.();
  });

  contenedor.append(top, detalleCliente, listaItems, totales, btnListo);
  if (window.lucide) window.lucide.createIcons({ root: contenedor });
}

export function abrirModalCheckout(onOrdenCompletada) {
  const modal = document.getElementById("modalCheckout");
  const contenido = document.getElementById("modalCheckoutContenido");
  if (!modal || !contenido) return;

  const formState = {
    nombreCompleto: "",
    telefonoWhatsApp: "",
    correo: "",
    nitCi: "",
    modalidadEnvio: "envio_departamento",
    departamento: "La Paz",
    metodoPago: "QR Simple"
  };

  function dibujarCheckout(errores = []) {
    contenido.innerHTML = "";
    const tarifaEnvio = obtenerTarifaEnvio(formState.departamento, formState.modalidadEnvio);
    const resumen = calcularResumenFinanciero(tarifaEnvio);

    const head = crearElemento("div", "flex items-center justify-between border-b border-borderSoft pb-4 mb-4");
    const h2 = crearElemento("h2", "font-serif text-2xl font-semibold text-ink", "Orden de Compra — BOLIVIAMODA");
    h2.id = "modalCheckoutTitulo";
    head.appendChild(h2);

    const btnCerrar = crearElemento("button", "p-1.5 rounded-lg text-muted hover:text-ink", "");
    btnCerrar.type = "button";
    const ic = crearElemento("i", "w-5 h-5");
    ic.setAttribute("data-lucide", "x");
    btnCerrar.appendChild(ic);
    btnCerrar.addEventListener("click", cerrarModalCheckout);
    head.appendChild(btnCerrar);

    contenido.appendChild(head);

    if (errores.length > 0) {
      const boxErr = crearElemento("div", "mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-1");
      errores.forEach((err) => boxErr.appendChild(crearElemento("p", "", `• ${err}`)));
      contenido.appendChild(boxErr);
    }

    const form = crearElemento("form", "space-y-4");

    const crearCampo = (labelTxt, tipo, valor, placeholder, maxLen, onInput) => {
      const wrap = crearElemento("div");
      wrap.appendChild(crearElemento("label", "block text-xs font-semibold text-ink mb-1", labelTxt));
      const inp = crearElemento(
        "input",
        "w-full px-3 py-2 text-sm bg-editorialBg border border-borderSoft rounded-lg text-ink focus:outline-none focus:border-terracotta focus:bg-surface"
      );
      inp.type = tipo;
      inp.value = valor;
      inp.placeholder = placeholder;
      if (maxLen) inp.maxLength = maxLen;
      inp.addEventListener("input", (e) => onInput(e.target.value));
      wrap.appendChild(inp);
      return wrap;
    };

    const filaDatos1 = crearElemento("div", "grid grid-cols-1 sm:grid-cols-2 gap-3");
    filaDatos1.append(
      crearCampo("Nombre completo *", "text", formState.nombreCompleto, "Ej. Camila Mendoza", 100, (v) => {
        formState.nombreCompleto = v;
      }),
      crearCampo("NIT / CI (Facturación) *", "text", formState.nitCi, "Ej. 7845120 LP", 30, (v) => {
        formState.nitCi = v;
      })
    );

    const filaDatos2 = crearElemento("div", "grid grid-cols-1 sm:grid-cols-2 gap-3");
    filaDatos2.append(
      crearCampo("Teléfono / WhatsApp *", "tel", formState.telefonoWhatsApp, "+591 70000000", 25, (v) => {
        formState.telefonoWhatsApp = v;
      }),
      crearCampo("Correo electrónico *", "email", formState.correo, "correo@ejemplo.bo", 100, (v) => {
        formState.correo = v;
      })
    );

    const boxEnvio = crearElemento("div", "p-4 rounded-xl border border-borderSoft bg-editorialBg/60 space-y-3");
    boxEnvio.appendChild(crearElemento("p", "text-xs font-semibold uppercase tracking-wider text-ink", "Entrega en Bolivia"));

    const filaMod = crearElemento("div", "flex flex-wrap gap-4 text-xs");
    [
      { id: "envio_departamento", txt: "Envío a departamento" },
      { id: "recojo_tienda", txt: "Recojo en tienda (0 Bs.)" }
    ].forEach((m) => {
      const lbl = crearElemento("label", "inline-flex items-center gap-2 cursor-pointer");
      const rad = crearElemento("input", "", "");
      rad.type = "radio";
      rad.name = "modalidadEnvio";
      rad.checked = formState.modalidadEnvio === m.id;
      rad.addEventListener("change", () => {
        formState.modalidadEnvio = m.id;
        dibujarCheckout();
      });
      lbl.append(rad, crearElemento("span", "font-medium text-ink", m.txt));
      filaMod.appendChild(lbl);
    });
    boxEnvio.appendChild(filaMod);

    if (formState.modalidadEnvio === "envio_departamento") {
      const selWrap = crearElemento("div");
      selWrap.appendChild(crearElemento("label", "block text-xs font-medium text-ink mb-1", "Departamento de Bolivia"));
      const sel = crearElemento(
        "select",
        "w-full px-3 py-2 text-sm bg-surface border border-borderSoft rounded-lg text-ink"
      );
      DEPARTAMENTOS_BOLIVIA.forEach((dep) => {
        const opt = crearElemento("option", "", `${dep} — Envío ${formatearBs(obtenerTarifaEnvio(dep))}`);
        opt.value = dep;
        opt.selected = formState.departamento === dep;
        sel.appendChild(opt);
      });
      sel.addEventListener("change", (e) => {
        formState.departamento = e.target.value;
        dibujarCheckout();
      });
      selWrap.appendChild(sel);
      boxEnvio.appendChild(selWrap);
    }

    const boxPago = crearElemento("div", "p-4 rounded-xl border border-borderSoft bg-editorialBg/60 space-y-3");
    boxPago.appendChild(crearElemento("p", "text-xs font-semibold uppercase tracking-wider text-ink", "Método de Pago"));

    const filaPagos = crearElemento("div", "grid grid-cols-1 sm:grid-cols-3 gap-2");
    METODOS_PAGO_BOLIVIA.forEach((mp) => {
      const activo = formState.metodoPago === mp;
      const btnP = crearElemento(
        "button",
        `px-3 py-2 rounded-lg text-xs font-semibold border transition ${
          activo
            ? "bg-ink text-white border-ink"
            : "bg-surface text-ink border-borderSoft hover:border-terracotta"
        }`,
        mp
      );
      btnP.type = "button";
      btnP.setAttribute("aria-pressed", String(activo));
      btnP.addEventListener("click", () => {
        formState.metodoPago = mp;
        dibujarCheckout();
      });
      filaPagos.appendChild(btnP);
    });
    boxPago.appendChild(filaPagos);

    if (formState.metodoPago === "QR Simple") {
      const qrBox = crearElemento(
        "div",
        "p-3.5 rounded-xl bg-surface border border-borderSoft flex items-center gap-4 text-xs"
      );
      const qrSim = crearElemento(
        "div",
        "w-20 h-20 rounded-lg border-2 border-dashed border-ink flex flex-col items-center justify-center text-center p-1 font-mono text-[10px] shrink-0 whitespace-pre-line",
        "QR SIMPLE\nBOLIVIA"
      );
      const qrTxt = crearElemento("div", "space-y-1 text-muted");
      qrTxt.appendChild(crearElemento("p", "font-semibold text-ink", "Simulación de cobro QR Simple"));
      qrTxt.appendChild(crearElemento("p", "", `Monto a escanear: ${formatearBs(resumen.totalPagarBs)}`));
      qrBox.append(qrSim, qrTxt);
      boxPago.appendChild(qrBox);
    } else if (formState.metodoPago === "Transferencia Bancaria") {
      boxPago.appendChild(
        crearElemento(
          "p",
          "text-xs text-muted bg-surface p-3 rounded-lg border border-borderSoft",
          "Cuenta Referencial BOLIVIAMODA (Bs.) · Envía el comprobante tras confirmar la orden."
        )
      );
    } else {
      boxPago.appendChild(
        crearElemento(
          "p",
          "text-xs text-muted bg-surface p-3 rounded-lg border border-borderSoft",
          "Pago en efectivo o QR al momento de recibir o recoger tu pedido."
        )
      );
    }

    const boxRes = crearElemento("div", "p-4 rounded-xl border border-borderSoft bg-surface space-y-1.5 text-sm tabular-nums");
    const rSub = crearElemento("div", "flex justify-between text-muted");
    rSub.append(crearElemento("span", "", "Subtotal productos"), crearElemento("span", "", formatearBs(resumen.subtotalProductosBs)));
    boxRes.appendChild(rSub);

    if (resumen.descuentoCuponBs > 0) {
      const rCup = crearElemento("div", "flex justify-between text-emerald-700");
      rCup.append(
        crearElemento("span", "", `Cupón (${resumen.codigoCupon})`),
        crearElemento("span", "", `−${formatearBs(resumen.descuentoCuponBs)}`)
      );
      boxRes.appendChild(rCup);
    }

    const rEnv = crearElemento("div", "flex justify-between text-muted");
    rEnv.append(crearElemento("span", "", "Costo de envío"), crearElemento("span", "", formatearBs(resumen.costoEnvioBs)));

    const rTot = crearElemento("div", "flex justify-between text-base font-bold text-ink pt-2 border-t border-borderSoft");
    rTot.append(crearElemento("span", "", "Total a pagar"), crearElemento("span", "", formatearBs(resumen.totalPagarBs)));
    boxRes.appendChild(rEnv, rTot);

    const btnConfirmar = crearElemento(
      "button",
      "w-full py-3 px-4 rounded-xl bg-terracotta hover:bg-terracottaDark text-white text-sm font-semibold transition",
      `Confirmar Orden · ${formatearBs(resumen.totalPagarBs)}`
    );
    btnConfirmar.type = "submit";

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const resultado = procesarOrdenCompra(formState);
      if (!resultado.ok) {
        dibujarCheckout(resultado.errores);
        return;
      }
      renderizarComprobanteOrden(contenido, resultado.orden, onOrdenCompletada);
    });

    form.append(filaDatos1, filaDatos2, boxEnvio, boxPago, boxRes, btnConfirmar);
    contenido.appendChild(form);

    if (window.lucide) window.lucide.createIcons({ root: contenido });
  }

  dibujarCheckout();
  modal.classList.remove("hidden");
  modal.classList.add("flex");
}
