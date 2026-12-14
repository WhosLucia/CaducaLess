"use strict";

const lector = document.querySelector("#lector");
const camara = document.querySelector("#camara");
const videoCodigo = document.querySelector("#vista-codigo");
const buscarCodigo = document.querySelector("#buscar-codigo");
const campoCodigo = buscarCodigo.elements.codigo;
const avisoCodigo = document.querySelector("#aviso-codigo");
let sesionCamara = null;
let bibliotecaLector;

function codigoValido(codigo) {
  if (!/^(?:\d{8}|\d{12,14})$/.test(codigo)) return false;
  const digitos = [...codigo].map(Number);
  const control = digitos.pop();
  const suma = digitos.reverse().reduce((total, digito, indice) => total + digito * (indice % 2 ? 1 : 3), 0);
  return (10 - suma % 10) % 10 === control;
}

function sugerirCategoria(producto) {
  const etiquetas = (producto.categories_tags || []).join(" ");
  const reglas = [
    [/frozen|ice-creams/, "Congelados"],
    [/dairies|yogurts|cheeses|milks/, "Lácteos"],
    [/fish|meats|seafood|poultries/, "Carne y pescado"],
    [/fruits|vegetables/, "Frutas y verduras"],
    [/breads|cereals|pastas/, "Pan y cereales"]
  ];
  return reglas.find(([patron]) => patron.test(etiquetas))?.[1] || "Otros";
}

async function rellenarProducto(codigo) {
  const boton = buscarCodigo.querySelector("button");
  if (boton.disabled) return;
  if (!codigoValido(codigo)) {
    avisoCodigo.textContent = "Revisa los dígitos del código o añade el alimento a mano.";
    return;
  }
  boton.disabled = true;
  avisoCodigo.textContent = "Buscando el producto…";
  try {
    const url = new URL("https://world.openfoodfacts.org/api/v2/product/" + codigo + ".json");
    url.searchParams.set("fields", "product_name_es,product_name,categories_tags");
    const respuesta = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(10000) });
    if (respuesta.status === 404) {
      avisoCodigo.textContent = "El producto no aparece en Open Food Facts. Puedes añadirlo a mano.";
      return;
    }
    if (!respuesta.ok) throw new Error("Error de catálogo");
    const { product } = await respuesta.json();
    const nombre = (product?.product_name_es || product?.product_name || "").trim();
    if (!nombre) {
      avisoCodigo.textContent = "El producto no tiene un nombre en Open Food Facts. Puedes añadirlo a mano.";
      return;
    }
    campos.name.value = nombre.slice(0, 80);
    campos.name.setCustomValidity("");
    campos.category.value = sugerirCategoria(product);
    avisoCodigo.textContent = "Datos de Open Food Facts. Revisa el nombre y la categoría, y completa la caducidad.";
    campos.expiry.focus();
  } catch {
    avisoCodigo.textContent = "No se pudo consultar Open Food Facts. Puedes completar el formulario a mano.";
  } finally {
    boton.disabled = false;
  }
}

// Enfoque automático continuo, si la cámara lo permite (sobre todo en móviles)
async function enfocarContinuamente() {
  const pista = videoCodigo.srcObject?.getVideoTracks?.()[0];
  try {
    if (pista?.getCapabilities?.().focusMode?.includes("continuous")) {
      await pista.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
    }
  } catch {
    // Si el navegador no lo admite, se sigue con el enfoque por defecto
  }
}

function detenerCamara() {
  sesionCamara?.controles?.stop();
  videoCodigo.srcObject?.getTracks().forEach(pista => pista.stop());
  videoCodigo.srcObject = null;
  sesionCamara = null;
  videoCodigo.hidden = true;
  camara.textContent = "Activar cámara";
}

camara.addEventListener("click", async () => {
  if (sesionCamara) {
    detenerCamara();
    avisoCodigo.textContent = "";
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    avisoCodigo.textContent = "La cámara requiere el enlace HTTPS y un navegador compatible. También puedes escribir el código.";
    return;
  }
  const sesion = {};
  sesionCamara = sesion;
  camara.textContent = "Cerrar cámara";
  avisoCodigo.textContent = "Coloca el código de barras frente a la cámara.";
  try {
    bibliotecaLector ??= new Promise((resolver, rechazar) => {
      const script = document.createElement("script");
      script.src = "zxing-browser.min.js";
      script.onload = resolver;
      script.onerror = () => {
        bibliotecaLector = null;
        rechazar(new Error("Lector no disponible"));
      };
      document.head.append(script);
    });
    await bibliotecaLector;
    if (sesionCamara !== sesion) return;
    videoCodigo.hidden = false;
    // Solo los formatos de los envases de comida (EAN-13, EAN-8 y UPC-A) y modo "esforzarse más".
    // Claves de DecodeHintType en ZXing: 2 = POSSIBLE_FORMATS, 3 = TRY_HARDER.
    const formatos = ZXingBrowser.BarcodeFormat;
    const pistas = new Map([[2, [formatos.EAN_13, formatos.EAN_8, formatos.UPC_A]], [3, true]]);
    // Intenta leer cada 0,1 s (antes, cada 0,5 s)
    const escaner = new ZXingBrowser.BrowserMultiFormatOneDReader(pistas, { delayBetweenScanAttempts: 100, delayBetweenScanSuccess: 100 });
    sesion.controles = await escaner.decodeFromConstraints(
      { audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } }, videoCodigo,
      (resultado, error, controles) => {
        const codigo = resultado?.getText();
        if (sesionCamara !== sesion || !codigo || !codigoValido(codigo)) return;
        // Doble lectura: el mismo código en dos fotogramas seguidos, para evitar lecturas erróneas
        if (sesion.ultimoCodigo !== codigo) {
          sesion.ultimoCodigo = codigo;
          return;
        }
        sesion.controles = controles;
        detenerCamara();
        campoCodigo.value = codigo;
        rellenarProducto(codigo);
      }
    );
    if (sesionCamara !== sesion) {
      sesion.controles.stop();
      return;
    }
    enfocarContinuamente();
  } catch {
    if (sesionCamara !== sesion) return;
    detenerCamara();
    avisoCodigo.textContent = "No se pudo abrir la cámara. Revisa el permiso del navegador o escribe el código.";
  }
});

buscarCodigo.addEventListener("submit", evento => {
  evento.preventDefault();
  detenerCamara();
  rellenarProducto(campoCodigo.value.trim());
});
lector.addEventListener("toggle", () => { if (!lector.open) detenerCamara(); });
window.addEventListener("pagehide", detenerCamara);
