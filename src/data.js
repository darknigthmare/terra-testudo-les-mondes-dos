export const GAME_VERSION = '3.0.0';
// Diamètre du plus grand disque ; `grid` donne celui de chaque âge.
export const MAX_GRID = 45;

export const TIERS = [
  {
    id: 'hatchling',
    name: 'Tortillon',
    subtitle: 'Un foyer sur une jeune carapace',
    grid: 9,
    populationCap: 12,
    prosperityRequired: 0,
    spiritRequired: 0,
    growthRequired: 0,
    description: 'Un petit monde fragile, idéal pour bâtir une maison, quelques cultures et un premier poste de guet.',
    unlocks: ['home', 'farm', 'lumberCamp', 'well', 'watchtower'],
  },
  {
    id: 'wanderer',
    name: 'Tortue nomade',
    subtitle: 'Du foyer au hameau voyageur',
    grid: 15,
    populationCap: 35,
    prosperityRequired: 120,
    spiritRequired: 18,
    growthRequired: 26,
    description: 'La carapace s’élargit. Le hameau peut commercer, exploiter la pierre et prendre la mer.',
    unlocks: ['quarry', 'market', 'harbor', 'palisade', 'healer'],
  },
  {
    id: 'citadel',
    name: 'Tortue-citadelle',
    subtitle: 'Une ville fortifiée sur l’océan',
    grid: 23,
    populationCap: 110,
    prosperityRequired: 330,
    spiritRequired: 60,
    growthRequired: 100,
    description: 'Votre créature-monde porte désormais une véritable cité, capable de se défendre par mer et dans les airs.',
    unlocks: ['workshop', 'ballista', 'skyDock', 'reservoir', 'academy'],
  },
  {
    id: 'ancient',
    name: 'Tortue ancienne',
    subtitle: 'Une région entière sur le dos',
    grid: 33,
    populationCap: 400,
    prosperityRequired: 620,
    spiritRequired: 170,
    growthRequired: 300,
    description: 'Montagnes, bourgs et districts se partagent la carapace d’un être vieux comme les marées.',
    unlocks: ['temple', 'aerie', 'stoneWall', 'greatMarket', 'worldRoot'],
  },
  {
    id: 'worldback',
    name: 'Tortue-monde elder',
    subtitle: 'Un royaume vivant entre mer et ciel',
    grid: 45,
    populationCap: 1200,
    prosperityRequired: 1350,
    spiritRequired: 400,
    growthRequired: 740,
    description: 'La créature est devenue un monde. Elle peut fédérer, conquérir ou protéger tout l’archipel des géants.',
    unlocks: ['citadel', 'stormCannon', 'grandSanctuary', 'worldGate'],
  },
];

export const TERRAIN = {
  grass: { name: 'Prairie de carapace', buildable: true, production: null },
  fertile: { name: 'Terreau fertile', buildable: true, production: 'food' },
  forest: { name: 'Bosquet dorsal', buildable: true, production: 'wood' },
  rock: { name: 'Écaille rocheuse', buildable: true, production: 'stone' },
  spring: { name: 'Source sacrée', buildable: true, production: 'spirit' },
  ridge: { name: 'Crête ancienne', buildable: true, production: null },
};

export const BUILDINGS = {
  home: {
    name: 'Maison-coquille', category: 'habitat',
    description: 'Abrite quatre habitants et améliore la stabilité du hameau.',
    cost: { wood: 18, stone: 6 }, production: {}, upkeep: { food: 0.03 },
    housing: 4, workers: 0, defense: 0, prosperity: 10, allowed: ['grass', 'fertile', 'forest', 'rock', 'spring'],
  },
  farm: {
    name: 'Terrasse nourricière', category: 'production',
    description: 'Produit de la nourriture. Rendement doublé sur un terreau fertile.',
    cost: { wood: 12, stone: 2 }, production: { food: 1.45 }, upkeep: {},
    housing: 0, workers: 1, defense: 0, prosperity: 7, allowed: ['grass', 'fertile'],
  },
  lumberCamp: {
    name: 'Bosquet cultivé', category: 'production',
    description: 'Entretient et récolte les arbres qui poussent entre les écailles.',
    cost: { wood: 6, stone: 4 }, production: { wood: 0.95 }, upkeep: { food: 0.02 },
    housing: 0, workers: 1, defense: 0, prosperity: 7, allowed: ['forest'],
  },
  well: {
    name: 'Puits de rosée', category: 'support',
    description: 'Condense l’humidité des nuages et soutient les fermes voisines.',
    cost: { wood: 8, stone: 10 }, production: { food: 0.28, spirit: 0.05 }, upkeep: {},
    housing: 0, workers: 0, defense: 0, prosperity: 6, allowed: ['grass', 'fertile', 'rock', 'spring'],
  },
  watchtower: {
    name: 'Tour de vigie', category: 'defense',
    description: 'Repère les raids et tire sur les menaces maritimes comme aériennes.',
    cost: { wood: 22, stone: 14 }, production: {}, upkeep: { food: 0.01 },
    housing: 0, workers: 1, defense: 6, range: 0.72, targets: ['sea', 'air'], fireRate: 1.35,
    prosperity: 12, allowed: ['grass', 'fertile', 'rock', 'spring'],
  },
  quarry: {
    name: 'Carrière d’écaille', category: 'production',
    description: 'Extrait la pierre minérale accumulée sur les plaques les plus anciennes.',
    cost: { wood: 16, stone: 4 }, production: { stone: 0.82 }, upkeep: { food: 0.02 },
    housing: 0, workers: 1, defense: 0, prosperity: 8, allowed: ['rock'],
  },
  market: {
    name: 'Marché des marées', category: 'commerce',
    description: 'Attire les échanges des marées, produit des perles et augmente le bonheur.',
    cost: { wood: 28, stone: 16 }, production: { pearls: 0.20 }, upkeep: { food: 0.05 },
    housing: 0, workers: 2, defense: 0, prosperity: 18, harmony: 2, allowed: ['grass', 'fertile', 'rock', 'spring'],
  },
  harbor: {
    name: 'Port d’écaille', category: 'military',
    description: 'Déploie des navires, ouvre les expéditions maritimes et renforce la défense navale.',
    cost: { wood: 42, stone: 22, pearls: 8 }, production: {}, upkeep: { food: 0.05 },
    housing: 0, workers: 2, defense: 11, range: 0.90, targets: ['sea'], fireRate: 1.0,
    prosperity: 22, allowed: ['grass', 'fertile', 'rock', 'spring'],
  },
  palisade: {
    name: 'Palissade vivante', category: 'defense',
    description: 'Renforce la résistance de la carapace aux abordages.',
    cost: { wood: 15, stone: 5 }, production: {}, upkeep: {},
    housing: 0, workers: 0, armor: 18, prosperity: 5, allowed: ['grass', 'fertile', 'forest', 'rock', 'spring'],
  },
  healer: {
    name: 'Maison des soigneurs', category: 'support',
    description: 'Restaure lentement la vitalité de la tortue et limite les pertes lors des raids.',
    cost: { wood: 26, stone: 18, spirit: 8 }, production: { vitality: 0.05 }, upkeep: { food: 0.06 },
    housing: 0, workers: 2, defense: 0, prosperity: 14, allowed: ['grass', 'fertile', 'rock', 'spring'],
  },
  workshop: {
    name: 'Atelier dorsal', category: 'industry',
    description: 'Produit des mécanismes nécessaires aux défenses lourdes et aux monuments.',
    cost: { wood: 50, stone: 38, pearls: 12 }, production: { parts: 0.18 }, upkeep: { food: 0.08 },
    housing: 0, workers: 3, defense: 0, prosperity: 30, allowed: ['grass', 'rock'],
  },
  ballista: {
    name: 'Baliste des horizons', category: 'defense',
    description: 'Arme lourde polyvalente contre les monstres marins et les raiders du ciel.',
    cost: { wood: 46, stone: 44, parts: 8 }, production: {}, upkeep: { food: 0.04 },
    housing: 0, workers: 2, defense: 17, range: 1.08, targets: ['sea', 'air'], fireRate: 0.72,
    prosperity: 28, allowed: ['grass', 'rock', 'ridge'],
  },
  skyDock: {
    name: 'Aérodrome suspendu', category: 'military',
    description: 'Lance planeurs et dirigeables, autorisant l’exploration et la guerre aériennes.',
    cost: { wood: 58, stone: 30, pearls: 20, parts: 4 }, production: {}, upkeep: { food: 0.09 },
    housing: 0, workers: 3, defense: 13, range: 0.98, targets: ['air'], fireRate: 0.82,
    prosperity: 34, allowed: ['grass', 'rock', 'ridge'],
  },
  reservoir: {
    name: 'Réservoir nuageux', category: 'support',
    description: 'Stocke l’eau et augmente fortement la production des fermes adjacentes.',
    cost: { wood: 30, stone: 42, parts: 3 }, production: { food: 0.42 }, upkeep: {},
    housing: 0, workers: 1, defense: 0, prosperity: 16, allowed: ['grass', 'fertile', 'rock', 'spring'],
  },
  academy: {
    name: 'Académie des navigateurs', category: 'science',
    description: 'Accélère les expéditions et ajoute une équipe disponible.',
    cost: { wood: 52, stone: 40, pearls: 24 }, production: { spirit: 0.10 }, upkeep: { food: 0.08 },
    housing: 0, workers: 3, defense: 0, prosperity: 32, allowed: ['grass', 'fertile', 'rock', 'spring'],
  },
  temple: {
    name: 'Temple des Quatre Piliers', category: 'spirit',
    description: 'Honore le mythe de la tortue-monde et génère une grande quantité d’essence.',
    cost: { wood: 76, stone: 88, pearls: 35, spirit: 30 }, production: { spirit: 0.56 }, upkeep: { food: 0.12 },
    housing: 0, workers: 4, defense: 0, prosperity: 55, harmony: 6, allowed: ['spring', 'rock', 'grass'],
  },
  aerie: {
    name: 'Nid des grands planeurs', category: 'military',
    description: 'Escadre aérienne d’élite capable d’intercepter les menaces avant l’abordage.',
    cost: { wood: 70, stone: 48, pearls: 40, parts: 15 }, production: {}, upkeep: { food: 0.14 },
    housing: 0, workers: 5, defense: 27, range: 1.26, targets: ['air'], fireRate: 0.52,
    prosperity: 58, allowed: ['ridge', 'rock', 'grass'],
  },
  stoneWall: {
    name: 'Muraille de basalte', category: 'defense',
    description: 'Protège les districts et renforce la vitalité maximale de la tortue ancienne.',
    cost: { stone: 65, parts: 5 }, production: {}, upkeep: {},
    housing: 0, workers: 0, armor: 52, prosperity: 18, allowed: ['grass', 'fertile', 'forest', 'rock', 'spring'],
  },
  greatMarket: {
    name: 'Grand bazar intermonde', category: 'commerce',
    description: 'Attire des marchands de toutes les créatures-mondes et produit des perles.',
    cost: { wood: 90, stone: 62, pearls: 50, spirit: 18 }, production: { pearls: 0.72 }, upkeep: { food: 0.16 },
    housing: 0, workers: 5, defense: 0, prosperity: 70, harmony: 4, allowed: ['grass', 'fertile', 'rock', 'spring'],
  },
  worldRoot: {
    name: 'Racine du monde', category: 'spirit',
    description: 'Relie la cité au rêve profond de sa tortue et accélère sa croissance.',
    cost: { wood: 110, stone: 90, spirit: 80 }, production: { spirit: 0.45, growth: 0.34 }, upkeep: { food: 0.12 },
    housing: 0, workers: 3, defense: 0, prosperity: 78, harmony: 8, allowed: ['spring'],
  },
  citadel: {
    name: 'Citadelle des mondes-dos', category: 'monument',
    description: 'Cœur politique et militaire d’un royaume porté par une tortue elder.',
    cost: { wood: 180, stone: 220, pearls: 120, spirit: 90, parts: 45 }, production: { pearls: 0.65, spirit: 0.34 }, upkeep: { food: 0.30 },
    housing: 20, workers: 8, defense: 34, range: 1.18, targets: ['sea', 'air'], fireRate: 0.48,
    prosperity: 160, harmony: 10, allowed: ['grass', 'rock', 'spring'], unique: true,
  },
  stormCannon: {
    name: 'Canon de tempête', category: 'defense',
    description: 'Frappe les formations ennemies avec l’énergie des nuages captifs.',
    cost: { stone: 130, pearls: 90, spirit: 55, parts: 36 }, production: {}, upkeep: { food: 0.10 },
    housing: 0, workers: 4, defense: 46, range: 1.42, targets: ['sea', 'air'], fireRate: 0.36, splash: true,
    prosperity: 92, allowed: ['ridge', 'rock'],
  },
  grandSanctuary: {
    name: 'Sanctuaire de la Première Carapace', category: 'spirit',
    description: 'Apaise la région, soigne la tortue et renforce durablement l’harmonie.',
    cost: { wood: 120, stone: 160, pearls: 80, spirit: 140 }, production: { spirit: 1.0, vitality: 0.18 }, upkeep: { food: 0.22 },
    housing: 0, workers: 6, defense: 0, prosperity: 120, harmony: 15, allowed: ['spring', 'grass'], unique: true,
  },
  worldGate: {
    name: 'Porte des grands courants', category: 'monument',
    description: 'Canalise les grands courants de l’archipel et en tire un flux constant de perles.',
    cost: { stone: 180, pearls: 150, spirit: 160, parts: 60 }, production: { pearls: 0.35 }, upkeep: { food: 0.16 },
    housing: 0, workers: 6, prosperity: 145, allowed: ['rock', 'spring'], unique: true,
  },
};

export const BUILD_CATEGORIES = [
  { id: 'all', name: 'Tout' },
  { id: 'habitat', name: 'Habitat' },
  { id: 'production', name: 'Production' },
  { id: 'support', name: 'Soutien' },
  { id: 'commerce', name: 'Commerce' },
  { id: 'defense', name: 'Défense' },
  { id: 'military', name: 'Forces' },
  { id: 'industry', name: 'Industrie' },
  { id: 'science', name: 'Savoir' },
  { id: 'spirit', name: 'Spirituel' },
  { id: 'monument', name: 'Monuments' },
];

export const WORLD_NODE_ARCHETYPES = [
  {
    kind: 'turtle', names: ['Ammara', 'Khelon', 'Orméane', 'Talassar', 'Virdos'],
    factions: ['Pèlerins de Jade', 'Ligue des Carapaces', 'Veilleurs des Courants'],
    relation: 18, power: [18, 48], preferred: 'trade', description: 'Une autre tortue-monde portant villages et jardins suspendus.',
  },
  {
    kind: 'whale', names: ['Mhor-Gale', 'Abyssa', 'Uulmar'],
    factions: ['Cités du Grand Souffle', 'Chorale des Profondeurs'],
    relation: 4, power: [35, 74], preferred: 'spirit', description: 'Une baleine-monde couverte de temples sonores et de ports en ivoire marin.',
  },
  {
    kind: 'crab', names: ['Bastion-Krabe', 'Rouge-Marche', 'Karsk'],
    factions: ['Clans de la Pince', 'Forgeurs de Sel'],
    relation: -12, power: [42, 92], preferred: 'war', description: 'Un crabe titanesque hérissé de forteresses et de chantiers navals.',
  },
  {
    kind: 'manta', names: ['Célestine', 'Manta-Lune', 'Aër-Nava'],
    factions: ['Nomades du Zénith', 'Cour du Vent Blanc'],
    relation: 12, power: [28, 66], preferred: 'air', description: 'Une raie céleste glissant entre les nuages, portant des cités de toile et de verre.',
  },
  {
    kind: 'leviathan', names: ['Voremar', 'Nhal-Abysse', 'Le Long Silence'],
    factions: ['Essaim des Fosses', 'Sans-Port'],
    relation: -42, power: [58, 130], preferred: 'raid', description: 'Un monstre-monde prédateur dont les excroissances abritent des pillards.',
  },
  {
    kind: 'island', names: ['Atoll des Ancêtres', 'Éclat de Nacre', 'Ruines de l’Aube'],
    factions: ['Site neutre'],
    relation: 0, power: [8, 30], preferred: 'explore', description: 'Un site fixe riche en ressources, légendes et dangers oubliés.',
  },
];

export const EXPEDITIONS = [
  {
    id: 'shoreForage', name: 'Récifs dérivants', mode: 'sea', duration: 24,
    requirements: {}, description: 'Récolter bois flotté, pierre ponce et vivres le long des récifs.',
    reward: { wood: [18, 34], stone: [10, 22], food: [20, 38] }, danger: 0.08,
  },
  {
    id: 'deepSalvage', name: 'Épave sous la pluie', mode: 'sea', duration: 42,
    requirements: { harbor: 1 }, description: 'Une expédition navale vers une épave chargée de mécanismes anciens.',
    reward: { pearls: [12, 26], parts: [4, 12], stone: [16, 30] }, danger: 0.20,
  },
  {
    id: 'cloudHarvest', name: 'Moisson des nuages', mode: 'air', duration: 46,
    requirements: { skyDock: 1 }, description: 'Les planeurs captent essence, eau pure et spores célestes.',
    reward: { spirit: [15, 32], food: [22, 46], pearls: [8, 18] }, danger: 0.17,
  },
  {
    id: 'ancientMap', name: 'Route de la Première Écaille', mode: 'mixed', duration: 70,
    requirements: { academy: 1 }, description: 'Suivre une carte mythique vers un lieu lié à l’origine des tortues-mondes.',
    reward: { spirit: [35, 70], pearls: [25, 52], growth: [35, 72] }, danger: 0.28,
  },
  {
    id: 'kelpPilgrimage', name: 'Jardins de varech', mode: 'sea', duration: 36,
    requirements: { harbor: 1 }, description: 'Longer les jardins flottants pour recueillir vivres, bois souple et essence marine.',
    reward: { food: [32, 58], wood: [20, 38], spirit: [8, 18] }, danger: 0.12,
  },
  {
    id: 'thunderSurvey', name: 'Veille de l’orage', mode: 'air', duration: 58,
    requirements: { skyDock: 1, workshop: 1 }, description: 'Observer le front d’orage et récupérer les mécanismes abandonnés dans les courants hauts.',
    reward: { parts: [10, 22], pearls: [18, 36], spirit: [20, 42] }, danger: 0.24,
  },
  {
    id: 'basaltWay', name: 'Chemin des écailles noires', mode: 'mixed', duration: 64,
    requirements: { harbor: 1, academy: 1 }, description: 'Cartographier une chaîne de récifs basaltiques où reposent des traces de migrations anciennes.',
    reward: { stone: [42, 78], spirit: [24, 48], growth: [24, 52] }, danger: 0.22,
  },
  {
    id: 'elderConvoy', name: 'Convoi des mondes-dos', mode: 'mixed', duration: 88,
    requirements: { greatMarket: 1, academy: 1 }, description: 'Escorter un convoi entre plusieurs créatures-mondes et rapporter les présents échangés en chemin.',
    reward: { pearls: [58, 105], parts: [20, 40], growth: [48, 90] }, danger: 0.30,
  },
  {
    id: 'sanctuaryPilgrimage', name: 'Pèlerinage au sanctuaire', mode: 'mixed', duration: 108,
    requirements: { temple: 1, grandSanctuary: 1 }, description: 'Conduire les pèlerins jusqu’au Sanctuaire de la Première Carapace et rapporter les offrandes des routes.',
    reward: { spirit: [70, 130], pearls: [40, 80], growth: [55, 100] }, danger: 0.26,
  },
  {
    id: 'riftConvoy', name: 'Convoi de la Fêlure', mode: 'mixed', duration: 104,
    requirements: { worldGate: 1, aerie: 1 }, description: 'Escorter un convoi de la Porte des grands courants le long de la Crête Fendue, entre mer et ciel.',
    reward: { parts: [30, 60], pearls: [70, 130], stone: [60, 110] }, danger: 0.32,
  },
];

export const QUESTS = [
  { id: 'firstFarm', title: 'Nourrir le dos vivant', text: 'Construire une Terrasse nourricière.', type: 'building', target: 'farm', amount: 1, reward: { food: 30, spirit: 5 } },
  { id: 'firstHomes', title: 'Un véritable hameau', text: 'Construire trois Maisons-coquilles.', type: 'building', target: 'home', amount: 3, reward: { wood: 34, stone: 20, pearls: 8 } },
  { id: 'firstWell', title: 'La rosée des hauteurs', text: 'Construire un Puits de rosée.', type: 'building', target: 'well', amount: 1, reward: { wood: 14, stone: 14, spirit: 6 } },
  { id: 'firstWatchtower', title: 'Les yeux sur l’horizon', text: 'Construire une Tour de vigie avant le premier grand raid.', type: 'building', target: 'watchtower', amount: 1, reward: { wood: 24, stone: 16, spirit: 8 } },
  { id: 'population8', title: 'Les voix sur la carapace', text: 'Atteindre 8 habitants.', type: 'population', amount: 8, reward: { spirit: 12, prosperity: 12 } },
  { id: 'firstEvolution', title: 'Le premier grand éveil', text: 'Faire évoluer la tortue au rang Tortue nomade.', type: 'tier', amount: 1, reward: { wood: 65, stone: 45, pearls: 18 } },
  { id: 'firstMarket', title: 'Le pacte des marées', text: 'Construire un Marché des marées.', type: 'building', target: 'market', amount: 1, reward: { food: 35, pearls: 20, prosperity: 12 } },
  { id: 'firstHarbor', title: 'Au-delà de la carapace', text: 'Construire un Port d’écaille.', type: 'building', target: 'harbor', amount: 1, reward: { pearls: 30, food: 60 } },
  { id: 'firstExpedition', title: 'Le monde est un archipel', text: 'Terminer une expédition.', type: 'expedition', amount: 1, reward: { spirit: 25, parts: 8 } },
  { id: 'firstVictory', title: 'La carapace tient bon', text: 'Remporter un raid.', type: 'victory', amount: 1, reward: { pearls: 40, spirit: 30, prosperity: 25 } },
  { id: 'citadelAwakening', title: 'La ville prend racine', text: 'Faire évoluer la tortue au rang Tortue-citadelle.', type: 'tier', amount: 2, reward: { pearls: 45, parts: 12, spirit: 30 } },
  { id: 'firstAcademy', title: 'Lire les grands courants', text: 'Construire une Académie des navigateurs.', type: 'building', target: 'academy', amount: 1, reward: { pearls: 35, parts: 12, growth: 25 } },
  { id: 'seasonedVoyagers', title: 'Des routes entre les mondes', text: 'Terminer cinq expéditions.', type: 'expedition', amount: 5, reward: { pearls: 60, parts: 24, spirit: 45 } },
  { id: 'elder', title: 'Une région vivante', text: 'Atteindre le rang Tortue ancienne.', type: 'tier', amount: 3, reward: { pearls: 110, parts: 35, spirit: 80 } },
  { id: 'worldback', title: 'Le monde sur son dos', text: 'Accomplir la campagne en devenant une Tortue-monde elder.', type: 'tier', amount: 4, reward: { pearls: 180, parts: 60, spirit: 140, prosperity: 100 } },
];

// Les cinq actes de la campagne : chaque quête fondatrice appartient à un seul
// acte, dans l'ordre de la bible. Le journal de campagne s'appuie dessus.
export const CAMPAIGN_ACTS = [
  {
    id: 'awakening', numeral: 'I', name: 'L’Éveil', tier: 'Tortillon',
    voice: 'Nerée de la Vigie',
    ambience: 'Une maison n’est pas une cité. Mais ce soir, la carapace a chaud.',
    questIds: ['firstFarm', 'firstHomes', 'firstWell', 'firstWatchtower', 'population8', 'firstEvolution'],
  },
  {
    id: 'sails', numeral: 'II', name: 'Les Voiles', tier: 'Tortue nomade',
    voice: 'Sable',
    ambience: 'Le monde a cessé d’être un décor : il a des clients, des rivaux et des dettes.',
    questIds: ['firstMarket', 'firstHarbor', 'firstExpedition', 'firstVictory'],
  },
  {
    id: 'routes', numeral: 'III', name: 'Les Routes', tier: 'Tortue-citadelle',
    voice: 'L’Archiviste Onze-Plumes',
    ambience: 'Onze-Plumes dit que les courants se souviennent. Il faudrait vérifier.',
    questIds: ['citadelAwakening', 'firstAcademy', 'seasonedVoyagers'],
  },
  {
    id: 'rift', numeral: 'IV', name: 'La Fêlure', tier: 'Tortue ancienne',
    voice: 'Mère Tilo',
    ambience: 'La carapace craque là où elle a le plus grandi.',
    questIds: ['elder'],
  },
  {
    id: 'worldback', numeral: 'V', name: 'Le Monde sur son dos', tier: 'Tortue-monde elder',
    voice: 'La tortue, dans le rêve',
    ambience: 'Tu n’as pas bâti une ville sur un monstre. Tu as appris à un rêve à porter des gens.',
    questIds: ['worldback'],
  },
];

// Objectifs optionnels de l'archipel : un par faction, ouverts par palier. Ils
// ne bloquent jamais la campagne et ne remplacent pas les quinze quêtes.
export const SIDE_QUESTS = [
  { id: 'jadePilgrims', faction: 'Pèlerins de Jade', title: 'L’eau offerte', text: 'Approcher trois mondes de l’archipel.', type: 'worlds', amount: 3, minTier: 1, reward: { pearls: 30, spirit: 22 } },
  { id: 'shellLeague', faction: 'Ligue des Carapaces', title: 'Le crédit des marées', text: 'Conclure quatre échanges avec les peuples.', type: 'trades', amount: 4, minTier: 1, reward: { pearls: 36, food: 45 } },
  { id: 'currentWatchers', faction: 'Veilleurs des Courants', title: 'Les phares parlent', text: 'Ramener deux expéditions.', type: 'expedition', amount: 2, minTier: 1, reward: { spirit: 24, parts: 8 } },
  { id: 'greatBreath', faction: 'Cités du Grand Souffle', title: 'Un chant en retour', text: 'Rallier un monde à la Maison.', type: 'allies', amount: 1, minTier: 2, reward: { spirit: 45, pearls: 22 } },
  { id: 'deepChoir', faction: 'Chorale des Profondeurs', title: 'Ce que chante la Fosse', text: 'Terminer cinq expéditions.', type: 'expedition', amount: 5, minTier: 2, reward: { spirit: 60, growth: 30 } },
  { id: 'pinchClans', faction: 'Clans de la Pince', title: 'Le sel se souvient', text: 'Remporter deux raids.', type: 'victory', amount: 2, minTier: 2, reward: { pearls: 50, parts: 12 } },
  { id: 'saltForgers', faction: 'Forgeurs de Sel', title: 'Le prix des engrenages', text: 'Poser un Atelier dorsal.', type: 'building', target: 'workshop', amount: 1, minTier: 3, reward: { parts: 20, pearls: 30 } },
  { id: 'zenithNomads', faction: 'Nomades du Zénith', title: 'Les routes hautes', text: 'Poser un Aérodrome suspendu.', type: 'building', target: 'skyDock', amount: 1, minTier: 3, reward: { pearls: 40, spirit: 18 } },
  { id: 'whiteWind', faction: 'Cour du Vent Blanc', title: 'Le passe du ciel', text: 'Poser un Nid des grands planeurs.', type: 'building', target: 'aerie', amount: 1, minTier: 3, reward: { parts: 18, pearls: 32 } },
  { id: 'abyssSwarm', faction: 'Essaim des Fosses', title: 'Refermer les Fosses', text: 'Vaincre deux mondes hostiles.', type: 'defeated', amount: 2, minTier: 4, reward: { spirit: 70, pearls: 45 } },
  { id: 'portless', faction: 'Sans-Port', title: 'Aucune voile sans retour', text: 'Remporter cinq raids.', type: 'victory', amount: 5, minTier: 4, reward: { pearls: 85, parts: 28 } },
  { id: 'neutralSites', faction: 'Sites et ruines', title: 'La carte des ruines', text: 'Approcher six mondes de l’archipel.', type: 'worlds', amount: 6, minTier: 4, reward: { spirit: 55, pearls: 35 } },
];

export const RANDOM_EVENTS = [
  {
    id: 'gentleRain', title: 'Pluie tiède', text: 'Une pluie nourricière enveloppe la carapace.',
    choices: [{ label: 'Ouvrir les citernes', effect: { food: 28, harmony: 2 } }],
  },
  {
    id: 'shellCracks', title: 'Écailles fissurées', text: 'Une ancienne plaque se soulève sous un quartier.',
    choices: [
      { label: 'Réparer avec de la pierre', cost: { stone: 22 }, effect: { vitality: 10, prosperity: 3 } },
      { label: 'Laisser la tortue guérir', effect: { vitality: -8, spirit: 8 } },
    ],
  },
  {
    id: 'driftingMerchants', title: 'Marchands dérivants', text: 'Une flottille propose des outils rares contre des vivres.',
    choices: [
      { label: 'Échanger 30 vivres', cost: { food: 30 }, effect: { parts: 8, pearls: 10 } },
      { label: 'Décliner poliment', effect: { harmony: 1 } },
    ],
  },
  {
    id: 'turtleDream', title: 'Le rêve de la tortue', text: 'La nuit, toute la cité entend un chant venu des profondeurs.',
    choices: [
      { label: 'Écouter en silence', effect: { spirit: 18, growth: 7 } },
      { label: 'Organiser une fête', cost: { food: 20 }, effect: { harmony: 5, prosperity: 6 } },
    ],
  },
  {
    id: 'skyShadow', title: 'Ombre dans les nuages', text: 'Une formation inconnue survole la tortue. Amie ou éclaireuse ennemie ?',
    choices: [
      { label: 'Envoyer un signal', effect: { pearls: 8, relation: 3 } },
      { label: 'Armer les tours', effect: { temporaryDefense: 12 } },
    ],
  },
  {
    id: 'lanternMigration', title: 'Migration des lanternes', text: 'Des méduses lumineuses suivent la tortue et éclairent les quartiers bas.',
    choices: [
      { label: 'Partager les réserves', cost: { food: 18 }, effect: { harmony: 4, spirit: 12 } },
      { label: 'Récolter les filaments', effect: { pearls: 14, harmony: -1 } },
    ],
  },
  {
    id: 'deepCurrent', title: 'Le courant profond', text: 'La tortue infléchit soudain sa route vers une mer agitée.',
    choices: [
      { label: 'Renforcer les amarres', cost: { wood: 20 }, effect: { temporaryDefense: 10, vitality: 5 } },
      { label: 'Suivre son instinct', effect: { growth: 12, vitality: -5 } },
    ],
  },
  {
    id: 'lostGlider', title: 'Planeur à la dérive', text: 'Un petit équipage céleste demande refuge après avoir perdu son aérostat.',
    choices: [
      { label: 'Offrir des mécanismes', cost: { parts: 4 }, effect: { spirit: 14, pearls: 12 } },
      { label: 'Récupérer l’épave vide', effect: { parts: 7, wood: 10 } },
    ],
  },
  {
    id: 'shellGarden', title: 'Jardin d’écaille', text: 'Une mousse irisée fleurit autour d’une source sacrée.',
    choices: [
      { label: 'La laisser s’étendre', effect: { spirit: 16, growth: 9 } },
      { label: 'Dégager les chemins', effect: { wood: 14, prosperity: 5 } },
    ],
  },
  {
    id: 'saltFestival', title: 'Fête du sel neuf', text: 'Les habitants veulent célébrer la première récolte de sel de la saison.',
    choices: [
      { label: 'Préparer un grand repas', cost: { food: 28 }, effect: { harmony: 7, prosperity: 8 } },
      { label: 'Organiser une veillée sobre', effect: { harmony: 3, spirit: 4 } },
    ],
  },
  {
    id: 'whaleSong', title: 'Le chant sous la coque', text: 'Une baleine-monde psalmodie sous la carapace. Ses notes font vibrer les sources.',
    choices: [
      { label: 'Répondre par l’essence', cost: { spirit: 14 }, effect: { growth: 10, relation: 4 } },
      { label: 'Écouter sans répondre', effect: { spirit: 6, harmony: -1 } },
    ],
  },
  {
    id: 'tideToll', title: 'Le péage des marées', text: 'Des barques crabes réclament un droit de passage à l’entrée du port.',
    choices: [
      { label: 'Payer le péage', cost: { pearls: 12 }, effect: { relation: 4, harmony: 2 } },
      { label: 'Refuser et montrer les armes', effect: { temporaryDefense: 8, relation: -3 } },
    ],
  },
  {
    id: 'rustBloom', title: 'La rouille des ancres', text: 'Le sel a rongé les chaînes du port pendant la nuit.',
    choices: [
      { label: 'Forger des ancres neuves', cost: { parts: 5 }, effect: { temporaryDefense: 8, pearls: 6 } },
      { label: 'Gratter contre la carapace', effect: { stone: 10, vitality: -4 } },
    ],
  },
  {
    id: 'stormFlock', title: 'L’orage sur les greniers', text: 'Un orage lointain pousse les oiseaux de mer au-dessus des réserves.',
    choices: [
      { label: 'Ouvrir les greniers', cost: { food: 22 }, effect: { harmony: 4, growth: 6 } },
      { label: 'Laisser passer l’orage', effect: { wood: 12, harmony: -2 } },
    ],
  },
  {
    id: 'firstCarapace', title: 'La Première Carapace', text: 'Sous une source, les ouvriers dégagent une dalle gravée d’écailles plus anciennes que la cité.',
    choices: [
      { label: 'Creuser un sanctuaire autour', cost: { stone: 30, parts: 8 }, effect: { spirit: 24, growth: 12 } },
      { label: 'Vendre les fragments aux collectionneurs', effect: { pearls: 18, harmony: -2 } },
    ],
  },
  // Rencontres du Grand Tour : chacune n'arrive que dans ses eaux.
  {
    id: 'driftReef', region: 'ecume', title: 'Le récif qui passe', text: 'Un récif dérivant frôle la coque. Des moules le couvrent, et un vieux fanal y brûle encore.',
    choices: [
      { label: 'Jeter une passerelle', cost: { wood: 10 }, effect: { stone: 24, food: 14 } },
      { label: 'Saluer le fanal', effect: { harmony: 2 } },
    ],
  },
  {
    id: 'kelpPilgrims', region: 'varech', title: 'Les pèlerins du varech', text: 'Ils arrivent à pied, de fronde en fronde, et demandent à boire à la plus vieille source de la carapace.',
    choices: [
      { label: 'Dresser une table', cost: { food: 20 }, effect: { harmony: 6, spirit: 14 } },
      { label: 'Les guider sans halte', effect: { spirit: 6 } },
    ],
  },
  {
    id: 'dawnArch', region: 'atolls', title: 'L’arche de l’Aube', text: 'La tortue ralentit devant une arche à demi noyée. Les gravures racontent une plaque qui se brise.',
    choices: [
      { label: 'Relever les gravures', cost: { stone: 16 }, effect: { spirit: 20, growth: 10 } },
      { label: 'Ramasser la nacre au pied', effect: { pearls: 16, harmony: -1 } },
    ],
  },
  {
    id: 'clawMarks', region: 'basalte', title: 'Les griffures anciennes', text: 'Sur les orgues noires, des tortues sans nom ont laissé leur trace. La nôtre lève une nageoire.',
    choices: [
      { label: 'Tailler une marche pour elle', cost: { stone: 20 }, effect: { harmony: 5, prosperity: 8 } },
      { label: 'Extraire la pierre noire', effect: { stone: 34, relation: -2 } },
    ],
  },
  {
    id: 'rayPassage', region: 'courants', title: 'Le passage des raies', text: 'Vingt raies célestes traversent le soir. Leurs passagers cherchent un feu ami.',
    choices: [
      { label: 'Allumer les hauts feux', cost: { wood: 18 }, effect: { relation: 5, spirit: 10 } },
      { label: 'Suivre leur sillage', effect: { growth: 9, vitality: -4 } },
    ],
  },
  {
    id: 'underPassing', region: 'fosses', title: 'Ce qui passe dessous', text: 'Les cloches tintent sans vent. Sous la coque, une ombre plus longue que la cité met une heure à passer.',
    choices: [
      { label: 'Sonner toutes les cloches', cost: { pearls: 10 }, effect: { temporaryDefense: 5, harmony: 3 } },
      { label: 'Éteindre les feux et attendre', effect: { spirit: 20, harmony: -2 } },
    ],
  },
];

export const ENEMY_TYPES = {
  skiff: { name: 'Skiff pillard', type: 'sea', hp: 24, speed: 0.030, damage: 7, shot: 'ball', reload: 3.4, reward: { pearls: 4 } },
  rammer: { name: 'Bélier des récifs', type: 'sea', hp: 52, speed: 0.020, damage: 16, shot: 'ball', reload: 4.6, reward: { stone: 7, pearls: 6 } },
  abyssSpawn: { name: 'Rejeton abyssal', type: 'sea', hp: 78, speed: 0.015, damage: 23, shot: 'venom', reload: 4.4, reward: { spirit: 8, pearls: 9 } },
  glider: { name: 'Planeur pirate', type: 'air', hp: 22, speed: 0.038, damage: 6, shot: 'ball', reload: 3, reward: { pearls: 5 } },
  bomber: { name: 'Bombardier des nuages', type: 'air', hp: 48, speed: 0.024, damage: 15, shot: 'bomb', reload: 4.4, reward: { parts: 3, pearls: 7 } },
  stormRay: { name: 'Raie-tempête', type: 'air', hp: 82, speed: 0.018, damage: 25, shot: 'spark', reload: 4, reward: { spirit: 10, pearls: 10 } },
};

export const RESOURCE_META = {
  wood: { name: 'Bois' },
  stone: { name: 'Pierre' },
  food: { name: 'Vivres' },
  spirit: { name: 'Essence' },
  pearls: { name: 'Perles' },
  parts: { name: 'Mécanismes' },
};

export const PROGRESS_META = {
  prosperity: { name: 'Prospérité' },
  growth: { name: 'Croissance' },
  harmony: { name: 'Harmonie' },
  vitality: { name: 'Vitalité' },
  relation: { name: 'Relation' },
  temporaryDefense: { name: 'Défense temporaire' },
};
