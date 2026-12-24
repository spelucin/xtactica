import { withBase } from '../lib/paths';
export type EntityId =
  | 'argentina'
  | 'france'
  | 'tunisia'
  | 'south-africa'
  | 'peru'
  | 'canada'
  | 'slovenia'
  | 'denmark'
  | 'bayern-munich'
  | 'fc-barcelona'
  | 'manchester-city'
  | 'bayer-leverkusen'
  | 'werder-bremen'
  | 'borussia-dortmund'
  | 'napoli'
  | 'sampdoria'
  | 'frosinone'
  | 'kerala-blasters'
  | 'chennaiyin'
  | 'lorient'
  | 'bordeaux'
  | 'colombia'
  | 'ecuador'
  | 'nigeria'
  | 'morocco'
  | 'brazil'
  | 'ivory-coast'
  | 'spain'
  | 'germany'
  | 'venezuela'
  | 'uruguay'
  | 'rb-leipzig'
  | 'mexico'
  | 'cameroon'
  | 'guinea'
  | 'marseille'
  | 'as-monaco'
  | 'odisha';

export interface EntityMeta {
  id: EntityId;
  name: string;
  shortName: string;
  kind: 'flag' | 'crest';
  src: string;
  width: number;
  height: number;
}

/**
 * Catálogo centralizado y escalable de selecciones y clubes con activos locales
 * descargados desde la API de Wikimedia (`scripts/fetch-wikimedia-assets.mjs`).
 */
export const ENTITIES: Record<EntityId, EntityMeta> = {
  argentina: { id: 'argentina', name: 'Argentina', shortName: 'ARG', kind: 'flag', src: withBase('/assets/flags/argentina.svg'), width: 19, height: 13 },
  france: { id: 'france', name: 'Francia', shortName: 'FRA', kind: 'flag', src: withBase('/assets/flags/france.svg'), width: 19, height: 13 },
  tunisia: { id: 'tunisia', name: 'Túnez', shortName: 'TUN', kind: 'flag', src: withBase('/assets/flags/tunisia.svg'), width: 19, height: 13 },
  'south-africa': { id: 'south-africa', name: 'Sudáfrica', shortName: 'RSA', kind: 'flag', src: withBase('/assets/flags/south-africa.svg'), width: 19, height: 13 },
  peru: { id: 'peru', name: 'Perú', shortName: 'PER', kind: 'flag', src: withBase('/assets/flags/peru.svg'), width: 19, height: 13 },
  canada: { id: 'canada', name: 'Canadá', shortName: 'CAN', kind: 'flag', src: withBase('/assets/flags/canada.svg'), width: 19, height: 13 },
  slovenia: { id: 'slovenia', name: 'Eslovenia', shortName: 'SVN', kind: 'flag', src: withBase('/assets/flags/slovenia.svg'), width: 19, height: 13 },
  denmark: { id: 'denmark', name: 'Dinamarca', shortName: 'DEN', kind: 'flag', src: withBase('/assets/flags/denmark.svg'), width: 19, height: 13 },
  'bayern-munich': { id: 'bayern-munich', name: 'Bayern Múnich', shortName: 'FCB', kind: 'crest', src: withBase('/assets/crests/bayern-munich.svg'), width: 19, height: 19 },
  'fc-barcelona': { id: 'fc-barcelona', name: 'FC Barcelona', shortName: 'BAR', kind: 'crest', src: withBase('/assets/crests/fc-barcelona.svg'), width: 19, height: 19 },
  'manchester-city': { id: 'manchester-city', name: 'Manchester City', shortName: 'MCI', kind: 'crest', src: withBase('/assets/crests/manchester-city.svg'), width: 19, height: 19 },
  'bayer-leverkusen': { id: 'bayer-leverkusen', name: 'Bayer Leverkusen', shortName: 'B04', kind: 'crest', src: withBase('/assets/crests/bayer-leverkusen.svg'), width: 19, height: 19 },
  'werder-bremen': { id: 'werder-bremen', name: 'Werder Bremen', shortName: 'SVW', kind: 'crest', src: withBase('/assets/crests/werder-bremen.svg'), width: 19, height: 19 },
  'borussia-dortmund': { id: 'borussia-dortmund', name: 'Borussia Dortmund', shortName: 'BVB', kind: 'crest', src: withBase('/assets/crests/borussia-dortmund.svg'), width: 19, height: 19 },
  napoli: { id: 'napoli', name: 'Napoli', shortName: 'NAP', kind: 'crest', src: withBase('/assets/crests/napoli.svg'), width: 19, height: 19 },
  sampdoria: { id: 'sampdoria', name: 'Sampdoria', shortName: 'SAM', kind: 'crest', src: withBase('/assets/crests/sampdoria.svg'), width: 19, height: 19 },
  frosinone: { id: 'frosinone', name: 'Frosinone', shortName: 'FRO', kind: 'crest', src: withBase('/assets/crests/frosinone.svg'), width: 19, height: 19 },
  'kerala-blasters': { id: 'kerala-blasters', name: 'Kerala Blasters', shortName: 'KBFC', kind: 'crest', src: withBase('/assets/crests/kerala-blasters.svg'), width: 19, height: 19 },
  chennaiyin: { id: 'chennaiyin', name: 'Chennaiyin', shortName: 'CFC', kind: 'crest', src: withBase('/assets/crests/chennaiyin.svg'), width: 19, height: 19 },
  lorient: { id: 'lorient', name: 'Lorient', shortName: 'FCL', kind: 'crest', src: withBase('/assets/crests/lorient.svg'), width: 19, height: 19 },
  bordeaux: { id: 'bordeaux', name: 'Bordeaux', shortName: 'FCGB', kind: 'crest', src: withBase('/assets/crests/bordeaux.svg'), width: 19, height: 19 },
  colombia: { id: 'colombia', name: 'Colombia', shortName: 'COL', kind: 'flag', src: withBase('/assets/flags/colombia.svg'), width: 19, height: 13 },
  ecuador: { id: 'ecuador', name: 'Ecuador', shortName: 'ECU', kind: 'flag', src: withBase('/assets/flags/ecuador.svg'), width: 19, height: 13 },
  nigeria: { id: 'nigeria', name: 'Nigeria', shortName: 'NGA', kind: 'flag', src: withBase('/assets/flags/nigeria.svg'), width: 19, height: 13 },
  morocco: { id: 'morocco', name: 'Marruecos', shortName: 'MAR', kind: 'flag', src: withBase('/assets/flags/morocco.svg'), width: 19, height: 13 },
  brazil: { id: 'brazil', name: 'Brasil', shortName: 'BRA', kind: 'flag', src: withBase('/assets/flags/brazil.svg'), width: 19, height: 13 },
  'ivory-coast': { id: 'ivory-coast', name: 'Costa de Marfil', shortName: 'CIV', kind: 'flag', src: withBase('/assets/flags/ivory-coast.svg'), width: 19, height: 13 },
  spain: { id: 'spain', name: 'España', shortName: 'ESP', kind: 'flag', src: withBase('/assets/flags/spain.svg'), width: 19, height: 13 },
  germany: { id: 'germany', name: 'Alemania', shortName: 'GER', kind: 'flag', src: withBase('/assets/flags/germany.svg'), width: 19, height: 13 },
  venezuela: { id: 'venezuela', name: 'Venezuela', shortName: 'VEN', kind: 'flag', src: withBase('/assets/flags/venezuela.svg'), width: 19, height: 13 },
  uruguay: { id: 'uruguay', name: 'Uruguay', shortName: 'URU', kind: 'flag', src: withBase('/assets/flags/uruguay.svg'), width: 19, height: 13 },
  'rb-leipzig': { id: 'rb-leipzig', name: 'RB Leipzig', shortName: 'RBL', kind: 'crest', src: withBase('/assets/crests/rb-leipzig.svg'), width: 19, height: 19 },
  mexico: { id: 'mexico', name: 'México', shortName: 'MEX', kind: 'flag', src: withBase('/assets/flags/mexico.svg'), width: 19, height: 13 },
  cameroon: { id: 'cameroon', name: 'Camerún', shortName: 'CMR', kind: 'flag', src: withBase('/assets/flags/cameroon.svg'), width: 19, height: 13 },
  guinea: { id: 'guinea', name: 'Guinea', shortName: 'GUI', kind: 'flag', src: withBase('/assets/flags/guinea.svg'), width: 19, height: 13 },
  marseille: { id: 'marseille', name: 'Olympique de Marseille', shortName: 'OM', kind: 'crest', src: withBase('/assets/crests/marseille.svg'), width: 19, height: 19 },
  'as-monaco': { id: 'as-monaco', name: 'AS Monaco', shortName: 'ASM', kind: 'crest', src: withBase('/assets/crests/as-monaco.svg'), width: 19, height: 19 },
  odisha: { id: 'odisha', name: 'Odisha', shortName: 'OFC', kind: 'crest', src: withBase('/assets/crests/odisha.svg'), width: 19, height: 19 },
};

export function teamNameToEntity(team: string): EntityId | undefined {
  const n = team.trim().toLowerCase();
  if (n === 'argentina') return 'argentina';
  if (n === 'france' || n === 'francia') return 'france';
  if (n === 'tunisia' || n === 'túnez' || n === 'tunez') return 'tunisia';
  if (n === 'south africa' || n === 'sudáfrica' || n === 'sudafrica') return 'south-africa';
  if (n === 'peru' || n === 'perú') return 'peru';
  if (n === 'canada' || n === 'canadá') return 'canada';
  if (n === 'slovenia' || n === 'eslovenia') return 'slovenia';
  if (n === 'denmark' || n === 'dinamarca') return 'denmark';
  if (n.includes('bayern')) return 'bayern-munich';
  if (n.includes('barcelona')) return 'fc-barcelona';
  if (n.includes('manchester city')) return 'manchester-city';
  if (n.includes('leverkusen')) return 'bayer-leverkusen';
  if (n.includes('werder') || n.includes('bremen')) return 'werder-bremen';
  if (n.includes('dortmund')) return 'borussia-dortmund';
  if (n.includes('napoli')) return 'napoli';
  if (n.includes('sampdoria')) return 'sampdoria';
  if (n.includes('frosinone')) return 'frosinone';
  if (n.includes('kerala')) return 'kerala-blasters';
  if (n.includes('chennaiyin')) return 'chennaiyin';
  if (n.includes('lorient')) return 'lorient';
  if (n.includes('bordeaux')) return 'bordeaux';
  if (n.includes('colombia')) return 'colombia';
  if (n.includes('ecuador')) return 'ecuador';
  if (n.includes('nigeria')) return 'nigeria';
  if (n.includes('morocco') || n.includes('marruecos')) return 'morocco';
  if (n.includes('brazil') || n.includes('brasil')) return 'brazil';
  if (n.includes('ivoire') || n.includes('ivory') || n.includes('marfil')) return 'ivory-coast';
  if (n.includes('spain') || n.includes('españa')) return 'spain';
  if (n.includes('germany') || n.includes('alemania')) return 'germany';
  if (n.includes('venezuela')) return 'venezuela';
  if (n.includes('uruguay')) return 'uruguay';
  if (n.includes('leipzig')) return 'rb-leipzig';
  if (n === 'mexico' || n === 'méxico') return 'mexico';
  if (n === 'cameroon' || n === 'camerún' || n === 'camerun') return 'cameroon';
  if (n === 'guinea') return 'guinea';
  if (n.includes('marseille')) return 'marseille';
  if (n.includes('monaco') || n.includes('mónaco')) return 'as-monaco';
  if (n.includes('odisha')) return 'odisha';
  return undefined;
}
