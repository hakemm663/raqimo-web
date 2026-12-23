import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { avatarHue, avatarInitials } from "../../src/components/v2/Avatar";
import { changePct, running, sparkPath, whatIf } from "../../src/os/reports/model";
import { tidyText } from "../../src/utils/tidyText";

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : []; });
const app = files("src").filter((f) => !/landing|marketing|makook|brand|icons|logo/i.test(f));
/** WhatsApp's own green, the map's sea colour and the brand blue are the only literal fills. */
const ALLOWED = /#(25D366|2680eb|dfe6ee)/i;

describe("one design", () => {
  it("no component paints its own background: use rq-panel, rq-inset or rq-canvas", () => {
    const bad = app.flatMap((f) => (readFileSync(f, "utf8").match(/(?<![\w-])bg-\[#[0-9a-f]{3,8}\]/gi) ?? []).filter((c) => !ALLOWED.test(c)).map((c) => `${f}: ${c}`));
    expect(bad).toEqual([]);
  });
  it("filters and tabs are rqx-chip or rqx-seg, not hand-made pills", () => {
    const bad = app.filter((f) => /\?\s*"bg-(brand-gradient|cyan-500\/20|emerald-500) [^"]*"\s*:\s*"[^"]*(bg-white\/5|rq-panel|rq-inset)/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
  it("avatars are steady and stay inside the brand range", () => {
    expect(avatarInitials("Gulf Fresh Trading")).toHaveLength(2);
    expect(avatarHue("Nour")).toBe(avatarHue("Nour"));
    for (const n of ["A", "شركة النيل", "Baltic Greens"]) { expect(avatarHue(n)).toBeGreaterThanOrEqual(158); expect(avatarHue(n)).toBeLessThanOrEqual(226); }
  });
});

describe("tidyText", () => {
  it("writes stored money and dates the Raqimo way", () => {
    expect(tidyText("58000.00 EGP waiting: Onion container.")).toBe("EGP 58,000 waiting: Onion container.");
    expect(tidyText("EGP 1200.50 due")).toBe("EGP 1,200.50 due");
    expect(tidyText("The earliest starts 2027-01-04.")).toBe("The earliest starts 4 Jan 2027.");
    expect(tidyText("owes EGP 82,000, 1 day late")).toBe("owes EGP 82,000, 1 day late");
    expect(tidyText("New order ORD-2026-0002")).toBe("New order ORD-2026-0002");
  });
});

describe("reports model", () => {
  it("adds up what acting would change", () => {
    const r = whatIf({ received: 596600, costs: 475500, overdue: 300300 }, { collect: 50, price: 10, costs: 10 });
    expect(r.before).toBe(121100);
    expect(r.after).toBe(121100 + 150150 + 59660 + 47550);
  });
  it("draws nothing it cannot compare", () => {
    expect(changePct(100, 0)).toBeNull();
    expect(changePct(150, 100)).toBe(50);
    expect(sparkPath([5, 5, 5], 100, 28)).toBe("");
    expect(running([{ income: 10, expenses: 4 }, { income: 0, expenses: 9 }]).map((b) => b.balance)).toEqual([6, -3]);
  });
});
