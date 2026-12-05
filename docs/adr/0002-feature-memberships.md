# ADR 0002: Feature de membresías y precio pagado

- **Estado:** Aceptado
- **Fecha:** 2026-12-04

## Contexto

Una membresía relaciona a un miembro con un plan durante un período. Para asignarla hay que leer datos de las dos features existentes (el estado del miembro, la duración y el precio del plan), pero la regla de arquitectura del ADR 0001 dice que **las features no se importan entre sí**.

Además, el cliente pidió ver en la ficha de cada miembro **cuánto pagó** por cada membresía, como historial de pagos. Hasta ahora el precio solo existía en el plan, y puede cambiar con el tiempo.

## Decisiones

### 1. `memberships` es una feature propia

`src/features/memberships/` tiene sus propias capas (schemas, repository, service, actions, components). Para leer miembros y planes:

- **Su repository consulta directamente las tablas `Member` y `Plan`**, solo los campos que necesita (`findMemberSummary`, `findPlanOption`). La regla prohíbe importar _código_ de otra feature, no leer sus tablas: la base de datos es el contrato compartido.
- No reutiliza el repository de `plans` ni de `members`. Duplicar una consulta pequeña es más barato que acoplar dos features.

### 2. La página compone las features

La ficha `/members/[id]` muestra datos de `members` y de `memberships`. Ninguna importa a la otra. La página (`src/app/`) las compone:

```tsx
<MemberDetail params={params}>
  <MembershipsPanel params={params} />
</MemberDetail>
```

`MemberDetail` (feature `members`) recibe el panel (feature `memberships`) como `children` y solo decide dónde mostrarlo.

### 3. Precio pagado guardado en la membresía (`pricePaidCents`)

Cada membresía guarda lo que se pagó al comprarla, como una _foto_:

- Si luego cambia el precio del plan, el historial no cambia.
- Por defecto es el precio del plan, pero se puede ajustar (descuentos, cortesías).
- La suma de las membresías da el **total pagado** por el miembro.

La migración rellenó las membresías existentes con el precio actual de su plan, que era la mejor aproximación disponible.

### 4. Reglas de fechas

- **Fechas inclusive:** un plan de N días que empieza el día S termina el día S + N − 1.
- **Sin solapamientos:** un miembro no puede tener dos membresías que cubran el mismo día. Renovar significa empezar el día siguiente al fin de la última vigente (o hoy si ya venció).
- **Estado calculado, no guardado:** _Upcoming_, _Active_, _Ends in N days_ (≤ 7 días) o _Expired_, según la fecha de hoy **en la zona horaria del gimnasio** (`APP_TIME_ZONE`). Guardarlo obligaría a actualizarlo todos los días.
- Solo se asignan **planes activos** a **miembros activos**.

Las reglas puras viven en `rules.ts`, sin base de datos ni Next.js, para usarlas tanto en el servidor como en el formulario del navegador (que muestra la fecha de fin en vivo).

## Consecuencias

- La feature `memberships` se puede testear y cambiar sin tocar `members` ni `plans`.
- Si cambia el esquema de `Member` o `Plan`, hay que revisar también las consultas del repository de `memberships`. Para no olvidarlo, esas consultas están juntas y documentadas en ese archivo.
- El "historial de pagos" actual es **un pago por membresía**. No cubre pagos parciales, métodos de pago ni reembolsos. Si el cliente los necesita, se creará una tabla `Payment` (nuevo ADR).
- Por ahora no se pueden editar ni borrar membresías. Corregir un error de carga requiere un desarrollador. Es candidato a una próxima iteración.
