/** Logos de las redes sociales, en `currentColor` y decorativos (el texto va en el enlace). */

export function WhatsAppLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <path
        fill="currentColor"
        d="M16.04 3C9.06 3 3.4 8.64 3.4 15.6c0 2.23.59 4.4 1.7 6.32L3.3 28.5l6.75-1.77a12.6 12.6 0 0 0 6 1.52h.01c6.97 0 12.64-5.65 12.64-12.6S23.02 3 16.04 3Zm0 23.12h-.01a10.5 10.5 0 0 1-5.35-1.46l-.38-.23-4 1.05 1.07-3.9-.25-.4a10.43 10.43 0 0 1-1.6-5.58C5.52 9.8 10.24 5.1 16.05 5.1c2.81 0 5.45 1.1 7.44 3.08a10.43 10.43 0 0 1 3.08 7.43c0 5.8-4.72 10.5-10.53 10.5Zm5.77-7.87c-.32-.16-1.87-.92-2.16-1.02-.29-.11-.5-.16-.71.16-.21.31-.82 1.02-1 1.23-.18.21-.37.24-.68.08-.32-.16-1.34-.49-2.54-1.57-.94-.84-1.58-1.87-1.76-2.19-.18-.31-.02-.48.14-.64.14-.14.32-.37.47-.55.16-.18.21-.31.32-.52.1-.21.05-.4-.03-.55-.08-.16-.71-1.71-.97-2.34-.26-.62-.52-.53-.71-.54h-.61c-.21 0-.55.08-.84.4-.29.31-1.1 1.07-1.1 2.62 0 1.54 1.13 3.04 1.29 3.25.16.21 2.22 3.39 5.38 4.75.75.32 1.34.52 1.8.66.75.24 1.44.2 1.98.12.6-.09 1.87-.76 2.13-1.5.26-.74.26-1.37.18-1.5-.08-.13-.29-.21-.6-.37Z"
      />
    </svg>
  );
}

export function InstagramLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function FacebookLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        fill="currentColor"
        d="M13.6 21.5v-7.9h2.7l.4-3.1h-3.1V8.5c0-.9.3-1.5 1.6-1.5h1.6V4.2c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.3H7.7v3.1h2.7v7.9h3.2Z"
      />
    </svg>
  );
}
