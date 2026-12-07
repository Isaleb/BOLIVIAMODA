// Gestión del estado del catálogo, filtros, stock, cupones y persistencia en Bs.

const RUTA_PRODUCTOS = "./data/productos.json";
const CLAVE_CARRITO = "boliviamoda_carrito_v1";
const CLAVE_ORDENES = "boliviamoda_ordenes_v1";
const HEX_VALIDO = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;

export const CATEGORIAS_PRINCIPALES = ["Todos", "Hombre", "Mujer", "Niños"];

export const SUBCATEGORIAS_CATALOGO = [
  "Todas",
  "Abrigos",
  "Pantalones",
  "Poleras y Camisas",
  "Vestidos",
  "Calzado",
  "Accesorios"
];

export const CUPONES_DISPONIBLES = [
  {
    codigo: "BOLIVIA10",
    porcentaje: 10,
    subtotalMinimoBs: 150,
    descripcion: "10% adicional desde 150 Bs."
  },
  {
    codigo: "MODA20",
    porcentaje: 20,
    subtotalMinimoBs: 350,
    descripcion: "20% adicional desde 350 Bs."
  }
];

const filtrosPorDefecto = () => ({
  categoria: "Todos",
  subcategoria: "Todas",
  busqueda: "",
  precioMin: null,
  precioMax: null,
  soloDisponibles: false
});

export function sanearColorHex(hex, fallback = "#D1D5DB") {
  if (typeof hex === "string" && HEX_VALIDO.test(hex.trim())) {
    return hex.trim();
  }
  return fallback;
}

function normalizarItemCarrito(item) {
  if (!item || typeof item !== "object") return null;
  const cantidad = Math.floor(Number(item.cantidad) || 0);
  const precioUnitarioBs = Number(item.precioUnitarioBs);
  const stockMaximo = Math.max(1, Math.floor(Number(item.stockMaximo) || 1));

  if (!item.productoId || !item.nombre || cantidad <= 0 || Number.isNaN(precioUnitarioBs)) {
    return null;
  }

  return {
    ...item,
    cantidad: Math.min(cantidad, stockMaximo),
    precioUnitarioBs: Math.max(0, precioUnitarioBs),
    stockMaximo,
    colorHex: sanearColorHex(item.colorHex)
  };
}

function cargarCarritoDesdeStorage() {
  try {
    const raw = localStorage.getItem(CLAVE_CARRITO);
    if (!raw) {
      return { items: [], cuponAplicado: null };
    }
    const parsed = JSON.parse(raw);
    const itemsNormalizados = Array.isArray(parsed?.items)
      ? parsed.items.map(normalizarItemCarrito).filter(Boolean)
      : [];
    return {
      items: itemsNormalizados,
      cuponAplicado: parsed?.cuponAplicado || null
    };
  } catch {
    return { items: [], cuponAplicado: null };
  }
}

function guardarCarritoEnStorage() {
  try {
    localStorage.setItem(
      CLAVE_CARRITO,
      JSON.stringify({
        items: estado.carrito.items,
        cuponAplicado: estado.carrito.cuponAplicado
      })
    );
  } catch (err) {
    console.warn("No se pudo guardar el carrito en LocalStorage:", err);
  }
}

const estado = {
  productos: [],
  filtros: filtrosPorDefecto(),
  carrito: cargarCarritoDesdeStorage(),
  cargando: false,
  error: null
};

export function recargarCarritoDesdeStorage() {
  estado.carrito = cargarCarritoDesdeStorage();
  revalidarCuponConSubtotal();
  return obtenerCarrito();
}

export function calcularPrecioFinalBs(precioBs, descuentoPorcentaje = 0) {
  const base = Number(precioBs) || 0;
  const desc = Math.min(Math.max(Number(descuentoPorcentaje) || 0, 0), 90);
  if (desc <= 0) return base;
  const calculado = base * (1 - desc / 100);
  return Math.round(calculado * 100) / 100;
}

export function formatearBs(monto) {
  const valor = Number(monto) || 0;
  const esEntero = Number.isInteger(valor);
  const formateado = valor.toLocaleString("es-BO", {
    minimumFractionDigits: esEntero ? 0 : 2,
    maximumFractionDigits: 2
  });
  return `${formateado} Bs.`;
}

export async function cargarProductos() {
  estado.cargando = true;
  estado.error = null;

  try {
    const respuesta = await fetch(RUTA_PRODUCTOS, { cache: "no-store" });
    if (!respuesta.ok) {
      throw new Error(`No se pudo cargar el catálogo (HTTP ${respuesta.status}).`);
    }

    const datos = await respuesta.json();
    if (!Array.isArray(datos)) {
      throw new Error("El formato de productos.json no es válido.");
    }

    estado.productos = datos;
    return estado.productos;
  } catch (err) {
    estado.error =
      err.message ||
      "Error al leer data/productos.json. Si abres el archivo directamente (file://), ejecuta un servidor local.";
    estado.productos = [];
    throw err;
  } finally {
    estado.cargando = false;
  }
}

export function obtenerProductos() {
  return estado.productos;
}

export function obtenerFiltros() {
  return { ...estado.filtros };
}

export function actualizarFiltros(parcial = {}) {
  estado.filtros = {
    ...estado.filtros,
    ...parcial
  };
  return obtenerFiltros();
}

export function limpiarFiltros() {
  estado.filtros = filtrosPorDefecto();
  return obtenerFiltros();
}

export function obtenerProductosFiltrados() {
  const { categoria, subcategoria, busqueda, precioMin, precioMax, soloDisponibles } =
    estado.filtros;
  const termino = (busqueda || "").trim().toLowerCase();

  return estado.productos.filter((producto) => {
    if (categoria && categoria !== "Todos" && producto.categoria !== categoria) {
      return false;
    }

    if (
      subcategoria &&
      subcategoria !== "Todas" &&
      producto.subcategoria !== subcategoria
    ) {
      return false;
    }

    if (soloDisponibles && Number(producto.stockTotal) <= 0) {
      return false;
    }

    const precioEfectivo = calcularPrecioFinalBs(
      producto.precioBs,
      producto.descuentoPorcentaje
    );

    if (precioMin !== null && precioMin !== "" && !Number.isNaN(Number(precioMin))) {
      if (precioEfectivo < Number(precioMin)) return false;
    }

    if (precioMax !== null && precioMax !== "" && !Number.isNaN(Number(precioMax))) {
      if (precioEfectivo > Number(precioMax)) return false;
    }

    if (termino) {
      const campos = [
        producto.nombre,
        producto.descripcion,
        producto.categoria,
        producto.subcategoria,
        ...(producto.colores || []).map((c) => c.nombre)
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (!campos.includes(termino)) {
        return false;
      }
    }

    return true;
  });
}

export function obtenerStockVariante(producto, colorNombre, talla) {
  if (!producto || !colorNombre || !talla) return 0;
  const mapa = producto.stockPorVariante || {};
  const clave = `${colorNombre}|${talla}`;
  return Math.max(0, Number(mapa[clave] ?? 0));
}

export function obtenerCantidadEnCarrito(productoId, colorNombre, talla) {
  const hallado = estado.carrito.items.find(
    (item) =>
      item.productoId === productoId &&
      item.colorNombre === colorNombre &&
      item.talla === talla
  );
  return hallado ? Number(hallado.cantidad) || 0 : 0;
}

export function obtenerStockDisponibleRestante(producto, colorNombre, talla) {
  const stockBase = obtenerStockVariante(producto, colorNombre, talla);
  const enCarrito = obtenerCantidadEnCarrito(producto.id, colorNombre, talla);
  return Math.max(0, stockBase - enCarrito);
}

export function obtenerCarrito() {
  return {
    items: estado.carrito.items.map((i) => ({ ...i })),
    cuponAplicado: estado.carrito.cuponAplicado ? { ...estado.carrito.cuponAplicado } : null
  };
}

export function obtenerTotalUnidadesCarrito() {
  return estado.carrito.items.reduce((acc, item) => acc + (Number(item.cantidad) || 0), 0);
}

export function agregarAlCarrito(producto, colorObj, talla, cantidad = 1) {
  if (!producto || !colorObj || !talla) {
    return { ok: false, mensaje: "Selecciona un color y una talla válidos." };
  }

  const stockVariante = obtenerStockVariante(producto, colorObj.nombre, talla);
  if (stockVariante <= 0) {
    return { ok: false, mensaje: "La variante seleccionada no tiene stock disponible." };
  }

  const cantSolicitada = Math.max(1, Math.floor(Number(cantidad) || 1));
  const idx = estado.carrito.items.findIndex(
    (item) =>
      item.productoId === producto.id &&
      item.colorNombre === colorObj.nombre &&
      item.talla === talla
  );

  const cantidadActual = idx >= 0 ? estado.carrito.items[idx].cantidad : 0;
  if (cantidadActual + cantSolicitada > stockVariante) {
    const restantes = Math.max(0, stockVariante - cantidadActual);
    return {
      ok: false,
      mensaje:
        restantes === 0
          ? `Ya tienes el máximo disponible (${stockVariante} und.) de esta variante en el carrito.`
          : `Solo puedes agregar ${restantes} unidad(es) más de esta variante.`
    };
  }

  const precioUnitarioBs = calcularPrecioFinalBs(
    producto.precioBs,
    producto.descuentoPorcentaje
  );

  if (idx >= 0) {
    estado.carrito.items[idx].cantidad = cantidadActual + cantSolicitada;
    estado.carrito.items[idx].stockMaximo = stockVariante;
  } else {
    estado.carrito.items.push({
      productoId: producto.id,
      nombre: producto.nombre,
      categoria: producto.categoria,
      subcategoria: producto.subcategoria,
      colorNombre: colorObj.nombre,
      colorHex: sanearColorHex(colorObj.hex),
      talla,
      precioOriginalBs: producto.precioBs,
      descuentoPorcentaje: producto.descuentoPorcentaje || 0,
      precioUnitarioBs,
      cantidad: cantSolicitada,
      stockMaximo: stockVariante,
      imagenUrl: producto.imagenUrl
    });
  }

  guardarCarritoEnStorage();
  return {
    ok: true,
    mensaje: `Añadido: ${producto.nombre} (${colorObj.nombre}, Talla ${talla}).`
  };
}

export function actualizarCantidadItem(indice, nuevaCantidad) {
  const item = estado.carrito.items[indice];
  if (!item) return;

  const cant = Math.floor(Number(nuevaCantidad) || 0);
  if (cant <= 0) {
    estado.carrito.items.splice(indice, 1);
  } else {
    const maxStock = Math.max(1, Number(item.stockMaximo) || 1);
    item.cantidad = Math.min(cant, maxStock);
  }

  revalidarCuponConSubtotal();
  guardarCarritoEnStorage();
}

export function eliminarItemCarrito(indice) {
  if (indice >= 0 && indice < estado.carrito.items.length) {
    estado.carrito.items.splice(indice, 1);
    revalidarCuponConSubtotal();
    guardarCarritoEnStorage();
  }
}

export function vaciarCarrito() {
  estado.carrito.items = [];
  estado.carrito.cuponAplicado = null;
  guardarCarritoEnStorage();
}

function calcularSubtotalProductos() {
  return estado.carrito.items.reduce(
    (sum, item) => sum + (Number(item.precioUnitarioBs) || 0) * (Number(item.cantidad) || 0),
    0
  );
}

function revalidarCuponConSubtotal() {
  if (!estado.carrito.cuponAplicado) return;
  const subtotal = calcularSubtotalProductos();
  const minRequerido = Number(estado.carrito.cuponAplicado.subtotalMinimoBs) || 0;
  if (estado.carrito.items.length === 0 || subtotal < minRequerido) {
    estado.carrito.cuponAplicado = null;
  }
}

export function aplicarCupon(codigoIngresado) {
  const limpio = (codigoIngresado || "").trim().toUpperCase();
  if (!limpio) {
    return { ok: false, mensaje: "Ingresa un código promocional." };
  }

  const cupon = CUPONES_DISPONIBLES.find((c) => c.codigo === limpio);
  if (!cupon) {
    return { ok: false, mensaje: `El cupón "${limpio}" no es válido.` };
  }

  const subtotal = calcularSubtotalProductos();
  if (subtotal < cupon.subtotalMinimoBs) {
    return {
      ok: false,
      mensaje: `El cupón ${cupon.codigo} requiere un subtotal mínimo de ${formatearBs(
        cupon.subtotalMinimoBs
      )}.`
    };
  }

  estado.carrito.cuponAplicado = { ...cupon };
  guardarCarritoEnStorage();
  return {
    ok: true,
    mensaje: `Cupón ${cupon.codigo} aplicado (${cupon.porcentaje}% adicional).`
  };
}

export function quitarCupon() {
  estado.carrito.cuponAplicado = null;
  guardarCarritoEnStorage();
}

export function calcularResumenFinanciero(costoEnvioBs = 0) {
  const subtotalProductosBs = Math.round(calcularSubtotalProductos() * 100) / 100;
  let descuentoCuponBs = 0;

  if (estado.carrito.cuponAplicado && subtotalProductosBs > 0) {
    const pct = Number(estado.carrito.cuponAplicado.porcentaje) || 0;
    descuentoCuponBs = Math.round(subtotalProductosBs * (pct / 100) * 100) / 100;
  }

  const envio = Math.max(0, Number(costoEnvioBs) || 0);
  const totalPagarBs =
    Math.round((subtotalProductosBs - descuentoCuponBs + envio) * 100) / 100;

  return {
    subtotalProductosBs,
    descuentoCuponBs,
    codigoCupon: estado.carrito.cuponAplicado?.codigo || null,
    costoEnvioBs: envio,
    totalPagarBs: Math.max(0, totalPagarBs)
  };
}

export function obtenerOrdenes() {
  try {
    const raw = localStorage.getItem(CLAVE_ORDENES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function registrarOrden(orden) {
  const actuales = obtenerOrdenes();
  const nuevas = [orden, ...actuales];
  try {
    localStorage.setItem(CLAVE_ORDENES, JSON.stringify(nuevas));
  } catch (err) {
    console.warn("No se pudo guardar el historial de órdenes:", err);
  }
  return nuevas;
}
