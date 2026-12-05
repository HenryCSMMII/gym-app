import "dotenv/config";

/**
 * URL de la base de datos de E2E. Se exige que el nombre de la base termine en
 * "_test": el global setup la vacía, y así es imposible borrar por error la
 * base de desarrollo si alguien configura mal la variable.
 */
export function getE2EDatabaseUrl(): string {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) {
    throw new Error(
      "Falta E2E_DATABASE_URL en .env (ver .env.example). Los E2E usan una base separada.",
    );
  }
  const databaseName = new URL(url).pathname.slice(1);
  if (!databaseName.endsWith("_test")) {
    throw new Error(
      `E2E_DATABASE_URL apunta a "${databaseName}": el nombre debe terminar en "_test".`,
    );
  }
  return url;
}
