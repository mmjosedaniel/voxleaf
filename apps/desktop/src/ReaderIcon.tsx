const marks = {
  folder: (
    <path d="M3 18V6a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1M3 18a2 2 0 0 0 2 2h13a2 2 0 0 0 2-1.5l2-7a1 1 0 0 0-1-1.5H7a2 2 0 0 0-2 1.5Z" />
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.5" />
      <path d="m9.8 3 .55-1h3.3l.55 1 .48 1.7a12 12 0 0 1 2.26 1.24l1.82-.44 1.14.03 1.64 2.85-.58 1.06-1.22 1.26c.14.96.14 1.65 0 2.6l1.22 1.26.58 1.06-1.64 2.85-1.14.03-1.82-.44c-.76.55-1.44.93-2.26 1.24L14.2 21l-.55 1h-3.3l-.55-1-.48-1.7a12 12 0 0 1-2.26-1.24l-1.82.44-1.14-.03-1.64-2.85.58-1.06 1.22-1.26a9 9 0 0 1 0-2.6L3.04 9.44l-.58-1.06L4.1 5.53l1.14-.03 1.82.44a12 12 0 0 1 2.26-1.24Z" />
    </>
  ),
  contents: (
    <path
      d="M8.7 5.2h12m-12 6.8h12m-12 6.8h12M3.3 5.2h.65m-.65 6.8h.65m-.65 6.8h.65"
      strokeWidth="1.9"
    />
  ),
  focus: <path d="M3.75 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  previous: <path d="M14.5 5.7 8 12l6.5 6.3" />,
  next: <path d="m9.5 5.7 6.5 6.3-6.5 6.3" />,
  down: <path d="m5.5 9 6.5 6 6.5-6" strokeWidth="2" />,
  skipback: (
    <g fill="currentColor" stroke="none">
      <rect x="4" y="4.5" width="2.7" height="15" rx="1.1" />
      <path d="M18.6 4.8C19.5 4.2 20.4 4.8 20.4 5.7V18.3C20.4 19.2 19.5 19.8 18.6 19.2L8.8 12.9Q7.6 12 8.8 11.1Z" />
    </g>
  ),
  skipforward: (
    <g
      transform="translate(24 0) scale(-1 1)"
      fill="currentColor"
      stroke="none"
    >
      <rect x="4" y="4.5" width="2.7" height="15" rx="1.1" />
      <path d="M18.6 4.8C19.5 4.2 20.4 4.8 20.4 5.7V18.3C20.4 19.2 19.5 19.8 18.6 19.2L8.8 12.9Q7.6 12 8.8 11.1Z" />
    </g>
  ),
  pause: (
    <g fill="currentColor" stroke="none">
      <rect x="5.2" y="4" width="4.7" height="16" rx="1.2" />
      <rect x="14.1" y="4" width="4.7" height="16" rx="1.2" />
    </g>
  ),
  stop: (
    <rect
      x="5"
      y="5"
      width="14"
      height="14"
      rx="2.2"
      fill="currentColor"
      stroke="none"
    />
  ),
  speaker: (
    <path d="M11.6 4.6 6.3 9H3.4a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.9l5.3 4.4c.4.3 1 .1 1-.5V5c0-.5-.6-.7-1-.4ZM16.4 8.5a5.2 5.2 0 0 1 0 7m2.9-9.8a9 9 0 0 1 0 12.6" />
  ),
  more: (
    <g fill="currentColor" stroke="none">
      <circle cx="4.5" cy="12" r="1.65" />
      <circle cx="12" cy="12" r="1.65" />
      <circle cx="19.5" cy="12" r="1.65" />
    </g>
  ),
  wave: (
    <path d="M3 10v4M7.5 6v12M12 2.5v19M16.5 7v10M21 9v6" strokeWidth="2.2" />
  ),
  play: (
    <path
      fill="currentColor"
      stroke="none"
      d="M6 4.5a1.3 1.3 0 0 1 2-1L20 11a1.2 1.2 0 0 1 0 2L8 20.5a1.3 1.3 0 0 1-2-1Z"
    />
  ),
  exit: <path d="M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5" />,
  close: <path d="m5 5 14 14M19 5 5 19" />,
};

export function ReaderIcon({ name }: { readonly name: keyof typeof marks }) {
  return (
    <svg
      className="reader-icon"
      aria-hidden="true"
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {marks[name]}
    </svg>
  );
}

export function BookMark() {
  return (
    <svg
      aria-hidden="true"
      width="30"
      height="30"
      viewBox="0 0 36 36"
      fill="currentColor"
    >
      <path d="M1 14.2q9.6.3 16 5.2v13q-6.3-4-16-4.4zm34 0q-9.6.3-16 5.2v13q6.3-4 16-4.4z" />
      <path
        fill="var(--brand-leaf)"
        d="M18.4 16.2Q15.5 3.8 29.9 1q.4 12.6-11.5 15.2"
      />
      <path
        d="M16.9 16.5Q7.5 15.7 7.1 6.3 16.9 7.3 16.9 16.5"
        fill="var(--brand-sun)"
      />
    </svg>
  );
}
