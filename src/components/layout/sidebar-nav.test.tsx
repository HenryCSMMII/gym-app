import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SidebarNav } from "@/components/layout/sidebar-nav";

// usePathname depende del router de Next.js, que no existe en un test
// unitario: lo reemplazamos por un mock que controlamos en cada caso.
const mockPathname = vi.hoisted(() => ({ value: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname.value,
}));

describe("SidebarNav", () => {
  it("muestra los enlaces principales", () => {
    render(<SidebarNav />);

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveProperty(
      "pathname",
      "/",
    );
    expect(screen.getByRole("link", { name: "Members" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Plans" })).toBeDefined();
  });

  it("marca como activo solo el enlace de la ruta actual", () => {
    mockPathname.value = "/members";
    render(<SidebarNav />);

    expect(
      screen
        .getByRole("link", { name: "Members" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen
        .getByRole("link", { name: "Dashboard" })
        .getAttribute("aria-current"),
    ).toBeNull();
  });

  it.each([
    ["/members/cabc123", "Members"],
    ["/memberships", "Memberships"],
    ["/memberships?view=active", "Memberships"],
    ["/", "Dashboard"],
  ])("en %s solo resalta %s", (pathname, expected) => {
    mockPathname.value = pathname.split("?")[0];
    render(<SidebarNav />);

    const active = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.textContent);
    expect(active).toEqual([expected]);
  });

  it("los enlaces del dueño (Users, Activity) solo aparecen si se piden", () => {
    mockPathname.value = "/";
    const { unmount } = render(<SidebarNav />);
    expect(screen.queryByRole("link", { name: "Users" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Activity" })).toBeNull();
    unmount();

    render(<SidebarNav showUsers showActivity />);
    expect(screen.getByRole("link", { name: "Users" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Activity" })).toHaveProperty(
      "pathname",
      "/audit",
    );
  });
});
