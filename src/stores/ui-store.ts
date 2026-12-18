import { create } from "zustand";

import {
  applyColorTheme,
  storedColorTheme,
  type ColorThemeId,
} from "../theme/color-themes";
import {
  applyBackgroundTheme,
  applyPlayerMaterial,
  storedBackgroundTheme,
  storedPlayerMaterial,
  type BackgroundThemeId,
  type PlayerMaterialId,
} from "../theme/appearance-themes";

export type LibraryView = "grid" | "table";

interface UiState {
  isSidebarCollapsed: boolean;
  isFiltersOpen: boolean;
  libraryView: LibraryView;
  searchQuery: string;
  colorTheme: ColorThemeId;
  backgroundTheme: BackgroundThemeId;
  playerMaterial: PlayerMaterialId;
  toggleSidebar: () => void;
  toggleFilters: () => void;
  setFiltersOpen: (open: boolean) => void;
  setLibraryView: (view: LibraryView) => void;
  setSearchQuery: (query: string) => void;
  setColorTheme: (theme: ColorThemeId) => void;
  setBackgroundTheme: (theme: BackgroundThemeId) => void;
  setPlayerMaterial: (material: PlayerMaterialId) => void;
}

const initialColorTheme = storedColorTheme();
const initialBackgroundTheme = storedBackgroundTheme();
const initialPlayerMaterial = storedPlayerMaterial();
applyColorTheme(initialColorTheme, false);
applyBackgroundTheme(initialBackgroundTheme, false);
applyPlayerMaterial(initialPlayerMaterial, false);

export const useUiStore = create<UiState>((set) => ({
  isSidebarCollapsed: false,
  isFiltersOpen: false,
  libraryView: "grid",
  searchQuery: "",
  colorTheme: initialColorTheme,
  backgroundTheme: initialBackgroundTheme,
  playerMaterial: initialPlayerMaterial,
  toggleSidebar: () =>
    set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  toggleFilters: () =>
    set((state) => ({ isFiltersOpen: !state.isFiltersOpen })),
  setFiltersOpen: (isFiltersOpen) => set({ isFiltersOpen }),
  setLibraryView: (libraryView) => set({ libraryView }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setColorTheme: (colorTheme) => {
    applyColorTheme(colorTheme);
    set({ colorTheme });
  },
  setBackgroundTheme: (backgroundTheme) => {
    applyBackgroundTheme(backgroundTheme);
    set({ backgroundTheme });
  },
  setPlayerMaterial: (playerMaterial) => {
    applyPlayerMaterial(playerMaterial);
    set({ playerMaterial });
  },
}));
