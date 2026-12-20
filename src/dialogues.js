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
];

export const DIALOGUE_IDS = new Set(DIALOGUES.map((dialogue) => dialogue.id));

function currentTier(state) {
  return Math.max(0, Math.min(4, Number(state?.tier) || 0));
}

export function triggeredDialogues(state) {
  const tier = currentTier(state);
  const completed = new Set(Array.isArray(state?.completedQuests) ? state.completedQuests : []);
  return DIALOGUES.filter((dialogue) => {
    if (dialogue.trigger.type === 'age') return dialogue.trigger.tier === tier;
    return completed.has(dialogue.trigger.questId);
  });
}

export function pendingDialogues(state) {
  const seen = new Set(Array.isArray(state?.seenDialogues) ? state.seenDialogues : []);
  return triggeredDialogues(state).filter((dialogue) => !seen.has(dialogue.id));
}
