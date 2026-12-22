# LumenCulto — Proyector para Video Beam (PC + Celular + Firebase)

Aplicación web *mobile-first* de proyección para iglesias y reuniones cristianas. Permite presentar canciones, versículos bíblicos y presentaciones PDF/imágenes en un **Video Beam** desde el computador o de forma remota desde el celular, optimizando costos de Firebase al mantener Biblias y presentaciones PDF fuera de Storage.

---

## Arquitectura híbrida (Costo mínimo en Firebase)

```text
  [ Celular / PC Control ]                         [ PC conectado al Video Beam ]
        │                                                       │
        ├── Mismo PC ──── BroadcastChannel (+ localStorage) ───┼──▶ /proyector
        │                 (instantáneo, soporta PDF blob:)      │
        │                                                       │
        └── Remoto (opc.) ── Firestore: estado_proyector/{uid} ─┴──▶ /proyector?remote=true
                             (documento ligero < 2 KB)
```

- **Firebase Firestore (`canciones/{cancionId}`):** Guarda únicamente texto plano de canciones y versículos respaldados por usuario (`ownerId`), sincronizados entre celular y PC. Nunca guarda imágenes base64 ni archivos PDF.
- **Firebase Firestore (`estado_proyector/{uid}`):** Documento ligero opcional para control remoto en tiempo real desde el celular. En un despliegue de una sola iglesia también puede adaptarse a `estado_proyector/actual`; usar `{uid}` evita que otra cuenta controle tu proyector en proyectos compartidos.
- **IndexedDB (`lumenculto_db`):** Caché local persistente para versiones completas de la Biblia importadas (`.json` / `.xml`, ej. RVR1960), agenda y copia rápida offline de canciones.
- **Memoria temporal del navegador (`URL.createObjectURL`):** Las presentaciones PDF (exportadas desde PowerPoint/Canva/Keynote) y secuencias de imágenes se cargan solo en la sesión actual y se liberan con `URL.revokeObjectURL()` al cerrarlas. **Cero uso de Firebase Storage.**

---

## Reglas de seguridad de Firestore

Las reglas de producción están en [`firestore.rules`](./firestore.rules) (junto al esquema en [`firebase-blueprint.json`](./firebase-blueprint.json) y pruebas adversariales en [`security_spec.md`](./security_spec.md)):

- **Default deny:** Todo acceso no permitido explícitamente queda bloqueado.
- **Autenticación verificada:** Todas las lecturas/escrituras exigen `request.auth != null && request.auth.token.email_verified == true`.
- **Aislamiento por propietario:** `ownerId == request.auth.uid` en `get`, `list`, `create`, `update` y `delete` para `canciones`, y `ownerId == request.auth.uid` en la ruta de `estado_proyector/{ownerId}`.
- **Validación estricta de esquema:** `hasAll` / `hasOnly` bloquea campos extra, valida límites de tamaño (`rawText <= 25000`, `lines.size() <= 10`) y obliga `createdAt`/`updatedAt == request.time`.

---

## Configuración de Firebase y variables de entorno

El proyecto incluye `firebase-applet-config.json` para inicialización automática en AI Studio. Si deseas desplegarlo en tu propio proyecto de Firebase desde Git, crea un archivo `.env.local` tomando como base:

```env
VITE_FIREBASE_API_KEY="TU_API_KEY"
VITE_FIREBASE_AUTH_DOMAIN="TU_PROYECTO.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="TU_PROJECT_ID"
VITE_FIREBASE_STORAGE_BUCKET="TU_PROYECTO.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="TU_SENDER_ID"
VITE_FIREBASE_APP_ID="TU_APP_ID"
VITE_FIREBASE_DATABASE_ID="(default)"
```

En la consola de Firebase:
1. Habilita **Authentication → Google**.
2. Crea la base de datos **Cloud Firestore**.
3. Publica las reglas de `firestore.rules`:

```bash
npx firebase deploy --only firestore:rules
```

---

## Instalación y ejecución local

```bash
# 1. Clonar el repositorio
git clone https://github.com/tu-usuario/lumenculto.git
cd lumenculto

# 2. Instalar dependencias
npm install

# 3. Ejecutar en desarrollo
npm run dev

# 4. Compilar para producción
npm run build
```

---

## Guía rápida de uso

### 1. Doble pantalla en el mismo computador (`/proyector`)
1. Conecta el Video Beam en modo **Pantalla extendida**.
2. Haz clic en **Video Beam** → **Abrir /proyector**.
3. Arrastra la ventana limpia `/proyector` al proyector y haz **doble clic** para pantalla completa.

### 2. Control remoto desde el celular
1. En el PC y en el celular, inicia sesión con la **misma cuenta de Google** desde el botón **Video Beam**.
2. En el PC conectado al proyector abre **`/proyector?remote=true`** (o pulsa **Control desde celular** en la esquina).
3. En el celular activa **Enviar cambios a Firestore (Control remoto)** y utiliza los botones táctiles inferiores (**Anterior**, **Siguiente**, **Fondo**, **Negro**).

### 3. Corte automático y manual de letras
- Pulsa **Pegar texto** y pega una canción incluso si está todo en un solo renglón.
- Elige **2 renglones** o **3 renglones** para dividir automáticamente respetando puntuación y conectores del español.
- Para ajustar manualmente: usa `Ctrl + Enter` (o `---`) en el editor, o activa **Separar visualmente** para pulsar **Separar aquí** / **Unir con siguiente**.

### 4. Importar Biblias (`.json` / `.xml`) en IndexedDB
1. Ve a **Biblias** → **Importar Biblia (.json / .xml)**.
2. Selecciona tu archivo (ej. Reina-Valera 1960).
3. Queda almacenado en **IndexedDB** para búsquedas instantáneas por libro, capítulo, versículo o palabra sin internet.

**Formatos compatibles:**
- **JSON:** `[{ name, chapters: [[verso1, ...]] }]`, `{ name, books: [...] }`, `{ name, verses: [{ book, chapter, verse, text }] }` o `{ "Génesis": { "1": { "1": "..." } } }`.
- **XML:** Zefania XML (`<BIBLEBOOK><CHAPTER><VERS>`), genérico (`<book><chapter><verse>`) o compacto (`<b><c><v>`).

### 5. Presentaciones PDF (PowerPoint) e imágenes temporales
1. Exporta tu PowerPoint, Keynote o Canva a **PDF**.
2. En **Presentaciones**, haz clic en **Cargar PDF (PowerPoint)** o **Imágenes**.
3. Cada diapositiva se carga con `URL.createObjectURL` en memoria temporal y **no se sube a Firebase Storage**.

---

## Atajos de teclado (PC)

| Atajo | Acción |
| :--- | :--- |
| `→` / `↓` / `Espacio` | Siguiente diapositiva |
| `←` / `↑` | Diapositiva anterior |
| `Ctrl + Enter` | Insertar salto manual (`---`) en el editor |
| `B` | Pantalla negra |
| `C` | Ocultar solo el texto (solo fondo) |
| `F` | Congelar / reanudar Video Beam |
| `Esc` | Cerrar modales o salir de pantalla completa |

---

## Estructura de archivos

```text
├── firebase-blueprint.json     # Esquema IR de colecciones Firestore
├── firestore.rules             # Reglas de seguridad endurecidas
├── security_spec.md            # Invariantes y casos de prueba adversariales
├── index.html                  # Entrada HTML y tipografías
├── src/
│   ├── lib/
│   │   └── firebase.ts         # Init Firebase SDK, Auth Google, testConnection y errores
│   ├── utils/
│   │   ├── firestoreSync.ts    # CRUD `canciones` + sync remoto `estado_proyector/{uid}`
│   │   ├── broadcastSync.ts    # Sincronización local instantánea (`BroadcastChannel`)
│   │   ├── indexedDb.ts        # Almacenamiento offline para Biblias y respaldo local
│   │   ├── bibleParser.ts      # Importador flexible JSON/XML de Biblias
│   │   ├── pdfLoader.ts        # Carga temporal PDF/imágenes con `URL.createObjectURL`
│   │   └── textAdapter.ts      # Adaptador automático 1 línea -> 2/3/4 renglones y acordes
│   ├── components/
│   │   ├── LibraryPanel.tsx    # Agenda del culto y biblioteca buscable
│   │   ├── EditorPanel.tsx     # Editor de letras, corte visual, acordes y estilos
│   │   ├── BiblePanel.tsx      # Buscador bíblico offline e importador JSON/XML
│   │   ├── PresentationPanel.tsx # Presentaciones temporales PDF/imágenes
│   │   ├── SlideListPanel.tsx  # Diapositivas, vista previa 16:9 y controles
│   │   ├── SlideCanvas.tsx     # Renderizador unificado 16:9
│   │   ├── ProjectorWindow.tsx # Ruta limpia `/proyector` (local y remoto)
│   │   ├── VideoBeamModal.tsx  # Conexión /proyector, Auth Google y control remoto
│   │   └── PasteModal.tsx      # Asistente rápido para pegar texto corrido
│   └── App.tsx                 # Orquestador PC + barra táctil móvil-first
```

---

## Licencia

Apache-2.0
