import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Desmonta lo renderizado por Testing Library después de cada test, para que
// los tests no se afecten entre sí.
afterEach(() => {
  cleanup();
});
