import { BUILDINGS, ENEMY_TYPES, TIERS, WORLD_NODE_ARCHETYPES } from './data.js';

export const CODEX_CATEGORIES = [
  {
    id: 'peuples',
    name: 'Peuples',
    description: 'Les six grands peuples de l’archipel, leurs mondes et leur manière de voir la Mer.',
  },
  {
    id: 'factions',
    name: 'Factions',
    description: 'Les douze voix qui négocient, commercent, prient ou attaquent au nom des peuples.',
  },
  {
    id: 'batiments',
    name: 'Bâtiments',
    description: 'Les gestes de pierre, de bois et d’essence qui transforment la carapace en cité.',
  },
  {
    id: 'ennemis',
    name: 'Ennemis',
    description: 'Les six formes de menace qui approchent par la mer et par le ciel.',
  },
  {
    id: 'bestiaire',
    name: 'Bestiaire',
    description: 'Les six créatures paisibles qui habitent la mer, le ciel et la carapace.',
  },
  {
    id: 'lieux',
    name: 'Lieux',
    description: 'Les neuf mondes de votre archipel, révélés au fil des approches et des explorations.',
  },
];

const PEOPLE_LORE = {
  turtle: {
    title: 'Tortues-mondes',
    subtitle: 'Le miroir du joueur',
    description: 'D’autres tortues portent villages et jardins suspendus. Elles prêtent leurs routes, jamais leurs jardins, et jugent une Maison à son harmonie autant qu’à sa puissance.',
  },
  whale: {
    title: 'Baleines-mondes',
    subtitle: 'La mémoire qui se chante',
    description: 'Des temples sonores habitent leurs évents. Elles échangent peu de matière et beaucoup de croissance, car pour elles une cité qui oublie meurt avant sa carapace.',
  },
  crab: {
    title: 'Crabes-forteresses',
    subtitle: 'Le sel et la pince',
    description: 'Leurs clans vivent de duels, de razzias et de chantiers navals. Un crabe vaincu ne disparaît pas : il devient un client méfiant, et la mer reste à qui la tient.',
  },
  manta: {
    title: 'Raies célestes',
    subtitle: 'Les routes du ciel',
    description: 'Elles glissent entre les nuages avec des cités de toile et de verre. L’air n’a pas de propriétaire, mais la Cour du Vent Blanc en codifie les passages.',
  },
  leviathan: {
    title: 'Léviathans',
    subtitle: 'Ce qui monte des Fosses',
    description: 'Leurs excroissances abritent les pillards des Sans-Port. Ils ne cherchent pas seulement la guerre : quelque chose, dans les Fosses, veut finir un rêve.',
  },
  island: {
    title: 'Sites et ruines',
    subtitle: 'La mémoire sans peuple',
    description: 'Atolls, éclats de nacre et ruines de l’Aube ne parlent pour personne. Ils offrent des ressources, des dangers et les meilleurs fragments de la Grande Fêlure.',
  },
};

const FACTION_LORE = {
  'Pèlerins de Jade': 'Ils vont de source en source, échangent des vivres contre des récits et mesurent une Maison à son harmonie.',
  'Ligue des Carapaces': 'Assureurs et négociants des grands ports, ils aiment les marchés et méprisent les dettes de vivres.',
  'Veilleurs des Courants': 'Gardiens de phares et cartographes, ils vendent des routes et n’attaquent jamais les premiers.',
  'Cités du Grand Souffle': 'Les ports sonores des baleines, où chaque transaction commence par un chant de mémoire.',
  'Chorale des Profondeurs': 'Une mémoire chorale qui connaît la Fêlure mieux que toutes les archives de la surface.',
  'Clans de la Pince': 'Razzias, duels et forteresses : pour eux, la mer appartient à qui sait la tenir.',
  'Forgeurs de Sel': 'Ils vendent des mécanismes à tous, y compris aux ennemis de la Maison, et le sel ne ment jamais sur le prix.',
  'Nomades du Zénith': 'Leurs caravanes de toile suivent les hauts-courants et ouvrent leurs routes à qui sait voler.',
  'Cour du Vent Blanc': 'Elle codifie l’air, punit les pirates du ciel et ferme les routes hautes aux intrus.',
  'Essaim des Fosses': 'Les rejetons abyssaux montent des profondeurs, portés par un rêve affamé et patient.',
  'Sans-Port': 'Skiffs et planeurs pirates, sans rivage, sans serment et sans autre loi que la proie.',
  'Site neutre': 'Ni peuple ni faction : un lieu de mémoire, de ressources et de dangers oubliés.',
};

const ENEMY_LORE = {
  skiff: 'Barque rapide des Sans-Port, montée par trois pillards et faite pour frapper avant la marée.',
  rammer: 'Coque renforcée des Clans de la Pince, construite pour éventrer un flanc de carapace.',
  abyssSpawn: 'Éclos dans les Fosses, lent et énorme, il monte vers la lumière sans jamais se presser.',
  glider: 'Déserteur de la Cour du Vent Blanc, rapide et fragile, il cherche une proie plus lente que lui.',
  bomber: 'Aérostat chargé de mécanismes, il lâche ses charges sur les toits depuis un ciel trop calme.',
  stormRay: 'Raie portée par un orage ; elle ne vise pas, elle frappe, et le tonnerre suit.',
};

const CREATURE_LORE = [
  {
    id: 'lantern', title: 'Méduse-lanterne', subtitle: 'La lumière qui migre', tier: 0, icon: 'island',
    description: 'Elles suivent les courants chauds en longues traînées lumineuses. Une carapace qui les accueille gagne un peu d’harmonie, à condition de ne pas les récolter.',
  },
  {
    id: 'ivyMoss', title: 'Mousse irisée', subtitle: 'Le jardin qui s’accroche', tier: 0, icon: 'island',
    description: 'Une mousse nacrée pousse entre les plaques et retient la pluie. Les soigneurs en tirent des onguents, les jardiniers un abri pour les semis.',
  },
  {
    id: 'glider', title: 'Planeur apprivoisé', subtitle: 'L’aile qui revient', tier: 1, icon: 'manta',
    description: 'Un planeur élevé au nid cesse de craindre les toits. Il porte des messages courts entre la vigie et les quais et suit la tortue d’un courant à l’autre.',
  },
  {
    id: 'kelp', title: 'Varech voyageur', subtitle: 'La forêt qui dérive', tier: 1, icon: 'island',
    description: 'Des radeaux de varech s’accrochent aux flancs de la tortue et voyagent des années. Ils nourrissent les ports et abritent les jeunes poissons sans jamais s’épuiser.',
  },
  {
    id: 'manta', title: 'Raie céleste', subtitle: 'La route du ciel', tier: 2, icon: 'manta',
    description: 'Les raies célestes tracent des routes que les cartographes suivent à la trace. En approcher une sans aérodrome revient à crier dans le vide.',
  },
  {
    id: 'whale', title: 'Baleine pèlerine', subtitle: 'Le chant qui passe', tier: 3, icon: 'whale',
    description: 'Elle ne s’arrête jamais longtemps. Son chant, capté au passage, laisse dans les temples une mémoire plus lourde que la pierre.',
  },
];

const ENEMY_UNLOCK_TIER = {
  skiff: 0,
  glider: 0,
  rammer: 1,
  bomber: 1,
  abyssSpawn: 3,
  stormRay: 3,
};

const BUILDING_UNLOCK_TIER = new Map();
TIERS.forEach((tier, index) => {
  for (const id of tier.unlocks) {
    if (!BUILDING_UNLOCK_TIER.has(id)) BUILDING_UNLOCK_TIER.set(id, index);
  }
});

function metNode(node) {
  return Boolean(node && (node.visited || node.explored || node.defeated));
}

function currentTier(state) {
  return Math.max(0, Math.min(TIERS.length - 1, Number(state?.tier) || 0));
}

function category(id, entries) {
  return {
    id,
    name: CODEX_CATEGORIES.find((item) => item.id === id).name,
    description: CODEX_CATEGORIES.find((item) => item.id === id).description,
    unlocked: entries.filter((entry) => entry.unlocked).length,
    total: entries.length,
    entries,
  };
}

export function buildCodex(state) {
  const tier = currentTier(state);
  const nodes = Array.isArray(state?.worldNodes) ? state.worldNodes : [];
  const metWorlds = nodes.filter(metNode);
  const exploredKinds = new Set(metWorlds.map((node) => node.kind));
  const exploredFactions = new Set(metWorlds.map((node) => node.faction));

  const peoples = WORLD_NODE_ARCHETYPES.map((archetype) => {
    const lore = PEOPLE_LORE[archetype.kind] || {};
    return {
      id: `people-${archetype.kind}`,
      title: lore.title || archetype.kind,
      subtitle: lore.subtitle || 'Peuple de l’archipel',
      description: lore.description || archetype.description,
      unlocked: exploredKinds.has(archetype.kind),
      unlockHint: 'Approchez un monde de ce peuple depuis l’Archipel pour consigner son entrée.',
      iconType: 'world',
      iconValue: archetype.kind,
    };
  });

  const factions = WORLD_NODE_ARCHETYPES.flatMap((archetype) => {
    const lore = PEOPLE_LORE[archetype.kind] || {};
    return archetype.factions.map((name, index) => ({
      id: `faction-${archetype.kind}-${index}`,
      title: name,
      subtitle: `Faction — ${lore.title || archetype.kind}`,
      description: FACTION_LORE[name] || 'Une faction dont les archives n’ont pas encore livré la voix.',
      unlocked: exploredFactions.has(name),
      unlockHint: `Approchez ${name} dans l’archipel pour consigner cette faction.`,
      iconType: 'faction',
      iconValue: name,
    }));
  });

  const buildings = Object.entries(BUILDINGS).map(([id, building]) => {
    const unlockTier = BUILDING_UNLOCK_TIER.get(id) ?? 0;
    return {
      id: `building-${id}`,
      title: building.name,
      subtitle: 'Bâtiment de la carapace',
      description: building.description,
      unlocked: tier >= unlockTier,
      unlockHint: `Disponible au rang ${TIERS[unlockTier].name}.`,
      iconType: 'building',
      iconValue: id,
    };
  });

  const enemies = Object.entries(ENEMY_TYPES).map(([id, enemy]) => {
    const unlockTier = ENEMY_UNLOCK_TIER[id] ?? 0;
    return {
      id: `enemy-${id}`,
      title: enemy.name,
      subtitle: enemy.type === 'sea' ? 'Menace maritime' : 'Menace céleste',
      description: ENEMY_LORE[id] || 'Une forme hostile dont les archives sont encore incomplètes.',
      unlocked: tier >= unlockTier,
      unlockHint: `Révélé au rang ${TIERS[unlockTier].name}.`,
      iconType: 'enemy',
      iconValue: id,
    };
  });

  const creatures = CREATURE_LORE.map((creature) => ({
    id: `creature-${creature.id}`,
    title: creature.title,
    subtitle: creature.subtitle,
    description: creature.description,
    unlocked: tier >= creature.tier,
    unlockHint: `Observée au rang ${TIERS[creature.tier].name}.`,
    iconType: 'world',
    iconValue: creature.icon,
  }));

  const places = nodes.map((node, index) => ({
    id: `place-${node.id || index}`,
    title: node.discovered ? node.name : 'Lieu inconnu',
    subtitle: node.discovered ? `Lieu — ${node.faction}` : 'Lieu — position inconnue',
    description: metNode(node) ? node.description : 'Les courants n’ont pas encore livré ce lieu à la Maison.',
    unlocked: metNode(node),
    unlockHint: 'Explorez ce monde depuis l’Archipel pour consigner son entrée.',
    iconType: 'place',
    iconValue: node.kind,
  }));

  const categories = [
    category('peuples', peoples),
    category('factions', factions),
    category('batiments', buildings),
    category('ennemis', enemies),
    category('bestiaire', creatures),
    category('lieux', places),
  ];

  return {
    categories,
    total: categories.reduce((sum, item) => sum + item.total, 0),
    unlocked: categories.reduce((sum, item) => sum + item.unlocked, 0),
  };
}
