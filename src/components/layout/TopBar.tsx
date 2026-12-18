import {
  FilePlus2,
  FolderPlus,
  LayoutGrid,
  List,
  ScanSearch,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";

import { useFoldersStore } from "../../stores/folders-store";
import { useScanStore } from "../../stores/scan-store";
import { useToastStore } from "../../stores/toast-store";
import { useUiStore, type LibraryView } from "../../stores/ui-store";
import { errorMessage } from "../../utils/errors";

function ViewButton({
  label,
  view,
  currentView,
  onSelect,
  children,
}: {
  label: string;
  view: LibraryView;
  currentView: LibraryView;
  onSelect: (view: LibraryView) => void;
  children: React.ReactNode;
}) {
  const isActive = view === currentView;

  return (
    <button
      type="button"
      onClick={() => onSelect(view)}
      className={[
        "grid size-8 place-items-center rounded-[9px] transition duration-150",
        isActive
          ? "bg-[var(--app-surface-raised)] text-[var(--app-ink)] shadow-[0_1px_3px_rgb(0_0_0/0.2)]"
          : "text-stone-400 hover:text-stone-100",
      ].join(" ")}
      aria-label={label}
      aria-pressed={isActive}
    >
      {children}
    </button>
  );
}

export function TopBar() {
  const { pathname } = useLocation();
  const libraryView = useUiStore((state) => state.libraryView);
  const setLibraryView = useUiStore((state) => state.setLibraryView);
  const searchQuery = useUiStore((state) => state.searchQuery);
  const setSearchQuery = useUiStore((state) => state.setSearchQuery);
  const isFiltersOpen = useUiStore((state) => state.isFiltersOpen);
  const toggleFilters = useUiStore((state) => state.toggleFilters);
  const addSelectedFolder = useFoldersStore((state) => state.addSelected);
  const isScanning = useScanStore((state) => state.isScanning);
  const startScan = useScanStore((state) => state.start);
  const pushToast = useToastStore((state) => state.push);
  const searchInput = useRef<HTMLInputElement>(null);
  const isProjectRoute = [
    "/library",
    "/favorites",
    "/recent",
    "/daws",
    "/statuses",
  ].includes(pathname);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (isProjectRoute && (event.ctrlKey || event.metaKey) && event.key === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [isProjectRoute]);

  const handleScan = async () => {
    try {
      await startScan();
    } catch (error) {
      pushToast({
        kind: "error",
        title: "No se pudo iniciar el escaneo",
        description: errorMessage(error),
      });
    }
  };

  const handleImport = async () => {
    try {
      const folder = await addSelectedFolder();
      if (folder) {
        pushToast({
          kind: "success",
          title: "Carpeta agregada",
          description: "Puedes iniciar el escaneo cuando estés listo.",
        });
      }
    } catch (error) {
      pushToast({
        kind: "error",
        title: "No se pudo agregar la carpeta",
        description: errorMessage(error),
      });
    }
  };

  return (
    <header className="relative z-[30] flex min-h-[4.75rem] flex-wrap items-center gap-2.5 border-b border-white/[0.055] bg-[color-mix(in_oklab,var(--app-bg)_88%,transparent)] px-5 py-3 backdrop-blur-xl lg:flex-nowrap lg:px-8">
      <div className="mr-auto min-w-0" aria-hidden="true" />

      <label className="order-3 flex h-9 w-full items-center gap-2.5 rounded-[11px] bg-white/[0.065] px-3 text-stone-400 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.035)] transition focus-within:bg-white/[0.09] focus-within:text-stone-200 lg:order-none lg:max-w-[24rem]">
        <Search className="size-4 shrink-0" />
        <input
          ref={searchInput}
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.currentTarget.value)}
          disabled={!isProjectRoute}
          placeholder={
            isProjectRoute ? "Buscar por nombre…" : "Buscar proyectos"
          }
          className="min-w-0 flex-1 bg-transparent text-[0.82rem] text-stone-100 outline-none placeholder:text-stone-400 disabled:cursor-not-allowed"
        />
        <kbd className="hidden rounded-md bg-black/20 px-1.5 py-0.5 text-[0.58rem] text-stone-400 xl:block">
          Ctrl K
        </kbd>
      </label>

      <button
        type="button"
        onClick={toggleFilters}
        disabled={!isProjectRoute}
        title="Mostrar u ocultar filtros"
        className={[
          "ios-control inline-flex h-9 items-center gap-2 rounded-[11px] px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40",
          isFiltersOpen && isProjectRoute
            ? "!border-orange-400/25 !bg-orange-400/10 text-orange-200"
            : "text-stone-400",
        ].join(" ")}
      >
        <SlidersHorizontal className="size-3.5" />
        <span className="hidden xl:inline">Filtros</span>
      </button>

      <div className="flex rounded-[11px] bg-white/[0.055] p-0.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.035)]">
        <ViewButton
          label="Vista de tarjetas"
          view="grid"
          currentView={libraryView}
          onSelect={setLibraryView}
        >
          <LayoutGrid className="size-4" />
        </ViewButton>
        <ViewButton
          label="Vista de tabla"
          view="table"
          currentView={libraryView}
          onSelect={setLibraryView}
        >
          <List className="size-4" />
        </ViewButton>
      </div>

      <button
        type="button"
        onClick={() => void handleScan()}
        disabled={isScanning}
        title={isScanning ? "Escaneando carpetas" : "Escanear carpetas"}
        aria-label={isScanning ? "Escaneando carpetas" : "Escanear carpetas"}
        className="ios-control group hidden size-9 shrink-0 place-items-center rounded-[11px] text-stone-400 disabled:cursor-wait disabled:text-orange-300 disabled:opacity-70 md:inline-grid"
      >
        <ScanSearch className={["size-4.5 transition-transform duration-200 group-hover:scale-105", isScanning ? "animate-pulse" : ""].join(" ")} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => void handleImport()}
        disabled={isScanning}
        title="Importar carpeta"
        aria-label="Importar carpeta"
        className="ios-control group inline-grid size-9 shrink-0 place-items-center rounded-[11px] text-stone-400 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <FolderPlus className="size-4.5 transition-transform duration-200 group-hover:-translate-y-0.5" aria-hidden="true" />
      </button>
      <Link
        to="/projects/new"
        title="Crear nuevo proyecto"
        aria-label="Crear nuevo proyecto"
        className="group inline-grid size-9 shrink-0 place-items-center rounded-[11px] bg-orange-500 text-[#1b0c02] shadow-[0_2px_6px_color-mix(in_oklab,var(--color-orange-500)_28%,transparent)] transition duration-200 hover:bg-orange-400 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
      >
        <FilePlus2 className="size-4.5 transition-transform duration-200 group-hover:scale-105" aria-hidden="true" />
      </Link>
    </header>
  );
}
