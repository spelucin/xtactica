#!/usr/bin/env node
/**
 * xTactica — Descarga local reproducible de banderas y escudos desde la API de Wikimedia.
 *
 * Consulta `commons.wikimedia.org/w/api.php` por defecto y admite `en.wikipedia.org/w/api.php`
 * únicamente cuando un escudo de club no está alojado en Commons por política de marcas.
 *
 * Uso:
 *   node scripts/fetch-wikimedia-assets.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_ASSETS = path.join(ROOT, 'public', 'assets');

const USER_AGENT = 'xTacticaAssetFetcher/1.0 (https://github.com/xtactica; static-notebook-build)';

/** @type {Array<{id: string, name: string, kind: 'flag' | 'crest', wiki: 'commons' | 'enwiki', fileTitle: string}>} */
const ASSET_SPECS = [
  {
    id: 'argentina',
    name: 'Argentina',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Argentina.svg',
  },
  {
    id: 'france',
    name: 'Francia',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of France.svg',
  },
  {
    id: 'bayern-munich',
    name: 'Bayern Múnich',
    kind: 'crest',
    wiki: 'commons',
    fileTitle: 'File:FC Bayern München logo (2024).svg',
  },
  {
    id: 'fc-barcelona',
    name: 'FC Barcelona',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:FC Barcelona (crest).svg',
  },
  {
    id: 'manchester-city',
    name: 'Manchester City',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:Manchester City FC badge.svg',
  },
  {
    id: 'tunisia',
    name: 'Túnez',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Tunisia.svg',
  },
  {
    id: 'south-africa',
    name: 'Sudáfrica',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of South Africa.svg',
  },
  {
    id: 'bayer-leverkusen',
    name: 'Bayer Leverkusen',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:Bayer 04 Leverkusen logo.svg',
  },
  {
    id: 'werder-bremen',
    name: 'Werder Bremen',
    kind: 'crest',
    wiki: 'commons',
    fileTitle: 'File:SV-Werder-Bremen-Logo.svg',
  },
  {
    id: 'peru',
    name: 'Perú',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Peru.svg',
  },
  {
    id: 'canada',
    name: 'Canadá',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Canada.svg',
  },
  {
    id: 'slovenia',
    name: 'Eslovenia',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Slovenia.svg',
  },
  {
    id: 'denmark',
    name: 'Dinamarca',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Denmark.svg',
  },
  {
    id: 'borussia-dortmund',
    name: 'Borussia Dortmund',
    kind: 'crest',
    wiki: 'commons',
    fileTitle: 'File:Borussia Dortmund logo.svg',
  },
  {
    id: 'napoli',
    name: 'Napoli',
    kind: 'crest',
    wiki: 'commons',
    fileTitle: 'File:SSC Neapel.svg',
  },
  {
    id: 'sampdoria',
    name: 'Sampdoria',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:U.C. Sampdoria logo.svg',
  },
  {
    id: 'frosinone',
    name: 'Frosinone',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:Frosinone Calcio logo.svg',
  },
  {
    id: 'kerala-blasters',
    name: 'Kerala Blasters',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:Kerala Blasters FC logo.svg',
  },
  {
    id: 'chennaiyin',
    name: 'Chennaiyin',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:Chennaiyin FC logo.svg',
  },
  {
    id: 'lorient',
    name: 'Lorient',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:FC Lorient logo.svg',
  },
  {
    id: 'bordeaux',
    name: 'Bordeaux',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:FC Girondins de Bordeaux logo.svg',
  },
  {
    id: 'colombia',
    name: 'Colombia',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Colombia.svg',
  },
  {
    id: 'ecuador',
    name: 'Ecuador',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Ecuador.svg',
  },
  {
    id: 'nigeria',
    name: 'Nigeria',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Nigeria.svg',
  },
  {
    id: 'morocco',
    name: 'Marruecos',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Morocco.svg',
  },
  {
    id: 'brazil',
    name: 'Brasil',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Brazil.svg',
  },
  {
    id: 'ivory-coast',
    name: 'Costa de Marfil',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: "File:Flag of Côte d'Ivoire.svg",
  },
  {
    id: 'spain',
    name: 'España',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Spain.svg',
  },
  {
    id: 'germany',
    name: 'Alemania',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Germany.svg',
  },
  {
    id: 'venezuela',
    name: 'Venezuela',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Venezuela.svg',
  },
  {
    id: 'uruguay',
    name: 'Uruguay',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Uruguay.svg',
  },
  {
    id: 'rb-leipzig',
    name: 'RB Leipzig',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:RB Leipzig 2014 logo.svg',
  },
  {
    id: 'mexico',
    name: 'México',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Mexico.svg',
  },
  {
    id: 'cameroon',
    name: 'Camerún',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Cameroon.svg',
  },
  {
    id: 'guinea',
    name: 'Guinea',
    kind: 'flag',
    wiki: 'commons',
    fileTitle: 'File:Flag of Guinea.svg',
  },
  {
    id: 'marseille',
    name: 'Olympique de Marseille',
    kind: 'crest',
    wiki: 'commons',
    fileTitle: 'File:Olympique Marseille logo.svg',
  },
  {
    id: 'as-monaco',
    name: 'AS Monaco',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:LogoASMonacoFC2021.svg',
  },
  {
    id: 'odisha',
    name: 'Odisha',
    kind: 'crest',
    wiki: 'enwiki',
    fileTitle: 'File:Odisha FC logo.svg',
  },
];

const API_BASE = {
  commons: 'https://commons.wikimedia.org/w/api.php',
  enwiki: 'https://en.wikipedia.org/w/api.php',
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function queryFileInfo(wiki, fileTitle) {
  const endpoint = API_BASE[wiki];
  const params = new URLSearchParams({
    action: 'query',
    titles: fileTitle,
    prop: 'imageinfo',
    iiprop: 'url|mime|size|extmetadata',
    format: 'json',
  });

  const res = await fetch(`${endpoint}?${params.toString()}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} consultando ${fileTitle} en ${wiki}`);
  }

  const data = await res.json();
  const pages = Object.values(data?.query?.pages ?? {});
  const page = pages[0];
  const info = page?.imageinfo?.[0];
  if (!info?.url) {
    throw new Error(`Archivo no encontrado en ${wiki}: ${fileTitle}`);
  }

  return {
    canonicalTitle: page.title,
    url: info.url.split('?')[0],
    descriptionUrl: info.descriptionurl ?? '',
    mime: info.mime ?? '',
    license: info.extmetadata?.LicenseShortName?.value ?? 'Unknown',
    artist: (info.extmetadata?.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim(),
  };
}

async function downloadSvg(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'image/svg+xml,*/*' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} descargando ${url}`);
  }
  const text = await res.text();
  const trimmed = text.trim();
  if (!trimmed.startsWith('<svg') && !trimmed.startsWith('<?xml') && !trimmed.includes('<svg')) {
    throw new Error(`Contenido inesperado (no SVG) en ${url}`);
  }
  return ensureSvgViewBox(text);
}

/**
 * Garantiza que todo SVG descargado incluya `viewBox` para escalar correctamente dentro de `<img>`
 * a tamaños pequeños (16–24px) sin recortarse en navegadores Chromium/WebKit/Gecko.
 */
function ensureSvgViewBox(svgText) {
  return svgText.replace(/<svg\b([^>]*)>/i, (fullMatch, attrs) => {
    if (/\bviewBox\s*=/i.test(attrs)) return fullMatch;
    const wMatch = attrs.match(/\bwidth\s*=\s*["']\s*([0-9.]+)(?:px)?\s*["']/i);
    const hMatch = attrs.match(/\bheight\s*=\s*["']\s*([0-9.]+)(?:px)?\s*["']/i);
    if (!wMatch || !hMatch) return fullMatch;
    return `<svg${attrs} viewBox="0 0 ${wMatch[1]} ${hMatch[1]}">`;
  });
}

async function main() {
  await mkdir(path.join(PUBLIC_ASSETS, 'flags'), { recursive: true });
  await mkdir(path.join(PUBLIC_ASSETS, 'crests'), { recursive: true });

  const manifest = {
    generatedAt: new Date().toISOString(),
    sourceNote:
      'Banderas y escudos descargados localmente mediante la API de MediaWiki (Wikimedia Commons y en.wikipedia.org cuando Commons no aloja el escudo por política de marcas).',
    assets: [],
  };

  for (const spec of ASSET_SPECS) {
    const meta = await queryFileInfo(spec.wiki, spec.fileTitle);
    if (meta.mime !== 'image/svg+xml') {
      throw new Error(`Tipo MIME inesperado para ${spec.id}: ${meta.mime}`);
    }

    await sleep(250);
    const svgText = await downloadSvg(meta.url);

    const folder = spec.kind === 'flag' ? 'flags' : 'crests';
    const relPublicPath = `/assets/${folder}/${spec.id}.svg`;
    const absDest = path.join(PUBLIC_ASSETS, folder, `${spec.id}.svg`);
    await writeFile(absDest, svgText, 'utf8');

    manifest.assets.push({
      id: spec.id,
      name: spec.name,
      kind: spec.kind,
      localPath: relPublicPath,
      bytes: Buffer.byteLength(svgText, 'utf8'),
      wikiSource: spec.wiki === 'commons' ? 'Wikimedia Commons' : 'English Wikipedia (Wikimedia)',
      fileTitle: meta.canonicalTitle,
      sourceUrl: meta.descriptionUrl || meta.url,
      fileUrl: meta.url,
      license: meta.license,
    });

    console.log(
      `[OK] ${spec.id.padEnd(16)} -> ${relPublicPath} (${Buffer.byteLength(svgText, 'utf8')} B · ${meta.license})`
    );
    await sleep(250);
  }

  const manifestPath = path.join(PUBLIC_ASSETS, 'wikimedia-manifest.json');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`\nManifiesto escrito en ${path.relative(ROOT, manifestPath)}`);
}

main().catch((err) => {
  console.error('[ERROR]', err instanceof Error ? err.message : err);
  process.exit(1);
});
