"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";

/*
  The last safety net. If the site's own frame (the root layout) breaks, this
  replaces the whole page. It has to bring its own <html> and <body>, and the
  site's stylesheet is not available here, so it is plain and self-contained:
  the same black and gold, with nothing that could fail in turn.

  It shows no technical detail: that stays in the server's logs, matched by
  the error's "digest".
*/
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: "2rem",
          background: "#08090b",
          color: "#f5f5f2",
          fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        }}
      >
        <main>
          <p
            style={{
              margin: 0,
              color: "#c6a66b",
              fontSize: "0.75rem",
              fontWeight: 600,
              letterSpacing: "0.3em",
              textTransform: "uppercase",
            }}
          >
            Something went wrong
          </p>
          <h1
            style={{
              margin: "1.25rem 0 0",
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontSize: "2.5rem",
              fontWeight: 300,
            }}
          >
            An unexpected stop
          </h1>
          <p
            style={{
              margin: "1.25rem auto 0",
              maxWidth: "26rem",
              color: "#c5cbd3",
              lineHeight: 1.6,
            }}
          >
            AUTOVÉRA could not be displayed. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: "2rem",
              height: "2.75rem",
              padding: "0 1.75rem",
              border: "none",
              background: "#c6a66b",
              color: "#08090b",
              fontSize: "0.75rem",
              fontWeight: 600,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            Try Again
          </button>
        </main>
      </body>
    </html>
  );
}
