/** Must match the `persist` name in `store.ts` (a test holds them together). */
export const PERSISTED_STORE_KEY = "sifty-store-v1";

/**
 * Inline `<head>` script, like the theme's: marks `html[data-view="board"]`
 * before first paint when this visit will render the board (`?view=` first,
 * then the saved mode), so the server-rendered loading state matches it.
 */
export const VIEW_PREPAINT_SCRIPT = `(()=>{try{const q=new URLSearchParams(location.search).get("view");const s=JSON.parse(localStorage.getItem(${JSON.stringify(PERSISTED_STORE_KEY)})||"null");const v=q==="list"||q==="board"?q:s&&s.state&&s.state.viewMode;if(v==="board")document.documentElement.dataset.view="board";}catch(_){}})();`;
