import { useEffect, useMemo, useRef, useState } from "react";

import { getProjectCover } from "../../services/project-service";

const coverCache = new Map<number, { path: string; dataUrl: string }>();
const MAX_CACHED_COVERS = 128;

type GeneratedArtworkData = {
  anchorX: number;
  anchorY: number;
  palette: ArtworkPalette;
  rotation: number;
  variant: number;
  values: number[];
};

export type ArtworkPalette = {
  accent: string;
  background: string;
  foreground: string;
  highlight: string;
  ink: string;
  mid: string;
};

const artworkPalettes: ArtworkPalette[] = [
  { background: "#0d1b2a", ink: "#071018", mid: "#087e8b", accent: "#ff5a36", highlight: "#ffc857", foreground: "#f4f1de" },
  { background: "#f1eadf", ink: "#171717", mid: "#2457c5", accent: "#ef3340", highlight: "#ffd400", foreground: "#f7f4ed" },
  { background: "#132a13", ink: "#081c15", mid: "#36b37e", accent: "#9ee44d", highlight: "#65d6ce", foreground: "#edf6d6" },
  { background: "#1a1033", ink: "#110923", mid: "#6f3cc3", accent: "#f72585", highlight: "#4cc9f0", foreground: "#fff1df" },
  { background: "#f6efe4", ink: "#18202a", mid: "#ef7d50", accent: "#e52f5f", highlight: "#55c7c1", foreground: "#f9c74f" },
  { background: "#071952", ink: "#030b2e", mid: "#0b8fba", accent: "#f2a900", highlight: "#f4ede0", foreground: "#d9482b" },
  { background: "#191919", ink: "#080808", mid: "#ff6b00", accent: "#ffca0a", highlight: "#3d69db", foreground: "#f3eee3" },
  { background: "#e8f0ef", ink: "#102a2e", mid: "#2a9d8f", accent: "#f05d5e", highlight: "#f2cb67", foreground: "#ffffff" },
  { background: "#2b193d", ink: "#160d21", mid: "#7b2cbf", accent: "#ff8fab", highlight: "#b8f2e6", foreground: "#f8f0fb" },
  { background: "#fff4d6", ink: "#1f2933", mid: "#7f5af0", accent: "#ff3d8d", highlight: "#00b8d9", foreground: "#ffcf33" },
];

function hashSeed(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateArtworkPalette(seed: string): ArtworkPalette {
  return artworkPalettes[hashSeed(`${seed}:color`) % artworkPalettes.length];
}

function generateArtworkData(seed: string): GeneratedArtworkData {
  const random = seededRandom(hashSeed(seed));
  return {
    anchorX: 42 + random() * 76,
    anchorY: 28 + random() * 44,
    palette: generateArtworkPalette(seed),
    rotation: -18 + random() * 36,
    variant: Math.floor(random() * 6),
    values: Array.from({ length: 48 }, () => random()),
  };
}

type ArtworkLayerProps = GeneratedArtworkData & { artworkId: number };

function OrganicRibbons({ anchorX, anchorY, palette, rotation }: ArtworkLayerProps) {
  const paths = [
    "M-18 14 C20 -8 38 2 50 28 S88 64 178 16",
    "M-12 45 C22 17 43 18 63 43 S110 80 174 42",
    "M-16 78 C22 52 50 54 74 74 S122 101 176 73",
    "M26 -18 C13 20 24 39 52 48 S87 75 62 118",
    "M111 -15 C90 18 97 39 122 49 S151 79 133 116",
  ];
  const colors = [palette.accent, palette.highlight, palette.mid, palette.foreground, palette.ink];
  return (
    <g transform={`rotate(${rotation * 0.35} 80 50)`}>
      {paths.map((path, index) => (
        <path
          key={path}
          d={path}
          fill="none"
          stroke={colors[index]}
          strokeLinecap="round"
          strokeWidth={index === 4 ? 10 : 15}
          transform={`translate(${(anchorX - 50) * (index % 2 ? 0.22 : -0.15)} ${(anchorY - 28) * 0.18})`}
        />
      ))}
      <circle cx="118" cy="23" r="8" fill={palette.ink} />
      <circle cx="118" cy="23" r="3" fill={palette.foreground} />
    </g>
  );
}

function ModularMosaic({ palette, values }: ArtworkLayerProps) {
  const colors = [palette.background, palette.ink, palette.mid, palette.accent, palette.highlight, palette.foreground];
  return (
    <g>
      {Array.from({ length: 24 }, (_, index) => {
        const column = index % 6;
        const row = Math.floor(index / 6);
        const x = column * 27 - 1;
        const y = row * 26 - 2;
        const shape = Math.floor(values[index] * 5);
        const color = colors[(index + Math.floor(values[index + 16] * colors.length)) % colors.length];
        const contrast = colors[(index + 3) % colors.length];
        return (
          <g key={index} transform={`translate(${x} ${y})`}>
            <rect width="28" height="27" fill={color} />
            {shape === 0 ? <circle cx="14" cy="13.5" r="9" fill={contrast} /> : null}
            {shape === 1 ? <path d="M0 27 Q14 0 28 27Z" fill={contrast} /> : null}
            {shape === 2 ? <path d="M0 0 H28 L0 27Z" fill={contrast} /> : null}
            {shape === 3 ? <rect x="9" width="10" height="27" rx="5" fill={contrast} /> : null}
            {shape === 4 ? <path d="M0 13.5 H28 M14 0 V27" stroke={contrast} strokeWidth="5" /> : null}
          </g>
        );
      })}
    </g>
  );
}

const contourPaths = [
  "M-8 17 C18 -4 43 5 51 24 C59 43 76 48 97 33 C119 17 143 18 170 37",
  "M-9 29 C17 8 38 14 46 32 C55 52 76 61 102 43 C124 28 148 31 169 49",
  "M-8 42 C15 24 33 26 42 43 C54 65 76 74 105 56 C129 41 149 46 169 61",
  "M-7 56 C13 40 29 40 39 55 C53 77 77 88 109 68 C134 52 152 61 169 73",
  "M-6 71 C10 58 25 56 37 69 C54 88 79 102 113 81 C138 65 154 73 168 85",
  "M17 -8 C5 15 12 34 31 41 C51 48 58 62 51 82 C47 94 51 103 62 111",
  "M103 -9 C88 13 94 30 113 37 C135 45 142 61 133 81 C128 93 134 103 145 111",
];

function ContourField({ palette, rotation }: ArtworkLayerProps) {
  const colors = [palette.highlight, palette.accent, palette.mid, palette.foreground];
  return (
    <g transform={`rotate(${rotation * 0.25} 80 50)`}>
      {contourPaths.map((path, index) => (
        <path
          key={path}
          d={path}
          fill="none"
          stroke={colors[index % colors.length]}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={index < 5 ? 4.5 : 3.5}
        />
      ))}
      <circle cx="46" cy="32" r="4.5" fill={palette.ink} stroke={palette.foreground} strokeWidth="2" />
      <circle cx="133" cy="81" r="4.5" fill={palette.accent} />
    </g>
  );
}

function AngularCollage({ anchorX, anchorY, palette, rotation, values }: ArtworkLayerProps) {
  const colors = [palette.mid, palette.accent, palette.highlight, palette.foreground, palette.ink];
  return (
    <g transform={`rotate(${rotation * 0.45} 80 50)`}>
      {Array.from({ length: 14 }, (_, index) => {
        const angle = (Math.PI * 2 * index) / 14 + values[index] * 0.35;
        const inner = 8 + values[index + 14] * 22;
        const outer = 48 + values[index + 28] * 44;
        const nextAngle = angle + 0.25 + values[index + 7] * 0.45;
        const x1 = anchorX + Math.cos(angle) * inner;
        const y1 = anchorY + Math.sin(angle) * inner;
        const x2 = anchorX + Math.cos(angle) * outer;
        const y2 = anchorY + Math.sin(angle) * outer;
        const x3 = anchorX + Math.cos(nextAngle) * outer;
        const y3 = anchorY + Math.sin(nextAngle) * outer;
        return (
          <polygon
            key={index}
            points={`${anchorX},${anchorY} ${x1},${y1} ${x2},${y2} ${x3},${y3}`}
            fill={colors[index % colors.length]}
            stroke={palette.background}
            strokeOpacity="0.55"
            strokeWidth="0.8"
          />
        );
      })}
      <circle cx={anchorX} cy={anchorY} r="7" fill={palette.ink} />
      <circle cx={anchorX} cy={anchorY} r="2.5" fill={palette.highlight} />
    </g>
  );
}

function SoftPrisms({ artworkId, palette, rotation }: ArtworkLayerProps) {
  const prismA = `artwork-prism-a-${artworkId}`;
  const prismB = `artwork-prism-b-${artworkId}`;
  return (
    <>
      <defs>
        <linearGradient id={prismA} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={palette.highlight} />
          <stop offset="0.48" stopColor={palette.foreground} />
          <stop offset="1" stopColor={palette.mid} />
        </linearGradient>
        <linearGradient id={prismB} x1="1" y1="0" x2="0" y2="1">
          <stop stopColor={palette.accent} />
          <stop offset="0.55" stopColor={palette.foreground} />
          <stop offset="1" stopColor={palette.background} />
        </linearGradient>
      </defs>
      <g transform={`rotate(${rotation * 0.3} 80 50)`}>
        <path d="M-26 75 L39 -18 L83 22 L25 118Z" fill={`url(#${prismA})`} />
        <path d="M48 118 L102 -21 L151 20 L98 116Z" fill={`url(#${prismB})`} opacity="0.94" />
        <path d="M104 112 L151 -13 L187 15 L148 117Z" fill={`url(#${prismA})`} opacity="0.78" />
        <path d="M-12 40 L174 68" stroke={palette.foreground} strokeOpacity="0.48" strokeWidth="2" />
      </g>
    </>
  );
}

function GeometricArches({ palette, rotation, values }: ArtworkLayerProps) {
  const colors = [palette.ink, palette.mid, palette.accent, palette.highlight, palette.foreground];
  return (
    <g transform={`rotate(${rotation * 0.16} 80 50)`}>
      {Array.from({ length: 15 }, (_, index) => {
        const column = index % 5;
        const row = Math.floor(index / 5);
        const x = column * 34 - 5;
        const y = row * 35 - 3;
        const color = colors[(index + Math.floor(values[index] * 4)) % colors.length];
        const alternate = colors[(index + 2) % colors.length];
        const flip = values[index + 15] > 0.5;
        return (
          <g key={index} transform={`translate(${x} ${y}) ${flip ? "rotate(180 17 17)" : ""}`}>
            <rect width="35" height="36" fill={color} />
            <path d="M0 36 A17.5 17.5 0 0 1 35 36Z" fill={alternate} />
            {index % 3 === 0 ? <circle cx="17.5" cy="18" r="5" fill={palette.background} /> : null}
          </g>
        );
      })}
    </g>
  );
}

function GeneratedArtwork({ seed }: { seed: string }) {
  const artwork = useMemo(() => generateArtworkData(seed), [seed]);
  const artworkId = hashSeed(seed);
  const { background, ink } = artwork.palette;
  const layerProps = { ...artwork, artworkId };

  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="geometricPrecision"
      viewBox="0 0 160 100"
    >
      <rect width="160" height="100" fill={artwork.variant === 2 ? ink : background} />
      {artwork.variant === 0 ? <OrganicRibbons {...layerProps} /> : null}
      {artwork.variant === 1 ? <ModularMosaic {...layerProps} /> : null}
      {artwork.variant === 2 ? <ContourField {...layerProps} /> : null}
      {artwork.variant === 3 ? <AngularCollage {...layerProps} /> : null}
      {artwork.variant === 4 ? <SoftPrisms {...layerProps} /> : null}
      {artwork.variant === 5 ? <GeometricArches {...layerProps} /> : null}
    </svg>
  );
}

function cacheCover(projectId: number, path: string, dataUrl: string) {
  coverCache.delete(projectId);
  coverCache.set(projectId, { path, dataUrl });
  if (coverCache.size > MAX_CACHED_COVERS) {
    const oldest = coverCache.keys().next().value;
    if (oldest !== undefined) coverCache.delete(oldest);
  }
}

const dawGradients: Record<string, string> = {
  "FL Studio": "from-orange-500/35 via-red-500/20 to-stone-950",
  "Ableton Live": "from-sky-400/30 via-cyan-500/15 to-stone-950",
  REAPER: "from-indigo-400/30 via-violet-500/15 to-stone-950",
  Cubase: "from-red-400/30 via-fuchsia-500/15 to-stone-950",
  "Studio One": "from-blue-400/30 via-indigo-500/15 to-stone-950",
  "Pro Tools": "from-purple-400/30 via-blue-500/15 to-stone-950",
  "Logic Pro": "from-pink-400/30 via-orange-500/15 to-stone-950",
  GarageBand: "from-red-500/30 via-orange-500/15 to-stone-950",
  Reason: "from-yellow-400/30 via-orange-500/15 to-stone-950",
};

export function ProjectArtwork({
  daw,
  name,
  compact = false,
  projectId,
  coverPath,
  onCoverResolved,
}: {
  daw: string;
  name: string;
  compact?: boolean;
  projectId?: number;
  coverPath?: string | null;
  onCoverResolved?: (dataUrl: string | null) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [cover, setCover] = useState(() => {
    const cached = projectId ? coverCache.get(projectId) : undefined;
    return cached && cached.path === coverPath ? cached.dataUrl : null;
  });

  useEffect(() => {
    if (!projectId || !coverPath) {
      setCover(null);
      return;
    }
    const cached = coverCache.get(projectId);
    if (cached?.path === coverPath) {
      setCover(cached.dataUrl);
      return;
    }
    setCover(null);
    const element = rootRef.current;
    if (!element) return;
    let active = true;
    const load = () => {
      void getProjectCover(projectId).then((asset) => {
        if (active && asset) {
          cacheCover(projectId, coverPath, asset.dataUrl);
          setCover(asset.dataUrl);
        }
      }).catch(() => undefined);
    };
    if (!("IntersectionObserver" in window)) {
      load();
      return () => { active = false; };
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        load();
      }
    }, { rootMargin: "160px" });
    observer.observe(element);
    return () => { active = false; observer.disconnect(); };
  }, [coverPath, projectId]);

  useEffect(() => {
    onCoverResolved?.(cover);
  }, [cover, onCoverResolved]);

  return (
    <div
      ref={rootRef}
      className={[
        "relative overflow-hidden bg-gradient-to-br",
        dawGradients[daw] ?? "from-stone-500/25 via-orange-500/10 to-stone-950",
        compact ? "size-10 rounded-lg" : "aspect-[16/10] w-full",
      ].join(" ")}
      role="img"
      aria-label={(cover ? "Portada de " : "Portada generada de ") + name}
    >
      {cover ? (
        <img src={cover} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : (
        <GeneratedArtwork seed={`${projectId ?? "project"}:${name}:${daw}`} />
      )}
    </div>
  );
}
