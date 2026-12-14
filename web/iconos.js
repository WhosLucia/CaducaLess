"use strict";

// Emoji de cada alimento: se busca una palabra conocida en el nombre y, si no hay ninguna,
// se usa el emoji de su categoría. El orden importa: gana la primera fila que coincide
// (por eso "helado" va antes que "leche" y "leche" antes que "coco").
const emojisAlimentos = [
  ["🍦", "helado polo"],
  ["🧈", "mantequilla margarina"],
  ["🧀", "queso mozzarella parmesano burrata"],
  ["🥛", "leche nata kefir batido yogur yogurt natillas"],
  ["🥚", "huevo"],
  ["🍅", "tomate"],
  ["🥔", "patata papa"],
  ["🥕", "zanahoria"],
  ["🧅", "cebolla cebolleta chalota puerro"],
  ["🧄", "ajo"],
  ["🥦", "brocoli coliflor"],
  ["🥬", "lechuga espinaca acelga col repollo kale rucula canonigo"],
  ["🥒", "pepino calabacin pepinillo"],
  ["🍆", "berenjena"],
  ["🫑", "pimiento"],
  ["🌶️", "guindilla chile jalapeno"],
  ["🌽", "maiz mazorca"],
  ["🍄", "seta champinon hongo boletus"],
  ["🥑", "aguacate"],
  ["🍎", "manzana"],
  ["🍐", "pera"],
  ["🍊", "naranja mandarina clementina"],
  ["🍋", "limon lima"],
  ["🍌", "platano banana"],
  ["🍇", "uva"],
  ["🍓", "fresa freson frambuesa"],
  ["🫐", "arandano mora"],
  ["🍒", "cereza"],
  ["🍑", "melocoton nectarina albaricoque"],
  ["🍍", "pina"],
  ["🥭", "mango"],
  ["🥝", "kiwi"],
  ["🍉", "sandia"],
  ["🍈", "melon"],
  ["🥥", "coco"],
  ["🍔", "hamburguesa"],
  ["🌭", "salchicha frankfurt"],
  ["🥓", "bacon beicon panceta"],
  ["🍗", "pollo pavo muslo pechuga alita"],
  ["🍖", "cerdo cordero costilla chuleta jamon chorizo salchichon fuet embutido"],
  ["🥩", "ternera filete carne entrecot solomillo"],
  ["🍤", "gamba langostino marisco gambon"],
  ["🦑", "calamar sepia pulpo"],
  ["🦪", "mejillon almeja ostra"],
  ["🐟", "pescado salmon merluza atun bacalao sardina dorada lubina boqueron"],
  ["🥖", "baguette barra"],
  ["🥐", "croissant cruasan"],
  ["🍞", "pan"],
  ["🍚", "arroz"],
  ["🍝", "pasta espagueti macarron fideo tallarin lasana"],
  ["🫘", "lenteja garbanzo judia alubia frijol guisante haba"],
  ["🍕", "pizza"],
  ["🥟", "empanadilla gyoza"],
  ["🥣", "cereales avena muesli granola"],
  ["🥜", "cacahuete nuez almendra avellana pistacho"],
  ["🍫", "chocolate cacao"],
  ["🍪", "galleta"],
  ["🍰", "tarta pastel bizcocho"],
  ["🍯", "miel mermelada"],
  ["🫒", "aceituna oliva aceite"],
  ["🧃", "zumo"],
  ["🥤", "refresco"],
  ["🍷", "vino"],
  ["🍺", "cerveza"],
  ["☕", "cafe"],
  ["🥗", "ensalada"],
  ["🍜", "sopa caldo crema"],
  ["🥪", "sandwich"],
  ["🌿", "albahaca perejil cilantro hierbabuena"],
  ["🥫", "lata conserva"]
].map(([emoji, palabras]) => [emoji, palabras.split(" ")]);

// Emoji y clase de color (pastel) de cada categoría.
const estiloCategorias = {
  "Frutas y verduras": { emoji: "🥬", clase: "cat-frutas" },
  "Lácteos": { emoji: "🥛", clase: "cat-lacteos" },
  "Carne y pescado": { emoji: "🥩", clase: "cat-carne" },
  "Pan y cereales": { emoji: "🍞", clase: "cat-pan" },
  "Congelados": { emoji: "🧊", clase: "cat-congelados" },
  "Otros": { emoji: "🥫", clase: "cat-otros" }
};

function normalizarTexto(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

// Acepta la palabra en singular o en plural ("tomate", "tomates", "limones", "nueces").
function coincidePalabra(palabra, clave) {
  return palabra === clave || palabra === clave + "s" || palabra === clave + "es" ||
    (clave.endsWith("z") && palabra === clave.slice(0, -1) + "ces");
}

function emojiAlimento(nombre, categoria) {
  const palabras = normalizarTexto(nombre).split(/[^a-zñ]+/).filter(Boolean);
  const fila = emojisAlimentos.find(([, claves]) => claves.some(clave => palabras.some(palabra => coincidePalabra(palabra, clave))));
  return fila ? fila[0] : (estiloCategorias[categoria] || estiloCategorias.Otros).emoji;
}

function claseCategoria(categoria) {
  return (estiloCategorias[categoria] || estiloCategorias.Otros).clase;
}
