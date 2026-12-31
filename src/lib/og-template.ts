import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

export interface OgImageOptions extends Record<string, unknown> {
  title: string;
  description?: string;
  kicker?: string;
  meta?: string;
}

interface FontEntry {
  name: string;
  data: Buffer;
  weight: 400 | 600 | 700;
  style: 'normal';
}

let cachedFonts: FontEntry[] | null = null;

function loadFonts(): FontEntry[] {
  if (cachedFonts) return cachedFonts;
  const root = process.cwd();
  cachedFonts = [
    {
      name: 'Anybody',
      data: readFileSync(
        resolve(root, 'node_modules/@fontsource/anybody/files/anybody-latin-700-normal.woff')
      ),
      weight: 700,
      style: 'normal',
    },
    {
      name: 'Golos Text',
      data: readFileSync(
        resolve(root, 'node_modules/@fontsource/golos-text/files/golos-text-latin-400-normal.woff')
      ),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Golos Text',
      data: readFileSync(
        resolve(root, 'node_modules/@fontsource/golos-text/files/golos-text-latin-600-normal.woff')
      ),
      weight: 600,
      style: 'normal',
    },
  ];
  return cachedFonts;
}

function clampText(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sliced = clean.slice(0, maxChars - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced}…`;
}

function pickTitleFontSize(title: string): number {
  if (title.length <= 34) return 54;
  if (title.length <= 54) return 46;
  return 40;
}

export async function renderOgImage({
  title,
  description = 'Expected Tactics: cuaderno táctico de datos de fútbol sobre StatsBomb 120×80.',
  kicker = 'CUADERNO TÁCTICO',
  meta = 'StatsBomb 120×80 · Expected Tactics',
}: OgImageOptions): Promise<Uint8Array> {
  const fonts = loadFonts();
  const safeTitle = clampText(title, 96);
  const safeDesc = clampText(description, 165);
  const titleSize = pickTitleFontSize(safeTitle);

  const tree = {
    type: 'div',
    props: {
      style: {
        width: '1200px',
        height: '630px',
        backgroundColor: '#0B0F0C',
        display: 'flex',
        fontFamily: 'Golos Text',
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              width: '1136px',
              height: '566px',
              margin: '32px',
              boxSizing: 'border-box',
              backgroundColor: '#121814',
              border: '1px solid #232E27',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: '40px 48px',
              position: 'relative',
              overflow: 'hidden',
            },
            children: [
              // Subtle 120x80 tactical pitch geometry motif on the right
              {
                type: 'svg',
                props: {
                  width: '440',
                  height: '566',
                  viewBox: '0 0 440 566',
                  fill: 'none',
                  style: {
                    position: 'absolute',
                    right: '-2px',
                    top: '0px',
                    opacity: 0.55,
                  },
                  children: [
                    {
                      type: 'rect',
                      props: {
                        x: '60',
                        y: '40',
                        width: '360',
                        height: '486',
                        stroke: '#232E27',
                        strokeWidth: '1.5',
                      },
                    },
                    {
                      type: 'line',
                      props: {
                        x1: '60',
                        y1: '283',
                        x2: '420',
                        y2: '283',
                        stroke: '#232E27',
                        strokeWidth: '1.5',
                      },
                    },
                    {
                      type: 'circle',
                      props: {
                        cx: '240',
                        cy: '283',
                        r: '56',
                        stroke: '#232E27',
                        strokeWidth: '1.5',
                      },
                    },
                    {
                      type: 'rect',
                      props: {
                        x: '140',
                        y: '40',
                        width: '200',
                        height: '92',
                        stroke: '#232E27',
                        strokeWidth: '1.5',
                      },
                    },
                    {
                      type: 'rect',
                      props: {
                        x: '140',
                        y: '434',
                        width: '200',
                        height: '92',
                        stroke: '#232E27',
                        strokeWidth: '1.5',
                      },
                    },
                    {
                      type: 'rect',
                      props: {
                        x: '175',
                        y: '132',
                        width: '130',
                        height: '72',
                        fill: 'rgba(59, 158, 98, 0.08)',
                        stroke: 'rgba(59, 158, 98, 0.28)',
                        strokeWidth: '1',
                      },
                    },
                  ],
                },
              },

              // Header: Isotipo + Wordmark + Kicker
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          display: 'flex',
                          alignItems: 'center',
                          gap: '14px',
                        },
                        children: [
                          {
                            type: 'svg',
                            props: {
                              width: '32',
                              height: '32',
                              viewBox: '0 0 256 256',
                              fill: 'none',
                              children: [
                                {
                                  type: 'path',
                                  props: {
                                    d: 'M 120 136 L 120 176 L 40 256 L 0 256 L 0 216 L 80 136 Z M 256 216 L 256 256 L 216 256 L 136 176 L 136 136 L 176 136 Z M 120 80 L 120 120 L 80 120 L 0 40 L 0 0 L 40 0 Z M 256 40 L 176 120 L 136 120 L 136 80 L 216 0 L 256 0 Z',
                                    fill: '#EEF2EE',
                                  },
                                },
                              ],
                            },
                          },
                          {
                            type: 'div',
                            props: {
                              style: {
                                display: 'flex',
                                alignItems: 'baseline',
                                fontFamily: 'Anybody',
                                fontSize: '28px',
                                fontWeight: 700,
                                letterSpacing: '-0.03em',
                              },
                              children: [
                                {
                                  type: 'span',
                                  props: {
                                    style: { color: '#3B9E62' },
                                    children: 'x',
                                  },
                                },
                                {
                                  type: 'span',
                                  props: {
                                    style: { color: '#EEF2EE' },
                                    children: 'Tactica',
                                  },
                                },
                              ],
                            },
                          },
                        ],
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          backgroundColor: '#18201B',
                          border: '1px solid #34443A',
                          color: '#3B9E62',
                          padding: '8px 14px',
                          fontSize: '15px',
                          fontWeight: 600,
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                        },
                        children: kicker,
                      },
                    },
                  ],
                },
              },

              // Body: Title & Description
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '18px',
                    maxWidth: '780px',
                    marginTop: '8px',
                    marginBottom: '8px',
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontFamily: 'Anybody',
                          fontWeight: 700,
                          fontSize: `${titleSize}px`,
                          lineHeight: 1.12,
                          letterSpacing: '-0.025em',
                          color: '#EEF2EE',
                        },
                        children: safeTitle,
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontFamily: 'Golos Text',
                          fontWeight: 400,
                          fontSize: '22px',
                          lineHeight: 1.45,
                          color: '#98A59B',
                        },
                        children: safeDesc,
                      },
                    },
                  ],
                },
              },

              // Footer hairline
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderTop: '1px solid #232E27',
                    paddingTop: '20px',
                    width: '100%',
                    fontSize: '16px',
                    fontWeight: 600,
                  },
                  children: [
                    {
                      type: 'span',
                      props: {
                        style: { color: '#6D7A71' },
                        children: meta,
                      },
                    },
                    {
                      type: 'span',
                      props: {
                        style: { color: '#98A59B' },
                        children: 'spelucin.github.io/xtactica',
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      ],
    },
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const svg = await satori(tree as any, {
    width: 1200,
    height: 630,
    fonts,
  });

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
  });
  return resvg.render().asPng();
}
