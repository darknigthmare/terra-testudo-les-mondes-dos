// Répliques courtes des voix de la bible. Le module reste pur : il ne lit ni le
// DOM ni le stockage, et se contente de choisir les bulles autorisées par l'état.
export const DIALOGUE_CHARACTERS = {
  neree: {
    name: 'Nerée de la Vigie',
    role: 'Capitaine de guet',
    seal: 'N',
  },
  sable: {
    name: 'Sable',
    role: 'Quartier-maître du marché',
    seal: 'S',
  },
  onzePlumes: {
    name: 'L’Archiviste Onze-Plumes',
    role: 'Cartographe de l’académie',
    seal: 'O',
  },
  tilo: {
    name: 'Mère Tilo',
    role: 'Soigneuse de la carapace',
    seal: 'T',
  },
  vhar: {
    name: 'Consul Vhar',
    role: 'Émissaire des Clans de la Pince',
    seal: 'V',
  },
  // Voix sans visage : un sceau de baleine dessiné remplace la lettre, et chaque
  // réplique s'ouvre par une didascalie chantée (bible §12.7).
  chorale: {
    name: 'La Chorale des Profondeurs',
    role: 'Voix des baleines-mondes',
    icon: 'whale',
    voice: 'choir',
  },
};

export const DIALOGUES = [
  {
    id: 'age-0',
    trigger: { type: 'age', tier: 0 },
    character: 'neree',
    text: 'Une vigie ne voit pas loin. Elle voit tôt : trois feux sur la carapace, c’est déjà un monde à tenir.',
  },
  {
    id: 'age-1',
    trigger: { type: 'age', tier: 1 },
    character: 'sable',
    text: 'Le sel ne ment jamais sur le prix. Il dit que votre hameau a enfin quelque chose à vendre.',
  },
  {
    id: 'age-2',
    trigger: { type: 'age', tier: 2 },
    character: 'onzePlumes',
    text: 'Les courants se souviennent. C’est très gênant pour les archives, et très utile pour une cité qui grandit.',
  },
  {
    id: 'age-3',
    trigger: { type: 'age', tier: 3 },
    character: 'tilo',
    text: 'On ne guérit pas un dos en le chargeant de pierres. Laissez donc un peu d’herbe entre vos murailles.',
  },
  {
    id: 'age-4',
    trigger: { type: 'age', tier: 4 },
    character: 'vhar',
    text: 'Je ne vous menace pas. Je vous informe de la marée : les Clans de la Pince vous traitent désormais en égal.',
  },
  {
    id: 'quest-firstWatchtower',
    trigger: { type: 'quest', questId: 'firstWatchtower' },
    character: 'neree',
    text: 'Le premier regard est posé. Désormais, c’est la mer qui devra se demander ce que vous voyez.',
  },
  {
    id: 'quest-firstMarket',
    trigger: { type: 'quest', questId: 'firstMarket' },
    character: 'sable',
    text: 'Première perle gagnée, pas volée. Le marché se souviendra de votre nom — et de votre crédit.',
  },
  {
    id: 'quest-firstAcademy',
    trigger: { type: 'quest', questId: 'firstAcademy' },
    character: 'onzePlumes',
    text: 'Vos cartes couvrent enfin plus que votre coquille. Puis-je copier la marge avant que la Fêlure ne la déplace ?',
  },
  {
    id: 'quest-firstVictory',
    trigger: { type: 'quest', questId: 'firstVictory' },
    character: 'tilo',
    text: 'Les blessés sont rentrés. La carapace tient, mais elle réclame du repos, pas des trophées.',
  },
  {
    id: 'quest-firstHarbor',
    trigger: { type: 'quest', questId: 'firstHarbor' },
    character: 'vhar',
    text: 'Un port, donc. Les Clans de la Pince tolèrent les voisins qui paient leur passage — pour l’instant.',
  },
  {
    id: 'choir-firstWhale',
    trigger: { type: 'whale' },
    character: 'chorale',
    text: '(Un chant monte sous la coque, large et lent.) La Chorale te reconnaît, mémoire qui marche. Elle chantait la Fêlure bien avant tes archives.',
  },
  {
    id: 'choir-whaleSong-reply',
    trigger: { type: 'event', eventId: 'whaleSong', choice: 0 },
    character: 'chorale',
    text: '(Le chant se replie, puis rend une note claire.) Tu as répondu par l’essence. La Chorale portera ta voix jusqu’aux baleines qui passent.',
  },
  {
    id: 'choir-whaleSong-listen',
    trigger: { type: 'event', eventId: 'whaleSong', choice: 1 },
    character: 'chorale',
    text: '(Le chant s’éloigne sans se presser.) Tu as écouté sans répondre. La Chorale retiendra qu’une porte est restée close cette nuit.',
  },
  {
    id: 'choir-silence-end',
    trigger: { type: 'silence', outcome: 'end' },
    character: 'chorale',
    text: '(La Chorale chante bas, sans colère.) Tu as achevé un rêve. Nous en garderons la dernière note, pour que la Fêlure ne l’oublie pas.',
  },
  {
    id: 'choir-silence-lull',
    trigger: { type: 'silence', outcome: 'lull' },
    character: 'chorale',
    text: '(Le chant s’apaise en une berceuse lointaine.) Le Silence dort, et les Fosses se taisent. La Fêlure cessera de saigner pour un temps.',
  },
  {
    id: 'choir-silence-release',
    trigger: { type: 'silence', outcome: 'release' },
    character: 'chorale',
    text: '(Le chant s’ouvre vers le large.) Tu as laissé partir ce qui voulait finir. Le Grand Tour s’en souviendra, et la Chorale avec lui.',
  },
];

export const DIALOGUE_IDS = new Set(DIALOGUES.map((dialogue) => dialogue.id));

function currentTier(state) {
  return Math.max(0, Math.min(4, Number(state?.tier) || 0));
}

function metWhale(state) {
  const nodes = Array.isArray(state?.worldNodes) ? state.worldNodes : [];
  return nodes.some((node) => node && node.kind === 'whale' && (node.visited || node.explored || node.defeated));
}

function resolvedEvent(state, trigger) {
  const events = Array.isArray(state?.resolvedEvents) ? state.resolvedEvents : [];
  return events.some((entry) => entry
    && entry.id === trigger.eventId
    && (trigger.choice === undefined || String(entry.choice) === String(trigger.choice)));
}

export function triggeredDialogues(state) {
  const tier = currentTier(state);
  const completed = new Set(Array.isArray(state?.completedQuests) ? state.completedQuests : []);
  return DIALOGUES.filter((dialogue) => {
    const { trigger } = dialogue;
    if (trigger.type === 'age') return trigger.tier === tier;
    if (trigger.type === 'quest') return completed.has(trigger.questId);
    if (trigger.type === 'whale') return metWhale(state);
    if (trigger.type === 'event') return resolvedEvent(state, trigger);
    if (trigger.type === 'silence') return state?.silence === trigger.outcome;
    return false;
  });
}

export function pendingDialogues(state) {
  const seen = new Set(Array.isArray(state?.seenDialogues) ? state.seenDialogues : []);
  return triggeredDialogues(state).filter((dialogue) => !seen.has(dialogue.id));
}
