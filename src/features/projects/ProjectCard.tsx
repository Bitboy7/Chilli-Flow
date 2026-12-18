import {
  CircleAlert,
  FolderOpen,
  Heart,
  ExternalLink,
  FilePenLine,
  LocateFixed,
  Music2,
} from "lucide-react";
import { memo, useState } from "react";
import { Link } from "react-router-dom";

import { openProject, openProjectAssetFolder, openProjectFolder, revealProject, setProjectFavorite } from "../../services/project-service";
import { useToastStore } from "../../stores/toast-store";
import type { ProjectListItem } from "../../types/projects";
import { errorMessage } from "../../utils/errors";
import { formatDate } from "../../utils/dates";
import { ProjectArtwork } from "./ProjectArtwork";

export const ProjectCard = memo(function ProjectCard({
  project,
}: {
  project: ProjectListItem;
}) {
  const [isBusy, setIsBusy] = useState(false);
  const pushToast = useToastStore((state) => state.push);
  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    try { await action(); }
    catch (cause) {
      const description = errorMessage(cause);
      const wasRemoved = description.includes("se retiró de la biblioteca");
      pushToast({
        kind: wasRemoved ? "info" : "error",
        title: wasRemoved ? "Proyecto retirado" : "No se pudo completar la acción",
        description,
      });
      window.dispatchEvent(new Event("chilli:library-changed"));
    }
    finally { setIsBusy(false); }
  };
  const toggleFavorite = () => run(async () => {
    await setProjectFavorite(project.id, !project.isFavorite);
    window.dispatchEvent(new Event("chilli:library-changed"));
  });

  return (
    <article
      className={[
        "project-card group overflow-hidden rounded-[14px] outline outline-1 outline-transparent",
        project.isMissing
          ? "outline-red-400/30"
          : "",
      ].join(" ")}
    >
      <div className="project-card__artwork relative overflow-hidden">
        <Link viewTransition to={"/projects/" + project.id} aria-label={"Abrir workspace de " + project.displayName} className="block">
          <ProjectArtwork projectId={project.id} coverPath={project.coverPath} daw={project.daw} name={project.displayName} />
        </Link>
        <div className="absolute left-3 top-3 flex gap-2">
          <span className="rounded-md bg-black/55 px-2 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-white/90 backdrop-blur-md">
            {project.extension}
          </span>
          {project.isMissing ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-red-950/80 px-2 py-1 text-[0.62rem] font-medium text-red-100 backdrop-blur-md">
              <CircleAlert className="size-3" />
              No encontrado
            </span>
          ) : null}
        </div>
        <button type="button" disabled={isBusy} onClick={() => void toggleFavorite()} aria-label={project.isFavorite ? "Quitar de favoritos" : "Marcar como favorito"} className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full bg-black/45 text-white/85 backdrop-blur-md transition hover:bg-black/70 active:scale-95 disabled:opacity-40">
          <Heart className={["size-4", project.isFavorite ? "fill-red-400 text-red-400" : ""].join(" ")} />
        </button>
      </div>

      <div className="p-4 pt-3.5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <Link viewTransition to={"/projects/" + project.id} className="block truncate text-[0.86rem] font-semibold text-white transition-colors hover:text-orange-300">{project.displayName}</Link>
            <p
              className="mt-1 truncate text-[0.68rem] text-stone-400"
              title={project.originalName}
            >
              {project.originalName}
            </p>
          </div>
          <Link to={"/projects/" + project.id + "/edit"} title="Editar proyecto" className="grid size-7 shrink-0 place-items-center rounded-lg text-stone-500 transition hover:bg-white/[0.07] hover:text-stone-100"><FilePenLine className="size-3.5" /></Link>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[0.68rem]">
          <span className="inline-flex items-center gap-1.5 text-stone-400">
            <Music2 className="size-3 text-orange-400" />
            {project.daw}
          </span>
          <span className="text-stone-600">•</span>
          <span className="text-stone-400">
            {project.bpm ? project.bpm + " BPM" : "BPM —"}
          </span>
          <span className="text-stone-600">•</span>
          <span className="text-stone-400">{project.musicalKey ?? "Tono —"}</span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.055] px-2.5 py-1 text-[0.62rem] text-stone-300">
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: project.statusColor ?? "#78716c" }}
            />
            {project.statusLabel}
          </span>
          <span className="truncate text-[0.62rem] text-stone-400">
            {project.genre ?? "Sin género"}
          </span>
        </div>

        {project.tags.length > 0 ? (
          <div className="mt-3 flex min-h-5 flex-wrap gap-1.5">
            {project.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-white/[0.055] px-1.5 py-0.5 text-[0.58rem] text-stone-400"
              >
                #{tag}
              </span>
            ))}
            {project.tags.length > 3 ? (
              <span className="text-[0.58rem] text-stone-400">
                +{project.tags.length - 3}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.055] pt-3">
          <span className="text-[0.62rem] text-stone-400">
            Modificado {formatDate(project.fileModifiedAt)}
          </span>
          <div className="flex items-center gap-0.5">
            <CardAction title="Abrir proyecto" disabled={project.isMissing || isBusy} onClick={() => void run(() => openProject(project.id))}><ExternalLink className="size-3.5" /></CardAction>
            <CardAction title="Mostrar archivo" disabled={project.isMissing || isBusy} onClick={() => void run(() => revealProject(project.id))}><LocateFixed className="size-3.5" /></CardAction>
            <CardAction title="Abrir carpeta" disabled={project.isMissing || isBusy} onClick={() => void run(() => openProjectFolder(project.id))}><FolderOpen className="size-3.5" /></CardAction>
            <CardAction title="Abrir carpeta de stems" disabled={isBusy} onClick={() => void run(() => openProjectAssetFolder(project.id, "stems"))}><Music2 className="size-3.5" /></CardAction>
          </div>
        </div>
      </div>
    </article>
  );
});

function CardAction({ title, disabled, onClick, children }: { title: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" title={title} aria-label={title} disabled={disabled} onClick={onClick} className="grid size-7 place-items-center rounded-lg text-stone-500 transition hover:bg-white/[0.075] hover:text-stone-100 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30">{children}</button>;
}
