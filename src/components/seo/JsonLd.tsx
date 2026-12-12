/*
  Structured data for search engines: a small block of JSON that says, in a
  fixed vocabulary (schema.org), what a page is about.

  It carries only what the page already shows publicly. The "<" is escaped so
  that text from the database can never close the script tag early.
*/
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
