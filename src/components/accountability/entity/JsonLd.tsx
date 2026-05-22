/**
 * Emits a schema.org JSON-LD block so entity pages are machine-readable linked
 * data, not just human-clickable. Server component; safe in static export.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify output is escaped for inline <script>: only "</" is risky.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
