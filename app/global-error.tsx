"use client";

import { ERROR_COPY, type RouteError, useReportError } from "@/components/errors/error-state";
import { getPublicSupportEmail } from "@/lib/site/config";
import * as React from "react";

// Replaces the root layout, so globals.css and the theme script may be
// missing: everything here is styled by the inline sheet below.
const CSS = `
:root{color-scheme:light;--bg:#faf8f5;--fg:#1c1a17;--muted:#5d5852;--border:#d9d5cf;--accent:#c4461c;--accent-fg:#fff;--surface:#fff}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#0d0c0a;--fg:#f2f0ed;--muted:#a8a29b;--border:#3a3733;--accent:#ee6a35;--accent-fg:#0d0c0a;--surface:#1b1a18}}
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;display:flex;align-items:center;background:var(--bg);color:var(--fg);font:15px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:100%;max-width:28rem;margin:0 auto;padding:4rem 1.5rem}
h1{margin:0;font:400 34px/1.1 ui-serif,Georgia,serif;letter-spacing:-0.02em;outline:none}
p{margin:.75rem 0 0;color:var(--muted)}
.actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1.5rem}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 1.25rem;border-radius:10px;font:inherit;font-size:15px;font-weight:500;line-height:1;text-decoration:none;cursor:pointer;border:1px solid var(--border);background:var(--surface);color:var(--fg)}
.btn.primary{background:var(--accent);border-color:transparent;color:var(--accent-fg)}
.btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.small{margin-top:1.5rem;font-size:13.5px}
a{color:inherit}
`;

export default function GlobalError({ error, reset }: { error: RouteError; reset: () => void }) {
  useReportError(error);
  const support = getPublicSupportEmail();
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  React.useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <html lang="en">
      <head>
        <title>{ERROR_COPY.documentTitle}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>{CSS}</style>
      </head>
      <body>
        <main>
          <h1 ref={headingRef} tabIndex={-1}>
            {ERROR_COPY.title}
          </h1>
          <p>{ERROR_COPY.body}</p>
          <div className="actions">
            {/* No app router is mounted when the root layout fails, so a server error retries with a reload. */}
            <button
              type="button"
              className="btn primary"
              onClick={() => (error.digest ? window.location.reload() : reset())}
            >
              {ERROR_COPY.retry}
            </button>
            {/* A full reload, not a client navigation: the root layout itself failed. */}
            <a className="btn" href="/">
              Go to Sifty
            </a>
          </div>
          {support ? (
            <p className="small">
              {ERROR_COPY.stuck} <a href={`mailto:${support}`}>{support}</a>
              {ERROR_COPY.stuckAfter}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
