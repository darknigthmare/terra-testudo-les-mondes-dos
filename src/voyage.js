// Le Grand Tour : six eaux en cercle, leurs effets, leur parure, et les humeurs de la tortue.
// Module pur : `state.js` applique, l'interface et le rendu lisent.
export const TRAVEL_SECONDS = 60;

// Dans l'ordre du courant ; la dernière rejoint la première.
export const REGIONS = [
  {
    id: 'ecume', name: 'La Mer d’Écume', short: 'Mer d’Écume', tier: 0, modifiers: {}, weather: [], raid: null, raidPace: 1,
    effect: 'Eaux calmes : ni don ni danger particulier.',
    text: 'Les eaux de la première maison, calmes, semées de récifs dérivants. Au loin, des baleines soufflent sans se presser.',
    tint: [1, 1, 1], sky: {}, sound: {},
  },
  {
    id: 'varech', name: 'Les Jardins de varech', short: 'Jardins de varech', tier: 0, modifiers: { food: 1.15, wood: 1.08, stone: 0.92 }, weather: ['Pluie nourricière'], raid: 'sea', raidPace: 1,
    effect: 'Vivres +15 %, bois +8 %, pierre −8 %. Pluies plus fréquentes.',
    text: 'Des forêts flottantes, nourricières et sacrées. Les pèlerins y suspendent des lanternes et marchent d’une fronde à l’autre.',
    tint: [0.75, 1.3, 0.72], sky: { mist: 0.08, chop: -0.25 }, sound: { sea: -0.12 },
  },
  {
    id: 'atolls', name: 'Les Atolls et ruines', short: 'Atolls et ruines', tier: 0, modifiers: { pearls: 1.15, spirit: 1.06, wood: 0.92 }, weather: ['Mer d’huile'], raid: null, raidPace: 1,
    effect: 'Perles +15 %, essence +6 %, bois −8 %. La première visite révèle un monde.',
    text: 'Des anneaux de sable et des arches de l’Aube, neutres, riches en mémoire. Rien n’y parle ; tout y a été dit.',
    tint: [1.3, 1.75, 1.55], sky: { chop: -0.3 }, sound: { sea: -0.1 },
  },
  {
    id: 'basalte', name: 'La Chaîne basaltique', short: 'Chaîne basaltique', tier: 1, modifiers: { stone: 1.18, parts: 1.1, food: 0.92 }, weather: ['Brume nacrée'], raid: 'sea', raidPace: 0.92,
    effect: 'Pierre +18 %, mécanismes +10 %, vivres −8 %. Raids un peu plus proches.',
    text: 'Des orgues de pierre noire où les migrations anciennes ont laissé leurs griffures. Les Clans de la Pince y tiennent guet.',
    tint: [0.72, 0.78, 0.82], sky: { mist: 0.12 }, sound: { sea: 0.14 },
  },
  {
    id: 'courants', name: 'Les Hauts-Courants', short: 'Hauts-Courants', tier: 2, modifiers: { spirit: 1.15, parts: 1.08, food: 0.92 }, weather: ['Vents hauts'], raid: 'air', raidPace: 0.92,
    effect: 'Essence +15 %, mécanismes +8 %, vivres −8 %. Les raids viennent du ciel.',
    text: 'L’eau y monte en brume et des éclats d’îles flottent. Les raies célestes glissent entre les nuages sans regarder en bas.',
    tint: [1.05, 1.1, 1.25], sky: { cover: 0.16, wind: 0.5 }, sound: { wind: 0.26 },
  },
  {
    id: 'fosses', name: 'Les Fosses', short: 'Fosses', tier: 2, modifiers: { spirit: 1.18, pearls: 1.18, food: 0.88 }, weather: ['Brume nacrée', 'Orage lointain'], raid: 'sea', raidPace: 0.75,
    effect: 'Essence et perles +18 %, vivres −12 %. Raids nettement plus fréquents.',
    text: 'La mer profonde, sans lumière. Des méduses-lanternes y montent par milliers, et quelque chose d’immense passe dessous.',
    tint: [0.3, 0.34, 0.5], sky: { mist: 0.2, cover: 0.14 }, sound: { sea: -0.1, wind: 0.1 },
  },
];

export const REGION_BY_ID = Object.fromEntries(REGIONS.map((region) => [region.id, region]));
// Les expéditions menées dans leurs propres eaux rapportent davantage.
export const HOME_WATERS = { kelpPilgrimage: 'varech', ancientMap: 'atolls', basaltWay: 'basalte', cloudHarvest: 'courants', riftConvoy: 'fosses' };

export const regionOf = (state) => REGION_BY_ID[state?.voyage?.region] || REGIONS[0];

export const newVoyage = () => ({ region: 'ecume', heading: null, remaining: 0, seen: ['ecume'], known: ['ecume'], tours: 0 });

// Les deux eaux voisines : aval puis amont du courant.
export function neighbours(id) {
  const index = REGIONS.findIndex((region) => region.id === id);
  return [REGIONS[(index + 1) % REGIONS.length], REGIONS[(index + REGIONS.length - 1) % REGIONS.length]];
}

export const voyageCost = (state) => ({ food: 20 + state.tier * 15 });

// Avancée de la route en cours, de 0 à 1.
export const crossing = (state) => (state?.voyage?.heading ? 1 - state.voyage.remaining / TRAVEL_SECONDS : 0);

export function sanitizedVoyage(value) {
  const safe = newVoyage();
  if (!value || typeof value !== 'object') return safe;
  const ids = (list) => (Array.isArray(list) ? [...new Set(list.filter((id) => typeof id === 'string' && Object.hasOwn(REGION_BY_ID, id)))] : []);
  const [region] = ids([value.region]);
  if (region) safe.region = region;
  safe.known = [...new Set([safe.region, 'ecume', ...ids(value.known)])];
  safe.seen = [...new Set([safe.region, ...ids(value.seen)])];
  safe.tours = Math.min(9999, Math.max(0, Math.floor(Number(value.tours)) || 0));
  const [heading] = ids([value.heading]);
  const remaining = Number(value.remaining);
  if (heading && heading !== safe.region && remaining > 0 && remaining <= TRAVEL_SECONDS) Object.assign(safe, { heading, remaining });
  return safe;
}

// Humeur de la tortue : le besoin pressant d'abord, puis l'arc de son âge.
const AGES = [
  ['craintive', 'Craintive', 'Elle garde la tête près de l’eau et sursaute aux mouettes.'],
  ['curieuse', 'Curieuse', 'Elle tourne la tête vers chaque voile et ralentit pour mieux voir.'],
  ['assuree', 'Assurée', 'Elle nage droit, le cou haut. La ville pèse, et elle le porte bien.'],
  ['lasse', 'Fatiguée', 'Ses battements s’espacent. Elle avance encore, mais elle compte les courants.'],
  ['sereine', 'Sereine', 'Elle ne lutte plus contre la mer. Elle va où va le Grand Tour.'],
];

export function turtleMood(state, maxVitality) {
  const mood = (id, name, text) => ({ id, name, text });
  if (state.combat && !state.combat.outcome) return mood('alerte', 'En alerte', 'Elle suit l’assaillant des yeux et tend ses nageoires.');
  if (state.vitality < maxVitality * 0.35) return mood('meurtrie', 'Meurtrie', 'Ses plaques craquent à chaque houle. Il lui faut des soigneurs et du calme.');
  if (state.satiety < 30) return mood('affamee', 'Affamée', 'Elle baisse la tête et cherche l’algue. Nourrissez-la avant de lui demander plus.');
  if (state.harmony < 35) return mood('inquiete', 'Inquiète', 'Les voix de la cité la troublent. Les fissures s’ouvrent où l’on se dispute.');
  if (state.voyage?.heading) return mood('enroute', 'En route', 'Elle a senti le courant tourner et bat plus large.');
  return mood(...AGES[state.tier]);
}
