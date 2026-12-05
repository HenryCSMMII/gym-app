/**
 * Datos de prueba para desarrollo local. Ejecutar con: pnpm db:seed
 *
 * Es idempotente: borra los datos existentes y los vuelve a crear, así que se
 * puede correr cuantas veces se quiera. Se niega a correr contra una base que
 * no sea local o con NODE_ENV=production.
 *
 * Usa su propio PrismaClient (no src/lib/db.ts) porque es un script de CLI
 * fuera de Next.js.
 */
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { MemberStatus, PrismaClient } from "../src/generated/prisma/client";
import { auth } from "../src/lib/auth/server";
import {
  addDays,
  fromIsoDate,
  startOfDayInTimeZone,
  todayInTimeZone,
} from "../src/lib/dates";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL no está definida. Revisa tu archivo .env.");
}

// Protección: el seed BORRA todos los datos (y crea usuarios con contraseñas
// conocidas). Solo corre contra una base local y fuera de producción.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const host = new URL(connectionString).hostname;
if (process.env.NODE_ENV === "production" || !LOCAL_HOSTS.has(host)) {
  throw new Error(
    `El seed solo corre contra una base local (DATABASE_URL apunta a "${host}"` +
      `, NODE_ENV=${process.env.NODE_ENV ?? "sin definir"}). Borraría datos reales.`,
  );
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

// "Hoy" en la zona horaria del gimnasio, para que las fechas de prueba
// queden alineadas con lo que muestra la app.
const timeZone = process.env.APP_TIME_ZONE ?? "UTC";
const today = todayInTimeZone(timeZone);

type PlanRef = { id: string; durationDays: number; priceCents: number };

/** Membresía de prueba: empieza `startOffset` días desde hoy (fin inclusive). */
function membership(
  plan: PlanRef,
  startOffset: number,
  pricePaidCents?: number,
) {
  const startDate = addDays(today, startOffset);
  return {
    planId: plan.id,
    startDate: fromIsoDate(startDate),
    endDate: fromIsoDate(addDays(startDate, plan.durationDays - 1)),
    pricePaidCents: pricePaidCents ?? plan.priceCents,
    // Se "vendió" el día que empezó: así los ingresos por mes son realistas.
    createdAt: startOfDayInTimeZone(startDate, timeZone),
  };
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
        // Historial: un primer mes con descuento y luego el plan anual.
        firstName: "Lucía",
        lastName: "Fernández",
        email: "lucia.fernandez@example.com",
        phone: "+51 987 654 321",
        memberships: [
          membership(monthly, -160, 2500),
          membership(annual, -130),
        ],
      },
      {
        firstName: "Mateo",
        lastName: "Rojas",
        email: "mateo.rojas@example.com",
        phone: "+51 912 345 678",
        memberships: [membership(monthly, -10)],
      },
      {
        // Vence en pocos días (aparece como "Ends in 4 days").
        firstName: "Valentina",
        lastName: "Torres",
        email: "valentina.torres@example.com",
        phone: null,
        memberships: [membership(quarterly, -85)],
      },
      {
        // Dos meses seguidos (renovación); el actual vence en 2 días.
        firstName: "Diego",
        lastName: "Castillo",
        email: "diego.castillo@example.com",
        phone: "+51 945 112 233",
        memberships: [membership(monthly, -57), membership(monthly, -27)],
      },
      {
        // Miembro inactivo con una membresía ya vencida.
        firstName: "Camila",
        lastName: "Vargas",
        email: "camila.vargas@example.com",
        phone: "+51 956 778 899",
        status: MemberStatus.INACTIVE,
        memberships: [membership(monthly, -75)],
      },
    ];

    for (const { memberships, status, ...member } of members) {
      await tx.member.create({
        data: {
          ...member,
          status: status ?? MemberStatus.ACTIVE,
          // Se dio de alta con su primera membresía.
          createdAt: memberships[0].createdAt,
          memberships: { create: memberships },
        },
      });
    }
  });

  const users = await seedUsers();

  const [members, plans, memberships] = await Promise.all([
    prisma.member.count(),
    prisma.plan.count(),
    prisma.membership.count(),
  ]);
  console.log(
    `🌱 Seed completado: ${members} miembros, ${plans} planes, ${memberships} membresías.`,
  );
  console.log("🔑 Usuarios de prueba (solo para desarrollo local):");
  for (const user of users) {
    console.log(
      `   ${user.role.padEnd(5)}  ${user.email}  /  ${user.password}`,
    );
  }
}

/** Usuarios de ejemplo, uno por rol. Contraseñas conocidas: SOLO local. */
const DEMO_USERS = [
  {
    name: "Olivia Owner",
    email: "owner@gym.test",
    role: "owner",
    password: "owner-password-123",
  },
  {
    name: "Sam Staff",
    email: "staff@gym.test",
    role: "staff",
    password: "staff-password-123",
  },
] as const;

async function seedUsers() {
  // Borrar usuarios borra en cascada sus sesiones y credenciales.
  await prisma.user.deleteMany();
  for (const user of DEMO_USERS) {
    // Better Auth guarda la contraseña cifrada (no se inserta a mano).
    await auth.api.createUser({ body: user });
  }
  return DEMO_USERS;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
