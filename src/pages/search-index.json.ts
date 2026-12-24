import type { APIRoute } from 'astro';
import { CURRICULUM, getChapterHref, getPublishedSheets } from '../data/curriculum';
import { GLOSSARY_ENTRIES } from '../data/glossary';
import { FEATURED_MATCHES } from '../data/matches';
import { LOCAL_DATASETS } from '../data/datasets';
import type { EntityId } from '../data/entities';
import type { SearchIndexItem, SearchIndexPayload } from '../lib/search';
import rolesDossier from '../../public/data/cap3-roles/roles_dossier.json';
import wikimediaManifest from '../../public/assets/wikimedia-manifest.json';

import { withBase } from '../lib/paths';

interface RawRoleEntry {
  role_id: string;
  pos_group: string;
  pos_label_es: string;
  role_short: string;
  role_name_es: string;
  player_name: string;
  team: string;
  competition: string;
  entity: EntityId;
  minutes_played: number;
  matches_count: number;
  peer_group_n: number;
  radar: Array<{ label_es: string; percentile: number; raw_p90: number; unit: string }>;
  anatomy: {
    function_es: string;
    dressing_room_es: string;
    trap_es: string;
  };
}

export const prerender = true;

export const GET: APIRoute = () => {
  const items: SearchIndexItem[] = [];

  // 1. Fichas del cuaderno (17)
  for (const sheet of getPublishedSheets()) {
    items.push({
      id: `sheet:${sheet.slug}`,
      kind: 'sheet',
      title: sheet.title,
      subtitle: `Capítulo ${sheet.chapterCode} · ${sheet.chapterTitle}`,
      description: sheet.summary,
      href: withBase(`/cuaderno/${sheet.slug}`),
      badge: sheet.order,
      tags: sheet.metrics ?? [],
      keywords: [
        sheet.shortTitle,
        sheet.order,
        `cap ${sheet.chapterCode}`,
        sheet.chapterTitle,
        ...(sheet.metrics ?? []),
        ...(sheet.keywords ?? []),
      ].join(' '),
    });
  }

  // 2. Roles y futbolistas reales del Dosier (21)
  const roles = rolesDossier.roles as RawRoleEntry[];
  for (const r of roles) {
    const peak = [...r.radar].sort((a, b) => b.percentile - a.percentile)[0];
    const peakTag = peak ? `P${peak.percentile} ${peak.label_es}` : r.pos_group;
    items.push({
      id: `role:${r.role_id}`,
      kind: 'role',
      title: r.player_name,
      subtitle: `${r.role_name_es} · ${r.team} (${r.competition})`,
      description: r.anatomy.function_es,
      trap: r.anatomy.trap_es,
      href: withBase(`/cuaderno/roles/dosier-global-de-roles?role=${encodeURIComponent(r.role_id)}`),
      badge: r.pos_group,
      roleId: r.role_id,
      entity: r.entity,
      sheetRef: {
        order: '3.3',
        href: withBase(`/cuaderno/roles/dosier-global-de-roles?role=${encodeURIComponent(r.role_id)}`),
      },
      tags: [
        r.pos_label_es,
        `${r.matches_count} PJ · ${Math.round(r.minutes_played)}'`,
        peakTag,
      ],
      keywords: [
        r.role_id,
        r.role_short,
        r.role_name_es,
        r.pos_group,
        r.pos_label_es,
        r.team,
        r.competition,
        r.anatomy.dressing_room_es,
      ].join(' '),
    });
  }

  // 3. Glosario de métricas (35)
  for (const g of GLOSSARY_ENTRIES) {
    items.push({
      id: `glossary:${g.id}`,
      kind: 'glossary',
      title: g.term,
      subtitle: `${g.category} · Cap ${g.chapterCode}`,
      description: g.definition,
      trap: g.trap,
      href: withBase(`/glosario?q=${encodeURIComponent(g.term)}`),
      badge: `Ficha ${g.sheetOrder}`,
      sheetRef: { order: g.sheetOrder, href: g.sheetHref },
      tags: [g.category, `Capítulo ${g.chapterCode}`],
      keywords: `${g.category} ficha ${g.sheetOrder} cap ${g.chapterCode} glosario`,
    });
  }

  // 4. Videoteca y partidos reales (9)
  for (const m of FEATURED_MATCHES) {
    const matchTitle = m.awayTeam ? `${m.homeTeam} ${m.score} ${m.awayTeam}` : m.homeTeam;
    const entities = [m.homeEntity, m.awayEntity].filter((e): e is EntityId => Boolean(e));
    const firstSheet = m.sheets[0];
    const firstVideo = m.videoLinks[0];
    items.push({
      id: `match:${m.id}`,
      kind: 'match',
      title: matchTitle,
      subtitle: `${m.competition} · ${m.date}`,
      description: m.whatToWatch,
      href: withBase(`/videoteca?q=${encodeURIComponent(m.matchId)}`),
      badge: m.matchId,
      entities,
      sheetRef: firstSheet,
      videoUrl: firstVideo?.url,
      videoLabel: firstVideo?.label,
      tags: [m.provider, `ID ${m.matchId}`, `Cap ${m.chapterCode}`],
      keywords: [
        m.homeTeam,
        m.awayTeam,
        m.competition,
        m.matchId,
        m.provider,
        ...m.sheets.map((s) => `ficha ${s.order}`),
      ].join(' '),
    });
  }

  // 5. Datasets JSON locales (13)
  for (const ds of LOCAL_DATASETS) {
    items.push({
      id: `dataset:${ds.id}`,
      kind: 'dataset',
      title: ds.name,
      subtitle: `${ds.contextLabel} · ${ds.providerLabel}`,
      description: ds.coverage,
      href: ds.publicUrl,
      badge: 'JSON',
      entities: ds.entities,
      sheetRef: ds.sheets[0],
      tags: [ds.standard, ...(ds.sizeLabel ? [ds.sizeLabel] : [])],
      keywords: `${ds.publicUrl} ${ds.providerLabel} ${ds.standard} dataset json datos`,
    });
  }

  // 6. Páginas principales, capítulos y legales (contadores dinámicos)
  const glossCount = GLOSSARY_ENTRIES.length;
  const matchCount = FEATURED_MATCHES.length;
  const datasetCount = LOCAL_DATASETS.length;
  const svgCount = wikimediaManifest.assets.length;
  const publishedCount = getPublishedSheets().length;

  const chapterPages: SearchIndexItem[] = CURRICULUM.map((ch) => ({
    id: `page:chapter-${ch.code}`,
    kind: 'page',
    title: `Capítulo ${ch.code} · ${ch.title}`,
    subtitle: `${ch.sheets.length} fichas · ${ch.scopeTag}`,
    description: ch.summary,
    href: getChapterHref(ch.slug),
    badge: `Cap ${ch.code}`,
    tags: [`${ch.sheets.length} fichas`, ch.scopeTag],
    keywords: [
      `capitulo ${ch.code}`,
      `cap ${ch.code}`,
      `chapter ${ch.number}`,
      ch.slug,
      ch.title,
      ch.scopeTag,
      ch.centralQuestion,
    ].join(' '),
  }));

  const corePages: SearchIndexItem[] = [
    {
      id: 'page:home',
      kind: 'page',
      title: 'Portada del cuaderno',
      subtitle: 'xTactica · Prefacio y secciones',
      description: 'Prefacio del cuaderno y acceso directo al índice de capítulos, glosario, videoteca y metodología sobre StatsBomb 120×80.',
      href: withBase('/'),
      badge: 'Inicio',
      keywords: 'inicio portada home prefacio secciones acerca sobre autor cuaderno xtactica',
    },
    {
      id: 'page:capitulos',
      kind: 'page',
      title: 'Capítulos del cuaderno',
      subtitle: `${CURRICULUM.length} capítulos · ${publishedCount} fichas ordenadas`,
      description: 'Índice estructurado de los 4 capítulos con preguntas guía, conteos reales y acceso a las 22 fichas.',
      href: withBase('/capitulos'),
      badge: `${CURRICULUM.length} Cap.`,
      keywords: 'capitulos indice recorrido cuaderno modulos fichas',
    },
    ...chapterPages,
    {
      id: 'page:glosario',
      kind: 'page',
      title: 'Glosario de métricas',
      subtitle: `${glossCount} conceptos + convenciones de símbolos`,
      description: 'Definiciones operativas de todos los conceptos espaciales, estructurales, de roles y momentos del juego.',
      href: withBase('/glosario'),
      badge: String(glossCount),
      keywords: 'glosario definiciones simbolos siglas n p90 npxg xa z14 ppda padj abp',
    },
    {
      id: 'page:videoteca',
      kind: 'page',
      title: 'Videoteca de partidos',
      subtitle: `${matchCount} partidos verificados + pool de 424 partidos`,
      description: 'Índice de partidos reales citados con match_id verificable, qué observar y enlaces oficiales de vídeo.',
      href: withBase('/videoteca'),
      badge: `${matchCount} PJ`,
      keywords: 'videoteca videos partidos resumenes youtube match_id highlights',
    },
    {
      id: 'page:fuentes',
      kind: 'page',
      title: 'Metodología y fuentes',
      subtitle: `Estándar 120×80 · ${datasetCount} JSON · Bibliografía`,
      description: 'Plano StatsBomb 120×80, tabla de datasets locales verificados y bibliografía táctica y académica.',
      href: withBase('/fuentes'),
      badge: `${datasetCount} JSON`,
      keywords: 'fuentes metodologia bibliografia datasets estandar statsbomb',
    },
    {
      id: 'page:atribuciones',
      kind: 'page',
      title: 'Atribuciones y licencias',
      subtitle: `Datos abiertos · ${roles.length} retratos · ${svgCount} SVG · OSS`,
      description: 'Créditos y licencias de StatsBomb, Metrica, Wikimedia Commons, fotografías de futbolistas y software libre.',
      href: withBase('/atribuciones'),
      badge: 'Créditos',
      keywords: 'atribuciones licencias creditos wikimedia retratos escudos banderas oss',
    },
    {
      id: 'page:privacidad',
      kind: 'page',
      title: 'Privacidad',
      subtitle: 'Sitio estático sin cookies ni rastreadores',
      description: 'Arquitectura estática, ausencia de cookies y seguimiento, carga de tipografía Google Fonts y enlaces externos.',
      href: withBase('/privacidad'),
      badge: 'Legal',
      keywords: 'privacidad cookies datos personales google fonts legal',
    },
  ];

  items.push(...corePages);

  const payload: SearchIndexPayload = {
    generatedAt: new Date().toISOString(),
    total: items.length,
    items,
  };

  return new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
