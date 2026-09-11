import {
  AudioLines, ChevronDown, ChevronLeft, ChevronRight, GitCompareArrows, ListMusic, Music2, Pause, Play,
  Repeat2, Scale, Shuffle, Trash2, Volume2, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { getPlaybackSession, savePlaybackSession } from "../../services/playback-service";
import { projectAudioUrl } from "../../services/project-service";
import { playbackSessionInput, usePlaybackStore } from "../../stores/playback-store";
import { useToastStore } from "../../stores/toast-store";
import { comparisonGains } from "../../utils/audio";
import { errorMessage } from "../../utils/errors";
import { SpectrumAnalyzerPanel } from "./SpectrumAnalyzerPanel";

export function GlobalAudioPlayer() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const comparisonBRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserARef = useRef<AnalyserNode | null>(null);
  const analyserBRef = useRef<AnalyserNode | null>(null);
  const [spectrumOpen, setSpectrumOpen] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [comparisonAUrl, setComparisonAUrl] = useState<string | null>(null);
  const [comparisonBUrl, setComparisonBUrl] = useState<string | null>(null);
  const pushToast = useToastStore((state) => state.push);
  const state = usePlaybackStore();
  const currentTrack = state.currentIndex === null ? null : state.queue[state.currentIndex] ?? null;
  const isComparing = Boolean(state.comparisonA && state.comparisonB);
  const displayTrack = isComparing
    ? (state.comparisonDeck === "a" ? state.comparisonA?.track : state.comparisonB?.track)
    : currentTrack ?? state.comparisonA?.track ?? state.comparisonB?.track;
  const primaryUrl = isComparing ? comparisonAUrl : audioUrl;

  useEffect(() => {
    let active = true;
    void getPlaybackSession()
      .then((session) => { if (active) state.restore(session); })
      .catch(() => { if (active) state.markRestored(); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    audioRef.current?.pause();
    setAudioUrl(null);
    if (!currentTrack || currentTrack.isMissing) return;
    void projectAudioUrl(currentTrack.projectId, currentTrack.fileId)
      .then((url) => { if (active) setAudioUrl(url); })
      .catch((cause) => {
        if (active) {
          state.setPlaying(false);
          pushToast({ kind: "error", title: "No se pudo cargar el audio", description: errorMessage(cause) });
        }
      });
    return () => { active = false; };
  }, [currentTrack?.fileId, currentTrack?.projectId]);

  useEffect(() => {
    let active = true;
    setComparisonAUrl(null);
    const track = state.comparisonA?.track;
    if (!track || track.isMissing) return;
    void projectAudioUrl(track.projectId, track.fileId)
      .then((url) => { if (active) setComparisonAUrl(url); })
      .catch((cause) => pushToast({ kind: "error", title: "No se pudo cargar la pista A", description: errorMessage(cause) }));
    return () => { active = false; };
  }, [state.comparisonA?.track.fileId, state.comparisonA?.track.projectId]);

  useEffect(() => {
    let active = true;
    setComparisonBUrl(null);
    const track = state.comparisonB?.track;
    if (!track || track.isMissing) return;
    void projectAudioUrl(track.projectId, track.fileId)
      .then((url) => { if (active) setComparisonBUrl(url); })
      .catch((cause) => pushToast({ kind: "error", title: "No se pudo cargar la pista B", description: errorMessage(cause) }));
    return () => { active = false; };
  }, [state.comparisonB?.track.fileId, state.comparisonB?.track.projectId]);

  useEffect(() => {
    const audio = audioRef.current;
    const comparisonB = comparisonBRef.current;
    if (!audio || !primaryUrl) return;
    if (state.isPlaying) {
      void audio.play().catch((cause) => {
        state.setPlaying(false);
        pushToast({ kind: "error", title: "No se pudo reproducir", description: errorMessage(cause) });
      });
      if (isComparing && comparisonB && comparisonBUrl) {
        comparisonB.currentTime = audio.currentTime;
        void comparisonB.play().catch(() => undefined);
      }
    } else {
      audio.pause();
      comparisonB?.pause();
    }
  }, [comparisonBUrl, isComparing, primaryUrl, state.isPlaying]);

  useEffect(() => {
    const gains = comparisonGains(state.comparisonA?.integratedLufs, state.comparisonB?.integratedLufs, state.levelMatch);
    if (audioRef.current) audioRef.current.volume = state.volume * (isComparing && state.comparisonDeck === "b" ? 0 : gains.a);
    if (comparisonBRef.current) comparisonBRef.current.volume = state.volume * (isComparing && state.comparisonDeck === "b" ? gains.b : 0);
  }, [isComparing, state.comparisonA?.integratedLufs, state.comparisonB?.integratedLufs, state.comparisonDeck, state.levelMatch, state.volume]);

  useEffect(() => {
    if (!state.isRestored) return;
    const timer = window.setTimeout(() => {
      void savePlaybackSession(playbackSessionInput()).catch(() => undefined);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [state.currentIndex, state.isRestored, state.queue, state.repeatMode, state.shuffle, state.volume]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (usePlaybackStore.getState().isRestored) {
        void savePlaybackSession(playbackSessionInput()).catch(() => undefined);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => {
    void audioContextRef.current?.close();
    audioContextRef.current = null;
    analyserARef.current = null;
    analyserBRef.current = null;
  }, []);

  useEffect(() => {
    if (displayTrack) return;
    setSpectrumOpen(false);
    void audioContextRef.current?.close();
    audioContextRef.current = null;
    analyserARef.current = null;
    analyserBRef.current = null;
  }, [displayTrack]);

  const toggleSpectrum = async () => {
    if (spectrumOpen) {
      setSpectrumOpen(false);
      return;
    }

    try {
      let audioContext = audioContextRef.current;
      if (!audioContext) {
        const primaryAudio = audioRef.current;
        const comparisonAudio = comparisonBRef.current;
        if (!primaryAudio || !comparisonAudio) throw new Error("El reproductor todavía no está listo.");

        audioContext = new AudioContext();
        const analyserA = createSpectrumAnalyser(audioContext);
        const analyserB = createSpectrumAnalyser(audioContext);
        audioContext.createMediaElementSource(primaryAudio).connect(analyserA);
        audioContext.createMediaElementSource(comparisonAudio).connect(analyserB);
        analyserA.connect(audioContext.destination);
        analyserB.connect(audioContext.destination);
        audioContextRef.current = audioContext;
        analyserARef.current = analyserA;
        analyserBRef.current = analyserB;
      }

      await audioContext.resume();
      setSpectrumOpen(true);
    } catch (cause) {
      pushToast({
        kind: "error",
        title: "No se pudo abrir el espectro",
        description: errorMessage(cause),
      });
    }
  };

  if (!displayTrack) return null;

  const seek = (seconds: number) => {
    if (audioRef.current) audioRef.current.currentTime = seconds;
    if (comparisonBRef.current) comparisonBRef.current.currentTime = seconds;
    state.setCurrentTime(seconds);
  };

  return (
    <>
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        src={primaryUrl ?? undefined}
        preload="metadata"
        onPlay={() => state.setPlaying(true)}
        onPause={() => state.setPlaying(false)}
        onTimeUpdate={(event) => state.setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => {
          const duration = Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0;
          state.setDuration(duration);
          event.currentTarget.currentTime = Math.min(state.currentTime, duration || 0);
        }}
        onEnded={() => {
          if (isComparing) {
            state.setPlaying(false);
            return;
          }
          if (state.repeatMode === "one") {
            seek(0);
            void audioRef.current?.play();
          } else {
            state.next();
          }
        }}
      />
      <audio ref={comparisonBRef} crossOrigin="anonymous" src={isComparing ? comparisonBUrl ?? undefined : undefined} preload="metadata" aria-hidden />

      {state.isQueueOpen ? (
        <aside className={["fixed right-3 z-40 flex max-h-[min(32rem,70vh)] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#1b1917] shadow-[0_8px_20px_rgba(0,0,0,0.45)] transition-[bottom] duration-200", spectrumOpen ? "bottom-[18.75rem]" : "bottom-[4.75rem]"].join(" ")} aria-label="Cola de reproducción">
          <header className="flex h-12 items-center justify-between border-b border-white/[0.07] px-4">
            <div><p className="text-sm font-medium text-stone-200">Cola</p><p className="text-[0.62rem] text-stone-400">{state.queue.length} archivos</p></div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={state.clearQueue} className="grid size-8 place-items-center rounded-lg text-stone-400 hover:bg-white/[0.055] hover:text-red-300" aria-label="Vaciar cola"><Trash2 className="size-3.5" /></button>
              <button type="button" onClick={state.toggleQueue} className="grid size-8 place-items-center rounded-lg text-stone-400 hover:bg-white/5 hover:text-stone-100" aria-label="Cerrar cola"><X className="size-4" /></button>
            </div>
          </header>
          <div className="min-h-0 overflow-y-auto p-2">
            {state.queue.map((track, index) => (
              <div key={track.projectId + ":" + track.fileId} className={["group flex items-center gap-2 rounded-lg px-2 py-2", index === state.currentIndex ? "bg-orange-400/[0.08]" : "hover:bg-white/[0.035]"].join(" ")}>
                <button type="button" onClick={() => state.playTrack(track, state.queue)} className="min-w-0 flex-1 text-left">
                  <p className={["truncate text-xs", index === state.currentIndex ? "text-orange-200" : "text-stone-300"].join(" ")}>{track.fileName}</p>
                  <p className="mt-0.5 truncate text-[0.6rem] text-stone-400">{track.projectName} · {track.category}</p>
                </button>
                <div className="flex opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                  <button type="button" disabled={index === 0} onClick={() => state.moveInQueue(index, index - 1)} className="grid size-7 place-items-center text-stone-400 disabled:opacity-20" aria-label="Subir en la cola"><ChevronDown className="size-3.5 rotate-180" /></button>
                  <button type="button" disabled={index === state.queue.length - 1} onClick={() => state.moveInQueue(index, index + 1)} className="grid size-7 place-items-center text-stone-400 disabled:opacity-20" aria-label="Bajar en la cola"><ChevronDown className="size-3.5" /></button>
                  <button type="button" onClick={() => state.removeAt(index)} className="grid size-7 place-items-center text-stone-400 hover:text-red-300" aria-label={"Quitar " + track.fileName}><X className="size-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        </aside>
      ) : null}

      {spectrumOpen ? (
        <SpectrumAnalyzerPanel
          analyser={isComparing && state.comparisonDeck === "b" ? analyserBRef.current : analyserARef.current}
          isPlaying={state.isPlaying}
          trackName={displayTrack.fileName}
          sourceLabel={isComparing ? "Deck " + state.comparisonDeck.toUpperCase() : "Salida principal"}
        />
      ) : null}

      <footer className="relative z-30 grid h-[4.75rem] shrink-0 grid-cols-[minmax(0,1fr)_minmax(18rem,2fr)_minmax(0,1fr)] items-center gap-4 border-t border-white/[0.07] bg-[color-mix(in_oklab,var(--app-sidebar)_92%,transparent)] px-4 backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-white/[0.06] text-orange-400 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.035)]"><Music2 className="size-4" /></span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-stone-100">{displayTrack.fileName}</p>
            <p className="mt-0.5 truncate text-[0.62rem] text-stone-400">{displayTrack.projectName}{isComparing ? " · Comparación " + state.comparisonDeck.toUpperCase() : ""}</p>
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-center gap-2">
            <PlayerButton active={state.shuffle} label="Aleatorio" onClick={state.toggleShuffle}><Shuffle className="size-3.5" /></PlayerButton>
            <PlayerButton label="Anterior" onClick={() => state.currentTime > 3 ? seek(0) : state.previous()}><ChevronLeft className="size-4" /></PlayerButton>
            <button type="button" disabled={!primaryUrl || (isComparing && !comparisonBUrl)} onClick={() => state.setPlaying(!state.isPlaying)} className="grid size-10 place-items-center rounded-full bg-orange-500 text-[#1b0c02] shadow-[0_2px_6px_color-mix(in_oklab,var(--color-orange-500)_25%,transparent)] transition hover:bg-orange-400 active:scale-95 disabled:opacity-35" aria-label={state.isPlaying ? "Pausar" : "Reproducir"}>
              {state.isPlaying ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
            </button>
            <PlayerButton label="Siguiente" onClick={state.next}><ChevronRight className="size-4" /></PlayerButton>
            <PlayerButton active={state.repeatMode !== "off"} label={"Repetición: " + state.repeatMode} onClick={state.cycleRepeat}><Repeat2 className="size-3.5" />{state.repeatMode === "one" ? <span className="absolute text-[0.5rem] font-bold">1</span> : null}</PlayerButton>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="w-9 text-right text-[0.58rem] text-stone-400">{formatTime(state.currentTime)}</span>
            <input type="range" min={0} max={state.duration || 0} step="0.01" value={Math.min(state.currentTime, state.duration || 0)} disabled={!primaryUrl} onChange={(event) => seek(Number(event.currentTarget.value))} className="h-1 min-w-0 flex-1 accent-orange-500" aria-label="Progreso" />
            <span className="w-9 text-[0.58rem] text-stone-400">{formatTime(state.duration)}</span>
          </div>
        </div>

        <div className="flex min-w-0 items-center justify-end gap-2">
          {isComparing ? (
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] p-0.5">
              {(["a", "b"] as const).map((deck) => (
                <button
                  key={deck}
                  type="button"
                  onClick={() => state.comparisonDeck !== deck && state.toggleComparisonDeck()}
                  className={[
                    "grid size-7 place-items-center rounded-md text-[0.62rem] font-semibold uppercase",
                    state.comparisonDeck === deck
                      ? "bg-orange-500 text-[#1b0c02]"
                      : "text-stone-400 hover:text-stone-100",
                  ].join(" ")}
                  aria-pressed={state.comparisonDeck === deck}
                >
                  {deck}
                </button>
              ))}
              <button type="button" onClick={state.toggleLevelMatch} disabled={state.comparisonA?.integratedLufs === null || state.comparisonB?.integratedLufs === null} className={["grid size-7 place-items-center rounded-md disabled:opacity-30", state.levelMatch ? "text-orange-300" : "text-stone-400"].join(" ")} title="Igualar nivel mediante LUFS" aria-pressed={state.levelMatch}><Scale className="size-3.5" /></button>
              <button type="button" onClick={state.clearComparison} className="grid size-7 place-items-center rounded-md text-stone-400 hover:text-red-300" title="Cerrar comparación"><X className="size-3.5" /></button>
            </div>
          ) : state.comparisonA || state.comparisonB ? (
            <span className="inline-flex items-center gap-1.5 text-[0.62rem] text-stone-400"><GitCompareArrows className="size-3.5" /> Asigna A y B</span>
          ) : null}
          <button type="button" onClick={() => void toggleSpectrum()} className={[
            "inline-flex h-8 items-center gap-2 rounded-lg px-2.5 text-xs",
            spectrumOpen
              ? "bg-orange-500/15 text-white"
              : "text-stone-400 hover:bg-white/[0.055] hover:text-stone-100",
          ].join(" ")} aria-expanded={spectrumOpen} aria-controls="global-spectrum" aria-label={spectrumOpen ? "Ocultar analizador de espectro" : "Mostrar analizador de espectro"} title={spectrumOpen ? "Ocultar espectro" : "Mostrar espectro"}>
            <AudioLines className="size-3.5" /><span className="hidden xl:inline">Espectro</span>
          </button>
          <button type="button" onClick={state.toggleQueue} className={[
            "inline-flex h-8 items-center gap-2 rounded-lg px-2.5 text-xs",
            state.isQueueOpen
              ? "bg-orange-500/15 text-white"
              : "text-stone-400 hover:bg-white/[0.055] hover:text-stone-100",
          ].join(" ")} aria-expanded={state.isQueueOpen}><ListMusic className="size-3.5" /> Cola</button>
          <Volume2 className="size-3.5 shrink-0 text-stone-400" />
          <input type="range" min={0} max={1} step="0.01" value={state.volume} onChange={(event) => state.setVolume(Number(event.currentTarget.value))} className="h-1 w-20 accent-orange-500" aria-label="Volumen" />
        </div>
      </footer>
    </>
  );
}

function PlayerButton({ active = false, label, onClick, children }: { active?: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={[
    "relative grid size-8 place-items-center rounded-full transition active:scale-90",
    active
      ? "bg-orange-400/10 text-white"
      : "text-stone-400 hover:bg-white/[0.055] hover:text-stone-100",
  ].join(" ")} aria-label={label} title={label}>{children}</button>;
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  return Math.floor(seconds / 60) + ":" + Math.floor(seconds % 60).toString().padStart(2, "0");
}


function createSpectrumAnalyser(audioContext: AudioContext) {
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;
  analyser.minDecibels = -96;
  analyser.maxDecibels = -12;
  analyser.smoothingTimeConstant = 0.78;
  return analyser;
}
