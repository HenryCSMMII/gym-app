/**
 * Descarga CSV: /api/export/{members|memberships|payments|checkins}?from=&to=
 * (fechas YYYY-MM-DD, días del gimnasio, inclusive).
 *
 * Es un endpoint público: valida la sesión y el permiso (401 / 403) y los
 * parámetros (400) antes de leer nada. La lógica está en features/reports.
 */
import { type NextRequest, NextResponse } from "next/server";

import { can } from "@/lib/auth/permissions";
import { findCurrentUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { exportParamsSchema } from "@/features/reports/schemas";
import { buildExport } from "@/features/reports/service";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/export/[dataset]">,
) {
  const user = await findCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  if (!can(user.role, "reports:view")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const search = request.nextUrl.searchParams;
  const parsed = exportParamsSchema.safeParse({
    dataset: (await ctx.params).dataset,
    from: search.get("from") ?? undefined,
    to: search.get("to") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid export." }, { status: 400 });
  }

  const { filename, csv } = await buildExport(parsed.data, env.APP_TIME_ZONE);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      // Datos personales: que nadie (navegador, CDN) lo guarde en caché.
      "Cache-Control": "private, no-store",
    },
  });
}
