# ADR 0003: Autenticación con Better Auth y roles owner/staff

- **Estado:** Aceptado
- **Fecha:** 2026-12-05

## Contexto

La app no tenía login: cada Server Action es un endpoint POST público, así que cualquiera con la URL podía leer y modificar datos. Para venderla hace falta:

- Login seguro con email y contraseña (sin proveedores externos por ahora).
- Dos niveles de acceso: el **dueño** del gimnasio y el personal de **recepción**.
- Sin registro público: el modelo de venta es una instalación (app + base) por gimnasio (ver ADR 0004), y solo el personal del gimnasio usa la app.

## Decisión

### Librería: Better Auth

Better Auth resuelve lo delicado (hash de contraseñas con scrypt, sesiones, cookies `httpOnly`/`secure`, protección CSRF por origen, límite de intentos) y se conecta con Prisma. Las sesiones se guardan **en la base** (tabla `Session`), así que cerrar sesión o desactivar a un usuario la invalida de inmediato.

_Alternativas consideradas:_ implementarlo a mano con la guía de Next.js (sin dependencias, pero todo el código de seguridad quedaba a nuestro cargo); Supabase Auth (ataría también el desarrollo local a Supabase); Auth.js (su proveedor de credenciales está desaconsejado por sus propios autores).

### Roles y permisos

- `owner`: todo. `staff`: miembros (crear, editar, activar/desactivar) y asignar membresías. No borra, no gestiona planes ni usuarios.
- Las reglas viven en `src/lib/auth/permissions.ts` (función pura `can(role, permiso)`, testeada). Un rol desconocido se trata como `staff` (menos privilegios).
- El rol se guarda en `User.role` mediante el plugin `admin` de Better Auth, que además protege sus endpoints de administración (crear usuarios, desactivarlos…) por rol.

### Dónde se verifica

1. **`src/proxy.ts`** (chequeo optimista): sin cookie de sesión → `/login`. No consulta la base.
2. **Componentes de servidor que leen datos**: `getCurrentUser()` (redirige al login). Ocultan los botones que el rol no puede usar, pero eso es solo presentación.
3. **Cada Server Action**: `authorize(permiso)` es su primera línea. Es la verificación que cuenta.

Los `service.ts` no cambian: siguen sin conocer Next.js ni la sesión.

### El login no usa una Server Action

Better Auth solo aplica el límite de intentos a las peticiones que pasan por su ruta HTTP (`/api/auth/*`). Si el login fuera una Server Action que llama a `auth.api.signInEmail`, ese límite no se aplicaría. Por eso el formulario de login llama a `authClient.signIn.email` desde el navegador. El límite está activo solo en producción y se guarda en la base (tabla `RateLimit`).

### Excepción a la regla "solo los repositories usan `@/lib/db`"

`src/lib/auth/server.ts` pasa el cliente de Prisma al adaptador de Better Auth, que gestiona sus propias tablas (`User`, `Session`, `Account`, `Verification`, `RateLimit`). La excepción está declarada en `eslint.config.mjs`.

### Cuentas

- El primer dueño de cada instalación se crea con `pnpm user:create` (la contraseña se pide por la terminal, nunca como argumento).
- El registro público está desactivado (`disableSignUp`).
- Contraseñas de al menos 12 caracteres.
- El dueño administra al resto en `/users` (feature `users`): crea cuentas con una contraseña inicial, cambia roles, cambia contraseñas olvidadas y desactiva/reactiva. Los usuarios no se borran. Reglas: nadie edita su propia cuenta ahí y siempre queda al menos un dueño activo.
- Desactivar a un usuario o cambiarle la contraseña borra sus sesiones: sale de la app en su siguiente petición. Esas operaciones las hace el repository de `users` directo en la base, usando el cifrado de Better Auth (`auth.$context.password.hash`); los endpoints del plugin `admin` exigirían pasar las cabeceras de la petición hasta esa capa.

## Consecuencias

- Toda página o action nueva debe llamar a `getCurrentUser()` / `authorize()`. Los E2E corren con la sesión del dueño por defecto (`storageState`); para otro rol, `test.use({ storageState: E2E_USERS.staff.storageState })`.
- Nuevas variables de entorno: `BETTER_AUTH_SECRET` (única y secreta por instalación) y `BETTER_AUTH_URL`.
- Detrás de un proxy o CDN en producción hay que confirmar que Better Auth recibe la IP real del cliente (`advanced.ipAddress`); si no, el límite de intentos se comparte entre todos.
