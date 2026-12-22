# Especificación de Seguridad — LumenCulto (Firestore)

## 1. Invariantes de datos
- Ninguna canción en `canciones/{cancionId}` puede crearse, leerse, listarse, actualizarse o eliminarse sin autenticación verificada (`request.auth != null && request.auth.token.email_verified == true`).
- `ownerId` es inmutable y debe coincidir estrictamente con `request.auth.uid`.
- No se permiten campos extra (*shadow fields*) ni valores base64/binarios: `rawText` está limitado a 25.000 caracteres y `lines` en `estado_proyector/{ownerId}` a 10 renglones.
- `createdAt` y `updatedAt` se validan estrictamente con `request.time`.
- `estado_proyector/{ownerId}` exige que el ID del documento sea igual a `request.auth.uid` (impide que otra cuenta controle un proyector ajeno).

## 2. Payloads de prueba adversariales ("Dirty Dozen")
1. Lectura sin sesión de `canciones/song-101` → `PERMISSION_DENIED`.
2. Creación de canción con `ownerId` de otro usuario → `PERMISSION_DENIED`.
3. Creación de canción con `email_verified: false` → `PERMISSION_DENIED`.
4. Creación con campo fantasma `isAdmin: true` → `PERMISSION_DENIED`.
5. `rawText` de 30.000 caracteres (denegación de billetera) → `PERMISSION_DENIED`.
6. ID de documento inválido (`../hack/123` o >128 chars) → `PERMISSION_DENIED`.
7. Cambio de `ownerId` o `createdAt` en `update` → `PERMISSION_DENIED`.
8. `updatedAt` falsificado desde el cliente (distinto a `request.time`) → `PERMISSION_DENIED`.
9. `list` sin filtrar por `ownerId == request.auth.uid` → `PERMISSION_DENIED`.
10. Escritura en `estado_proyector/otro-uid` → `PERMISSION_DENIED`.
11. `lines` en `estado_proyector/{uid}` con más de 10 elementos → `PERMISSION_DENIED`.
12. `backgroundId` o `logoText` con longitud fuera de límite o tipo incorrecto → `PERMISSION_DENIED`.
