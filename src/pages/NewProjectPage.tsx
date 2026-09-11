import {
  ArrowLeft,
  Check,
  ExternalLink,
  FileStack,
  FolderOpen,
  FolderTree,
  HardDrive,
  LoaderCircle,
  Music4,
  PackageOpen,
  Settings2,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Select } from "../components/ui/Select";
import { openProject } from "../services/project-service";
import {
  createWorkspace,
  listDawInstallations,
  listDawTemplates,
  selectWorkspaceParent,
  selectWorkspaceTemplate,
} from "../services/workspace-service";
import { useToastStore } from "../stores/toast-store";
import type { DawInstallation, DawTemplate } from "../types/projects";
import { errorMessage } from "../utils/errors";

const folders = [
  "Project Files",
  "Audio / Stems",
  "Audio / Mixes",
  "Audio / Masters",
  "MIDI",
  "References",
  "Artwork",
  "Handoffs",
];

export function NewProjectPage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((state) => state.push);
  const [installations, setInstallations] = useState<DawInstallation[]>([]);
  const [templates, setTemplates] = useState<DawTemplate[]>([]);
  const [selectedValue, setSelectedValue] = useState("");
  const [name, setName] = useState("");
  const [parentDirectory, setParentDirectory] = useState("");
  const [locationSource, setLocationSource] = useState<"suggested" | "manual">("suggested");
  const [templateSelection, setTemplateSelection] = useState("none");
  const [temporaryTemplatePath, setTemporaryTemplatePath] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void Promise.all([listDawInstallations(), listDawTemplates()])
      .then(([items, savedTemplates]) => {
        const sorted = [...items].sort((left, right) =>
          Number(right.installed) - Number(left.installed)
          || left.daw.localeCompare(right.daw, "es"),
        );
        setInstallations(sorted);
        setTemplates(savedTemplates);
        const initial = sorted.find((item) => item.installed) ?? sorted[0];
        if (initial) setSelectedValue(valueFor(initial));
      })
      .catch((cause) => {
        pushToast({
          kind: "error",
          title: "No se pudieron detectar los DAWs",
          description: errorMessage(cause),
        });
      })
      .finally(() => setDetecting(false));
  }, [pushToast]);

  const selected = useMemo(
    () => installations.find((item) => valueFor(item) === selectedValue) ?? null,
    [installations, selectedValue],
  );
  const dawTemplates = useMemo(
    () => templates.filter((template) =>
      selected
      && template.daw.toLocaleLowerCase("es") === selected.daw.toLocaleLowerCase("es")
      && template.extension.toLocaleLowerCase("es") === selected.extension.toLocaleLowerCase("es"),
    ),
    [selected, templates],
  );
  const availableTemplates = useMemo(
    () => dawTemplates.filter((template) => !template.isMissing),
    [dawTemplates],
  );
  const selectedSavedTemplate = useMemo(() => {
    if (!templateSelection.startsWith("saved:")) return null;
    const id = Number(templateSelection.slice("saved:".length));
    return availableTemplates.find((template) => template.id === id) ?? null;
  }, [availableTemplates, templateSelection]);
  const templatePath = selectedSavedTemplate?.filePath
    ?? (templateSelection === "temporary" ? temporaryTemplatePath : null);
  const unavailableDefault = dawTemplates.find((template) => template.isDefault && template.isMissing) ?? null;

  useEffect(() => {
    const defaultTemplate = availableTemplates.find((template) => template.isDefault);
    setTemplateSelection(defaultTemplate ? "saved:" + defaultTemplate.id : "none");
    setTemporaryTemplatePath(null);
  }, [selectedValue, templates]);

  useEffect(() => {
    if (locationSource === "suggested") {
      setParentDirectory(selected?.defaultProjectDirectory ?? "");
    }
  }, [locationSource, selected?.defaultProjectDirectory]);

  const canCreate = name.trim().length > 0 && parentDirectory.length > 0 && selected !== null && !busy;

  const chooseParent = async () => {
    try {
      const selectedPath = await selectWorkspaceParent();
      if (selectedPath) {
        setParentDirectory(selectedPath);
        setLocationSource("manual");
      }
    } catch (cause) {
      pushToast({
        kind: "error",
        title: "No se pudo elegir la ubicación",
        description: errorMessage(cause),
      });
    }
  };

  const chooseTemplate = async () => {
    if (!selected) return;
    try {
      const selectedPath = await selectWorkspaceTemplate(selected.extension);
      if (selectedPath) {
        setTemporaryTemplatePath(selectedPath);
        setTemplateSelection("temporary");
      }
    } catch (cause) {
      pushToast({
        kind: "error",
        title: "No se pudo elegir la plantilla",
        description: errorMessage(cause),
      });
    }
  };

  const submit = async () => {
    if (!canCreate || !selected) return;
    setBusy(true);
    try {
      const project = await createWorkspace({
        name: name.trim(),
        daw: selected.daw,
        extension: selected.extension,
        parentDirectory,
        templatePath,
      });
      window.dispatchEvent(new Event("chilli:library-changed"));
      pushToast({
        kind: "success",
        title: "Workspace creado",
        description: templatePath
          ? "La plantilla se copió como proyecto inicial."
          : "Guarda el primer archivo del DAW dentro de Project Files.",
      });
      if (templatePath) {
        try {
          await openProject(project.id);
        } catch (cause) {
          pushToast({
            kind: "error",
            title: "El workspace se creó, pero el DAW no pudo abrirse",
            description: errorMessage(cause),
          });
        }
      }
      navigate("/projects/" + project.id);
    } catch (cause) {
      pushToast({
        kind: "error",
        title: "No se pudo crear el workspace",
        description: errorMessage(cause),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl p-5 lg:p-8">
      <Link
        to="/library"
        className="inline-flex min-h-10 items-center gap-2 text-xs text-stone-500 transition hover:text-stone-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
      >
        <ArrowLeft className="size-3.5" /> Volver a la biblioteca
      </Link>

      <header className="mt-4 max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-100">Nuevo proyecto</h1>
        <p className="mt-2 text-sm leading-6 text-stone-500">
          Prepara un workspace consistente para cualquier DAW sin fabricar archivos propietarios.
        </p>
      </header>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          className="space-y-7"
        >
          <fieldset disabled={busy} className="space-y-5">
            <legend className="text-sm font-medium text-stone-300">Identidad del proyecto</legend>
            <Field label="Nombre del proyecto" htmlFor="workspace-name">
              <input
                id="workspace-name"
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
                maxLength={120}
                autoFocus
                placeholder="Midnight Drive"
                className={inputClass}
              />
            </Field>

            <div>
              <label className="mb-2 block text-xs font-medium text-stone-400">DAW</label>
              {detecting ? (
                <div className="flex h-10 items-center gap-2 rounded-xl border border-white/[0.08] bg-black/20 px-3 text-xs text-stone-500">
                  <LoaderCircle className="size-4 animate-spin text-orange-300" /> Detectando instalaciones…
                </div>
              ) : (
                <Select
                  ariaLabel="DAW del proyecto"
                  value={selectedValue}
                  onChange={(value) => {
                    setSelectedValue(value);
                  }}
                  options={installations.map((item) => ({
                    value: valueFor(item),
                    label: item.daw + " · " + item.extension + (item.installed ? " · Instalado" : " · No detectado"),
                  }))}
                />
              )}
              <div className="mt-2 flex items-center gap-2 text-[0.68rem]">
                <span className={selected?.installed ? "text-lime-400" : "text-amber-300"}>
                  {selected?.installed ? "Instalación detectada" : "Puedes continuar y abrir el DAW manualmente"}
                </span>
                {selected?.executablePath ? (
                  <span className="truncate text-stone-700" title={selected.executablePath}>
                    {selected.executablePath}
                  </span>
                ) : null}
              </div>
            </div>
          </fieldset>

          <fieldset disabled={busy} className="space-y-5 border-t border-white/[0.07] pt-7">
            <legend className="text-sm font-medium text-stone-300">Ubicación y punto de partida</legend>
            <Field label="Guardar workspace en" htmlFor="workspace-parent">
              <div className="flex gap-2">
                <input
                  id="workspace-parent"
                  value={parentDirectory}
                  readOnly
                  placeholder="Selecciona una carpeta"
                  className={inputClass + " cursor-default"}
                />
                <button type="button" onClick={() => void chooseParent()} className={secondaryButton}>
                  <FolderOpen className="size-4" /> Elegir
                </button>
              </div>
            </Field>

            {selected?.defaultProjectDirectory ? (
              <p className="-mt-3 text-[0.68rem] leading-5 text-stone-500">
                {selected.daw === "Ableton Live" ? (
                  <>Ubicación de Ableton detectada. Live permite guardar proyectos en cualquier carpeta; Chilli Flow creará aquí un workspace independiente y el archivo inicial irá dentro de <span className="text-stone-400">Project Files</span>.</>
                ) : (
                  <>Carpeta de proyectos de FL Studio detectada. El workspace se crea aquí; usa una plantilla para abrir el archivo inicial dentro de <span className="text-stone-400">Project Files</span>.</>
                )}
              </p>
            ) : null}

            <Field label="Plantilla inicial" hint="Se copia como un proyecto nuevo; el archivo original nunca se modifica.">
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <Select
                    ariaLabel="Plantilla inicial del proyecto"
                    disabled={!selected}
                    value={templateSelection}
                    onChange={setTemplateSelection}
                    options={[
                      { value: "none", label: "Sin plantilla · guardado manual" },
                      ...availableTemplates.map((template) => ({
                        value: "saved:" + template.id,
                        label: template.name + (template.isDefault ? " · Predeterminada" : ""),
                      })),
                      ...(temporaryTemplatePath ? [{ value: "temporary", label: lastSegment(temporaryTemplatePath) + " · Sólo esta vez" }] : []),
                    ]}
                  />
                </div>
                <button type="button" onClick={() => void chooseTemplate()} disabled={!selected} className={secondaryButton}>
                  <FileStack className="size-4" /> Otro archivo
                </button>
              </div>
              {unavailableDefault ? (
                <div className="mt-2 flex items-start gap-2 text-[0.68rem] leading-5 text-amber-300">
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                  La plantilla predeterminada “{unavailableDefault.name}” ya no está disponible.
                </div>
              ) : availableTemplates.length === 0 ? (
                <p className="mt-2 text-[0.68rem] leading-5 text-stone-500">
                  No hay plantillas guardadas para este DAW. Puedes usar un archivo una vez o <Link to="/settings" className="text-orange-300 hover:text-orange-200">configurarlas</Link>.
                </p>
              ) : (
                <p className="mt-2 flex items-center gap-1.5 text-[0.68rem] leading-5 text-stone-500">
                  <Settings2 className="size-3.5" /> {availableTemplates.length} {availableTemplates.length === 1 ? "plantilla disponible" : "plantillas disponibles"} en Configuración.
                </p>
              )}
            </Field>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-6">
            <p className="max-w-md text-xs leading-5 text-stone-600">
              Si comienzas sin plantilla, el proyecto aparecerá como pendiente hasta que guardes el primer archivo dentro de Project Files.
            </p>
            <button
              type="submit"
              disabled={!canCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-orange-950 transition hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? <LoaderCircle className="size-4 animate-spin" /> : templatePath ? <ExternalLink className="size-4" /> : <Sparkles className="size-4" />}
              {busy ? "Creando workspace…" : templatePath ? "Crear y abrir" : "Crear workspace"}
            </button>
          </div>
        </form>

        <aside className="border-t border-white/[0.07] pt-6 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0" aria-label="Estructura que se creará">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-orange-400/10 text-orange-300">
              <FolderTree className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-medium text-stone-300">Workspace neutral</h2>
              <p className="mt-0.5 text-xs text-stone-600">Preparado para organizar y compartir.</p>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-white/[0.07] bg-black/15">
            <div className="border-b border-white/[0.06] px-4 py-3">
              <p className="truncate text-xs font-medium text-stone-300">{name.trim() || "Nombre del proyecto"}</p>
              <p className="mt-1 truncate text-[0.62rem] text-stone-600">{parentDirectory || "Ubicación pendiente"}</p>
            </div>
            <ul className="divide-y divide-white/[0.055]">
              {folders.map((folder) => (
                <li key={folder} className="flex items-center gap-3 px-4 py-2.5">
                  <Check className="size-3.5 text-lime-400" />
                  <span className="text-xs text-stone-400">{folder}</span>
                </li>
              ))}
              <li className="flex items-center gap-3 px-4 py-2.5">
                <PackageOpen className="size-3.5 text-sky-400" />
                <span className="text-xs text-stone-400">Project Info.json</span>
              </li>
            </ul>
          </div>

          <div className="mt-5 flex gap-3 text-xs leading-5 text-stone-600">
            <HardDrive className="mt-0.5 size-4 shrink-0 text-stone-500" />
            Chilli Flow crea carpetas y copia la plantilla cuando corresponde. No mueve archivos existentes.
          </div>
          <div className="mt-3 flex gap-3 text-xs leading-5 text-stone-600">
            <Music4 className="mt-0.5 size-4 shrink-0 text-stone-500" />
            El primer guardado se reconocerá durante el siguiente escaneo.
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block text-xs font-medium text-stone-400">{label}</label>
      {children}
      {hint ? <p className="mt-2 text-[0.68rem] text-stone-600">{hint}</p> : null}
    </div>
  );
}

const inputClass = "h-11 w-full rounded-xl border border-white/[0.08] bg-black/20 px-3 text-sm text-stone-200 outline-none placeholder:text-stone-600 transition hover:border-orange-400/25 focus:border-orange-400/55 focus:ring-2 focus:ring-orange-400/10 disabled:opacity-40";
const secondaryButton = "inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-white/[0.08] px-3.5 text-xs text-stone-400 transition hover:border-orange-400/25 hover:bg-white/[0.04] hover:text-orange-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";

function valueFor(item: DawInstallation) {
  return item.daw + "|" + item.extension;
}

function lastSegment(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}
