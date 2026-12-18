export type ColorThemeId =
  | "chilli"
  | "crimson"
  | "amber"
  | "lime"
  | "emerald"
  | "ocean"
  | "cobalt"
  | "violet"
  | "magenta"
  | "mono";

export type ColorTheme = {
  id: ColorThemeId;
  label: string;
  description: string;
  swatches: [string, string, string];
};

export const colorThemes: ColorTheme[] = [
  {
    id: "chilli",
    label: "Chilli",
    description: "Naranja cálido original",
    swatches: ["#ffb86a", "#fe6e00", "#7c2d12"],
  },
  {
    id: "crimson",
    label: "Crimson",
    description: "Rojo intenso y directo",
    swatches: ["#fca5a5", "#ef4444", "#7f1d1d"],
  },
  {
    id: "amber",
    label: "Amber",
    description: "Dorado cálido y rítmico",
    swatches: ["#fde68a", "#f59e0b", "#78350f"],
  },
  {
    id: "lime",
    label: "Lime",
    description: "Verde eléctrico de estudio",
    swatches: ["#d9f99d", "#84cc16", "#365314"],
  },
  {
    id: "emerald",
    label: "Emerald",
    description: "Verde limpio y profundo",
    swatches: ["#a7f3d0", "#10b981", "#064e3b"],
  },
  {
    id: "ocean",
    label: "Ocean",
    description: "Azul cian concentrado",
    swatches: ["#bae6fd", "#0ea5e9", "#0c4a6e"],
  },
  {
    id: "cobalt",
    label: "Cobalt",
    description: "Azul eléctrico de escenario",
    swatches: ["#bfdbfe", "#3b82f6", "#1e3a8a"],
  },
  {
    id: "violet",
    label: "Violet",
    description: "Violeta creativo y sobrio",
    swatches: ["#ddd6fe", "#8b5cf6", "#4c1d95"],
  },
  {
    id: "magenta",
    label: "Magenta",
    description: "Rosa intenso y expresivo",
    swatches: ["#fbcfe8", "#ec4899", "#831843"],
  },
  {
    id: "mono",
    label: "Mono",
    description: "Blanco gráfico y sobrio",
    swatches: ["#fafafa", "#d4d4d8", "#52525b"],
  },
];

const storageKey = "chilli-beat:color-theme";
const validIds = new Set<ColorThemeId>(colorThemes.map((theme) => theme.id));

export function storedColorTheme(): ColorThemeId {
  if (typeof window === "undefined") return "chilli";
  const stored = window.localStorage.getItem(storageKey) as ColorThemeId | null;
  return stored && validIds.has(stored) ? stored : "chilli";
}

export function applyColorTheme(theme: ColorThemeId, persist = true) {
  document.documentElement.dataset.colorTheme = theme;
  if (persist) window.localStorage.setItem(storageKey, theme);
}

