/**
 * Crea miembros de ejemplo. Solo miembros: no crea membresías, pagos ni usuarios.
 *
 *   CONFIRM_DEMO_MEMBERS=si pnpm demo:members
 *
 * Escribe en la base indicada por DATABASE_URL (del .env o del entorno). Usa
 * el servicio de miembros, así que pasa las mismas validaciones que la app.
 *
 * Es seguro repetirlo: los miembros cuyo email ya existe se omiten.
 * Los emails usan @example.com (dominio reservado), así que no llegan a nadie.
 */
import "dotenv/config";

import { memberFormSchema } from "../src/features/members/schemas";
import * as members from "../src/features/members/service";

const PEOPLE = [
  { firstName: "Ana", lastName: "García", email: "ana.garcia@example.com" },
  {
    firstName: "Carlos",
    lastName: "Méndez",
    email: "carlos.mendez@example.com",
  },
  {
    firstName: "Lucía",
    lastName: "Herrera",
    email: "lucia.herrera@example.com",
  },
  { firstName: "Diego", lastName: "Torres", email: "diego.torres@example.com" },
  {
    firstName: "Valentina",
    lastName: "Ruiz",
    email: "valentina.ruiz@example.com",
  },
  {
    firstName: "Andrés",
    lastName: "Castillo",
    email: "andres.castillo@example.com",
  },
  { firstName: "Camila", lastName: "Ortiz", email: "camila.ortiz@example.com" },
  { firstName: "Mateo", lastName: "Vargas", email: "mateo.vargas@example.com" },
  {
    firstName: "Sofía",
    lastName: "Ramírez",
    email: "sofia.ramirez@example.com",
  },
  {
    firstName: "Javier",
    lastName: "Morales",
    email: "javier.morales@example.com",
  },
  {
    firstName: "Paula",
    lastName: "Jiménez",
    email: "paula.jimenez@example.com",
  },
  { firstName: "Miguel", lastName: "Rojas", email: "miguel.rojas@example.com" },
];

async function main() {
  if (process.env.CONFIRM_DEMO_MEMBERS !== "si") {
    console.error(
      "Este script escribe miembros en la base de DATABASE_URL.\n" +
        "Para ejecutarlo, define CONFIRM_DEMO_MEMBERS=si.",
    );
    process.exitCode = 1;
    return;
  }

  let created = 0;
  let skipped = 0;

  for (const person of PEOPLE) {
    // Mismo esquema que el formulario: normaliza el email y valida los campos.
    const input = memberFormSchema.parse({ ...person, phone: "" });
    // Sin sesión: la auditoría lo registra como un script (actor nulo).
    const result = await members.createMember(input, null);

    if (result.ok) {
      created++;
      console.log(`✔ ${input.firstName} ${input.lastName}`);
    } else if (result.error === "EMAIL_TAKEN") {
      skipped++;
      console.log(`· ${input.email} ya existe, se omite`);
    } else {
      throw new Error(`No se pudo crear ${input.email}: ${result.error}`);
    }
  }

  console.log(`\nListo: ${created} creados, ${skipped} omitidos.`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(
      "✖ Error al crear miembros:",
      error instanceof Error ? error.message : error,
    );
    process.exit(1);
  });
