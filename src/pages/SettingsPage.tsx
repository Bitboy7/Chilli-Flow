import {
  BadgePlus,
  Check,
  CircleAlert,
  FileStack,
  FolderOpen,
  LoaderCircle,
  LockKeyhole,
  Palette,
  Puzzle,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Select } from "../components/ui/Select";
import {
  addCustomExtension,
  getExtensionCatalog,
  removeCustomExtension,
  setCustomExtensionEnabled,
} from "../services/extension-service";
import {
  addDawTemplate,
  listDawInstallations,
  listDawTemplates,
  removeDawTemplate,
  selectWorkspaceTemplate,
  setDefaultDawTemplate,
} from "../services/workspace-service";
import { useToastStore } from "../stores/toast-store";
import { useUiStore } from "../stores/ui-store";
import { colorThemes } from "../theme/color-themes";
import {
  backgroundThemes,
  playerMaterials,
} from "../theme/appearance-themes";
import type { ExtensionCatalogItem } from "../types/folders";
import type { DawInstallation, DawTemplate } from "../types/projects";
import { errorMessage } from "../utils/errors";

type SettingsTab = "appearance" | "templates" | "library";

const settingsTabs = [
  { id: "appearance" as const, label: "Apariencia", icon: Palette },
  { id: "templates" as const, label: "Plantillas", icon: FileStack },
  { id: "library" as const, label: "Biblioteca", icon: Puzzle },
];

function ExtensionRow({
  item,
  onChanged,
}: {
  item: ExtensionCatalogItem;
  onChanged: () => Promise<void>;
}) {
  const pushToast = useToastStore((state) => state.push);
  const [isSaving, setIsSaving] = useState(false);

  const handleToggle = async () => {
    if (!item.isCustom || item.customExtensionId === null) {
      return;
    }
    setIsSaving(true);
    try {
      await setCustomExtensionEnabled(
        item.customExtensionId,
        !item.isEnabled,
      );
      await onChanged();
    } catch (error) {
      pushToast({
        kind: "error",
        title: "No se pudo actualizar la extensión",
        description: errorMessage(error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async () => {
    if (item.customExtensionId === null) {
      return;
    }
    if (!window.confirm("¿Eliminar la extensión " + item.extension + "?")) {
      return;
    }
    setIsSaving(true);
    try {
      await removeCustomExtension(item.customExtensionId);
      await onChanged();
      pushToast({
        kind: "success",
        title: "Extensión eliminada",
      });
    } catch (error) {
      pushToast({
        kind: "error",
        title: "No se pudo eliminar la extensión",
        description: errorMessage(error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={[
        "flex items-center gap-3 rounded-xl border px-3 py-2.5",
        item.isEnabled
          ? "border-white/[0.07] bg-white/[0.02]"
          : "border-white/[0.04] bg-black/10 opacity-55",
      ].join(" ")}
    >
      <code className="min-w-24 rounded-lg bg-black/25 px-2 py-1 text-xs font-semibold text-orange-300">
        {item.extension}
      </code>
      <p className="min-w-0 flex-1 truncate text-sm text-stone-300">
        {item.dawName}
      </p>
      {!item.isCustom ? (
        <span className="inline-flex items-center gap-1.5 text-[0.65rem] text-stone-600">
          <LockKeyhole className="size-3" />
          Integrada
        </span>
      ) : (
        <>
          <button
            type="button"
            role="switch"
            aria-checked={item.isEnabled}
            disabled={isSaving}
            onClick={() => void handleToggle()}
            className={[
              "relative h-5 w-9 rounded-full transition disabled:opacity-50",
              item.isEnabled ? "bg-orange-500" : "bg-stone-700",
            ].join(" ")}
            aria-label={
              item.isEnabled ? "Desactivar extensión" : "Activar extensión"
            }
          >
            <span
              className={[
                "absolute top-1 size-3 rounded-full bg-white transition-[left]",
                item.isEnabled ? "left-5" : "left-1",
              ].join(" ")}
            />
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleRemove()}
            className="grid size-7 place-items-center rounded-lg text-stone-400 hover:bg-white/[0.055] hover:text-red-300 disabled:opacity-40"
            aria-label="Eliminar extensión personalizada"
          >
            <Trash2 className="size-3.5" />
          </button>
        </>
      )}
    </div>
  );
}

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("appearance");
  const [catalog, setCatalog] = useState<ExtensionCatalogItem[]>([]);
  const [installations, setInstallations] = useState<DawInstallation[]>([]);
  const [templates, setTemplates] = useState<DawTemplate[]>([]);
  const [extension, setExtension] = useState("");
  const [dawName, setDawName] = useState("");
  const [templateDawValue, setTemplateDawValue] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [templatePath, setTemplatePath] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [templateActionId, setTemplateActionId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const pushToast = useToastStore((state) => state.push);
  const colorTheme = useUiStore((state) => state.colorTheme);
  const setColorTheme = useUiStore((state) => state.setColorTheme);
  const backgroundTheme = useUiStore((state) => state.backgroundTheme);
  const setBackgroundTheme = useUiStore((state) => state.setBackgroundTheme);
  const playerMaterial = useUiStore((state) => state.playerMaterial);
  const setPlayerMaterial = useUiStore((state) => state.setPlayerMaterial);

  const load = useCallback(async () => {
    try {
      const [items, detectedDaws, savedTemplates] = await Promise.all([
        getExtensionCatalog(),
        listDawInstallations(),
        listDawTemplates(),
      ]);
      setCatalog(items);
      setInstallations(detectedDaws);
      setTemplates(savedTemplates);
      setTemplateDawValue((current) => current || (detectedDaws[0] ? dawValue(detectedDaws[0]) : ""));
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const selectedTemplateDaw = useMemo(
    () => installations.find((item) => dawValue(item) === templateDawValue) ?? null,
    [installations, templateDawValue],
  );

  const reloadTemplates = useCallback(async () => {
    setTemplates(await listDawTemplates());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      await addCustomExtension(extension, dawName);
      setExtension("");
      setDawName("");
      await load();
      pushToast({
        kind: "success",
        title: "Extensión agregada",
        description: "Se usará a partir del siguiente escaneo.",
      });
    } catch (error) {
      pushToast({
        kind: "error",
        title: "No se pudo agregar la extensión",
        description: errorMessage(error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const chooseTemplateFile = async () => {
    if (!selectedTemplateDaw) return;
    try {
      const selectedPath = await selectWorkspaceTemplate(selectedTemplateDaw.extension);
      if (!selectedPath) return;
      setTemplatePath(selectedPath);
      setTemplateName((current) => current.trim() || fileStem(selectedPath));
    } catch (error) {
      pushToast({
        kind: "error",
        title: "No se pudo seleccionar la plantilla",
        description: errorMessage(error),
      });
    }
  };

  const handleTemplateSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTemplateDaw || !templatePath) return;
    setIsSavingTemplate(true);
    try {
      await addDawTemplate({
        name: templateName,
        daw: selectedTemplateDaw.daw,
        extension: selectedTemplateDaw.extension,
        filePath: templatePath,
      });
      setTemplateName("");
      setTemplatePath(null);
      await reloadTemplates();
      pushToast({
        kind: "success",
        title: "Plantilla agregada",
        description: "Ya está disponible al crear proyectos con " + selectedTemplateDaw.daw + ".",
      });
    } catch (error) {
      pushToast({
        kind: "error",
        title: "No se pudo agregar la plantilla",
        description: errorMessage(error),
      });
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const makeTemplateDefault = async (template: DawTemplate) => {
    setTemplateActionId(template.id);
    try {
      await setDefaultDawTemplate(template.id);
      await reloadTemplates();
      pushToast({
        kind: "success",
        title: "Plantilla predeterminada actualizada",
        description: template.name + " se seleccionará automáticamente para " + template.daw + ".",
      });
    } catch (error) {
      pushToast({
        kind: "error",
        title: "No se pudo cambiar la plantilla predeterminada",
        description: errorMessage(error),
      });
    } finally {
      setTemplateActionId(null);
    }
  };

  const deleteTemplate = async (template: DawTemplate) => {
    if (!window.confirm("¿Quitar “" + template.name + "” de Chilli Flow? El archivo original no se eliminará.")) {
      return;
    }
    setTemplateActionId(template.id);
    try {
      await removeDawTemplate(template.id);
      await reloadTemplates();
      pushToast({ kind: "success", title: "Plantilla eliminada de la biblioteca" });
    } catch (error) {
      pushToast({
        kind: "error",
        title: "No se pudo eliminar la plantilla",
        description: errorMessage(error),
      });
    } finally {
      setTemplateActionId(null);
    }
  };

  const known = catalog.filter((item) => !item.isCustom);
  const custom = catalog.filter((item) => item.isCustom);
  const selectTabFromKeyboard = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % settingsTabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + settingsTabs.length) % settingsTabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = settingsTabs.length - 1;
    else return;

    event.preventDefault();
    const nextTab = settingsTabs[nextIndex];
    setActiveTab(nextTab.id);
    requestAnimationFrame(() => document.getElementById("settings-tab-" + nextTab.id)?.focus());
  };
  const surpriseAppearance = () => {
    const nextAccent = randomDifferent(colorThemes, colorTheme);
    const nextBackground = randomDifferent(backgroundThemes, backgroundTheme);
    const nextPlayer = randomDifferent(playerMaterials, playerMaterial);
    setColorTheme(nextAccent.id);
    setBackgroundTheme(nextBackground.id);
    setPlayerMaterial(nextPlayer.id);
    pushToast({
      kind: "success",
      title: "Nueva atmósfera aplicada",
      description: `${nextBackground.label} · ${nextAccent.label} · ${nextPlayer.label}`,
    });
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-12 pt-7 lg:px-8 lg:pt-9">
      <header>
        <h2 className="text-[1.7rem] font-bold tracking-[-0.025em] text-white">
          Configuración
        </h2>
        <p className="mt-1.5 max-w-2xl text-[0.82rem] leading-5 text-stone-400">
          Adapta el espacio creativo, tus plantillas y la forma en que Chilli Flow reconoce proyectos.
        </p>
      </header>

      <div className="mt-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-[12px] bg-white/[0.045] p-1 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.035)]" role="tablist" aria-label="Secciones de configuración">
        {settingsTabs.map(({ id, label, icon: Icon }, index) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              id={"settings-tab-" + id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={"settings-panel-" + id}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveTab(id)}
              onKeyDown={(event) => selectTabFromKeyboard(event, index)}
              className={[
                "inline-flex h-9 shrink-0 items-center gap-2 rounded-[9px] px-3.5 text-xs font-medium transition duration-150",
                isActive
                  ? "bg-white/[0.11] text-white shadow-[0_1px_3px_rgb(0_0_0/0.28)]"
                  : "text-stone-400 hover:bg-white/[0.045] hover:text-stone-100",
              ].join(" ")}
            >
              <Icon className={isActive ? "size-3.5 text-orange-400" : "size-3.5"} />
              {label}
            </button>
          );
        })}
      </div>

      {loadError && activeTab !== "appearance" ? (
        <div className="mt-5 flex gap-3 rounded-xl border border-red-400/15 bg-red-400/[0.05] p-3" role="alert">
          <CircleAlert className="size-4 shrink-0 text-red-300" />
          <p className="text-xs text-red-100/80">{loadError}</p>
        </div>
      ) : null}

      {activeTab === "appearance" ? (
      <div
        id="settings-panel-appearance"
        role="tabpanel"
        aria-labelledby="settings-tab-appearance"
        className="mt-7 space-y-8"
      >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-5">
        <p className="max-w-xl text-xs leading-5 text-stone-400">
          Combina colores y materiales hasta encontrar un ambiente que acompañe tu sesión.
        </p>
        <button
          type="button"
          onClick={surpriseAppearance}
          className="ios-control inline-flex h-9 items-center gap-2 rounded-[10px] px-3.5 text-xs font-medium text-stone-200"
        >
          <Sparkles className="size-3.5 text-orange-400" />
          Sorpréndeme
        </button>
      </div>
      <section aria-labelledby="color-theme-heading">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-white/[0.055] text-orange-400">
            <Palette className="size-4" />
          </span>
          <div>
            <h3 id="color-theme-heading" className="text-sm font-semibold text-stone-100">Color de acento</h3>
            <p className="mt-1 text-xs leading-5 text-stone-400">Define el color de acciones, selección y estados activos.</p>
          </div>
        </div>
        <div role="radiogroup" aria-label="Color de acento de la aplicación" className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {colorThemes.map((theme) => {
            const isSelected = colorTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setColorTheme(theme.id)}
                className={[
                  "relative min-h-24 rounded-[12px] p-3 text-left outline outline-1 transition duration-200",
                  isSelected
                    ? "bg-white/[0.075] outline-orange-400/55"
                    : "bg-white/[0.025] outline-white/[0.065] hover:bg-white/[0.05] hover:outline-white/[0.14]",
                ].join(" ")}
              >
                <span className="flex items-center gap-1.5" aria-hidden="true">
                  {theme.swatches.map((color) => <span key={color} className="size-4 rounded-full ring-1 ring-white/10" style={{ backgroundColor: color }} />)}
                </span>
                <span className="mt-3 block text-xs font-medium text-stone-200">{theme.label}</span>
                <span className="mt-1 block text-[0.68rem] leading-4 text-stone-400">{theme.description}</span>
                {isSelected ? <Check className="absolute right-3 top-3 size-4 text-orange-300" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="border-t border-white/[0.06] pt-7" aria-labelledby="background-theme-heading">
        <div>
          <h3 id="background-theme-heading" className="text-sm font-semibold text-stone-100">Atmósfera del estudio</h3>
          <p className="mt-1 text-xs leading-5 text-stone-400">Cambia el fondo y las superficies sin alterar tu color de acento.</p>
        </div>
        <div role="radiogroup" aria-label="Color de fondo de la aplicación" className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {backgroundThemes.map((theme) => {
            const isSelected = backgroundTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setBackgroundTheme(theme.id)}
                className={[
                  "relative min-h-24 rounded-[12px] p-3 text-left outline outline-1 transition duration-200",
                  isSelected
                    ? "bg-white/[0.075] outline-orange-400/55"
                    : "bg-white/[0.025] outline-white/[0.065] hover:bg-white/[0.05] hover:outline-white/[0.14]",
                ].join(" ")}
              >
                <span className="flex h-8 overflow-hidden rounded-[7px]" aria-hidden="true">
                  {theme.swatches.map((color) => (
                    <span key={color} className="flex-1" style={{ backgroundColor: color }} />
                  ))}
                </span>
                <span className="mt-2.5 block text-xs font-medium text-stone-100">{theme.label}</span>
                <span className="mt-1 block text-[0.68rem] text-stone-400">{theme.description}</span>
                {isSelected ? <Check className="absolute right-3 top-3 size-4 text-orange-300" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="border-t border-white/[0.06] pt-7" aria-labelledby="player-material-heading">
        <div>
          <h3 id="player-material-heading" className="text-sm font-semibold text-stone-100">Material del reproductor</h3>
          <p className="mt-1 text-xs leading-5 text-stone-400">Controla la transparencia y el blur del reproductor global.</p>
        </div>
        <div role="radiogroup" aria-label="Material visual del reproductor" className="mt-4 grid gap-2 md:grid-cols-3">
          {playerMaterials.map((material) => {
            const isSelected = playerMaterial === material.id;
            return (
              <button
                key={material.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setPlayerMaterial(material.id)}
                className={[
                  "relative rounded-[12px] p-3.5 text-left outline outline-1 transition duration-200",
                  isSelected
                    ? "bg-white/[0.075] outline-orange-400/55"
                    : "bg-white/[0.025] outline-white/[0.065] hover:bg-white/[0.05] hover:outline-white/[0.14]",
                ].join(" ")}
              >
                <span className="player-material-preview" data-material={material.id} aria-hidden="true">
                  <span className="player-material-preview__surface">
                    <span className="size-3.5 rounded-full bg-orange-500" />
                    <span className="h-1 flex-1 rounded-full bg-white/35" />
                    <span className="size-2 rounded-full bg-white/80" />
                  </span>
                </span>
                <span className="mt-3 block text-xs font-medium text-stone-100">{material.label}</span>
                <span className="mt-1 block text-[0.68rem] leading-4 text-stone-400">{material.description}</span>
                {isSelected ? <Check className="absolute right-3 top-3 size-4 text-orange-300" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </section>
      </div>
      ) : null}

      {activeTab === "templates" ? (
      <section id="settings-panel-templates" role="tabpanel" aria-labelledby="settings-tab-templates" className="mt-7" aria-describedby="daw-templates-description">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-400/[0.08] text-orange-300">
            <FileStack className="size-4" />
          </span>
          <div>
            <h3 id="daw-templates-heading" className="text-sm font-medium text-stone-200">Plantillas de inicio</h3>
            <p id="daw-templates-description" className="mt-1 max-w-2xl text-xs leading-5 text-stone-400">
              Guarda varias sesiones base por DAW. La predeterminada se seleccionará sola y se copiará con el nombre del nuevo workspace.
            </p>
          </div>
        </div>

        <form onSubmit={(event) => void handleTemplateSubmit(event)} className="mt-5 rounded-2xl border border-white/[0.08] bg-white/[0.018] p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-[0.68rem] text-stone-400">DAW</span>
              <Select
                ariaLabel="DAW de la plantilla"
                disabled={installations.length === 0 || isSavingTemplate || templateActionId !== null}
                value={templateDawValue}
                onChange={(value) => {
                  setTemplateDawValue(value);
                  setTemplatePath(null);
                  setTemplateName("");
                }}
                options={installations.map((item) => ({
                  value: dawValue(item),
                  label: item.daw + " · " + item.extension,
                }))}
              />
            </div>
            <label>
              <span className="mb-1.5 block text-[0.68rem] text-stone-400">Nombre visible</span>
              <input
                value={templateName}
                onChange={(event) => setTemplateName(event.currentTarget.value)}
                disabled={isSavingTemplate || templateActionId !== null}
                required
                maxLength={80}
                placeholder="Minimal, Mezcla, Grabación…"
                className="h-11 w-full rounded-xl border border-white/[0.08] bg-black/20 px-3 text-sm text-stone-200 outline-none placeholder:text-stone-500 focus:border-orange-400/40"
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!selectedTemplateDaw || isSavingTemplate || templateActionId !== null}
              onClick={() => void chooseTemplateFile()}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/[0.09] px-3.5 text-xs text-stone-300 transition hover:border-orange-400/30 hover:bg-white/[0.035] hover:text-orange-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FolderOpen className="size-4" />
              Elegir archivo
            </button>
            <p className="min-w-0 flex-1 truncate text-xs text-stone-500" title={templatePath ?? undefined}>
              {templatePath ? lastSegment(templatePath) : "Ningún archivo seleccionado"}
            </p>
            <button
              type="submit"
              disabled={!selectedTemplateDaw || !templatePath || !templateName.trim() || isSavingTemplate || templateActionId !== null}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-xs font-semibold text-orange-950 transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSavingTemplate ? <LoaderCircle className="size-3.5 animate-spin" /> : <BadgePlus className="size-3.5" />}
              Agregar plantilla
            </button>
          </div>
          <p className="mt-3 text-[0.68rem] leading-5 text-stone-500">
            Chilli Flow sólo guarda la ubicación. Al crear un proyecto copiará el archivo; la plantilla original nunca se modifica.
          </p>
        </form>

        {templates.length === 0 && !isLoading ? (
          <div className="mt-4 rounded-xl border border-dashed border-white/[0.09] px-4 py-6 text-center">
            <p className="text-sm text-stone-300">Todavía no hay plantillas configuradas.</p>
            <p className="mt-1 text-xs text-stone-500">La primera que agregues para cada DAW quedará como predeterminada.</p>
          </div>
        ) : (
          <div className="mt-4 space-y-2" aria-label="Plantillas configuradas">
            {templates.map((template) => {
              const isActing = templateActionId === template.id;
              return (
                <div
                  key={template.id}
                  className={[
                    "flex flex-wrap items-center gap-3 rounded-xl border px-3 py-3",
                    template.isMissing
                      ? "border-amber-400/20 bg-amber-400/[0.035]"
                      : "border-white/[0.07] bg-white/[0.02]",
                  ].join(" ")}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-black/20 text-orange-300">
                    <FileStack className="size-4" />
                  </span>
                  <div className="min-w-44 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-stone-200">{template.name}</p>
                      <span className="rounded-md bg-white/[0.045] px-1.5 py-0.5 text-[0.62rem] text-stone-400">
                        {template.daw} · {template.extension}
                      </span>
                      {template.isMissing ? <span className="text-[0.65rem] text-amber-300">Archivo no disponible</span> : null}
                    </div>
                    <p className="mt-1 truncate text-[0.68rem] text-stone-500" title={template.filePath}>{template.filePath}</p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={template.isDefault}
                    disabled={template.isDefault || template.isMissing || templateActionId !== null}
                    onClick={() => void makeTemplateDefault(template)}
                    className={[
                      "inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[0.68rem] transition disabled:cursor-default",
                      template.isDefault
                        ? "bg-orange-400/[0.09] text-orange-200"
                        : "text-stone-400 hover:bg-white/[0.04] hover:text-stone-200 disabled:opacity-40",
                    ].join(" ")}
                  >
                    {isActing ? <LoaderCircle className="size-3.5 animate-spin" /> : <Star className={template.isDefault ? "size-3.5 fill-current" : "size-3.5"} />}
                    {template.isDefault ? "Predeterminada" : "Usar por defecto"}
                  </button>
                  <button
                    type="button"
                    disabled={templateActionId !== null}
                    onClick={() => void deleteTemplate(template)}
                    className="grid size-9 place-items-center rounded-lg text-stone-400 transition hover:bg-white/[0.055] hover:text-red-300 disabled:opacity-40"
                    aria-label={"Eliminar plantilla " + template.name}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
      ) : null}

      {activeTab === "library" ? (
      <div id="settings-panel-library" role="tabpanel" aria-labelledby="settings-tab-library" className="mt-7">
      <div>
        <h3 className="text-base font-medium text-stone-200">Extensiones de proyectos</h3>
        <p className="mt-1 text-xs leading-5 text-stone-400">Amplía el catálogo sin modificar el código. Los cambios se aplican en el siguiente escaneo.</p>
      </div>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="mt-6 rounded-2xl border border-orange-400/10 bg-orange-400/[0.035] p-4"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-stone-200">
          <BadgePlus className="size-4 text-orange-300" />
          Agregar extensión personalizada
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)_auto]">
          <label>
            <span className="mb-1.5 block text-[0.68rem] text-stone-500">
              Extensión
            </span>
            <input
              value={extension}
              onChange={(event) => setExtension(event.currentTarget.value)}
              required
              maxLength={17}
              placeholder=".tracktionedit"
              className="h-11 w-full rounded-xl border border-white/[0.08] bg-black/20 px-3 text-sm text-stone-200 outline-none placeholder:text-stone-500 focus:border-orange-400/40"
            />
          </label>
          <label>
            <span className="mb-1.5 block text-[0.68rem] text-stone-500">
              Nombre del DAW
            </span>
            <input
              value={dawName}
              onChange={(event) => setDawName(event.currentTarget.value)}
              required
              maxLength={80}
              placeholder="Waveform"
              className="h-11 w-full rounded-xl border border-white/[0.08] bg-black/20 px-3 text-sm text-stone-200 outline-none placeholder:text-stone-500 focus:border-orange-400/40"
            />
          </label>
          <button
            type="submit"
            disabled={isSaving}
            className="mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-xs font-semibold text-orange-950 hover:bg-orange-400 disabled:cursor-wait disabled:opacity-50"
          >
            {isSaving ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <Puzzle className="size-3.5" />
            )}
            Agregar
          </button>
        </div>
        <p className="mt-3 text-[0.68rem] text-stone-600">
          Usa únicamente letras y números; el punto inicial es opcional.
        </p>
      </form>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-stone-600">
          <LoaderCircle className="size-4 animate-spin" />
          Cargando catálogo…
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-medium text-stone-300">
                Extensiones integradas
              </h3>
              <span className="text-xs text-stone-600">{known.length}</span>
            </div>
            <div className="space-y-2">
              {known.map((item) => (
                <ExtensionRow
                  key={item.extension}
                  item={item}
                  onChanged={load}
                />
              ))}
            </div>
          </section>
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-medium text-stone-300">
                Personalizadas
              </h3>
              <span className="text-xs text-stone-600">{custom.length}</span>
            </div>
            {custom.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.08] p-8 text-center text-sm text-stone-600">
                No hay extensiones personalizadas.
              </div>
            ) : (
              <div className="space-y-2">
                {custom.map((item) => (
                  <ExtensionRow
                    key={item.extension}
                    item={item}
                    onChanged={load}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
      </div>
      ) : null}
    </div>
  );
}

function dawValue(item: DawInstallation) {
  return item.daw + "|" + item.extension;
}

function lastSegment(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

function fileStem(path: string) {
  const fileName = lastSegment(path);
  const extensionIndex = fileName.lastIndexOf(".");
  return extensionIndex > 0 ? fileName.slice(0, extensionIndex) : fileName;
}

function randomDifferent<Item extends { id: string }>(items: Item[], currentId: string): Item {
  const alternatives = items.filter((item) => item.id !== currentId);
  return alternatives[Math.floor(Math.random() * alternatives.length)] ?? items[0];
}
