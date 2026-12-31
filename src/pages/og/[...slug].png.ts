import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { CURRICULUM, getTotalSheetCounts } from '../../data/curriculum';
import { renderOgImage, type OgImageOptions } from '../../lib/og-template';

export const getStaticPaths: GetStaticPaths = async () => {
  const entries = await getCollection('cuaderno');
  const totals = getTotalSheetCounts();

  const staticPages: Array<{ slug: string; props: OgImageOptions }> = [
    {
      slug: 'default',
      props: {
        title: 'Cuaderno táctico de datos de fútbol',
        description:
          'Manual de consulta sobre StatsBomb 120×80 para conectar análisis de datos con lectura táctica real de partido.',
        kicker: `${CURRICULUM.length} CAPÍTULOS · ${totals.published} FICHAS`,
        meta: 'Expected Tactics · StatsBomb 120×80',
      },
    },
    {
      slug: 'capitulos',
      props: {
        title: 'Capítulos del cuaderno',
        description:
          'Índice estructurado de los 4 capítulos y 22 fichas técnicas de xTactica sobre geometría, formaciones, roles y momentos del juego.',
        kicker: 'ÍNDICE GENERAL',
      },
    },
    {
      slug: 'glosario',
      props: {
        title: 'Glosario de métricas y táctica',
        description:
          'Definiciones operativas de métricas, zonas, roles y estructuras tácticas con acceso directo a cada ficha del cuaderno.',
        kicker: 'REFERENCIA · GLOSARIO',
      },
    },
    {
      slug: 'videoteca',
      props: {
        title: 'Videoteca de partidos',
        description:
          'Partidos reales citados en xTactica con su match_id, qué patrón táctico mirar y enlaces a resúmenes oficiales y JSON.',
        kicker: 'REFERENCIA · VIDEOTECA',
      },
    },
    {
      slug: 'fuentes',
      props: {
        title: 'Metodología y fuentes',
        description:
          'Coordenadas StatsBomb 120×80, archivos JSON locales y bibliografía táctica y académica usada en xTactica.',
        kicker: 'REFERENCIA · METODOLOGÍA',
      },
    },
    {
      slug: 'atribuciones',
      props: {
        title: 'Atribuciones y licencias',
        description:
          'Créditos y licencias de datos abiertos, retratos de futbolistas, escudos SVG y software libre usados en xTactica.',
        kicker: 'CRÉDITOS Y LICENCIAS',
      },
    },
    {
      slug: 'privacidad',
      props: {
        title: 'Privacidad y arquitectura estática',
        description:
          'xTactica es un sitio estático que no usa cookies, no instala rastreadores y no recoge datos personales.',
        kicker: 'POLÍTICA DE PRIVACIDAD',
      },
    },
  ];

  const chapterPages = CURRICULUM.map((chapter) => ({
    slug: `capitulo/${chapter.code}`,
    props: {
      title: chapter.title,
      description: chapter.summary,
      kicker: `CAPÍTULO ${chapter.code} · ${chapter.sheets.length} FICHAS`,
      meta: chapter.scopeTag,
    } satisfies OgImageOptions,
  }));

  const sheetPages = entries.map((entry) => ({
    slug: `cuaderno/${entry.id}`,
    props: {
      title: entry.data.title,
      description: entry.data.seoDescription ?? entry.data.summary,
      kicker: `CAPÍTULO ${entry.data.chapterCode} · FICHA ${entry.data.sheetOrder}`,
      meta: entry.data.chapterTitle,
    } satisfies OgImageOptions,
  }));

  return [...staticPages, ...chapterPages, ...sheetPages].map((item) => ({
    params: { slug: item.slug },
    props: { ...item.props },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOgImage(props as OgImageOptions);
  return new Response(Buffer.from(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
