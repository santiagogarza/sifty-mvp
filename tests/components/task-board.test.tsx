// @vitest-environment jsdom
import {
  BOARD_KEYBOARD_INSTRUCTIONS,
  TaskBoard,
  adjacentBoardColumn,
  spotlightScrollLeft,
} from "@/components/tasks/task-board";
import type { Task } from "@/lib/domain/types";
import { useStore } from "@/lib/store/store";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Board cards mirror the list: a low-confidence task is flagged even with no other meta. */

function makeTask(id: string, confidence: number): Task {
  return {
    id,
    sourceText: id,
    sourceContext: null,
    title: `Card ${id}`,
    description: null,
    nextAction: null,
    lifecycle: "inbox",
    aiStatus: "ready",
    aiError: null,
    aiAttempts: 1,
    urgency: 0.4,
    importance: 0.4,
    priorityBucket: "schedule",
    effort: "small",
    due: null,
    delegationCandidate: "self",
    assigneeName: null,
    confidence,
    clarifyingQuestion: null,
    rationale: null,
    agentBrief: null,
    siftId: null,
    siftStage: null,
    plan: null,
    recurrence: null,
    seriesId: null,
    siftedWithAssumptions: false,
    labelIds: [],
    subtasks: [],
    editedFields: [],
    createdAt: "2026-07-01T10:00:00.000Z",
    updatedAt: "2026-07-01T10:00:00.000Z",
    completedAt: null,
  };
}

beforeEach(() => {
  useStore.setState({ tasks: [makeTask("low", 0.4), makeTask("high", 0.9)], labels: [] });
});

afterEach(() => {
  cleanup();
});

describe("TaskBoard confidence", () => {
  it("renders the compact pill on the low-confidence card only", () => {
    render(<TaskBoard onOpen={vi.fn()} />);
    expect(screen.getByText("Card low")).toBeInTheDocument();
    expect(screen.getByText("Card high")).toBeInTheDocument();
    const pills = screen.getAllByTestId("confidence-pill");
    expect(pills).toHaveLength(1);
    expect(pills[0]!.closest("[class*='surface-card']")).toHaveTextContent("Card low");
    // The card is the button; a focusable pill inside it would be a nested control.
    expect(pills[0]!.tagName).toBe("SPAN");
    expect(pills[0]).not.toHaveAttribute("tabindex");
    expect(
      pills[0]!
        .closest("[aria-roledescription]")!
        .querySelector("button, [tabindex]:not([aria-roledescription])"),
    ).toBeNull();
  });
});

describe("TaskBoard priority and repeat", () => {
  it("cards carry the labeled priority pill, and a repeat mark when the task repeats", () => {
    useStore.setState({
      tasks: [
        {
          ...makeTask("rep", 0.9),
          recurrence: { freq: "monthly", mode: "fixed", dayOfMonth: 1 },
          seriesId: "rep",
        },
        { ...makeTask("plain", 0.9), priorityBucket: "unset" },
      ],
    });
    render(<TaskBoard onOpen={vi.fn()} />);
    const repCard = screen.getByText("Card rep").closest("[class*='surface-card']")!;
    expect(repCard.querySelector("[data-testid='priority-pill']")).toHaveTextContent("Important");
    expect(repCard.querySelector("[data-testid='repeat-glyph']")).toHaveAttribute(
      "aria-label",
      "Repeats monthly on the 1st",
    );
    const plainCard = screen.getByText("Card plain").closest("[class*='surface-card']")!;
    expect(plainCard.querySelector("[data-testid='priority-pill']")).toBeNull();
    expect(plainCard.querySelector("[data-testid='repeat-glyph']")).toBeNull();
  });
});

function localDay(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

describe("TaskBoard done cards (T13)", () => {
  it("a done card's past due date and pill go neutral; an open overdue card stays rose", () => {
    useStore.setState({
      tasks: [
        {
          ...makeTask("fin", 0.9),
          lifecycle: "done",
          priorityBucket: "do_now",
          due: localDay(-1),
          completedAt: new Date().toISOString(),
        },
        { ...makeTask("late", 0.9), lifecycle: "active", due: localDay(-1) },
      ],
    });
    render(<TaskBoard onOpen={vi.fn()} />);
    const done = screen.getByText("Card fin").closest("[class*='surface-card']")!;
    const doneChip = [...done.querySelectorAll("span")].find(
      (el) => el.textContent === "Yesterday",
    )!;
    expect(doneChip.className).not.toContain("--warn");
    expect(done.querySelector("[data-testid='priority-pill']")).toHaveClass("grayscale");

    const late = screen.getByText("Card late").closest("[class*='surface-card']")!;
    const lateChip = [...late.querySelectorAll("span")].find(
      (el) => el.textContent === "Yesterday",
    )!;
    expect(lateChip.className).toContain("--warn");
  });
});

describe("TaskBoard keyboard", () => {
  it("arrows step one column at a time and stop at the ends", () => {
    expect(adjacentBoardColumn("inbox", "right")).toBe("active");
    expect(adjacentBoardColumn("someday", "right")).toBe("done");
    expect(adjacentBoardColumn("done", "right")).toBeNull();
    expect(adjacentBoardColumn("active", "left")).toBe("inbox");
    expect(adjacentBoardColumn("inbox", "left")).toBeNull();
  });

  it("describes the keys that actually work", () => {
    render(<TaskBoard onOpen={vi.fn()} />);
    const card = screen.getByText("Card low").closest("[aria-roledescription]")!;
    const describedBy = card.getAttribute("aria-describedby")!;
    expect(document.getElementById(describedBy)).toHaveTextContent(BOARD_KEYBOARD_INSTRUCTIONS);
  });

  it("Enter opens the task", () => {
    const onOpen = vi.fn();
    render(<TaskBoard onOpen={onOpen} />);
    const card = screen.getByText("Card low").closest<HTMLElement>("[aria-roledescription]")!;
    card.focus();
    fireEvent.keyDown(card, { key: "Enter", code: "Enter" });
    expect(onOpen).toHaveBeenCalledWith("low");
  });

  it("Space picks the card up instead of opening it", () => {
    const onOpen = vi.fn();
    render(<TaskBoard onOpen={onOpen} />);
    const card = screen.getByText("Card low").closest<HTMLElement>("[aria-roledescription]")!;
    card.focus();
    fireEvent.keyDown(card, { key: " ", code: "Space" });
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.getByRole("status", { hidden: true })).toHaveTextContent("Picked up Card low");
  });
});

/**
 * jsdom has no layout, so give the board one: five 248px columns 260px
 * apart, and every card inside a column at the top of it. dnd-kit measures
 * droppables and the active card through getBoundingClientRect.
 */
function layOutBoard() {
  const rectFor = (left: number, top: number, width: number, height: number) =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
    }) as DOMRect;
  return vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
    this: Element,
  ) {
    const column = this.closest("section[aria-label$=' column']");
    const sections = Array.from(document.querySelectorAll("section[aria-label$=' column']"));
    const left = Math.max(0, sections.indexOf(column as Element)) * 260;
    if (this === column) return rectFor(left, 0, 248, 400);
    return rectFor(left + 6, 40, 236, 60);
  });
}

describe("TaskBoard keyboard move", () => {
  let restoreLayout: () => void;
  let setLifecycle: ReturnType<typeof vi.fn<(id: string, lifecycle: Task["lifecycle"]) => void>>;
  const original = useStore.getState().setLifecycle;

  beforeEach(() => {
    restoreLayout = layOutBoard().mockRestore;
    setLifecycle = vi.fn<(id: string, lifecycle: Task["lifecycle"]) => void>();
    useStore.setState({ setLifecycle });
  });

  afterEach(() => {
    restoreLayout();
    useStore.setState({ setLifecycle: original });
  });

  const status = () => screen.getByRole("status", { hidden: true });
  // The sensor attaches its document keydown listener on the next tick.
  const tick = () => act(() => new Promise((r) => setTimeout(r, 0)));
  const press = (code: string, key = code) =>
    act(() => {
      fireEvent.keyDown(document, { code, key });
    });

  async function pickUp(onOpen = vi.fn()) {
    render(<TaskBoard onOpen={onOpen} />);
    const card = screen.getByText("Card low").closest<HTMLElement>("[aria-roledescription]")!;
    card.focus();
    fireEvent.keyDown(card, { key: " ", code: "Space" });
    await tick();
    expect(card).toHaveAttribute("aria-pressed", "true");
    return { card, onOpen };
  }

  it("Right moves the card over the next column and Space drops it there", async () => {
    await pickUp();
    await press("ArrowRight");
    expect(status()).toHaveTextContent("Card low is over Focus.");
    await press("Space", " ");
    expect(setLifecycle).toHaveBeenCalledWith("low", "active");
    expect(status()).toHaveTextContent("Card low moved to Focus.");
  });

  it("Enter mid-drag drops without opening the task", async () => {
    const { card, onOpen } = await pickUp();
    await press("ArrowRight");
    // On the card itself, so the card's own handler runs before the sensor's.
    await act(async () => {
      fireEvent.keyDown(card, { code: "Enter", key: "Enter" });
    });
    expect(setLifecycle).toHaveBeenCalledWith("low", "active");
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("a drop back in its own column says the card stays", async () => {
    await pickUp();
    await press("ArrowRight");
    await press("ArrowLeft");
    await press("Space", " ");
    expect(setLifecycle).not.toHaveBeenCalled();
    expect(status()).toHaveTextContent("Card low stays in Inbox.");
  });

  it("Escape cancels and announces it", async () => {
    const { card } = await pickUp();
    await press("ArrowRight");
    await press("Escape");
    expect(setLifecycle).not.toHaveBeenCalled();
    expect(card).not.toHaveAttribute("aria-pressed", "true");
    expect(status()).toHaveTextContent("Move cancelled. Card low stays in Inbox.");
  });

  it("losing focus cancels, so later keys can't drive a hidden drag", async () => {
    const { card } = await pickUp();
    await press("ArrowRight");
    const elsewhere = document.createElement("input");
    document.body.append(elsewhere);
    act(() => elsewhere.focus());
    expect(status()).toHaveTextContent("Move cancelled. Card low stays in Inbox.");
    await press("Space", " ");
    await press("Enter");
    expect(setLifecycle).not.toHaveBeenCalled();
    expect(card).not.toHaveAttribute("aria-pressed", "true");
    elsewhere.remove();
  });

  it("a pointer press outside the card cancels", async () => {
    const { card } = await pickUp();
    await press("ArrowRight");
    act(() => {
      fireEvent.pointerDown(document.body);
    });
    expect(status()).toHaveTextContent("Move cancelled. Card low stays in Inbox.");
    await press("Space", " ");
    expect(setLifecycle).not.toHaveBeenCalled();
    expect(card).not.toHaveAttribute("aria-pressed", "true");
  });
});

describe("TaskBoard spotlight", () => {
  const view = { scrollLeft: 0, width: 1000, padLeft: 32, padRight: 32 };

  it("leaves a fully visible column where it is", () => {
    expect(spotlightScrollLeft({ left: 292, width: 248 }, view)).toBeNull();
  });

  it("scrolls a column cut off on the right until its right edge clears the gutter", () => {
    expect(spotlightScrollLeft({ left: 1072, width: 248 }, view)).toBe(1072 + 248 - 1000 + 32);
  });

  it("scrolls back to a column hidden on the left, keeping the gutter", () => {
    expect(spotlightScrollLeft({ left: 32, width: 248 }, { ...view, scrollLeft: 300 })).toBe(0);
  });

  it("outlines the page's column briefly", () => {
    vi.useFakeTimers();
    try {
      render(<TaskBoard onOpen={vi.fn()} spotlight="inbox" />);
      const inbox = screen.getByRole("region", { name: "Inbox column" });
      expect(inbox).toHaveAttribute("data-outlined");
      expect(screen.getByRole("region", { name: "Focus column" })).not.toHaveAttribute(
        "data-outlined",
      );
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(inbox).not.toHaveAttribute("data-outlined");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("TaskBoard Done overflow", () => {
  it("links the hidden completed tasks to the Done list", () => {
    const done = Array.from({ length: 27 }, (_, i) => ({
      ...makeTask(`done-${i}`, 0.9),
      lifecycle: "done" as const,
      completedAt: `2026-07-01T10:${String(i).padStart(2, "0")}:00.000Z`,
    }));
    useStore.setState({ tasks: done, viewMode: "board" });
    render(<TaskBoard onOpen={vi.fn()} />);
    const more = screen.getByRole("link", { name: "+2 more completed" });
    // A per-visit override: following it must not flip the saved board mode.
    expect(more).toHaveAttribute("href", "/done?view=list");
    more.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(more);
    expect(useStore.getState().viewMode).toBe("board");
  });
});

describe("TaskBoard scroll cue", () => {
  /** jsdom has no layout: give the scroller the sizes a browser would. */
  function sizeScroller(el: HTMLElement, sizes: { scrollWidth: number; clientWidth: number }) {
    Object.defineProperty(el, "scrollWidth", { configurable: true, value: sizes.scrollWidth });
    Object.defineProperty(el, "clientWidth", { configurable: true, value: sizes.clientWidth });
  }

  it("fades the right edge while columns sit past it, and clears at the end of the scroll", () => {
    render(<TaskBoard onOpen={vi.fn()} />);
    const fade = screen.getByTestId("board-fade");
    const scroller = screen.getByRole("region", { name: "Inbox column" }).parentElement!;
    sizeScroller(scroller, { scrollWidth: 1300, clientWidth: 1000 });

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    expect(fade).toHaveClass("opacity-100");

    scroller.scrollLeft = 300;
    fireEvent.scroll(scroller);
    expect(fade).toHaveClass("opacity-0");

    scroller.scrollLeft = 120;
    fireEvent.scroll(scroller);
    expect(fade).toHaveClass("opacity-100");
  });

  it("shows no cue when every column fits", () => {
    render(<TaskBoard onOpen={vi.fn()} />);
    const scroller = screen.getByRole("region", { name: "Inbox column" }).parentElement!;
    sizeScroller(scroller, { scrollWidth: 1000, clientWidth: 1000 });
    fireEvent.scroll(scroller);
    expect(screen.getByTestId("board-fade")).toHaveClass("opacity-0");
  });

  it("is as wide as the gutter at each breakpoint", () => {
    render(<TaskBoard onOpen={vi.fn()} />);
    expect(screen.getByTestId("board-fade")).toHaveClass("w-4", "sm:w-6", "md:w-8");
  });
});
