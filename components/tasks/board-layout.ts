/**
 * Break out of the 820px reading column: sized and centered against the
 * <main> container (100cqw), capped for very wide screens. Browsers without
 * cqw fall back to the reading column. Shared with the board-mode page
 * header so its text lines up with the first column.
 *
 * Kept apart from `task-board.tsx` so the list views can use it without
 * pulling the board (and its drag-and-drop library) into their bundle.
 */
export const BOARD_BREAKOUT_CLASS = "w-[min(1360px,100cqw)] ml-[calc(50%-min(1360px,100cqw)/2)]";
export const BOARD_GUTTER_CLASS = "px-4 sm:px-6 md:px-8";
