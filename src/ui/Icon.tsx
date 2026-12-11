import type { JSX } from "preact";
export type IconName =
  | "gallery"
  | "undo"
  | "redo"
  | "check"
  | "focus"
  | "exitFocus"
  | "brush"
  | "erase"
  | "line"
  | "rectangle"
  | "ellipse"
  | "sketch"
  | "paint"
  | "orbit"
  | "box"
  | "inside"
  | "layers"
  | "objects"
  | "settings"
  | "plus"
  | "minus"
  | "close"
  | "home"
  | "pan"
  | "target"
  | "eye"
  | "eyeOff"
  | "lock"
  | "unlock"
  | "up"
  | "down"
  | "trash"
  | "copy"
  | "import"
  | "export"
  | "image"
  | "file"
  | "folder"
  | "chevron"
  | "grid"
  | "sun"
  | "moon"
  | "move"
  | "rotate"
  | "scale"
  | "sphere"
  | "cylinder"
  | "cone"
  | "torus"
  | "bowl"
  | "plane"
  | "back"
  | "help"
  | "arrowLeft"
  | "arrowRight"
  | "warning"
  | "heart"
  | "info"
  | "external";
const paths: Record<IconName, JSX.Element> = {
  gallery: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  undo: (
    <>
      <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12" />
    </>
  ),
  redo: (
    <>
      <path d="m15 4 5 5-5 5m5-5H10a6 6 0 0 0 0 12" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  focus: <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />,
  exitFocus: <path d="M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5" />,
  brush: (
    <>
      <path d="m13 14 8-8a2.1 2.1 0 0 0-3-3l-8 8m0 0 3 3" />
      <path d="M10 11c-2-1-5 1-5 4 0 2-1 4-2 5 4 0 8-1 9-4 0-1 0-2-2-3" />
    </>
  ),
  erase: (
    <>
      <path d="m3 14 10-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 8H8l-5-3a2 2 0 0 1 0-3Z" />
      <path d="m8 9 10 10M13 20h8" />
    </>
  ),
  line: (
    <>
      <path d="M5 19 19 5" />
      <circle cx="5" cy="19" r="2" />
      <circle cx="19" cy="5" r="2" />
    </>
  ),
  rectangle: <rect x="4" y="5" width="16" height="14" rx="1" />,
  ellipse: <ellipse cx="12" cy="12" rx="9" ry="7" />,
  sketch: (
    <>
      <path d="M3 5h18v14H3z" strokeDasharray="3 3" />
      <path d="M6 15c2-7 4 3 7-5s4 4 5-2" />
    </>
  ),
  paint: (
    <>
      <path d="M12 3a9 9 0 1 0 9 9c0-2-1-3-3-3h-2c-2 0-3-2-2-3l1-2" />
      <circle cx="7" cy="10" r=".7" />
      <circle cx="10" cy="6" r=".7" />
      <circle cx="7" cy="15" r=".7" />
      <circle cx="12" cy="17" r=".7" />
    </>
  ),
  orbit: (
    <>
      <circle cx="12" cy="12" r="4" />
      <ellipse cx="12" cy="12" rx="11" ry="6" transform="rotate(-35 12 12)" />
    </>
  ),
  box: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Zm-9 5v9l9 5 9-5V8M12 13v9" />
    </>
  ),
  inside: (
    <>
      <path d="m12 3 9 5v9l-9 5-9-5V8l9-5Zm0 10 9-5M3 8l9 5v9" />
      <path d="m3 17 9-5V3" strokeDasharray="2 3" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5" />
    </>
  ),
  objects: (
    <>
      <rect x="3" y="4" width="7" height="7" rx="1" />
      <circle cx="17.5" cy="7.5" r="3.5" />
      <path d="m6.5 14 4 7h-8l4-7Z" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M10 3h4l.6 3 2 .9 2.6-1.6 2 3.5-2.2 2v2.4l2.2 2-2 3.5-2.6-1.6-2 .9-.6 3h-4l-.6-3-2-.9-2.6 1.6-2-3.5 2.2-2v-2.4l-2.2-2 2-3.5 2.6 1.6 2-.9L10 3Z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  home: (
    <>
      <path d="m3 10 9-7 9 7v11H3V10Z" />
      <path d="M9 21v-7h6v7" />
    </>
  ),
  pan: (
    <>
      <path d="M12 2v20M2 12h20m-10-10-3 3m3-3 3 3M2 12l3-3m-3 3 3 3m17-3-3-3m3 3-3 3M12 22l-3-3m3 3 3-3" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="m3 3 18 18M6 6C3 8 2 12 2 12s4 7 10 7c2 0 4-1 6-2M10 5h2c6 0 10 7 10 7s-1 2-3 4" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 7-2" />
    </>
  ),
  up: <path d="m6 14 6-6 6 6" />,
  down: <path d="m6 10 6 6 6-6" />,
  trash: (
    <>
      <path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </>
  ),
  import: (
    <>
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
    </>
  ),
  export: (
    <>
      <path d="M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8" cy="8" r="2" />
      <path d="m3 17 5-5 4 4 5-6 4 5" />
    </>
  ),
  file: (
    <>
      <path d="M6 3h8l5 5v13H6V3Zm8 0v5h5M9 13h7m-7 4h7" />
    </>
  ),
  folder: <path d="M3 6h7l2 3h9v12H3V6Z" />,
  chevron: <path d="m9 6 6 6-6 6" />,
  grid: (
    <>
      <rect x="3" y="3" width="18" height="18" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1" />
    </>
  ),
  moon: <path d="M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z" />,
  move: (
    <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3" />
  ),
  rotate: (
    <>
      <path d="M21 12a9 9 0 1 1-4-7M21 3v7h-7" />
    </>
  ),
  scale: (
    <>
      <rect x="3" y="10" width="11" height="11" rx="1" />
      <path d="M14 3h7v7M21 3l-8 8" />
    </>
  ),
  sphere: (
    <>
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="9" ry="3" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
    </>
  ),
  cylinder: (
    <>
      <ellipse cx="12" cy="5" rx="7" ry="3" />
      <path d="M5 5v14a7 3 0 0 0 14 0V5" />
    </>
  ),
  cone: (
    <>
      <path d="m12 3-8 16a8 3 0 0 0 16 0L12 3Z" />
      <ellipse cx="12" cy="19" rx="8" ry="3" />
    </>
  ),
  torus: (
    <>
      <ellipse cx="12" cy="12" rx="10" ry="8" />
      <ellipse cx="12" cy="12" rx="4" ry="3" />
    </>
  ),
  bowl: (
    <>
      <ellipse cx="12" cy="6" rx="10" ry="4" />
      <ellipse cx="12" cy="6" rx="7" ry="2" />
      <path d="M2 6c1 10 4 15 10 15s9-5 10-15" />
    </>
  ),
  plane: <path d="m3 16 5-9h13l-5 9H3Z" />,
  back: <path d="m11 5-7 7 7 7M4 12h16" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3h.01" />
    </>
  ),
  arrowLeft: <path d="m10 5-7 7 7 7M3 12h18" />,
  arrowRight: <path d="m14 5 7 7-7 7M3 12h18" />,
  heart: (
    <path d="M20.8 5.7a5.2 5.2 0 0 0-7.4 0L12 7l-1.4-1.3a5.2 5.2 0 0 0-7.4 7.4L12 21l8.8-7.9a5.2 5.2 0 0 0 0-7.4Z" />
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6m0-10h.01" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6m0-6-9 9" />
      <path d="M10 4H4v16h16v-6" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3 2 21h20L12 3Z" />
      <path d="M12 9v5m0 3h.01" />
    </>
  ),
};
export function Icon({ name, size = 21 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
