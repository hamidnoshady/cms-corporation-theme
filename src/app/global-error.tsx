'use client';

/**
 * Last-resort fallback when the root layout itself cannot render (for example a
 * CMS outage). It stays dependency-free and bilingual, and shows Next's error
 * digest as a support reference so an operator can match the browser to the
 * server log line. It never renders an error message, upstream detail or secret.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error?: Error & { digest?: string };
  reset: () => void;
}) {
  const reference =
    typeof error?.digest === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(error.digest)
      ? error.digest
      : null;
  return (
    <html lang="fa" dir="rtl">
      <body
        style={{
          fontFamily: 'system-ui, -apple-system, sans-serif',
          backgroundColor: '#0a0a0a',
          color: '#ededed',
          padding: '4rem 1.5rem',
          maxWidth: '42rem',
          margin: 'auto',
          lineHeight: 1.7,
        }}
      >
        <h1 style={{ fontSize: '1.75rem', fontWeight: 600, marginBottom: '0.75rem' }}>
          سرویس موقتاً در دسترس نیست.
        </h1>
        <p lang="en" dir="ltr" style={{ color: '#a1a1a1', marginBottom: '1.5rem' }}>
          The site is temporarily unavailable. Please try again.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            padding: '0.75rem 1.25rem',
            backgroundColor: '#ededed',
            color: '#0a0a0a',
            border: 'none',
            borderRadius: '6px',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          تلاش دوباره / Retry
        </button>
        {reference && (
          <p
            lang="en"
            dir="ltr"
            style={{ fontSize: '0.875rem', color: '#888', marginTop: '1.5rem' }}
          >
            Reference: <code>{reference}</code>
          </p>
        )}
      </body>
    </html>
  );
}
