import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateField, toDay, toIso } from "../../src/components/ui/date-field";
import { readOptions, SelectField } from "../../src/components/ui/select-field";
import { webLink } from "../../src/os/crm/shared";

afterEach(() => { cleanup(); document.documentElement.dir = "ltr"; });

describe("SelectField", () => {
  it("reads options through fragments, arrays and conditions", () => {
    expect(readOptions(<><option value="">None</option>{[1, 2].map((n) => <option key={n} value={n}>{`#${n}`}</option>)}{false}</>).map((o) => o.value)).toEqual(["", "1", "2"]);
  });
  it("shows the chosen label and gives e.target.value like a native select", async () => {
    const onChange = vi.fn();
    render(<SelectField aria-label="Method" value="cash" onChange={(e) => onChange(e.target.value)}><option value="cash">Cash</option><option value="bank">Bank transfer</option></SelectField>);
    const trigger = screen.getByRole("combobox", { name: "Method" });
    expect(trigger.textContent).toContain("Cash");
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("option", { name: "Bank transfer" }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith("bank"));
  });
});

describe("DateField", () => {
  it("keeps a day a day, whatever the time zone", () => {
    expect(toIso(toDay("2026-12-31")!)).toBe("2026-12-31");
    expect(toDay("need date")).toBeUndefined();
  });
  it("picks a day as YYYY-MM-DD and respects the maximum", async () => {
    const onChange = vi.fn();
    render(<DateField aria-label="Paid on" value="2026-12-10" max="2026-12-20" onChange={(e) => onChange(e.target.value)} />);
    await userEvent.click(screen.getByRole("button", { name: /Paid on/ }));
    const cell = (d: string) => document.querySelector<HTMLButtonElement>(`[data-day="${d}"] button`)!;
    await waitFor(() => expect(cell("2026-12-15")).toBeTruthy(), { timeout: 4000 }); // the calendar loads on first open; a busy CI machine needs over a second
    expect(cell("2026-12-21").disabled).toBe(true);
    await userEvent.click(cell("2026-12-15"));
    expect(onChange).toHaveBeenCalledWith("2026-12-15");
  });
});

describe("webLink", () => {
  it("links real addresses only", () => {
    expect(webLink("intrac.co")).toBe("https://intrac.co");
    expect(webLink("https://www.intrac.co/index.html")).toBe("https://www.intrac.co/index.html");
    expect(webLink("need website")).toBeNull();
    expect(webLink("javascript:alert(1)")).toBeNull();
  });
});
