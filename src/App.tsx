import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { YouTubeSeoModal } from './components/YouTubeSeoModal';
import { SPECIES_LIST } from './data/presets';
import { CrochetStageManager } from './three/CrochetStageManager';
import type {
  PaceSpeed,
  SpeciesId,
  StudioState,
  YarnTone,
} from './types/studio';

const INITIAL_STATE: StudioState = {
  species: 'sapo',
  count: 8,
  pace: 'slow',
  yarnTone: 'vivid',
  phase: 'adding-animals',
  isPlaying: true,
  isRecording: false,
  muted: false,
  showCaptions: true,
  animalsShown: 0,
  cupsShown: 0,
  lattesDone: 0,
  activeIndex: -1,
  caption: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<CrochetStageManager | null>(null);

  const [state, setState] = useState<StudioState>(INITIAL_STATE);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [seoOpen, setSeoOpen] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);
  const [downloadReady, setDownloadReady] = useState<{
    url: string;
    filename: string;
  } | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const manager = new CrochetStageManager(el, {
      onStateChange: (nextState) => {
        setState(nextState);
      },
      onRecordingComplete: (blobUrl, filename) => {
        setDownloadReady((prev) => {
          if (prev) URL.revokeObjectURL(prev.url);
          return { url: blobUrl, filename };
        });
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      },
      onContextError: (msg) => {
        setContextError(msg);
      },
    });
    managerRef.current = manager;

    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === ' ') {
        e.preventDefault();
        managerRef.current?.togglePlayPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTogglePlay = useCallback(() => {
    managerRef.current?.togglePlayPause();
  }, []);

  const handleRestart = useCallback(() => {
    managerRef.current?.restartSequence();
  }, []);

  const handleSpeciesChange = useCallback((species: SpeciesId) => {
    managerRef.current?.setSpecies(species);
  }, []);

  const handleCountChange = useCallback((count: number) => {
    managerRef.current?.setCount(count);
  }, []);

  const handlePaceChange = useCallback((pace: PaceSpeed) => {
    managerRef.current?.setPace(pace);
  }, []);

  const handleYarnToneChange = useCallback((tone: YarnTone) => {
    managerRef.current?.setYarnTone(tone);
  }, []);

  const handleToggleMute = useCallback(() => {
    managerRef.current?.setMuted(!state.muted);
  }, [state.muted]);

  const handleToggleCaptions = useCallback(() => {
    managerRef.current?.setShowCaptions(!state.showCaptions);
  }, [state.showCaptions]);

  const handleResetCamera = useCallback(() => {
    managerRef.current?.resetCameraView();
  }, []);

  const handleStartRecording = useCallback(() => {
    managerRef.current?.startRecording(true);
  }, []);

  const handleStopRecording = useCallback(() => {
    managerRef.current?.stopRecording();
  }, []);

  const speciesMeta =
    SPECIES_LIST.find((s) => s.id === state.species) ?? SPECIES_LIST[0];

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#efe2ca]">
      {/* Isolated WebGL canvas container */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Cena 3D com bichinhos de crochê coloridos e copos com texturas e desenhos"
      />

      {/* Minimal top-left studio header (no backdrop-filter, no pill clusters) */}
      <header className="fixed top-4 left-4 z-10 pointer-events-none max-w-[min(420px,calc(100vw-32px))] bg-[#fff8ec]/92 border border-[#e2cfaf] rounded-2xl px-4 py-2.5 shadow-sm">
        <h1 className="font-display text-lg sm:text-xl font-bold text-[#3b2a1c] leading-tight">
          Bichinhos de Crochê · Vídeo Kids
        </h1>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6d5640] tabular-nums">
          <span>
            {state.animalsShown}/{state.count} {speciesMeta.plural}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {state.cupsShown}/{state.count} copos
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {state.lattesDone}/{state.count} cafés
          </span>
          {state.isRecording && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#c94b32] font-bold">Gravando 16:9</span>
            </>
          )}
        </div>
      </header>

      {/* WebGL context error notice if triggered */}
      {contextError && (
        <div className="fixed top-4 right-4 z-30 bg-[#fff3ed] border border-[#e5a99c] text-[#8a2617] text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm">
          {contextError}
        </div>
      )}

      {/* Kid-friendly animated learning caption positioned above the bottom dock */}
      {state.showCaptions && state.caption && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-10 pointer-events-none transition-all duration-300 ${
            dockCollapsed ? 'bottom-14' : 'bottom-40 sm:bottom-36'
          } w-[min(520px,92vw)]`}
        >
          <div
            className="bg-[#fff8ec]/95 rounded-2xl px-4 py-2.5 shadow-md border-2 flex items-center gap-3"
            style={{ borderColor: state.caption.accentColor }}
          >
            {state.caption.number > 0 && (
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-display text-lg font-bold shrink-0 tabular-nums"
                style={{ backgroundColor: state.caption.accentColor }}
              >
                {state.caption.number}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-display text-base sm:text-lg font-bold text-[#3b2a1c] leading-tight truncate">
                {state.caption.title}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#6d5640] truncate">
                {state.caption.subtitle}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible bottom control dock */}
      <ControlDock
        state={state}
        collapsed={dockCollapsed}
        downloadReady={downloadReady}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        onTogglePlay={handleTogglePlay}
        onRestart={handleRestart}
        onSpeciesChange={handleSpeciesChange}
        onCountChange={handleCountChange}
        onPaceChange={handlePaceChange}
        onYarnToneChange={handleYarnToneChange}
        onToggleMute={handleToggleMute}
        onToggleCaptions={handleToggleCaptions}
        onResetCamera={handleResetCamera}
        onStartRecording={handleStartRecording}
        onStopRecording={handleStopRecording}
        onOpenSeo={() => setSeoOpen(true)}
      />

      {/* Ready-to-use YouTube Video SEO Studio modal */}
      <YouTubeSeoModal
        open={seoOpen}
        species={state.species}
        count={state.count}
        pace={state.pace}
        latteArtLabels={managerRef.current?.getCupLatteLabels() ?? []}
        onCaptureThumbnail={(headline) =>
          managerRef.current?.captureThumbnailDataUrl(headline) ?? ''
        }
        onClose={() => setSeoOpen(false)}
      />
    </main>
  );
}
