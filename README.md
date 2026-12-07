# BOLIVIAMODA — Tienda Virtual de Moda, Ropa y Calzado (Bolivia)

Aplicación web de comercio electrónico **100% Frontend** (sin backend ni compiladores), construida con **HTML5 semántico**, **CSS3**, **Tailwind CSS (CDN)**, **Lucide Icons (CDN)**, **Google Fonts** (`Playfair Display` y `Plus Jakarta Sans`) y **JavaScript modular nativo (`ES6+`)**. Utiliza `data/productos.json` como catálogo estático y `LocalStorage` para persistir el carrito de compras, cupones y el historial de órdenes de compra en **Bolivianos (`Bs.`)**.

## Estructura de Archivos

```text
boliviamoda/
├── index.html
├── css/
│   └── styles.css
├── data/
│   └── productos.json
├── js/
│   ├── store.js
│   ├── ui.js
│   ├── checkout.js
│   └── app.js
└── README.md
```

## Ejecución Local (Evitando Bloqueos CORS)

Abre una terminal dentro de la carpeta `boliviamoda/` y ejecuta un servidor local estático:

```bash
python -m http.server 5500
```

Luego visita `http://localhost:5500` en tu navegador.
