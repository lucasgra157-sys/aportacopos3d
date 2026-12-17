import {
  Camera,
  Check,
  Copy,
  Download,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { PaceSpeed, SpeciesId } from '../types/studio';
import { generateYouTubeSeoPackage } from '../utils/youtubeSeo';

interface YouTubeSeoModalProps {
  open: boolean;
  species: SpeciesId;
  count: number;
  pace: PaceSpeed;
  latteArtLabels: string[];
  onCaptureThumbnail: (headline?: string) => string;
  onClose: () => void;
}

type CopyKey = 'title' | 'description' | 'tags' | 'all' | 'filename' | null;

export function YouTubeSeoModal({
  open,
  species,
  count,
  pace,
  latteArtLabels,
  onCaptureThumbnail,
  onClose,
}: YouTubeSeoModalProps) {
  const pkg = useMemo(
    () =>
      generateYouTubeSeoPackage({
        species,
        count,
        pace,
        latteArtLabels,
      }),
    [species, count, pace, latteArtLabels],
  );

  const [selectedTitleIdx, setSelectedTitleIdx] = useState(0);
  const [title, setTitle] = useState(pkg.titles[0]);
  const [description, setDescription] = useState(pkg.description);
  const [tags, setTags] = useState<string[]>(pkg.tags);
  const [newTag, setNewTag] = useState('');
  const [thumbHeadline, setThumbHeadline] = useState(pkg.thumbnailHeadline);
  const [showThumbHeadline, setShowThumbHeadline] = useState(true);
  const [thumbDataUrl, setThumbDataUrl] = useState('');
  const [copied, setCopied] = useState<CopyKey>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedTitleIdx(0);
    setTitle(pkg.titles[0]);
    setDescription(pkg.description);
    setTags(pkg.tags);
    setThumbHeadline(pkg.thumbnailHeadline);
    const dataUrl = onCaptureThumbnail(
      showThumbHeadline ? pkg.thumbnailHeadline : undefined,
    );
    setThumbDataUrl(dataUrl);
  }, [open, pkg]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const tagsString = tags.join(', ');
  const tagsCharCount = tagsString.length;

  const copyText = async (text: string, key: CopyKey) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => {
        setCopied((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      // Clipboard fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(key);
      window.setTimeout(() => {
        setCopied((curr) => (curr === key ? null : curr));
      }, 1800);
    }
  };

  const handleSelectPresetTitle = (idx: number) => {
    setSelectedTitleIdx(idx);
    setTitle(pkg.titles[idx]);
  };

  const handleAddTag = () => {
    const cleaned = newTag.trim().toLowerCase();
    if (!cleaned || tags.includes(cleaned)) {
      setNewTag('');
      return;
    }
    const nextStr = [...tags, cleaned].join(', ');
    if (nextStr.length > 500) return;
    setTags((prev) => [...prev, cleaned]);
    setNewTag('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleRefreshThumbnail = (withText = showThumbHeadline) => {
    const url = onCaptureThumbnail(withText ? thumbHeadline : undefined);
    setThumbDataUrl(url);
  };

  const handleCopyAll = () => {
    const fullBundle = [
      `TÍTULO:\n${title}`,
      `ARQUIVO RECOMENDADO:\n${pkg.suggestedFilename}`,
      `DESCRIÇÃO:\n${description}`,
      `TAGS:\n${tagsString}`,
    ].join('\n\n----------------------------------------\n\n');
    void copyText(fullBundle, 'all');
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-[#1f150c]/60 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seo-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#fff8ec] border border-[#dfc8a2] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[#3b2a1c]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#ead6b5] bg-[#fdf3e1]">
          <div>
            <h2
              id="seo-modal-title"
              className="font-display text-xl font-bold text-[#3b2a1c]"
            >
              SEO Pronto para YouTube
            </h2>
            <p className="text-xs font-semibold text-[#6d5640] mt-0.5 tabular-nums">
              {count} bichinhos · Duração estimada {pkg.totalDurationLabel} ·
              Capítulos e tags prontos para colar no YouTube Studio
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2c8c56] hover:bg-[#237346] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copied === 'all' ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Pacote Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Tudo</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela de SEO"
              className="p-2 rounded-xl bg-[#f1e1c5] hover:bg-[#e4cea9] text-[#3b2a1c] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Title, Description, Tags */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* Title Section */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="yt-seo-title-input"
                  className="text-sm font-bold text-[#3b2a1c]"
                >
                  Título do Vídeo
                </label>
                <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                  <span
                    className={
                      title.length > 100
                        ? 'text-[#b23222]'
                        : title.length >= 50 && title.length <= 80
                          ? 'text-[#247a49]'
                          : 'text-[#6d5640]'
                    }
                  >
                    {title.length}/100 caracteres
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText(title, 'title')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f2e4cd] hover:bg-[#e6d2b0] text-[#3b2a1c] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copied === 'title' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#247a49]" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Título</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {pkg.titles.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectPresetTitle(idx)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      selectedTitleIdx === idx
                        ? 'bg-[#3b2a1c] text-[#fff8ec]'
                        : 'bg-[#f2e4cd] text-[#5d4732] hover:bg-[#e6d2b0]'
                    }`}
                  >
                    Opção {idx + 1}
                  </button>
                ))}
              </div>

              <input
                id="yt-seo-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#dec7a0] text-sm font-bold text-[#3b2a1c] focus:outline-2 focus:outline-[#c94b32]"
              />
            </section>

            {/* Description with Auto-Chapters */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="yt-seo-desc-input"
                  className="text-sm font-bold text-[#3b2a1c]"
                >
                  Descrição com Capítulos Automáticos
                </label>
                <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                  <span className="text-[#6d5640]">
                    {description.length}/5000 caracteres
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText(description, 'description')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f2e4cd] hover:bg-[#e6d2b0] text-[#3b2a1c] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copied === 'description' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#247a49]" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Descrição</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <textarea
                id="yt-seo-desc-input"
                rows={9}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#dec7a0] text-xs sm:text-sm leading-relaxed font-medium text-[#3b2a1c] focus:outline-2 focus:outline-[#c94b32]"
              />
            </section>

            {/* Tags Section */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#3b2a1c]">
                  Tags do YouTube Studio
                </span>
                <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                  <span
                    className={
                      tagsCharCount > 500
                        ? 'text-[#b23222]'
                        : 'text-[#6d5640]'
                    }
                  >
                    {tagsCharCount}/500 caracteres
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText(tagsString, 'tags')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f2e4cd] hover:bg-[#e6d2b0] text-[#3b2a1c] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copied === 'tags' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#247a49]" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Tags</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-white border border-[#dec7a0]">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f4e7d2] text-xs font-bold text-[#4a3523]"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      aria-label={`Remover tag ${tag}`}
                      className="text-[#7d634a] hover:text-[#b23222] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="Adicionar tag personalizada..."
                  className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#dec7a0] text-xs font-semibold text-[#3b2a1c] focus:outline-2 focus:outline-[#c94b32]"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#f2e4cd] hover:bg-[#e6d2b0] text-xs font-bold text-[#3b2a1c] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>
            </section>
          </div>

          {/* Right Column: Thumbnail Generator + Search Preview + YouTube Kids Checklist */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* 16:9 Thumbnail Capture */}
            <section className="p-4 rounded-2xl bg-[#fdf3e1] border border-[#e5d0ad] flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#3b2a1c]">
                  Thumbnail 16:9 (1280×720)
                </h3>
                <button
                  type="button"
                  onClick={() => handleRefreshThumbnail(showThumbHeadline)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f2e4cd] hover:bg-[#e6d2b0] text-xs font-bold text-[#3b2a1c] cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Recapturar</span>
                </button>
              </div>

              <div className="aspect-video w-full rounded-xl overflow-hidden bg-[#e8d6b7] border border-[#dec7a0]">
                {thumbDataUrl ? (
                  <img
                    src={thumbDataUrl}
                    alt="Prévia da miniatura 16:9 do vídeo"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-[#6d5640]">
                    Gerando miniatura da cena 3D...
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={thumbHeadline}
                  onChange={(e) => setThumbHeadline(e.target.value)}
                  disabled={!showThumbHeadline}
                  placeholder="Texto grande na miniatura..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-[#dec7a0] text-xs font-bold text-[#3b2a1c] disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = !showThumbHeadline;
                    setShowThumbHeadline(next);
                    handleRefreshThumbnail(next);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                    showThumbHeadline
                      ? 'bg-[#3b2a1c] text-[#fff8ec]'
                      : 'bg-[#f2e4cd] text-[#5d4732]'
                  }`}
                >
                  {showThumbHeadline ? 'Texto Ativo' : 'Sem Texto'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRefreshThumbnail(showThumbHeadline)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#f2e4cd] hover:bg-[#e6d2b0] text-xs font-bold text-[#3b2a1c] cursor-pointer whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Atualizar Foto 3D</span>
                </button>
                {thumbDataUrl && (
                  <a
                    href={thumbDataUrl}
                    download={pkg.suggestedFilename.replace('.webm', '-thumb.png')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#2574b8] hover:bg-[#1d5e96] text-xs font-bold text-white whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar PNG</span>
                  </a>
                )}
              </div>
            </section>

            {/* YouTube Search Preview */}
            <section className="p-4 rounded-2xl bg-white border border-[#dec7a0] flex flex-col gap-2">
              <div className="text-xs font-bold text-[#6d5640]">
                Prévia na Busca do YouTube
              </div>
              <div className="text-sm font-bold text-[#1a56b0] leading-snug line-clamp-2">
                {title || 'Título do seu vídeo'}
              </div>
              <div className="text-xs text-[#6d5640] tabular-nums">
                Duração: {pkg.totalDurationLabel} · Conteúdo para crianças
              </div>
              <p className="text-xs text-[#4f3d2c] leading-relaxed line-clamp-2">
                {description}
              </p>
            </section>

            {/* Filename & YouTube Kids Checklist */}
            <section className="p-4 rounded-2xl bg-[#fdf3e1] border border-[#e5d0ad] flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#3b2a1c]">
                  Nome do Arquivo SEO
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(pkg.suggestedFilename, 'filename')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#f2e4cd] hover:bg-[#e6d2b0] font-bold text-[#3b2a1c] cursor-pointer"
                >
                  {copied === 'filename' ? (
                    <>
                      <Check className="w-3 h-3 text-[#247a49]" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-white border border-[#dec7a0] font-mono text-[11px] text-[#4a3523] truncate">
                {pkg.suggestedFilename}
              </div>

              <div className="pt-1 border-t border-[#e5d0ad] flex flex-col gap-1.5 text-[#5d4732] font-semibold">
                <div className="font-bold text-[#3b2a1c]">
                  Checklist YouTube Studio
                </div>
                <div>· Marcar opção "Sim, é conteúdo para crianças"</div>
                <div>· Categoria recomendada: Educação ou Entretenimento</div>
                <div>· Idioma do vídeo: Português (Brasil)</div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
