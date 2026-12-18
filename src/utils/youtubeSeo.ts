import {
  ANIMAL_COLORS,
  CUP_DESIGNS,
  LATTE_ART_LIST,
  PACE_DURATIONS,
  SPECIES_LIST,
} from '../data/presets';
import type { PaceSpeed, SpeciesId } from '../types/studio';

export interface YouTubeSeoPackage {
  titles: string[];
  description: string;
  tags: string[];
  hashtags: string[];
  thumbnailHeadline: string;
  suggestedFilename: string;
  totalDurationLabel: string;
}

function formatTimestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function generateYouTubeSeoPackage(params: {
  species: SpeciesId;
  count: number;
  pace: PaceSpeed;
  latteArtLabels?: string[];
}): YouTubeSeoPackage {
  const { species, count, pace, latteArtLabels } = params;
  const speciesMeta =
    SPECIES_LIST.find((s) => s.id === species) ?? SPECIES_LIST[0];
  const spSingle = speciesMeta.label;
  const spPlural = speciesMeta.plural;
  const spSingleLower = spSingle.toLowerCase();
  const spPluralLower = spPlural.toLowerCase();
  const timing = PACE_DURATIONS[pace];

  const activeColors = ANIMAL_COLORS.slice(0, count);
  const activeCups = CUP_DESIGNS.slice(0, count);
  const activeLatte = activeCups.map((_, i) =>
    latteArtLabels && latteArtLabels[i]
      ? latteArtLabels[i]
      : LATTE_ART_LIST[i % LATTE_ART_LIST.length].label,
  );

  const titles = [
    `${count} ${spPlural} de Crochê Coloridos e Copos Divertidos | Aprendendo Cores para Crianças`,
    `Contando de 1 a ${count} com ${spPlural} Amigurumi e Café Latte Art | YouTube Kids`,
    `Qual Copo Cada ${spSingle} Vai Abraçar? Cores do Arco-Íris em 3D para Crianças!`,
  ];

  // Build accurate chapter timestamps matching 4-phase Choreography timing
  let cursor = 0.25;
  const chapterLines: string[] = [`00:00 Início · Conheça os ${count} ${spPlural}!`];
  for (let i = 0; i < count; i++) {
    chapterLines.push(
      `${formatTimestamp(cursor)} ${i + 1}. ${spSingle} ${activeColors[i].name}`,
    );
    cursor += i < count - 1 ? timing.animalInterval : timing.pauseBetween;
  }

  chapterLines.push(
    `${formatTimestamp(cursor)} Hora dos Copos Coloridos!`,
  );
  cursor += 0.35;

  for (let i = 0; i < count; i++) {
    chapterLines.push(
      `${formatTimestamp(cursor)} Copo ${activeCups[i].title}`,
    );
    cursor += timing.cupInterval;
  }

  // Wait for final cup drop landing (~0.65s) before milk pouring begins
  cursor += 0.65;
  chapterLines.push(
    `${formatTimestamp(cursor)} Hora do Leite Quentinho e Latte Art!`,
  );

  for (let i = 0; i < count; i++) {
    chapterLines.push(
      `${formatTimestamp(cursor)} Leite e Desenho no Café: ${activeLatte[i]} (${activeCups[i].title})`,
    );
    cursor += timing.pourDuration;
  }

  const finaleAt = cursor;
  chapterLines.push(
    `${formatTimestamp(finaleAt)} Grande Final · Todos os ${count} ${spPlural} com seus cafés desenhados!`,
  );

  const totalSecs = Math.ceil(finaleAt + timing.finaleHold);
  const totalDurationLabel = formatTimestamp(totalSecs);

  const colorListLine = activeColors.map((c) => c.name).join(', ');
  const cupListLine = activeCups
    .map((cup, idx) => `${idx + 1}. ${cup.title} (Latte Art: ${activeLatte[idx]})`)
    .join('\n');

  const hashtags = [
    '#YouTubeKids',
    '#AprenderAsCores',
    `#${spPlural.replace(/\s+/g, '')}`,
    '#CrocheInfantil',
    '#VideoEducativo',
  ];

  const description = [
    `Venha aprender as cores do arco-íris e contar de 1 a ${count} com ${count} ${spPluralLower} de crochê super fofos em 3D!`,
    `Neste vídeo calmo e educativo para crianças, cada ${spSingleLower} colorido chega na mesa, recebe um copo com textura diferente e depois vê o leite quentinho ser derramado no café para formar desenhos lindos igual de cafeteria!`,
    '',
    `Cores deste episódio (${count} ${spPluralLower}):`,
    colorListLine,
    '',
    'Copos e desenhos no café:',
    cupListLine,
    '',
    'Capítulos do Vídeo:',
    ...chapterLines,
    '',
    'Ideal para crianças pequenas, bebês e famílias aprenderem cores, números, texturas e música de forma leve e divertida.',
    '',
    hashtags.join(' '),
  ].join('\n');

  // Build tags within YouTube Studio 500-character limit
  const candidateTags = [
    'youtube kids',
    'video infantil',
    'aprender as cores',
    `contar de 1 a ${count}`,
    `${spPluralLower} de crochê`,
    `${spSingleLower} colorido`,
    'bichinhos de crochê',
    'amigurumi 3d',
    'cores do arco iris para crianças',
    'desenho infantil educativo',
    'copos coloridos',
    'latte art desenho no cafe',
    'video educativo bebe',
    'brinquedos de croche',
    'musica infantil',
    'aprender os numeros',
  ];

  const tags: string[] = [];
  let charBudget = 0;
  for (const tag of candidateTags) {
    const addition = tags.length === 0 ? tag.length : tag.length + 1; // + comma
    if (charBudget + addition <= 485) {
      tags.push(tag);
      charBudget += addition;
    }
  }

  const thumbnailHeadline = `${count} ${spPlural.toUpperCase()} + ${count} COPOS!`;
  const suggestedFilename = `${count}-${spPluralLower
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')}-croche-youtube-kids.webm`;

  return {
    titles,
    description,
    tags,
    hashtags,
    thumbnailHeadline,
    suggestedFilename,
    totalDurationLabel,
  };
}
