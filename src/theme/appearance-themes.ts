export type BackgroundThemeId =
  | "graphite"
  | "midnight"
  | "aubergine"
  | "moss"
  | "ember"
  | "cobalt"
  | "merlot"
  | "petrol"
  | "daylight"
  | "mist";

export type PlayerMaterialId = "frosted" | "soft" | "solid";

export type BackgroundTheme = {
  id: BackgroundThemeId;
  label: string;
  description: string;
  mode: "dark" | "light";
  swatches: [string, string, string];
};

export type PlayerMaterial = {
  id: PlayerMaterialId;
  label: string;
  description: string;
};

export const backgroundThemes: BackgroundTheme[] = [
  {
    id: "graphite",
    label: "Grafito",
    description: "Neutral y preciso",
    mode: "dark",
    swatches: ["#0b0b0d", "#18181b", "#2a2a2e"],
  },
  {
    id: "midnight",
    label: "Medianoche",
    description: "Azul profundo",
    mode: "dark",
    swatches: ["#080d18", "#111a2c", "#23304a"],
  },
  {
    id: "aubergine",
    label: "Berenjena",
    description: "Violeta de estudio",
    mode: "dark",
    swatches: ["#120d16", "#211425", "#38213c"],
  },
  {
    id: "moss",
    label: "Musgo",
    description: "Verde orgánico",
    mode: "dark",
    swatches: ["#0b1210", "#14221b", "#294036"],
  },
  {
    id: "ember",
    label: "Brasa",
    description: "Tierra cálida",
    mode: "dark",
    swatches: ["#150e0b", "#281812", "#44281d"],
  },
  {
    id: "cobalt",
    label: "Cobalto",
    description: "Azul eléctrico",
    mode: "dark",
    swatches: ["#090d21", "#131f45", "#243d79"],
  },
  {
    id: "merlot",
    label: "Merlot",
    description: "Rojo nocturno",
    mode: "dark",
    swatches: ["#17090d", "#2c111a", "#512334"],
  },
  {
    id: "petrol",
    label: "Petróleo",
    description: "Cian profundo",
    mode: "dark",
    swatches: ["#071315", "#10272b", "#20505a"],
  },
  {
    id: "daylight",
    label: "Luz",
    description: "Claro y neutral",
    mode: "light",
    swatches: ["#f4f4f5", "#ffffff", "#d9d9dc"],
  },
  {
    id: "mist",
    label: "Niebla",
    description: "Claro con matiz azul",
    mode: "light",
    swatches: ["#e9edf3", "#f7f9fc", "#cbd4e1"],
  },
];

export const playerMaterials: PlayerMaterial[] = [
  {
    id: "frosted",
    label: "Cristal",
    description: "Transparencia y blur pronunciado",
  },
  {
    id: "soft",
    label: "Suave",
    description: "Blur discreto y mayor contraste",
  },
  {
    id: "solid",
    label: "Sólido",
    description: "Máxima legibilidad y sin transparencia",
  },
];

const backgroundStorageKey = "chilli-flow:background-theme";
const playerStorageKey = "chilli-flow:player-material";
const backgroundIds = new Set<BackgroundThemeId>(backgroundThemes.map((theme) => theme.id));
const playerMaterialIds = new Set<PlayerMaterialId>(playerMaterials.map((material) => material.id));

export function storedBackgroundTheme(): BackgroundThemeId {
  if (typeof window === "undefined") return "graphite";
  const stored = window.localStorage.getItem(backgroundStorageKey) as BackgroundThemeId | null;
  return stored && backgroundIds.has(stored) ? stored : "graphite";
}

export function applyBackgroundTheme(theme: BackgroundThemeId, persist = true) {
  document.documentElement.dataset.backgroundTheme = theme;
  const selected = backgroundThemes.find((item) => item.id === theme);
  document.documentElement.dataset.uiMode = selected?.mode ?? "dark";
  if (persist) window.localStorage.setItem(backgroundStorageKey, theme);
}

export function storedPlayerMaterial(): PlayerMaterialId {
  if (typeof window === "undefined") return "frosted";
  const stored = window.localStorage.getItem(playerStorageKey) as PlayerMaterialId | null;
  return stored && playerMaterialIds.has(stored) ? stored : "frosted";
}

export function applyPlayerMaterial(material: PlayerMaterialId, persist = true) {
  document.documentElement.dataset.playerMaterial = material;
  if (persist) window.localStorage.setItem(playerStorageKey, material);
}
