// @vitest-environment jsdom
import { AutoGrowTextarea } from "@/components/ui/input";
import { cleanup, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// jsdom has no layout: fake a content height that tracks the text length.
function stubLayout(lineHeight = 20, charsPerLine = 40) {
  vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockImplementation(function (
    this: HTMLTextAreaElement,
  ) {
    return Math.max(1, Math.ceil(this.value.length / charsPerLine)) * lineHeight;
  });
}

describe("AutoGrowTextarea", () => {
  it("sizes to its content and refits when the value changes", () => {
    stubLayout();
    const { container, rerender } = render(<AutoGrowTextarea value="short" onChange={() => {}} />);
    const el = container.querySelector("textarea")!;
    expect(el.style.height).toBe("20px");
    expect(el.style.overflow).toBe("hidden");
    expect(el.rows).toBe(1);

    rerender(<AutoGrowTextarea value={"x".repeat(130)} onChange={() => {}} />);
    expect(el.style.height).toBe("80px");

    rerender(<AutoGrowTextarea value="short again" onChange={() => {}} />);
    expect(el.style.height).toBe("20px");
  });

  it("forwards object and function refs", () => {
    stubLayout();
    const objectRef = React.createRef<HTMLTextAreaElement>();
    let fnRef: HTMLTextAreaElement | null = null;
    render(
      <>
        <AutoGrowTextarea ref={objectRef} value="a" onChange={() => {}} />
        <AutoGrowTextarea
          ref={(el) => {
            fnRef = el;
          }}
          value="b"
          onChange={() => {}}
        />
      </>,
    );
    expect(objectRef.current).toBeInstanceOf(HTMLTextAreaElement);
    expect(fnRef).toBeInstanceOf(HTMLTextAreaElement);
  });
});
