import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Pause,
  Play,
  RotateCcw,
  Search,
  Square,
  Subtitles,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SPECIES_LIST } from '../data/presets';
import type {
  PaceSpeed,
  SpeciesId,
  StudioState,
  YarnTone,
} from '../types/studio';

interface ControlDockProps {
  state: StudioState;
  collapsed: boolean;
  downloadReady: { url: string; filename: string } | null;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSpeciesChange: (species: SpeciesId) => void;
  onCountChange: (count: number) => void;
  onPaceChange: (pace: PaceSpeed) => void;
  onYarnToneChange: (tone: YarnTone) => void;
  onToggleMute: () => void;
  onToggleCaptions: () => void;
  onResetCamera: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onOpenSeo: () => void;
}

const PACE_OPTIONS: { id: PaceSpeed; label: string }[] = [
  { id: 'slow', label: 'Lento (3 min)' },
  { id: 'normal', label: 'Médio (1,5 min)' },
  { id: 'fast', label: 'Rápido' },
];

const TONE_OPTIONS: { id: YarnTone; label: string }[] = [
  { id: 'vivid', label: 'Forte' },
  { id: 'pastel', label: 'Clara' },
];

export function ControlDock({
  state,
  collapsed,
  downloadReady,
  onToggleCollapse,
  onTogglePlay,
  onRestart,
  onSpeciesChange,
  onCountChange,
  onPaceChange,
  onYarnToneChange,
  onToggleMute,
  onToggleCaptions,
  onResetCamera,
  onStartRecording,
  onStopRecording,
  onOpenSeo,
}: ControlDockProps) {
  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(940px,95vw)] transition-transform duration-300 ease-out pointer-events-none ${
        collapsed ? 'translate-y-[calc(100%-32px)]' : 'translate-y-0'
      }`}
    >
      <div className="flex justify-center mb-1.5">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-xl bg-[#fff8ec]/95 border border-b-0 border-[#e2cfaf] text-xs font-bold text-[#5d4732] hover:text-[#2b1d12] shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#c94b32]"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Mostrar Controles</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Ocultar Controles (H)</span>
            </>
          )}
        </button>
      </div>

      <div className="pointer-events-auto bg-[#fff8ec]/95 border border-[#e2cfaf] rounded-2xl shadow-lg p-3 sm:p-4 flex flex-col gap-3">
        {/* Top row: Playback, recording & scene utilities */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#c94b32] hover:bg-[#b03c25] text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c94b32]"
            >
              {state.isPlaying && state.phase !== 'finale' ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>
                    {state.phase === 'finale' ? 'Assistir de Novo' : 'Reproduzir'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#f3e4cb] hover:bg-[#ead4b2] text-[#3b2a1c] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#c94b32]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Recomeçar</span>
            </button>

            {state.isRecording ? (
              <button
                type="button"
                onClick={onStopRecording}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2b1d12] hover:bg-[#1a110a] text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#c94b32]"
              >
                <Square className="w-3.5 h-3.5 fill-current text-[#ff5c5c]" />
                <span>Parar e Salvar Vídeo</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartRecording}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2c8c56] hover:bg-[#237346] text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c8c56]"
              >
                <Video className="w-4 h-4" />
                <span>Gravar Vídeo Kids (16:9)</span>
              </button>
            )}

            {downloadReady && !state.isRecording && (
              <a
                href={downloadReady.url}
                download={downloadReady.filename}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2574b8] hover:bg-[#1d5e96] text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Vídeo</span>
              </a>
            )}

            <button
              type="button"
              onClick={onOpenSeo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3b2a1c] hover:bg-[#2a1d12] text-[#fff8ec] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3b2a1c]"
            >
              <Search className="w-4 h-4" />
              <span>SEO YouTube</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleCaptions}
              title="Mostrar ou ocultar legendas educativas"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                state.showCaptions
                  ? 'bg-[#e8d5b7] text-[#3b2a1c]'
                  : 'bg-[#f6ecdc] text-[#7a6148] hover:text-[#3b2a1c]'
              }`}
            >
              <Subtitles className="w-4 h-4" />
              <span>Legendas</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title="Ativar ou silenciar música e efeitos"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                !state.muted
                  ? 'bg-[#e8d5b7] text-[#3b2a1c]'
                  : 'bg-[#f6ecdc] text-[#7a6148] hover:text-[#3b2a1c]'
              }`}
            >
              {state.muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              <span>{state.muted ? 'Mudo' : 'Som'}</span>
            </button>

            <button
              type="button"
              onClick={onResetCamera}
              title="Centralizar câmera"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#f6ecdc] hover:bg-[#ead4b2] text-[#3b2a1c] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>Enquadrar</span>
            </button>
          </div>
        </div>

        {/* Bottom row: Species, count (1..8), and pace */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#ebd9bc]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-[#755c42] mr-1 whitespace-nowrap">
              Espécie:
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#f2e4cd]">
              {SPECIES_LIST.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onSpeciesChange(sp.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    state.species === sp.id
                      ? 'bg-[#3b2a1c] text-[#fff8ec]'
                      : 'text-[#5d4732] hover:bg-[#e5d1b1]'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#5d4732] whitespace-nowrap">
              <span>Bichinhos:</span>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={state.count}
                onChange={(e) => onCountChange(Number(e.target.value))}
                className="w-20 accent-[#c94b32] cursor-pointer"
              />
              <span className="tabular-nums text-[#3b2a1c] w-4 text-center">
                {state.count}
              </span>
            </label>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#f2e4cd]">
              {PACE_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onPaceChange(p.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    state.pace === p.id
                      ? 'bg-white text-[#3b2a1c] shadow-xs'
                      : 'text-[#6d5640] hover:text-[#3b2a1c]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5">
              <span className="text-xs font-bold text-[#755c42] whitespace-nowrap">
                Tecido:
              </span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#f2e4cd]">
                {TONE_OPTIONS.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => onYarnToneChange(tone.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      state.yarnTone === tone.id
                        ? 'bg-white text-[#3b2a1c] shadow-xs'
                        : 'text-[#6d5640] hover:text-[#3b2a1c]'
                    }`}
                  >
                    {tone.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
