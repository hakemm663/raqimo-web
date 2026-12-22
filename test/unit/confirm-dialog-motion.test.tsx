// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ConfirmDialog } from "../../src/components/ConfirmDialog";

// Guards the motion (motion/react) upgrade: the animated dialog mounts, shows its
// content on the shared scrim, and its buttons call back.
describe("ConfirmDialog on motion/react", () => {
  it("opens with the shared scrim and calls confirm / cancel", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog isOpen title="Sign out?" message="Sure?" confirmLabel="Sign out" cancelLabel="Cancel" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(document.querySelector(".rq-scrim")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Cancel" }).at(-1)!);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("renders nothing while closed", () => {
    render(<ConfirmDialog isOpen={false} title="t" message="m" confirmLabel="OK" cancelLabel="Cancel" onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
