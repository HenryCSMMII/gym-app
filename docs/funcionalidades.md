# Funcionalidades de gym-app

Qué hace hoy el sistema, explicado sin tecnicismos. Para el detalle técnico de cada decisión, ver `docs/adr/`. La interfaz de la app está en inglés; entre paréntesis va el nombre que aparece en pantalla.

_Última actualización: 5 de diciembre de 2026._

---

## 1. Acceso y usuarios

### Inicio de sesión (Sign in)

- Se entra con **email y contraseña**. No hay registro público: las cuentas las crea el dueño.
- Si el email no existe o la contraseña es incorrecta, se muestra el mismo mensaje, para no revelar qué cuentas existen.
- **Contra intentos repetidos:** en producción, tras 3 intentos fallidos seguidos el login se bloquea unos segundos.
- La sesión dura 7 días y se renueva si se usa. **Cerrar sesión** (Sign out) la invalida de inmediato.
- Sin sesión, cualquier página lleva al login.

### Roles

| Puede…                                               | Dueño (Owner) | Recepción (Staff) |
| ---------------------------------------------------- | :-----------: | :---------------: |
| Ver y registrar miembros, editarlos, (des)activarlos |      ✅       |        ✅         |
| Borrar miembros sin historial                        |      ✅       |        ❌         |
| Asignar y renovar membresías (con su cobro)          |      ✅       |        ✅         |
| Cancelar membresías                                  |      ✅       |        ❌         |
| Ver planes                                           |      ✅       |        ✅         |
| Crear, editar, (des)activar y borrar planes          |      ✅       |        ❌         |
| Registrar entradas (check-in)                        |      ✅       |        ✅         |
| Ver reportes y descargar datos                       |      ✅       |        ✅         |
| Administrar usuarios                                 |      ✅       |        ❌         |
| Ver la actividad (quién cambió qué)                  |      ✅       |        ❌         |

Los botones que un rol no puede usar no se muestran, y el servidor rechaza la acción aunque alguien intente hacerla por otra vía.

### Administración de usuarios (Users), solo el dueño

- Crear cuentas (nombre, email, rol y contraseña inicial de al menos 12 caracteres).
- Cambiar el rol (dueño ↔ recepción).
- Cambiar la contraseña de alguien que la olvidó. Esa persona queda desconectada en todos sus dispositivos.
- Desactivar o reactivar cuentas. Quien queda desactivado sale de la app al instante y no puede volver a entrar. Las cuentas no se borran.
- Para evitar quedarse fuera por error: el dueño no puede cambiar su propia cuenta desde esa página, y siempre debe quedar al menos un dueño activo.

### Actividad (Activity), solo el dueño

- Cada cambio de datos queda registrado: quién lo hizo, cuándo, sobre qué registro y qué cambió (valor anterior → nuevo). Incluye altas, ediciones, (des)activaciones y borrados de miembros y planes, membresías asignadas (con el precio del plan y el cobrado: los **descuentos** se ven aparte) y canceladas, entradas (check-in), y altas, cambios de rol, (des)activaciones y cambios de contraseña de usuarios (nunca la contraseña).
- Página **Activity** con filtros por usuario, tipo de registro y rango de fechas.
- En la ficha de cada miembro, su **historial de cambios** (datos y membresías).
- Los registros no se pueden editar ni borrar, ni desde la app ni directamente en la base, y se guardan para siempre.
- No se registran los inicios de sesión ni las descargas.

### Primera cuenta de una instalación

- La cuenta del primer dueño se crea con el comando `pnpm user:create` (ver `docs/deploy.md`).

---

## 2. Miembros (Members)

- **Lista** con búsqueda por nombre o email, filtro por estado (todos, activos, inactivos) y páginas de 10.
- **Alta y edición:** nombre, apellido, email (no se puede repetir) y teléfono opcional.
- **Desactivar o reactivar** a un miembro.
- **Borrar** (solo el dueño), únicamente si el miembro no tiene membresías. Si tiene historial, se desactiva.
- **Ficha del miembro:**
  - Contacto y fecha de alta.
  - Membresías, con lo pagado por cada una y su estado.
  - Historial de pagos con sus recibos.
  - Visitas del mes y últimas entradas.

---

## 3. Planes (Plans)

- Cada plan tiene **nombre, precio y duración en días** (por ejemplo, "Monthly, $35, 30 días").
- Solo el dueño crea, edita, activa o desactiva y borra planes. Recepción los ve.
- Un plan **inactivo** no se ofrece para nuevas membresías; las existentes no cambian.
- Un plan con membresías no se puede borrar (se desactiva).

---

## 4. Membresías (Memberships)

### Asignar y renovar

- Desde la ficha del miembro: **Assign plan** (asignar) o **Renew** (renovar).
- Se elige el plan, la fecha de inicio, el precio (por defecto el del plan; se puede bajar para descuentos) y el **método de pago**.
- **El plan se paga completo y por adelantado** en ese momento: queda registrado un pago por el precio y se genera su recibo. No hay pagos parciales ni saldos. Si el precio es $0 (cortesía), no se registra pago.
- La fecha de fin se calcula sola. Los dos días cuentan: un plan de 30 días que empieza el 1 de enero termina el 30 de enero.
- **Renovar sin cortes:** la renovación propone empezar el día siguiente al fin de la membresía actual.
- **No se permiten fechas que se solapen** con otra membresía del mismo miembro.
- Solo se asignan planes activos a miembros activos.

### Estados (con color, ícono y texto)

| Estado                      | Significado                               | Color    |
| --------------------------- | ----------------------------------------- | -------- |
| Upcoming                    | Todavía no empieza                        | Azul     |
| Active                      | Vigente                                   | Verde    |
| Ends in N days / Ends today | Vigente y vence en 7 días o menos         | Amarillo |
| Expired                     | Ya venció                                 | Rojo     |
| Cancelled                   | La canceló el dueño (no cuenta para nada) | Gris     |

### Cancelar una membresía (solo el dueño)

- Sirve para corregir errores, por ejemplo un cobro registrado con el método o el precio equivocado.
- Se indica el **motivo**. La membresía no se borra: queda en el historial como "Cancelled", con su motivo, y **su pago queda anulado** (el recibo se marca "VOID").
- Una membresía cancelada no cuenta para check-in, ingresos, vencimientos ni solapamientos, así que se puede **volver a asignar** en las mismas fechas con los datos correctos.

### Lista general

- Pestañas: todas, activas, próximas, vencidas y canceladas, con su cantidad.
- Búsqueda por miembro, filtros por plan, fechas de inicio y fin y precio.
- Orden por cualquier columna y páginas de 15.

---

## 5. Cobros y recibos (Payments)

- Cada membresía tiene **un único pago**, hecho al asignarla, por el precio completo.
- Métodos: efectivo (Cash), tarjeta (Card), transferencia (Bank transfer) u otro (Other).
- Cada pago tiene un **recibo numerado** (#1, #2…) con el nombre del gimnasio, el miembro, el plan y su período, el monto, el método, quién lo cobró y la fecha.
- El recibo se puede **imprimir o guardar como PDF** desde el navegador (botón Print). Al imprimir se ocultan el menú y los botones.
- Si la membresía se cancela, su recibo queda marcado **VOID**, con el motivo, quién lo anuló y cuándo.
- El nombre del gimnasio en los recibos se configura en cada instalación (`GYM_NAME`).

---

## 6. Asistencia (Check-in)

- En la página **Check-in**, recepción busca al miembro por nombre o email y registra su entrada con un clic.
- Para cada resultado se ve si puede entrar: plan vigente y hasta cuándo, o el motivo por el que no.
- **Reglas:**
  - Solo entra quien está **activo** y tiene una **membresía vigente hoy** (no cancelada). Si no, se bloquea y se ofrece abrir su ficha para renovar.
  - **Una entrada por día:** si ya entró, se muestra a qué hora.
  - Si su membresía vence en 7 días o menos, el mensaje recuerda pedirle que renueve.
- La misma página muestra las **entradas de hoy** (hora, miembro y quién lo registró).
- Los días se cuentan según la zona horaria del gimnasio.

---

## 7. Dashboard (inicio)

- **Indicadores:**
  - Miembros con un plan vigente (de cuántos activos).
  - **Ingresos del mes:** lo cobrado, comparado con el mes anterior.
  - Membresías que vencen esta semana sin renovar.
  - Miembros nuevos del mes.
  - Check-ins de hoy, comparados con ayer.
- **A quién llamar para renovar:**
  - Membresías que vencen en los próximos 7 días.
  - Membresías que vencieron en los últimos 30 días sin renovar.
  - Con email y teléfono de cada miembro.

---

## 8. Reportes (Reports)

- Un reporte por mes, con flechas para ir al mes anterior o al siguiente (no a meses futuros).
- **Contenido:**
  - **Cobrado:** total del mes y desglose por método de pago. Los pagos de membresías canceladas se informan aparte y no suman.
  - **Movimiento:** miembros nuevos, membresías vendidas y cuántas fueron renovaciones.
  - **Asistencia:** total de visitas, promedio por día y visitas por día de la semana (con los días más concurridos destacados).
- Lo ven el dueño y recepción.

### Exportar a CSV (Excel / Google Sheets)

- Descargas del mes elegido: **pagos, membresías vendidas y visitas**. Además, la **lista completa de miembros**.
- Los archivos se abren bien en Excel (acentos y ñ correctos) y los montos van como números (`35.00`), para poder sumarlos.
- **Protegidos contra fórmulas maliciosas:** un texto como `=HYPERLINK(...)` en un nombre no se ejecuta al abrir el archivo.
- Las descargas exigen sesión iniciada.

---

## 9. Seguridad y datos

- **Contraseñas** guardadas cifradas; nunca en texto legible.
- **Cada acción se verifica en el servidor** (quién la pide y si su rol lo permite), no solo ocultando botones.
- **Nada con historial se borra por error:** los miembros y usuarios se desactivan, las membresías se cancelan y los pagos se anulan.
- **Registro de actividad inmutable:** cada cambio de datos guarda quién lo hizo y cuándo, en la misma operación que el cambio (ver "Actividad").
- **Dinero** guardado en centavos, sin errores de redondeo. Moneda: USD.

---

## 10. Instalación y operación

- **Modelo de venta:** una instalación por gimnasio (su propia app y su propia base de datos), con Supabase en producción. Guía paso a paso en `docs/deploy.md`.
- **Datos de prueba** para desarrollo local con `pnpm db:seed`: miembros, planes, membresías (una cancelada de ejemplo), pagos, visitas y dos usuarios de prueba. No funciona contra bases que no sean locales.
- **Pruebas automáticas:** pruebas unitarias de las reglas de negocio y pruebas de navegador (E2E) de cada flujo principal.

---

## Pendiente (todavía no existe)

- Que cada usuario cambie su propia contraseña desde la app.
- "Olvidé mi contraseña" por email.
- Avisos de vencimiento por email o WhatsApp.
- Interfaz en español.
- Pruebas automáticas en cada cambio (GitHub Actions) y avisos de errores en producción.
