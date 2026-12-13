# HEXLOG

Web no oficial y gratuita para planificar la logística de Foxhole: proyectos, calculadora, depósitos, mapa, diario de guerra y ajustes, en español e inglés. Versión 0.3.0.

Es un sitio 100% estático: **no tiene servidor, cuentas propias, anuncios ni analítica**. Los datos se guardan en tu navegador y, si quieres, en la carpeta privada de la app en tu Google Drive (inicio de sesión opcional). Los comentarios se envían desde tu propio correo o GitHub, no a través de la web.

## Publicación en GitHub Pages
1. En **Settings → Pages**: *Deploy from a branch*, rama **main**, carpeta **/ (root)**.
2. La web queda en `https://brunohc-57.github.io/hexlog/`.
3. Para el inicio de sesión con Google, añade `https://brunohc-57.github.io` como **origen JavaScript autorizado** del cliente OAuth (ver `drive-config.mjs`). Sin ese paso la web funciona, pero sin Drive.

## Desarrollo
- `npm test` ejecuta las pruebas (Node 20+).
- Para verla en local: `python3 -m http.server 8000` y abre `http://localhost:8000/` (no abras `index.html` con doble clic).
- Si cambias archivos, incrementa `CACHE` en `sw.js`.
- `python3 scripts/generate-vehicle-art.py` regenera los retratos vectoriales de tanques, aviones y trenes.

## Créditos y licencias
Consulta **Créditos** y **Privacidad** dentro de la web. El terreno y los iconos del mapa son © Siege Camp / Clapfoot (War API, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)): por eso HEXLOG es gratuito y no puede incluir anuncios ni monetización sin resolver esa licencia. Los retratos de vehículos y estructuras son dibujos vectoriales originales. HEXLOG no está afiliado a Siege Camp.
