import { AudioWaveform, CircleAlert, ExternalLink, FolderOpen, LocateFixed, Play, Star, Tags } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";

import {
  listProjectFiles, openProject, openProjectAssetFolder, openProjectFolder, playableTrack, revealProject, setProjectPreview,
} from "../services/project-service";
import { usePlaybackStore } from "../stores/playback-store";
import { useToastStore } from "../stores/toast-store";
import type { ProjectFile } from "../types/projects";
import { formatDate } from "../utils/dates";
import { errorMessage } from "../utils/errors";
import type { ProjectWorkspaceContext } from "./ProjectWorkspacePage";

const playableAudioTypes = new Set(["wav", "mp3", "flac", "ogg"]);

export function ProjectDetailPage() {
  const { project, setProject } = useOutletContext<ProjectWorkspaceContext>();
  const [busy, setBusy] = useState<string | null>(null);
  const [projectFiles, setProjectFiles] = useState<ProjectFile[]>([]);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewBusy, setPreviewBusy] = useState(false);
  const pushToast = useToastStore((state) => state.push);
  const playTrack = usePlaybackStore((state) => state.playTrack);

  useEffect(() => {
    let active = true;
    setPreviewLoading(true);
    void listProjectFiles(project.id)
      .then((files) => {
        if (active) setProjectFiles(files);
      })
      .catch(() => {
        if (active) setProjectFiles([]);
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => { active = false; };
  }, [project.id, project.previewPath]);

  const playableFiles = useMemo(
    () => projectFiles.filter((file) => playableAudioTypes.has(file.fileType.toLowerCase()) && !file.isMissing),
    [projectFiles],
  );
  const primaryPreview = useMemo(
    () => playableFiles.find((file) => file.filePath === project.previewPath) ?? null,
    [playableFiles, project.previewPath],
  );

  const choosePreview = async (value: string) => {
    const fileId = value ? Number(value) : null;
    setPreviewBusy(true);
    try {
      await setProjectPreview(project.id, fileId);
      const previewPath = projectFiles.find((file) => file.id === fileId)?.filePath ?? null;
      setProject((current) => current ? { ...current, previewPath } : current);
      pushToast({ kind: "success", title: fileId ? "Preview principal actualizado" : "Preview principal desactivado" });
    } catch (cause) {
      pushToast({ kind: "error", title: "No se pudo cambiar el preview principal", description: errorMessage(cause) });
    } finally {
      setPreviewBusy(false);
    }
  };

  const runAction = async (name: string, action: () => Promise<void>) => {
    setBusy(name);
    try { await action(); }
    catch (cause) {
      pushToast({ kind: "error", title: "No se pudo completar la acción", description: errorMessage(cause) });
    } finally { setBusy(null); }
  };

  return (
    <main className="min-w-0 pt-5">
      {project.isMissing ? (
        <div className="mb-5 flex gap-3 rounded-2xl border border-red-400/20 bg-red-400/[0.06] p-4 text-sm text-red-200">
          <CircleAlert className="size-4 shrink-0" />El archivo físico no fue encontrado. Las acciones del sistema están deshabilitadas.
        </div>
      ) : null}

      <section aria-labelledby="project-preview-heading" className="mb-4 flex flex-wrap items-center gap-4 border-b border-white/[0.07] pb-4">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-400/10 text-orange-300">
          <AudioWaveform className="size-5" />
        </div>
        <div className="min-w-48 flex-1">
          <h2 id="project-preview-heading" className="text-sm font-medium text-stone-300">Preview principal</h2>
          <p className={["mt-1 truncate text-sm", previewLoading ? "animate-pulse text-stone-500" : "text-stone-200"].join(" ")}>
            {previewLoading ? "Cargando preview…" : primaryPreview?.fileName ?? "No hay preview principal seleccionado"}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {primaryPreview ? "Se reproducirá en el reproductor global mientras navegas." : "Elige una mezcla o master desde Audio y archivos."}
          </p>
        </div>
        <div className="ml-auto flex w-full gap-2 sm:w-auto">
          <select
            aria-label="Preview principal del proyecto"
            value={primaryPreview?.id ?? ""}
            disabled={previewLoading || previewBusy}
            onChange={(event) => void choosePreview(event.currentTarget.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-[var(--app-field)] px-3 text-xs text-stone-300 outline-none focus-visible:border-orange-400/40 focus-visible:ring-2 focus-visible:ring-orange-400/20 sm:w-56"
          >
            <option value="">Sin preview principal</option>
            {playableFiles.map((file) => <option key={file.id} value={file.id}>{file.fileName}</option>)}
          </select>
          <button
            type="button"
            aria-label={primaryPreview ? `Reproducir ${primaryPreview.fileName}` : "No hay preview para reproducir"}
            title={primaryPreview ? "Reproducir preview" : "Selecciona un preview"}
            disabled={!primaryPreview || previewLoading || previewBusy}
            onClick={() => primaryPreview && playTrack(playableTrack(project, primaryPreview), playableFiles.map((file) => playableTrack(project, file)))}
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-500 text-[#1b0c02] hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Play className="size-4 translate-x-px fill-current" />
          </button>
        </div>
      </section>

      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.018] sm:grid-cols-4">
        <Metric label="BPM" value={project.bpm?.toString() ?? "—"} />
        <Metric label="Tonalidad" value={project.musicalKey ?? "—"} />
        <Metric label="Género" value={project.genre ?? "—"} />
        <Metric label="Calificación" value={project.rating === null ? "—" : project.rating + " / 5"} icon={<Star className="size-3.5 text-amber-300" />} />
      </dl>

      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
          <h2 className="text-sm font-medium text-stone-300">Notas</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-stone-500">{project.notes || "No hay notas para este proyecto."}</p>
        </section>
        <section className="rounded-2xl border border-white/[0.07] p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-stone-300"><Tags className="size-4 text-orange-300" /> Etiquetas</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {project.tags.length ? project.tags.map((tag) => <span key={tag} className="rounded-lg bg-white/[0.045] px-2 py-1 text-xs text-stone-400">#{tag}</span>) : <span className="text-sm text-stone-600">Sin etiquetas.</span>}
          </div>
        </section>
      </div>

      <section className="mt-4 grid gap-2 sm:grid-cols-3">
        <SystemButton icon={<ExternalLink className="size-4" />} label="Abrir proyecto" disabled={project.isMissing || busy !== null} onClick={() => void runAction("open", () => openProject(project.id))} />
        <SystemButton icon={<LocateFixed className="size-4" />} label="Mostrar archivo" disabled={project.isMissing || busy !== null} onClick={() => void runAction("reveal", () => revealProject(project.id))} />
        <SystemButton icon={<FolderOpen className="size-4" />} label="Abrir carpeta" disabled={project.isMissing || busy !== null} onClick={() => void runAction("folder", () => openProjectFolder(project.id))} />
      </section>
      {project.folders.stems ? (
        <button type="button" disabled={busy !== null} onClick={() => void runAction("stems", () => openProjectAssetFolder(project.id, "stems"))} className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-sky-400/15 bg-sky-400/[0.035] text-xs text-sky-200/70 hover:bg-sky-400/[0.07]">
          <FolderOpen className="size-4" /> Abrir carpeta de stems
        </button>
      ) : null}

      <dl className="mt-5 grid gap-x-6 gap-y-3 border-t border-white/[0.06] pt-5 text-xs sm:grid-cols-2">
        <Info label="Ruta" value={project.filePath} />
        <Info label="Modificado" value={formatDate(project.fileModifiedAt)} />
        <Info label="Indexado" value={formatDate(project.indexedAt)} />
        <Info label="Tamaño" value={formatBytes(project.fileSize)} />
      </dl>
    </main>
  );
}

function Metric({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) { return <div className="min-w-0 border-r border-white/[0.07] p-4 last:border-r-0"><dt className="text-[0.68rem] font-medium uppercase tracking-wider text-stone-500">{label}</dt><dd className="mt-2 flex items-center gap-2 truncate text-sm font-medium text-stone-200">{icon}{value}</dd></div>; }
function Info({ label, value }: { label: string; value: string }) { return <div className="min-w-0"><dt className="text-stone-600">{label}</dt><dd className="mt-1 break-all text-stone-400">{value}</dd></div>; }
function SystemButton({ icon, label, disabled, onClick }: { icon: React.ReactNode; label: string; disabled: boolean; onClick: () => void }) { return <button type="button" disabled={disabled} onClick={onClick} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/[0.08] text-xs text-stone-400 hover:bg-white/[0.04] hover:text-stone-200 disabled:cursor-not-allowed disabled:opacity-35">{icon}{label}</button>; }
function formatBytes(bytes: number) { if (bytes < 1024) return bytes + " B"; const units = ["KB", "MB", "GB"]; let value = bytes / 1024; let index = 0; while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; } return value.toFixed(value >= 10 ? 1 : 2) + " " + units[index]; }
