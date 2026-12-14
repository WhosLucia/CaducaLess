"use strict";

const panelInformes = document.querySelector("#informes-admin");
const informeSemana = document.querySelector("#informe-semana");
const informeDatos = document.querySelector("#informe-datos");
const informeVacio = document.querySelector("#informe-vacio");
let informes = [];
let revisionInformes = 0;

function mostrarInforme() {
  const informe = informes.find(item => item.semana === informeSemana.value);
  if (!informe) return;
  const utilidad = informe.recibieron_aviso
    ? new Intl.NumberFormat("es", { maximumFractionDigits: 1 }).format(100 * informe.encontraron_util / informe.recibieron_aviso) + " %"
    : "Sin respuestas sobre avisos";
  const valores = [informe.respuestas, informe.recibieron_aviso, informe.encontraron_util, utilidad, informe.alimentos];
  informeDatos.querySelectorAll("dd").forEach((celda, indice) => { celda.textContent = valores[indice]; });
}

async function consultarInformes() {
  const usuario = usuarioActivo;
  const revision = ++revisionInformes;
  informes = [];
  panelInformes.hidden = true;
  informeSemana.replaceChildren();
  if (!usuario || recuperando) return;
  try {
    const remoto = resultado(await clienteSupabase.rpc("informes_admin"));
    if (revision !== revisionInformes || usuarioActivo !== usuario || !Array.isArray(remoto)) return;
    informes = remoto;
    for (const informe of informes) {
      const inicio = new Date(informe.semana + "T00:00:00Z");
      const fin = new Date(inicio.getTime() + 6 * 86400000);
      const formato = new Intl.DateTimeFormat("es", { dateStyle: "long", timeZone: "UTC" });
      informeSemana.add(new Option(formato.format(inicio) + " – " + formato.format(fin), informe.semana));
    }
    informeVacio.hidden = informes.length > 0;
    informeSemana.closest("label").hidden = !informes.length;
    informeDatos.hidden = !informes.length;
    mostrarInforme();
    panelInformes.hidden = false;
  } catch {
    // Los informes son independientes de las operaciones de la despensa.
  }
}

informeSemana.addEventListener("change", mostrarInforme);
