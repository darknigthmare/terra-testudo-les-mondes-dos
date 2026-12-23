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
  // Elle ne parle qu'en rêve (bible §12.1) ; l'interface remplace ce nom par celui choisi.
  tortue: {
    name: 'La tortue',
    role: 'Entendue en rêve',
    icon: 'turtle',
    voice: 'dream',
    dream: true,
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
  {
    id: 'voyage-varech',
    trigger: { type: 'region', region: 'varech' },
    character: 'tilo',
    text: 'Voyez comme elle ralentit pour brouter. Laissez-la faire : une tortue qui choisit son repas guérit deux fois.',
  },
  {
    id: 'voyage-atolls',
    trigger: { type: 'region', region: 'atolls' },
    character: 'onzePlumes',
    text: 'Cette arche est antérieure à toutes mes cartes. Je vais devoir recommencer l’introduction. Et le titre.',
  },
  {
    id: 'voyage-basalte',
    trigger: { type: 'region', region: 'basalte' },
    character: 'vhar',
    text: 'Vous êtes dans nos orgues, donc sous notre regard. Naviguez droit, et nous n’aurons rien à consigner.',
  },
  {
    id: 'voyage-courants',
    trigger: { type: 'region', region: 'courants' },
    character: 'neree',
    text: 'D’ici, la mer paraît petite. C’est une impression dangereuse : je double la garde vers le haut.',
  },
  {
    id: 'voyage-fosses',
    trigger: { type: 'region', region: 'fosses' },
    character: 'neree',
    text: 'J’ai compté les lanternes jusqu’à mille, puis l’une d’elles a cligné. J’ai cessé de compter.',
  },
  {
    id: 'tour-1',
    trigger: { type: 'tour' },
    character: 'neree',
    text: 'Je connais cette eau. C’est ici que j’ai allumé le premier feu. J’avais peur de la mer ; aujourd’hui, j’en garde les routes.',
  },
  {
    id: 'sable-bazaar',
    trigger: { type: 'building', building: 'greatMarket' },
    character: 'sable',
    text: 'Trois tréteaux à marée basse, voilà comment j’ai commencé. Maintenant, des mondes entiers font la queue, et je leur dis de patienter.',
  },
  {
    id: 'sable-doctrine',
    trigger: { type: 'doctrine' },
    character: 'sable',
    text: 'Une doctrine, enfin. Une garde qui sait où regarder coûte moins cher qu’une garde qui regarde partout.',
  },
  {
    id: 'plumes-rift',
    trigger: { type: 'event', eventId: 'dawnArch', choice: 0 },
    character: 'onzePlumes',
    text: 'J’ai relu les gravures trois fois. La Fêlure n’est pas une légende : elle a une date, une profondeur, et peut-être une suite.',
  },
  {
    id: 'plumes-under',
    trigger: { type: 'event', eventId: 'underPassing' },
    character: 'onzePlumes',
    text: 'Une heure pour passer sous nous. J’ai noté la longueur, puis je l’ai rayée. Certaines mesures ne devraient pas exister.',
  },
  {
    id: 'tilo-monument',
    trigger: { type: 'building', building: 'grandSanctuary' },
    character: 'tilo',
    text: 'J’ai dit non à chaque pierre de ce sanctuaire. Puis elle a posé la tête contre le mur, et elle a dormi. J’avais tort.',
  },
  {
    id: 'tilo-scar',
    trigger: { type: 'scar' },
    character: 'tilo',
    text: 'La plaque s’est ouverte quand elle a plongé pour nous. Ne la cachez pas : une victoire la refermera, et la trace sera belle.',
  },
  {
    id: 'tilo-mended',
    trigger: { type: 'mended' },
    character: 'tilo',
    text: 'Regardez, l’essence a coulé dans la fissure. Elle ne sera plus comme avant. Elle sera plus solide.',
  },
  {
    id: 'neree-roads',
    trigger: { type: 'raids', count: 5 },
    character: 'neree',
    text: 'Cinq raids, et les enfants dorment encore. Je ne guette plus l’ennemi, je guette le retour des nôtres.',
  },
  {
    id: 'vhar-partner',
    trigger: { type: 'crab', relation: 25 },
    character: 'vhar',
    text: 'Le Conseil m’oblige à vous appeler partenaire. Je m’exécute sans déplaisir, ce que vous voudrez bien ne pas répéter.',
  },
  {
    id: 'vhar-rival',
    trigger: { type: 'crab', relation: -45 },
    character: 'vhar',
    text: 'Vos actes ont été lus en séance. Personne n’a crié. C’est, chez nous, une très mauvaise nouvelle.',
  },
  {
    id: 'dream-1',
    trigger: { type: 'event', eventId: 'turtleDream', choice: 0 },
    character: 'tortue',
    text: '…Vous marchez doucement, la nuit, et je sens chaque pas. Restez. Je n’ai pas froid quand vous êtes là.',
  },
  {
    id: 'dream-2',
    trigger: { type: 'dream', tier: 3 },
    character: 'tortue',
    text: '…J’ai rêvé d’une eau sans rivage. Elle disait mon nom, celui que vous m’avez donné. Alors je suis remontée.',
  },
  {
    id: 'dream-3',
    trigger: { type: 'dream', tier: 4 },
    character: 'tortue',
    text: '…Je me souviens de tout, à présent. J’étais un rêve qui cherchait un dos. Vous êtes ce que j’ai rêvé de porter.',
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
    if (trigger.type === 'region') return Boolean(state?.voyage?.known?.includes(trigger.region));
    if (trigger.type === 'tour') return state?.voyage?.tours > 0;
    if (trigger.type === 'doctrine') return Boolean(state?.doctrine);
    if (trigger.type === 'scar') return state?.scars?.count > 0;
    if (trigger.type === 'mended') return state?.scars?.mended > 0;
    if (trigger.type === 'raids') return state?.stats?.raidsWon >= trigger.count;
    if (trigger.type === 'building') return Boolean(state?.tiles?.some((tile) => tile.building?.id === trigger.building));
    if (trigger.type === 'crab') return Boolean(state?.worldNodes?.some((node) => node.kind === 'crab' && node.visited && (trigger.relation > 0 ? node.relation >= trigger.relation : node.relation <= trigger.relation)));
    // Le rêve attend la nuit.
    if (trigger.type === 'dream') return tier === trigger.tier && (state.dayProgress > 0.8 || state.dayProgress < 0.2) && state.day > 1;
    return false;
  });
}

export function pendingDialogues(state) {
  const seen = new Set(Array.isArray(state?.seenDialogues) ? state.seenDialogues : []);
  return triggeredDialogues(state).filter((dialogue) => !seen.has(dialogue.id));
}
