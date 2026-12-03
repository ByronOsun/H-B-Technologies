import type { CSSProperties, ReactNode } from "react";

/**
 * Line icons drawn inline (24×24 grid, 2px stroke, currentColor), so they
 * follow the surrounding text colour and size and need no icon library.
 */

const PATHS: Record<string, ReactNode> = {
  /* ── Content icons (selectable in the editor) ── */
  lock: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  shield: <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />,
  brain: <><path d="M12 5a3 3 0 0 0-5.6-1.5A3 3 0 0 0 3.5 7a3 3 0 0 0-.5 5.5A3 3 0 0 0 5 17.5 3 3 0 0 0 9 20a3 3 0 0 0 3-1.5V5z" /><path d="M12 5a3 3 0 0 1 5.6-1.5A3 3 0 0 1 20.5 7a3 3 0 0 1 .5 5.5 3 3 0 0 1-2 5 3 3 0 0 1-4 2.5 3 3 0 0 1-3-1.5" /><path d="M8 9.5c1 .3 2 1 2.5 2M16 9.5c-1 .3-2 1-2.5 2" /></>,
  globe: <><circle cx="12" cy="12" r="10" /><path d="M2 12h20" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></>,
  bot: <><rect x="3" y="8" width="18" height="12" rx="2" /><path d="M12 8V4H8" /><path d="M2 14h2M20 14h2M9 13v2M15 13v2" /></>,
  zap: <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />,
  award: <><circle cx="12" cy="8" r="6" /><path d="M15.5 12.9 17 22l-5-3-5 3 1.5-9.1" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  card: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></>,
  health: <><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" /></>,
  landmark: <><path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7" /><path d="M12 2 20 7H4z" /></>,
  cart: <><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></>,
  signal: <><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5M19.1 4.9C23 8.8 23 15.1 19.1 19" /><circle cx="12" cy="12" r="2" /></>,
  graduation: <><path d="M22 10 12 5 2 10l10 5 10-5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></>,
  building: <><rect x="4" y="2" width="16" height="20" rx="2" /><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01" /></>,
  code: <path d="m16 18 6-6-6-6M8 6l-6 6 6 6" />,
  cloud: <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />,
  smartphone: <><rect x="5" y="2" width="14" height="20" rx="2" /><path d="M12 18h.01" /></>,
  database: <><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M3 5v14a9 3 0 0 0 18 0V5" /><path d="M3 12a9 3 0 0 0 18 0" /></>,
  cpu: <><rect x="4" y="4" width="16" height="16" rx="2" /><rect x="9" y="9" width="6" height="6" /><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2" /></>,
  camera: <><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" /></>,
  network: <><rect x="16" y="16" width="6" height="6" rx="1" /><rect x="2" y="16" width="6" height="6" rx="1" /><rect x="9" y="2" width="6" height="6" rx="1" /><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  chart: <path d="M3 3v18h18M18 17V9M13 17V5M8 17v-3" />,
  rocket: <><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" /><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" /><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" /></>,
  sparkles: <path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />,

  /* ── Interface icons ── */
  upload: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />,
  folder: <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />,
  link: <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />,
  loader: <path d="M21 12a9 9 0 1 1-6.22-8.56" />,
  check: <path d="M20 6 9 17l-5-5" />,
  "arrow-right": <path d="M5 12h14M12 5l7 7-7 7" />,
  "arrow-left": <path d="M19 12H5M12 19l-7-7 7-7" />,
  "arrow-up": <path d="m5 12 7-7 7 7M12 19V5" />,
  "arrow-down": <path d="M12 5v14M19 12l-7 7-7-7" />,
  "chevron-right": <path d="m9 18 6-6-6-6" />,
  external: <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  dot: <circle cx="12" cy="12" r="5" fill="currentColor" stroke="none" />,
  circle: <circle cx="12" cy="12" r="8" />,
};

export type IconName = keyof typeof PATHS;

/** Icons offered for content cards in the editor, with readable labels. */
export const CONTENT_ICONS: { name: string; label: string }[] = [
  { name: "lock", label: "Lock" },
  { name: "shield", label: "Shield" },
  { name: "brain", label: "Brain / AI" },
  { name: "bot", label: "Robot / automation" },
  { name: "cpu", label: "Chip" },
  { name: "code", label: "Code" },
  { name: "globe", label: "Globe / web" },
  { name: "cloud", label: "Cloud" },
  { name: "database", label: "Database" },
  { name: "network", label: "Network" },
  { name: "signal", label: "Signal / IoT" },
  { name: "smartphone", label: "Mobile" },
  { name: "camera", label: "Camera / CCTV" },
  { name: "zap", label: "Lightning / speed" },
  { name: "rocket", label: "Rocket / launch" },
  { name: "award", label: "Award / quality" },
  { name: "clock", label: "Clock / support" },
  { name: "chart", label: "Chart / data" },
  { name: "users", label: "People" },
  { name: "card", label: "Payment card / finance" },
  { name: "health", label: "Health" },
  { name: "landmark", label: "Government" },
  { name: "cart", label: "Retail" },
  { name: "graduation", label: "Education" },
  { name: "building", label: "Building / enterprise" },
  { name: "sparkles", label: "Sparkle" },
];

/** Emojis stored by earlier versions of the editor, mapped to icons. */
const LEGACY_EMOJI: Record<string, string> = {
  "🔐": "lock", "🔒": "shield", "🛡": "shield", "🧠": "brain", "🌐": "globe", "🤖": "bot",
  "⚡": "zap", "🏆": "award", "🕐": "clock", "⏱": "clock", "💳": "card", "🏥": "health",
  "🏛": "landmark", "🛒": "cart", "📡": "signal", "🎓": "graduation", "🏢": "building",
  "✦": "sparkles", "✨": "sparkles", "📱": "smartphone", "☁": "cloud", "💻": "code",
  "📊": "chart", "🚀": "rocket", "👥": "users", "📷": "camera", "🎥": "camera",
};

/** Resolves a stored icon value (an icon name or a legacy emoji) to an icon name. */
export function toIconName(value: string | undefined | null): IconName {
  const v = (value ?? "").trim();
  if (v in PATHS) return v as IconName;
  const bare = v.replace(/️/g, "");
  return (LEGACY_EMOJI[bare] ?? "sparkles") as IconName;
}

interface IconProps {
  name: IconName | string;
  /** Any CSS length; defaults to 1em so the icon scales with the text. */
  size?: number | string;
  className?: string;
  style?: CSSProperties;
  /** Accessible label; without one the icon is decorative. */
  title?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = "1em", className, style, title, strokeWidth = 2 }: IconProps) {
  const key = toIconName(name);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ flexShrink: 0, verticalAlign: "-0.125em", ...style }}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title && <title>{title}</title>}
      {PATHS[key]}
    </svg>
  );
}
