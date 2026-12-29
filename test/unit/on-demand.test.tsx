/** Windows that are downloaded at first use still behave: they ask, answer, and give the focus back. */
import { describe, expect, it } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { ConfirmHost, confirmDialog } from "../../src/components/ConfirmHost";
import { sectionForHref } from "../../src/components/ai/agent/sectionForHref";

describe("confirmDialog", () => {
  it("asks, says no on Cancel and yes on the action, and can be used again", async () => {
    render(<><button>opener</button><ConfirmHost /></>);
    screen.getByText("opener").focus();
    const first = confirmDialog({ title: "Delete this?", tone: "danger", confirmLabel: "Delete" });
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(await first).toBe(false);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("opener")));
    const second = confirmDialog({ title: "Archive this?", confirmLabel: "Archive" });
    fireEvent.click(await screen.findByRole("button", { name: "Archive" }));
    expect(await second).toBe(true);
  });
});
describe("sectionForHref", () => {
  it("opens only pages of the app", () => {
    expect(sectionForHref("/app/expenses?x=1")).toBe("expenses");
    expect(sectionForHref("/app")).toBe("home");
    expect(sectionForHref("https://evil.example/app/expenses")).toBeNull();
    expect(sectionForHref("/app/nope")).toBeNull();
  });
});
