import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Button, ErrorPanel, ThemeScope, money } from "../../packages/ui/src";
import { instant, localTime } from "../../apps/web/src/Hosting";
import tokens from "../../packages/ui/src/tokens.json";

describe("responsive shared primitives", () => {
  it("keeps all event text and action pairings readable", () => {
    const lum = (hex: string) => {
      const rgb = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    };
    const ratio = (a: string, b: string) => {
      const x = lum(a),
        y = lum(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    for (const palette of Object.values(tokens)) {
      expect(ratio(palette.brand, palette.canvas)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(palette.action, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
      expect(ratio(palette.brand, palette.quiet)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("makes a pending action unavailable without hiding its state", () => {
    render(<Button pending>Book a seat</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
  });
  it("scopes independent palettes to sibling boundaries", () => {
    const { container } = render(
      <>
        <ThemeScope theme="coffee">Coffee</ThemeScope>
        <ThemeScope theme="new_year">New Year</ThemeScope>
      </>,
    );
    const scopes = container.querySelectorAll(".event-theme");
    expect(
      (scopes[0] as HTMLElement).style.getPropertyValue("--event-brand"),
    ).toBe("#824425");
    expect(
      (scopes[1] as HTMLElement).style.getPropertyValue("--event-brand"),
    ).toBe("#393160");
    expect(
      document.documentElement.style.getPropertyValue("--event-brand"),
    ).toBe("");
  });
  it("presents the request support id and error accessibly", () => {
    render(
      <MemoryRouter>
        <ErrorPanel
          error={{
            message: "Hold expired",
            supportId: "support-test",
            debug: true,
          }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Hold expired");
    expect(screen.getByRole("alert")).toHaveTextContent("support-test");
  });
  it("hides debug support details in production responses", () => {
    render(
      <ErrorPanel
        error={{
          message: "Please try again.",
          supportId: "private-debug-id",
          debug: false,
        }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Please try again.");
    expect(screen.queryByText("private-debug-id")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copy" }),
    ).not.toBeInTheDocument();
  });
  it("formats integer paise including rupees", () => {
    expect(money(10000)).toContain("100");
    expect(money(1)).toContain("0.01");
  });
  it("converts organizer local times using the event zone", () => {
    expect(instant("2026-12-25T18:30", "Asia/Kolkata")).toBe(
      "2026-12-25T13:00:00.000Z",
    );
    expect(localTime("2026-12-25T13:00:00Z", "Asia/Kolkata")).toBe(
      "2026-12-25T18:30",
    );
  });
});
