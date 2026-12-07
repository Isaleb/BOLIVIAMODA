// Simulación de orden de compra para BOLIVIAMODA (Bolivia)

import {
  calcularResumenFinanciero,
  obtenerCarrito,
  obtenerOrdenes,
  registrarOrden,
  vaciarCarrito
} from "./store.js";

export const DEPARTAMENTOS_BOLIVIA = [
  "La Paz",
  "Santa Cruz",
  "Cochabamba",
  "Oruro",
  "Potosí",
  "Chuquisaca",
  "Tarija",
  "Beni",
  "Pando"
];

export const TARIFAS_ENVIO_BOLIVIA = {
  "La Paz": 20,
  "Santa Cruz": 25,
  "Cochabamba": 20,
  "Oruro": 25,
  "Potosí": 30,
  "Chuquisaca": 25,
  "Tarija": 30,
  "Beni": 35,
  "Pando": 40
};

export const METODOS_PAGO_BOLIVIA = [
  "QR Simple",
  "Transferencia Bancaria",
  "Pago Contra Entrega"
];

export function obtenerTarifaEnvio(departamento, modalidad = "envio_departamento") {
  if (modalidad === "recojo_tienda") return 0;
  return TARIFAS_ENVIO_BOLIVIA[departamento] ?? 25;
}

export function validarDatosCheckout(datos) {
  const errores = [];

  if (!datos.nombreCompleto || datos.nombreCompleto.trim().length < 3) {
    errores.push("Ingresa tu nombre completo.");
  }

  const telefonoLimpio = (datos.telefonoWhatsApp || "").trim();
  if (!/^[+\d\s()-]{7,20}$/.test(telefonoLimpio)) {
    errores.push("Ingresa un número de teléfono o WhatsApp válido.");
  }

  const correoLimpio = (datos.correo || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
    errores.push("Ingresa un correo electrónico válido.");
  }

  const nitCiLimpio = (datos.nitCi || "").trim();
  if (nitCiLimpio.length < 5) {
    errores.push("Ingresa tu NIT o CI para facturación.");
  }

  if (datos.modalidadEnvio === "envio_departamento" && !DEPARTAMENTOS_BOLIVIA.includes(datos.departamento)) {
    errores.push("Selecciona un departamento válido de Bolivia.");
  }

  if (!METODOS_PAGO_BOLIVIA.includes(datos.metodoPago)) {
    errores.push("Selecciona un método de pago.");
  }

  return errores;
}

export function generarNumeroOrden() {
  const anio = new Date().getFullYear();
  const correlativo = obtenerOrdenes().length + 1;
  return `BM-${anio}-${String(correlativo).padStart(4, "0")}`;
}

export function procesarOrdenCompra(datosFormulario) {
  const carrito = obtenerCarrito();
  if (!carrito.items || carrito.items.length === 0) {
    return { ok: false, errores: ["Tu carrito está vacío."] };
  }

  const errores = validarDatosCheckout(datosFormulario);
  if (errores.length > 0) {
    return { ok: false, errores };
  }

  const costoEnvioBs = obtenerTarifaEnvio(
    datosFormulario.departamento,
    datosFormulario.modalidadEnvio
  );
  const resumen = calcularResumenFinanciero(costoEnvioBs);
  const numeroOrden = generarNumeroOrden();

  const orden = {
    numeroOrden,
    fechaCreacion: new Date().toISOString(),
    estado: "Confirmada (Simulación)",
    cliente: {
      nombreCompleto: datosFormulario.nombreCompleto.trim(),
      telefonoWhatsApp: datosFormulario.telefonoWhatsApp.trim(),
      correo: datosFormulario.correo.trim(),
      nitCi: datosFormulario.nitCi.trim()
    },
    envio: {
      modalidad: datosFormulario.modalidadEnvio,
      departamento:
        datosFormulario.modalidadEnvio === "envio_departamento"
          ? datosFormulario.departamento
          : "Recojo en Tienda",
      costoEnvioBs
    },
    pago: {
      metodo: datosFormulario.metodoPago,
      referenciaSimulada:
        datosFormulario.metodoPago === "QR Simple"
          ? `QR-${numeroOrden}`
          : datosFormulario.metodoPago === "Transferencia Bancaria"
          ? `TRF-${numeroOrden}`
          : `CE-${numeroOrden}`
    },
    items: carrito.items.map((item) => ({
      productoId: item.productoId,
      nombre: item.nombre,
      colorNombre: item.colorNombre,
      talla: item.talla,
      precioUnitarioBs: item.precioUnitarioBs,
      cantidad: item.cantidad,
      subtotalLineaBs: Math.round(item.precioUnitarioBs * item.cantidad * 100) / 100
    })),
    resumenFinanciero: resumen
  };

  registrarOrden(orden);
  vaciarCarrito();

  return { ok: true, orden };
}
