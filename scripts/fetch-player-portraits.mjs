#!/usr/bin/env node
/**
 * xTactica — Descarga local reproducible de retratos de futbolistas (Capítulo 03)
 * desde la API oficial de MediaWiki (Wikimedia Commons / en.wikipedia.org), con
 * manifiesto de licencias y créditos en `public/assets/players-manifest.json`.
 *
 * Uso:
 *   node scripts/fetch-player-portraits.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'players');
const USER_AGENT = 'xTacticaAssetFetcher/1.0 (https://github.com/xtactica; static-notebook-build)';

/**
 * 17 perfiles con retrato verificado en Wikipedia/Wikimedia Commons.
 * (Ahmed Jahouh no posee retrato con licencia abierta en Wikimedia y usa monograma editorial.)
 */
const PORTRAIT_SPECS = [
  { role_id: 'gk-sweeper', name: 'Ronwen Williams', wiki: 'enwiki', title: 'Ronwen Williams', objectPosition: '50% 20%' },
  { role_id: 'gk-shot-stopper', name: 'Camilo Vargas', wiki: 'enwiki', title: 'Camilo Vargas', objectPosition: '50% 18%' },
  { role_id: 'cb-ball-playing', name: 'Joachim Andersen', wiki: 'enwiki', title: 'Joachim Andersen (footballer)', objectPosition: '50% 18%' },
  { role_id: 'cb-wide-carrying', name: 'Piero Hincapié', wiki: 'enwiki', title: 'Piero Hincapié', objectPosition: '50% 16%' },
  { role_id: 'cb-stopper', name: 'William Troost-Ekong', wiki: 'enwiki', title: 'William Troost-Ekong', objectPosition: '50% 22%' },
  { role_id: 'fb-overlapping', name: 'Achraf Hakimi', wiki: 'enwiki', title: 'Achraf Hakimi', objectPosition: '50% 16%' },
  { role_id: 'fb-inverted', name: 'Dani Alves', wiki: 'enwiki', title: 'Dani Alves', objectPosition: '50% 18%' },
  { role_id: 'fb-stay-at-home', name: 'Alistair Johnston', wiki: 'enwiki', title: 'Alistair Johnston', objectPosition: '50% 16%' },
  { role_id: 'mf-destroyer', name: 'Sofyan Amrabat', wiki: 'enwiki', title: 'Sofyan Amrabat', objectPosition: '50% 16%' },
  { role_id: 'mf-box-to-box', name: 'Franck Kessié', wiki: 'enwiki', title: 'Franck Kessié', objectPosition: '50% 16%' },
  { role_id: 'mf-mezzala', name: 'Florian Wirtz', wiki: 'enwiki', title: 'Florian Wirtz', objectPosition: '50% 16%' },
  { role_id: 'mf-classic-10', name: 'James Rodríguez', wiki: 'enwiki', title: 'James Rodríguez', objectPosition: '50% 18%' },
  { role_id: 'w-touchline', name: 'Nico Williams', wiki: 'enwiki', title: 'Nico Williams', objectPosition: '50% 16%' },
  { role_id: 'w-inside-forward', name: 'Ademola Lookman', wiki: 'enwiki', title: 'Ademola Lookman', objectPosition: '50% 18%' },
  { role_id: 'st-target-man', name: 'Salomón Rondón', wiki: 'enwiki', title: 'Salomón Rondón', objectPosition: '50% 18%' },
  { role_id: 'st-poacher', name: 'Luis Suárez', wiki: 'commons', fileTitle: 'File:Luis Suárez 2018.jpg', objectPosition: '50% 18%' },
  { role_id: 'st-false-9', name: 'Roberto Firmino', wiki: 'enwiki', title: 'Roberto Firmino', objectPosition: '50% 16%' },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getPageImageTitle(wikiTitle) {
  const params = new URLSearchParams({
    action: 'query',
    titles: wikiTitle,
    redirects: '1',
    prop: 'pageimages',
    piprop: 'name',
    format: 'json',
  });
  const res = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} buscando pageimage para ${wikiTitle}`);
  const data = await res.json();
  const page = Object.values(data?.query?.pages ?? {})[0];
  if (!page?.pageimage) throw new Error(`Sin pageimage para ${wikiTitle}`);
  return `File:${page.pageimage}`;
}

async function queryCommonsImage(fileTitle) {
  const params = new URLSearchParams({
    action: 'query',
    titles: fileTitle,
    prop: 'imageinfo',
    iiprop: 'url|mime|size|extmetadata',
    iiurlwidth: '360',
    format: 'json',
  });
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} consultando ${fileTitle}`);
  const data = await res.json();
  const page = Object.values(data?.query?.pages ?? {})[0];
  const info = page?.imageinfo?.[0];
  if (!info?.thumburl && !info?.url) {
    throw new Error(`No encontrado en Commons: ${fileTitle}`);
  }
  return {
    canonicalTitle: page.title,
    thumbUrl: info.thumburl || info.url,
    descriptionUrl: info.descriptionurl || '',
    mime: info.mime || 'image/jpeg',
    width: info.thumbwidth || info.width || 0,
    height: info.thumbheight || info.height || 0,
    license: info.extmetadata?.LicenseShortName?.value || 'CC / Wikimedia',
    artist: (info.extmetadata?.Artist?.value || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
  };
}

async function downloadBinary(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'image/*' },
    });
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
    if (res.status === 429 && attempt < 3) {
      await sleep(1200 * attempt);
      continue;
    }
    throw new Error(`HTTP ${res.status} descargando ${url}`);
  }
  throw new Error(`Falló descarga tras reintentos: ${url}`);
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const manifest = {
    generatedAt: new Date().toISOString(),
    sourceNote:
      'Retratos de futbolistas descargados localmente vía MediaWiki API (Wikimedia Commons / Wikipedia) para las fichas del Capítulo 03 de xTactica.',
    players: [],
  };

  for (const spec of PORTRAIT_SPECS) {
    const fileTitle = spec.fileTitle || (await getPageImageTitle(spec.title));
    await sleep(220);
    const meta = await queryCommonsImage(fileTitle);
    await sleep(300);
    const buf = await downloadBinary(meta.thumbUrl);

    const ext = meta.mime.includes('png') ? 'png' : 'jpg';
    const fileName = `${spec.role_id}.${ext}`;
    const relPublicPath = `/assets/players/${fileName}`;
    await writeFile(path.join(OUT_DIR, fileName), buf);

    manifest.players.push({
      role_id: spec.role_id,
      name: spec.name,
      localPath: relPublicPath,
      width: meta.width,
      height: meta.height,
      bytes: buf.length,
      objectPosition: spec.objectPosition,
      fileTitle: meta.canonicalTitle,
      sourceUrl: meta.descriptionUrl,
      license: meta.license,
      artist: meta.artist,
    });

    console.log(
      `[OK] ${spec.role_id.padEnd(18)} -> ${relPublicPath} (${(buf.length / 1024).toFixed(1)} KB · ${meta.width}x${meta.height} · ${meta.license})`
    );
    await sleep(350);
  }

  const manifestPath = path.join(ROOT, 'public', 'assets', 'players-manifest.json');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`\nManifiesto escrito en ${path.relative(ROOT, manifestPath)} (${manifest.players.length} retratos).`);
}

main().catch((err) => {
  console.error('[ERROR]', err instanceof Error ? err.message : err);
  process.exit(1);
});
