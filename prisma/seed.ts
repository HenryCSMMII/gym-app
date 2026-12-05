/**
 * Datos de prueba para desarrollo local. Ejecutar con: pnpm db:seed
 *
 * Es idempotente: borra los datos existentes y los vuelve a crear, así que se
 * puede correr cuantas veces se quiera. NUNCA ejecutar contra producción.
 *
 * Usa su propio PrismaClient (no src/lib/db.ts) porque es un script de CLI
 * fuera de Next.js.
 */
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { MemberStatus, PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL no está definida. Revisa tu archivo .env.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

/** Fecha de hoy (sin hora) desplazada `offset` días. */
function day(offset: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

async function main() {
  await prisma.$transaction(async (tx) => {
    // Orden inverso a las relaciones (Restrict impide borrar padres con hijos).
    await tx.membership.deleteMany();
    await tx.member.deleteMany();
    await tx.plan.deleteMany();

    const [monthly, quarterly, annual] = await Promise.all([
      tx.plan.create({
        data: { name: "Monthly", priceCents: 3500, durationDays: 30 },
      }),
      tx.plan.create({
        data: { name: "Quarterly", priceCents: 9000, durationDays: 90 },
      }),
      tx.plan.create({
        data: { name: "Annual", priceCents: 30000, durationDays: 365 },
      }),
    ]);

    const members = [
      {
        firstName: "Lucía",
        lastName: "Fernández",
        email: "lucia.fernandez@example.com",
        phone: "+51 987 654 321",
        plan: annual,
        startOffset: -120,
      },
      {
        firstName: "Mateo",
        lastName: "Rojas",
        email: "mateo.rojas@example.com",
        phone: "+51 912 345 678",
        plan: monthly,
        startOffset: -10,
      },
      {
        firstName: "Valentina",
        lastName: "Torres",
        email: "valentina.torres@example.com",
        phone: null,
        plan: quarterly,
        startOffset: -45,
      },
      {
        firstName: "Diego",
        lastName: "Castillo",
        email: "diego.castillo@example.com",
        phone: "+51 945 112 233",
        plan: monthly,
        startOffset: -3,
      },
      {
        // Miembro inactivo con una membresía ya vencida.
        firstName: "Camila",
        lastName: "Vargas",
        email: "camila.vargas@example.com",
        phone: "+51 956 778 899",
        plan: monthly,
        startOffset: -75,
        status: MemberStatus.INACTIVE,
      },
    ];

    for (const m of members) {
      const startDate = day(m.startOffset);
      await tx.member.create({
        data: {
          firstName: m.firstName,
          lastName: m.lastName,
          email: m.email,
          phone: m.phone,
          status: m.status ?? MemberStatus.ACTIVE,
          memberships: {
            create: {
              planId: m.plan.id,
              startDate,
              endDate: addDays(startDate, m.plan.durationDays),
            },
          },
        },
      });
    }
  });

  const [members, plans, memberships] = await Promise.all([
    prisma.member.count(),
    prisma.plan.count(),
    prisma.membership.count(),
  ]);
  console.log(
    `🌱 Seed completado: ${members} miembros, ${plans} planes, ${memberships} membresías.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
