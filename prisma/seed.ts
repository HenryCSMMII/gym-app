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

import {
  MemberStatus,
  PaymentMethod,
  PrismaClient,
} from "../src/generated/prisma/client";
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

/** Quién cobra en los datos de prueba (lo completa main con los usuarios). */
const cashier = { id: "" };

/**
 * Membresía de prueba: empieza `startOffset` días desde hoy (fin inclusive)
 * y se cobra ese día. `paidCents` menor al precio deja saldo pendiente.
 */
function membership(
  plan: PlanRef,
  startOffset: number,
  {
    priceCents = plan.priceCents,
    paidCents = priceCents,
    method = PaymentMethod.CARD,
  }: { priceCents?: number; paidCents?: number; method?: PaymentMethod } = {},
) {
  const startDate = addDays(today, startOffset);
  // Se "vendió" (y cobró) a media mañana del día que empezó.
  const soldAt = new Date(
    startOfDayInTimeZone(startDate, timeZone).getTime() + 10 * 3_600_000,
  );
  return {
    planId: plan.id,
    startDate: fromIsoDate(startDate),
    endDate: fromIsoDate(addDays(startDate, plan.durationDays - 1)),
    priceCents,
    createdAt: soldAt,
    payments: {
      create:
        paidCents > 0
          ? [
              {
                amountCents: paidCents,
                method,
                paidAt: soldAt,
                createdAt: soldAt,
                recordedById: cashier.id,
              },
            ]
          : [],
    },
  };
}

async function main() {
  const users = await seedUsers();
  // Los cobros de prueba los registra recepción.
  const staff = await prisma.user.findUniqueOrThrow({
    where: { email: DEMO_USERS[1].email },
    select: { id: true },
  });
  cashier.id = staff.id;

  await prisma.$transaction(async (tx) => {
    // Orden inverso a las relaciones (Restrict impide borrar padres con hijos).
    await tx.checkIn.deleteMany();
    await tx.payment.deleteMany();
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
          membership(monthly, -160, {
            priceCents: 2500,
            method: PaymentMethod.CASH,
          }),
          membership(annual, -130, { method: PaymentMethod.TRANSFER }),
        ],
      },
      {
        firstName: "Mateo",
        lastName: "Rojas",
        email: "mateo.rojas@example.com",
        phone: "+51 912 345 678",
        // Pagó una parte: le quedan $15 de saldo.
        memberships: [
          membership(monthly, -10, {
            paidCents: 2000,
            method: PaymentMethod.CASH,
          }),
        ],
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
        // La renovación aún no la pagó (todo el precio es saldo).
        memberships: [
          membership(monthly, -57),
          membership(monthly, -27, { paidCents: 0 }),
        ],
      },
      {
        // Miembro inactivo con una membresía ya vencida.
        firstName: "Camila",
        lastName: "Vargas",
        email: "camila.vargas@example.com",
        phone: "+51 956 778 899",
        status: MemberStatus.INACTIVE,
        memberships: [membership(monthly, -75, { method: PaymentMethod.CASH })],
      },
    ];

    for (const [
      index,
      { memberships, status, ...member },
    ] of members.entries()) {
      const isActive = (status ?? MemberStatus.ACTIVE) === MemberStatus.ACTIVE;
      await tx.member.create({
        data: {
          ...member,
          status: status ?? MemberStatus.ACTIVE,
          // Se dio de alta con su primera membresía.
          createdAt: memberships[0].createdAt,
          memberships: { create: memberships },
          // Visitas de las últimas 3 semanas (los activos), sin incluir hoy.
          checkIns: {
            create: isActive ? demoVisits(index, memberships) : [],
          },
        },
      });
    }
  });

  const [members, plans, memberships, checkIns] = await Promise.all([
    prisma.member.count(),
    prisma.plan.count(),
    prisma.membership.count(),
    prisma.checkIn.count(),
  ]);
  console.log(
    `🌱 Seed completado: ${members} miembros, ${plans} planes, ${memberships} membresías, ${checkIns} visitas.`,
  );
  console.log("🔑 Usuarios de prueba (solo para desarrollo local):");
  for (const user of users) {
    console.log(
      `   ${user.role.padEnd(5)}  ${user.email}  /  ${user.password}`,
    );
  }
}

/**
 * Visitas de prueba: unos 3 días por semana en los últimos 21 días, solo
 * mientras tenía una membresía vigente, a una hora distinta por miembro.
 */
function demoVisits(
  memberIndex: number,
  memberships: { startDate: Date; endDate: Date }[],
) {
  const visits = [];
  for (let offset = -21; offset <= -1; offset++) {
    // ~3 de cada 7 días (módulo positivo: offset es negativo).
    if ((((offset + memberIndex) % 7) + 7) % 7 > 2) continue;
    const day = addDays(today, offset);
    const covered = memberships.some(
      (m) => fromIsoDate(day) >= m.startDate && fromIsoDate(day) <= m.endDate,
    );
    if (!covered) continue;
    const hour = 6 + ((memberIndex * 3) % 13); // entre las 6 y las 18
    visits.push({
      checkedInAt: new Date(
        startOfDayInTimeZone(day, timeZone).getTime() + hour * 3_600_000,
      ),
      recordedById: cashier.id,
    });
  }
  return visits;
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
