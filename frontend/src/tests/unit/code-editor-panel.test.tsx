import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const monacoSpy = vi.hoisted(() => vi.fn());

vi.mock("next/dynamic", () => ({
  default: () => {
    return function MockMonaco(props: Record<string, unknown>) {
      monacoSpy(props);
      return <div data-testid="monaco-editor-mock" />;
    };
  },
}));

import { CodeEditorPanel } from "@/components/practice/CodeEditorPanel";

afterEach(() => {
  cleanup();
  monacoSpy.mockReset();
});

describe("CodeEditorPanel", () => {
  it("configures Monaco with alwaysConsumeMouseWheel: false in a bounded scroll container so downward wheel scrolling works over the editor", () => {
    render(
      <CodeEditorPanel
        language="python"
        availableLanguages={["python", "javascript"]}
        onLanguageChange={vi.fn()}
        code={"print('hello')\n"}
        onCodeChange={vi.fn()}
        onReset={vi.fn()}
        fontSize={14}
        onFontSizeChange={vi.fn()}
        savedAt={null}
      />
    );

    const editor = screen.getByTestId("monaco-editor-mock");
    expect(editor.parentElement?.className).toContain("min-h-0");
    expect(editor.parentElement?.className).toContain("overflow-hidden");

    expect(monacoSpy).toHaveBeenCalledTimes(1);
    const props = monacoSpy.mock.calls[0][0] as {
      height?: string;
      options?: {
        automaticLayout?: boolean;
        scrollbar?: {
          alwaysConsumeMouseWheel?: boolean;
          vertical?: string;
          horizontal?: string;
        };
      };
    };

    expect(props.height).toBe("100%");
    expect(props.options?.automaticLayout).toBe(true);
    expect(props.options?.scrollbar).toEqual({
      alwaysConsumeMouseWheel: false,
      vertical: "auto",
      horizontal: "auto",
    });
  });
});
