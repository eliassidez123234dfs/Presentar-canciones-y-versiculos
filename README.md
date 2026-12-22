# LumenCulto — Proyector para Video Beam

Aplicación web de proyección para iglesias y reuniones cristianas diseñada para controlar letras de canciones, versículos bíblicos y presentaciones PDF o imágenes desde una pantalla de operador y enviarlas en tiempo real a un **Video Beam** (pantalla extendida).

---

## Características principales

- **Modo Doble Pantalla (Video Beam):** Salida de proyección limpia (`?projector=true`), sin menús ni barras de herramientas, sincronizada en tiempo real con la ventana de control mediante `BroadcastChannel` (con respaldo automático vía `localStorage`).
- **Adaptador automático y manual de letras:** Convierte canciones o versículos pegados en un solo bloque (incluso en un solo renglón) en diapositivas equilibradas de **2, 3 o 4 renglones**, respetando signos de puntuación y conectores del español. También permite separar o unir diapositivas manualmente con un clic o presionando `Ctrl + Enter`.
- **Acordes opcionales sobre la letra (`#b`):** Soporta notación en línea como `[G]Sublime gracia [C]del Señor` y permite mostrar u ocultar los acordes sobre las palabras en el video beam.
- **Presentaciones temporales (PDF / PowerPoint e imágenes):** Carga archivos `.pdf` (exportados desde PowerPoint, Keynote o Canva) o secuencias de imágenes para proyectarlas en vivo sin guardarlas permanentemente en la base de datos.
- **Buscador bíblico offline e importación (`.json` / `.xml`):** Importa versiones completas de la Biblia (por ejemplo, Reina-Valera 1960) y guárdalas en **IndexedDB** para buscar por libro, capítulo, versículo o palabra clave sin conexión a internet.
- **Persistencia local y respaldo:** Canciones, agenda, estilos y Biblias importadas se almacenan automáticamente en **IndexedDB**, con exportación/restauración completa en formato `.json` e importación de canciones `.txt`.
- **Controles rápidos en vivo:** Pantalla negra (`B`), solo fondo / ocultar texto (`C`), congelar proyección (`F`) y portada/bienvenida personalizable.

---

## Tecnologías usadas

- **Frontend:** React 19 + TypeScript + Vite
- **Estilos:** Tailwind CSS v4
- **Iconos:** Lucide React
- **Motor PDF local (offline):** `pdfjs-dist` (worker empaquetado localmente con Vite)
- **Almacenamiento persistente:** IndexedDB nativo (+ respaldo/migración con `localStorage`)
- **Sincronización entre ventanas:** `BroadcastChannel` API + evento `storage` de respaldo

---

## Requisitos

- Node.js **18+** (recomendado 20 LTS)
- npm **9+**
- Navegador moderno basado en Chromium (Chrome, Edge, Brave), Firefox o Safari con soporte para `BroadcastChannel`, `IndexedDB` y `Fullscreen API`.

---

## Instalación y ejecución local

```bash
# 1. Clonar el repositorio
git clone https://github.com/tu-usuario/lumenculto.git
cd lumenculto

# 2. Instalar dependencias
npm install

# 3. Iniciar el entorno de desarrollo
npm run dev
```

Abre en tu navegador la URL local indicada por Vite (por defecto `http://localhost:3000` o `http://localhost:5173`).

### Compilación para producción

```bash
npm run build
npm run preview
```

---

## Guía rápida de uso

### 1. Conectar al Video Beam (Doble pantalla)
1. Conecta el proyector a tu computador en modo **Pantalla extendida**.
2. En la barra superior de LumenCulto, haz clic en **Conectar Video Beam**.
3. Abre la opción **Abrir salida para Video Beam** (o copia el enlace terminado en `?projector=true`) en una nueva pestaña/ventana.
4. Arrastra esa ventana limpia hacia el monitor del Video Beam y haz **doble clic** (o pulsa el botón en la esquina) para activar **pantalla completa**.
5. Cada diapositiva que selecciones en la ventana de control aparecerá instantáneamente en el proyector.

### 2. Adaptar canciones pegadas en un solo renglón
- Haz clic en **Pegar texto** en la barra superior o en el editor.
- Pega la letra aunque esté toda junta en una sola línea.
- Elige **2 renglones** o **3 renglones** y ajusta el **ancho máximo de línea** si lo deseas.
- Para ajustar manualmente:
  - Usa **`Ctrl + Enter`** o escribe `---` para forzar un salto de diapositiva.
  - Cambia a la vista **Separar visualmente** y haz clic en **Separar aquí** entre cualquier par de líneas, o **Unir con siguiente**.

### 3. Importar Biblias (`.json` o `.xml`) para uso offline
1. Entra a la pestaña **Biblias** en la barra superior.
2. Haz clic en **Importar Biblia (.json / .xml)**.
3. Selecciona tu archivo (ej. Reina-Valera 1960 en JSON o XML).
4. La Biblia quedará guardada en **IndexedDB** de forma permanente en tu navegador.
5. Usa los selectores de **Libro / Capítulo** o el buscador de texto para encontrar cualquier versículo y proyectarlo con un clic en 2 o 3 renglones.

**Formatos compatibles:**
- **JSON:**
  - Arreglo de libros: `[{ "name": "Génesis", "chapters": [["En el principio..."]] }]`
  - Objeto con `books`: `{ "name": "RVR1960", "books": [...] }`
  - Arreglo plano `verses`: `{ "name": "RVR1960", "verses": [{ "book": "Juan", "chapter": 3, "verse": 16, "text": "..." }] }`
  - Mapa anidado: `{ "Génesis": { "1": { "1": "En el principio..." } } }`
- **XML:**
  - Zefania XML (`<XMLBIBLE><BIBLEBOOK bname="..."><CHAPTER cnumber="..."><VERS vnumber="...">`)
  - Genérico (`<bible><book name="..."><chapter num="..."><verse num="...">`)
  - Compacto (`<b n="..."><c n="..."><v n="...">`)

### 4. Proyectar presentaciones PowerPoint (PDF) o imágenes
1. Exporta tu presentación de PowerPoint, Keynote o Canva a formato **PDF** (o exporta sus diapositivas como imágenes).
2. Ve a la pestaña **Presentaciones** en la barra superior.
3. Haz clic en **Cargar PDF (PowerPoint)** o **Imágenes**.
4. Cada página se renderiza localmente en memoria y **no se guarda permanentemente** en IndexedDB (se limpia al recargar o cerrar la sesión).
5. Haz clic en cualquier miniatura o usa las flechas del teclado para avanzar y retroceder en el Video Beam.

---

## Atajos de teclado en vivo

| Atajo | Acción |
| :--- | :--- |
| `→` / `↓` / `Espacio` | Siguiente diapositiva |
| `←` / `↑` | Diapositiva anterior |
| `Ctrl + Enter` (en el editor) | Insertar salto manual de diapositiva (`---`) |
| `B` | Activar / quitar pantalla negra |
| `C` | Ocultar / mostrar solo el texto (dejar solo fondo) |
| `F` | Congelar / reanudar la imagen enviada al Video Beam |
| `Esc` | Cerrar ventanas modales o salir de pantalla completa |

---

## Estructura de archivos

```text
├── index.html                  # Entrada HTML y carga de tipografías
├── metadata.json               # Metadatos de la aplicación
├── package.json                # Dependencias y scripts
├── src/
│   ├── main.tsx                # Punto de montaje de React
│   ├── index.css               # Configuración de Tailwind CSS v4 y variables de fuentes
│   ├── App.tsx                 # Orquestador principal (rutas Studio / ?projector=true, estado, atajos)
│   ├── types/
│   │   └── worship.ts          # Tipos TypeScript (canciones, biblias, decks, payloads)
│   ├── data/
│   │   └── seedLibrary.ts      # Canciones clásicas, versículos de ejemplo y fondos base
│   ├── utils/
│   │   ├── textAdapter.ts      # Motor de corte inteligente (1 línea -> 2/3/4 renglones) y acordes
│   │   ├── broadcastSync.ts    # Sincronización en tiempo real entre control y Video Beam
│   │   ├── indexedDb.ts        # Persistencia local en IndexedDB con migración de localStorage
│   │   ├── bibleParser.ts      # Parser flexible de Biblias en formato JSON y XML
│   │   └── pdfLoader.ts        # Renderizado offline de PDFs e imágenes de sesión con pdfjs-dist
│   ├── components/
│   │   ├── LibraryPanel.tsx    # Agenda del culto y biblioteca buscable (canciones / versículos)
│   │   ├── EditorPanel.tsx     # Editor de letras, adaptador, separador visual y fondos/estilos
│   │   ├── BiblePanel.tsx      # Buscador bíblico offline e importador JSON/XML
│   │   ├── PresentationPanel.tsx # Cargador y visor temporal de PDF e imágenes
│   │   ├── SlideListPanel.tsx  # Lista de diapositivas, vista previa 16:9 y controles en vivo
│   │   ├── SlideCanvas.tsx     # Renderizador unificado 16:9 (letras, acordes, biblias y PDFs)
│   │   ├── ProjectorWindow.tsx # Vista limpia de segunda pantalla (?projector=true)
│   │   ├── VideoBeamModal.tsx  # Conexión al Video Beam, enlace de 2ª pantalla y portada
│   │   └── PasteModal.tsx      # Asistente rápido para pegar texto corrido
│   └── assets/images/          # Fondos visuales de alta resolución incluidos
```

---

## Licencia

Distribuido bajo la licencia Apache-2.0.
