import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InspectGuard, isInspectShortcut } from "@/components/system/InspectGuard";
import { MobileExamGuard, isDesktopOnlyExamRoute } from "@/components/system/MobileExamGuard";

let mockPathname = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));
vi.mock("@/lib/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, name: "Student", role: "user" }, status: "ready" }),
}));

describe("<InspectGuard />", () => {
  afterEach(() => {
    cleanup();
  });

  it("identifies all DevTools, Inspect, View-Source, and Save-Page keyboard shortcuts", () => {
    expect(isInspectShortcut({ key: "F12", code: "F12", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false })).toBe(true);
    expect(isInspectShortcut({ key: "I", code: "KeyI", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false })).toBe(true);
    expect(isInspectShortcut({ key: "J", code: "KeyJ", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false })).toBe(true);
    expect(isInspectShortcut({ key: "C", code: "KeyC", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false })).toBe(true);
    expect(isInspectShortcut({ key: "I", code: "KeyI", ctrlKey: false, metaKey: true, shiftKey: false, altKey: true })).toBe(true);
    expect(isInspectShortcut({ key: "u", code: "KeyU", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false })).toBe(true);
    expect(isInspectShortcut({ key: "s", code: "KeyS", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false })).toBe(true);
    expect(isInspectShortcut({ key: "E", code: "KeyE", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false })).toBe(true);
    expect(isInspectShortcut({ key: "ContextMenu", code: "ContextMenu", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false })).toBe(true);
    expect(isInspectShortcut({ key: "F10", code: "F10", ctrlKey: false, metaKey: false, shiftKey: true, altKey: false })).toBe(true);

    // Normal copy/paste shortcuts inside inputs/editors must NOT be blocked
    expect(isInspectShortcut({ key: "c", code: "KeyC", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false })).toBe(false);
    expect(isInspectShortcut({ key: "v", code: "KeyV", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false })).toBe(false);
  });

  it("prevents right-click contextmenu and F12/Ctrl+Shift+I shortcuts when enabled", () => {
    render(<InspectGuard forceEnable />);

    const ctx = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    document.dispatchEvent(ctx);
    expect(ctx.defaultPrevented).toBe(true);

    const f12 = new KeyboardEvent("keydown", { key: "F12", code: "F12", bubbles: true, cancelable: true });
    window.dispatchEvent(f12);
    expect(f12.defaultPrevented).toBe(true);

    const inspectKey = new KeyboardEvent("keydown", { key: "I", code: "KeyI", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true });
    window.dispatchEvent(inspectKey);
    expect(inspectKey.defaultPrevented).toBe(true);
  });

  it("renders full-screen blocking overlay when docked DevTools viewport delta exceeds threshold", () => {
    const origOuter = window.outerWidth;
    const origInner = window.innerWidth;

    Object.defineProperty(window, "outerWidth", { configurable: true, value: 1400 });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 980 });

    render(<InspectGuard forceEnable />);
    expect(screen.getByRole("alertdialog", { name: /Developer tools blocked/i })).toBeTruthy();
    expect(screen.getByText(/Inspection Disabled on AptRun/i)).toBeTruthy();

    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1400 });
    fireEvent(window, new Event("resize"));
    expect(screen.queryByRole("alertdialog", { name: /Developer tools blocked/i })).toBeNull();

    Object.defineProperty(window, "outerWidth", { configurable: true, value: origOuter });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: origInner });
  });

  it("does NOT falsely trigger Inspection Disabled on mobile phone browsers", () => {
    const origOuterW = window.outerWidth;
    const origInnerW = window.innerWidth;
    const origOuterH = window.outerHeight;
    const origInnerH = window.innerHeight;

    // Mobile phone with tall browser address/tab bar (outerHeight - innerHeight > 160)
    Object.defineProperty(window, "outerWidth", { configurable: true, value: 390 });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    Object.defineProperty(window, "outerHeight", { configurable: true, value: 844 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 650 });

    render(<InspectGuard forceEnable />);
    expect(screen.queryByRole("alertdialog", { name: /Developer tools blocked/i })).toBeNull();

    Object.defineProperty(window, "outerWidth", { configurable: true, value: origOuterW });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: origInnerW });
    Object.defineProperty(window, "outerHeight", { configurable: true, value: origOuterH });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: origInnerH });
  });

  it("blocks drives, contests, assessments, and vault AI interviews on mobile while allowing practice and learning centre", () => {
    expect(isDesktopOnlyExamRoute("/dashboard/drives")).toBe(true);
    expect(isDesktopOnlyExamRoute("/dashboard/contests")).toBe(true);
    expect(isDesktopOnlyExamRoute("/dashboard/contests/view")).toBe(true);
    expect(isDesktopOnlyExamRoute("/dashboard/vault-interviews")).toBe(true);
    expect(isDesktopOnlyExamRoute("/dashboard/assessments")).toBe(true);
    expect(isDesktopOnlyExamRoute("/dashboard/soft-skills/session")).toBe(true);

    // Allowed unproctored routes on mobile
    expect(isDesktopOnlyExamRoute("/")).toBe(false);
    expect(isDesktopOnlyExamRoute("/dashboard/practice")).toBe(false);
    expect(isDesktopOnlyExamRoute("/dashboard/learning-centre")).toBe(false);
    expect(isDesktopOnlyExamRoute("/dashboard/articles")).toBe(false);
    expect(isDesktopOnlyExamRoute("/proctor-cam")).toBe(false);

    const origInnerW = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });

    mockPathname = "/dashboard/drives";
    const { rerender } = render(<MobileExamGuard />);
    expect(screen.getByTestId("mobile-exam-blocked-popup")).toBeTruthy();
    expect(screen.getByText(/You Need a Laptop or Desktop/i)).toBeTruthy();

    mockPathname = "/dashboard/practice";
    rerender(<MobileExamGuard />);
    expect(screen.queryByTestId("mobile-exam-blocked-popup")).toBeNull();

    Object.defineProperty(window, "innerWidth", { configurable: true, value: origInnerW });
  });
});
