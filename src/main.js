import {
  activeModal as findActiveModal,
  announceTo,
  captureModalFocus,
  restoreModalFocus as restoreFocusTo,
  setBackgroundInert,
  trapModalFocus as trapModalFocusIn,
} from './a11y.js';
import {
  BUILD_CATEGORIES,
  BUILDINGS,
  ENEMY_TYPES,
  CAMPAIGN_ACTS,
  EXPEDITIONS,
  GAME_VERSION,
  PROGRESS_META,
  QUESTS,
  RESOURCE_META,
  SIDE_QUESTS,
  TERRAIN,
  TIERS,
} from './data.js';
import { ACHIEVEMENTS, achievementValue } from './achievements.js';
import { buildCodex, CODEX_CATEGORIES } from './codex.js';
import { determineEnding } from './endings.js';
import { drawPhoto, photoCaption } from './photo.js';
import { DIALOGUE_CHARACTERS, pendingDialogues } from './dialogues.js';
import {
  buildingIcon,
  combatIcon,
  controlIcon,
  enemyIcon,
  eventIcon,
  expeditionIcon,
  goalIcon,
  questIcon,
  regionIcon,
  regionIconPath,
  resourceIcon,
  terrainIcon,
  worldIcon,
} from './icons.js';
import {
  ARRIVAL,
  activeBounds,
  activeTiles,
  attackNode,
  availableSideQuests,
  buildingCostAt,
  chooseDoctrine,
  canAfford,
  canEvolve,
  claimQuest,
  claimSideQuest,
  closeCombat,
  COMBAT_POWERS,
  countBuildings,
  createGame,
  currentQuest,
  damagedTiles,
  deleteSave,
  DOCTRINE_TIER,
  doctrineCost,
  DOCTRINES,
  demolishBuilding,
  evolve,
  ENEMY_ROLES,
  expeditionAvailable,
  exploreNode,
  feedTurtle,
  focusEnemy,
  getActiveProfile,
  getEconomy,
  getTile,
  greetTurtle,
  hasSave,
  hydrateGame,
  isTileActive,
  levelFactor,
  MAX_BUILDING_LEVEL,
  loadGame,
  placeBuilding,
  profileSummary,
  questValue,
  repairAll,
  repairBuilding,
  revealedWorldCount,
  resolveEvent,
  SAVE_PROFILES,
  saveGame,
  setActiveProfile,
  setCourse,
  simulateSecond,
  startExpedition,
  startRaid,
  TEXT_SCALES,
  tradeWithNode,
  unlockedBuildingIds,
  upgradeBuilding,
  useCombatPower,
  validateUpgrade,
  voyageBlocked,
} from './state.js';
import { HOME_WATERS, REGIONS, REGION_BY_ID, crossing, neighbours, regionOf, turtleMood, voyageCost } from './voyage.js';
import { buildChronicle } from './chronicle.js';
import { TurtleRenderer } from './render.js';
import { AudioManager, RaidEars } from './audio.js';
import { readPad } from './gamepad.js';
import { skyLight } from './scenery.js';

const $ = (selector) => document.querySelector(selector);
const elements = {
  startScreen: $('#startScreen'),
  gameApp: $('#gameApp'),
  newGameForm: $('#newGameForm'),
  continueBtn: $('#continueBtn'),
  startVersion: $('#startVersion'),
  profilePicker: $('#profilePicker'),
  profileHint: $('#profileHint'),
  seedInput: $('#seedInput'),
  seedHint: $('#seedHint'),
  cityNameInput: $('#cityNameInput'),
  turtleNameInput: $('#turtleNameInput'),
  brandCity: $('#brandCity'),
  brandTier: $('#brandTier'),
  resourceBar: $('#resourceBar'),
  pauseBtn: $('#pauseBtn'),
  speedBtn: $('#speedBtn'),
  saveBtn: $('#saveBtn'),
  soundBtn: $('#soundBtn'),
  settingsBtn: $('#settingsBtn'),
  helpBtn: $('#helpBtn'),
  commandPanel: $('#commandPanel'),
  inspectorPanel: $('#inspectorPanel'),
  commandTabs: $('#commandTabs'),
  commandContent: $('#commandContent'),
  inspectorContent: $('#inspectorContent'),
  economySummary: $('#economySummary'),
  economyResources: $('#economyResources'),
  economyProduction: $('#economyProduction'),
  economyTrends: $('#economyTrends'),
  economyAlerts: $('#economyAlerts'),
  gameCanvas: $('#gameCanvas'),
  boardMirror: $('#boardMirror'),
  shellViewBtn: $('#shellViewBtn'),
  worldViewBtn: $('#worldViewBtn'),
  worldStatus: $('#worldStatus'),
  raidBanner: $('#raidBanner'),
  powerBar: $('#powerBar'),
  ageBanner: $('#ageBanner'),
  canvasHint: $('#canvasHint'),
  worldCanvas: $('#worldCanvas'),
  buildBar: $('#buildBar'),
  buildBarInfo: $('#buildBarInfo'),
  graphicsOptions: $('#graphicsOptions'),
  dialogueBubble: $('#dialogueBubble'),
  dialogueSeal: $('#dialogueSeal'),
  dialogueRole: $('#dialogueRole'),
  dialogueSpeaker: $('#dialogueSpeaker'),
  dialogueText: $('#dialogueText'),
  dialogueCloseBtn: $('#dialogueCloseBtn'),
  mobileCommandBtn: $('#mobileCommandBtn'),
  mobileInspectorBtn: $('#mobileInspectorBtn'),
  cameraControls: $('#cameraControls'),
  zoomOutBtn: $('#zoomOutBtn'),
  zoomInBtn: $('#zoomInBtn'),
  recenterBtn: $('#recenterBtn'),
  closeCommandMobile: $('#closeCommandMobile'),
  closeInspectorMobile: $('#closeInspectorMobile'),
  eventModal: $('#eventModal'),
  eventTitle: $('#eventTitle'),
  eventText: $('#eventText'),
  eventChoices: $('#eventChoices'),
  eventSymbol: $('#eventSymbol'),
  combatModal: $('#combatModal'),
  combatResultSymbol: $('#combatResultSymbol'),
  combatResultTitle: $('#combatResultTitle'),
  combatResultText: $('#combatResultText'),
  combatReward: $('#combatReward'),
  closeCombatBtn: $('#closeCombatBtn'),
  settingsModal: $('#settingsModal'),
  closeSettingsBtn: $('#closeSettingsBtn'),
  settingsTitle: $('#settingsTitle'),
  reduceMotionSwitch: $('#reduceMotionSwitch'),
  highContrastSwitch: $('#highContrastSwitch'),
  confirmDestructiveSwitch: $('#confirmDestructiveSwitch'),
  textScaleOptions: $('#textScaleOptions'),
  soundVolume: $('#soundVolume'),
  soundVolumeValue: $('#soundVolumeValue'),
  ambientVolume: $('#ambientVolume'),
  ambientVolumeValue: $('#ambientVolumeValue'),
  musicVolume: $('#musicVolume'),
  musicVolumeValue: $('#musicVolumeValue'),
  helpModal: $('#helpModal'),
  closeHelpBtn: $('#closeHelpBtn'),
  helpScenes: $('#helpScenes'),
  helpStoryLead: $('#helpStoryLead'),
  helpStepLabel: $('#helpStepLabel'),
  helpBackBtn: $('#helpBackBtn'),
  helpNextBtn: $('#helpNextBtn'),
  helpDoneBtn: $('#helpDoneBtn'),
  gameAnnouncements: $('#gameAnnouncements'),
  campaignModal: $('#campaignModal'),
  campaignCrown: $('#campaignCrown'),
  campaignTitle: $('#campaignTitle'),
  campaignLead: $('#campaignLead'),
  campaignStats: $('#campaignStats'),
  campaignEpilogue: $('#campaignEpilogue'),
  chronicleReadyBadge: $('#chronicleReadyBadge'),
  chronicleReadyLabel: $('#chronicleReadyLabel'),
  campaignExportBtn: $('#campaignExportBtn'),
  campaignContinueBtn: $('#campaignContinueBtn'),
  photoModal: $('#photoModal'),
  photoTitle: $('#photoTitle'),
  photoPreview: $('#photoPreview'),
  photoDownloadBtn: $('#photoDownloadBtn'),
  closePhotoBtn: $('#closePhotoBtn'),
  toastStack: $('#toastStack'),
  brandMark: $('#brandMark'),
};

// Static chrome marks are drawn like every other pictogram, never set as a font glyph.
function paintStaticIcons() {
  elements.brandMark.innerHTML = worldIcon('turtle');
  elements.pauseBtn.innerHTML = controlIcon('pause');
  elements.saveBtn.innerHTML = controlIcon('save');
  elements.soundBtn.innerHTML = controlIcon('sound');
  elements.settingsBtn.innerHTML = controlIcon('settings');
  elements.helpBtn.innerHTML = controlIcon('help');
  elements.campaignCrown.innerHTML = goalIcon('elder');
}

paintStaticIcons();

let state = null;
let renderer = null;
const audio = new AudioManager();
const ui = {
  activePanel: 'build',
  buildCategory: 'all',
  codexCategory: 'peuples',
  selectedBuildId: null,
  selectedTile: null,
  selectedWorldNodeId: null,
  view: 'shell',
  dismissedCombatId: null,
  newGame: false,
  reduceMotion: false,
};

let lastFrame = performance.now();
let lastTopRender = 0;
let lastPanelRender = 0;
let lastAutosave = 0;
let lastCombatId = null;
let lastCombatOutcome = null;
const raidEars = new RaidEars();
let lastPendingRaid = false;
let lastRenderedEventId = null;
let lastRenderedCombatKey = null;
let helpStep = 0;
let modalReturnFocus = null;
let boardMirrorSignature = '';
let lastEconomySummaryAt = 0;
let activeDialogueId = null;
let dialogueSuspended = false;
let economyTrendBaseline = null;
let economyTrendResult = null;
let activeEconomyAlerts = new Map();
let economyAlertsInitialized = false;
const ECONOMY_TREND_WINDOW_MS = 30000;
const seenMessages = new Set();
const touchPoints = new Map();
let pinchGesture = null;
let suppressTap = false;
let suppressTapTimer = 0;
let panGesture = null;
let ageBannerTimer = 0;
const padHeld = new Map();

const ALL_META = { ...RESOURCE_META, ...PROGRESS_META };
const WORLD_KIND_LABELS = {
  turtle: 'Tortue-monde',
  whale: 'Baleine-monde',
  crab: 'Crabe-forteresse',
  manta: 'Raie céleste',
  leviathan: 'Léviathan',
  island: 'Site ancien',
};
const LEGACY_GOALS = [
  { id: 'elder', title: 'Porteuse d’un royaume', target: 4, value: (next) => next.tier },
  { id: 'population', title: 'Cent voix sur le dos', target: 100, value: (next) => Math.floor(next.population) },
  { id: 'expeditions', title: 'Maître des courants', target: 8, value: (next) => next.stats.expeditionsCompleted },
  { id: 'raids', title: 'Carapace imprenable', target: 5, value: (next) => next.stats.raidsWon },
  { id: 'enemies', title: 'Gardienne de l’archipel', target: 30, value: (next) => next.stats.enemiesDefeated },
  { id: 'worlds', title: 'Tous les mondes connus', target: 9, value: (next) => next.stats.worldsVisited },
  { id: 'allies', title: 'Fédération des géants', target: 3, value: (next) => next.worldNodes.filter((node) => node.relation >= 25 && !node.defeated).length },
  { id: 'monuments', title: 'Trois merveilles elder', target: 3, value: (next) => ['citadel', 'grandSanctuary', 'worldGate'].filter((id) => countBuildings(next, id) > 0).length },
];

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatNumber(value, precise = false) {
  const number = Number(value || 0);
  if (Math.abs(number) >= 1000000) return `${(number / 1000000).toFixed(1)}M`;
  if (Math.abs(number) >= 1000) return `${(number / 1000).toFixed(1)}k`;
  if (precise && Math.abs(number) < 100) return number.toFixed(1);
  return Math.floor(number).toLocaleString('fr-FR');
}

function formatRate(value) {
  if (Math.abs(value) < 0.005) return '±0/s';
  return `${value > 0 ? '+' : ''}${value.toFixed(Math.abs(value) < 1 ? 2 : 1)}/s`;
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return minutes > 0 ? `${minutes} min ${rest.toString().padStart(2, '0')} s` : `${rest} s`;
}

function phaseName(progress) {
  if (progress < 0.18) return 'Nuit';
  if (progress < 0.31) return 'Aube';
  if (progress < 0.69) return 'Plein jour';
  if (progress < 0.82) return 'Crépuscule';
  return 'Nuit';
}

function relationInfo(value) {
  const score = Number(value) || 0;
  if (score >= 60) return { className: 'federated', label: 'Fédéré' };
  if (score >= 25) return { className: 'friendly', label: 'Allié' };
  if (score >= 0) return { className: 'neutral', label: 'Neutre' };
  if (score >= -44) return { className: 'wary', label: 'Méfiant' };
  return { className: 'hostile', label: 'Hostile' };
}

function relationNote(value) {
  const score = Number(value) || 0;
  if (score >= 60) return 'Fédéré : butin d’échange +30 % et route permanente, retour en 16 s.';
  if (score >= 25) return 'Allié : butin d’échange +15 %.';
  if (score <= -25) return 'Commerce fermé sous −25.';
  return '';
}

function resourceListHtml(values, stateRef = state, markMissing = false) {
  return Object.entries(values || {}).map(([resource, amount]) => {
    const meta = ALL_META[resource] || { name: resource };
    const missing = markMissing && resource in (stateRef?.resources || {}) && (stateRef.resources[resource] || 0) < amount;
    return `<span class="cost-chip ${missing ? 'missing' : ''}" title="${esc(meta.name)}"><span>${resourceIcon(resource)}<span class="sr-only">${esc(meta.name)} </span></span>${formatNumber(amount, amount < 10)}</span>`;
  }).join('');
}

function rewardListHtml(values) {
  return Object.entries(values || {}).map(([resource, amount]) => {
    const meta = ALL_META[resource] || { name: resource };
    return `<span class="reward-chip"><span>${resourceIcon(resource)}</span><strong>${formatNumber(amount, amount < 10)}</strong> ${esc(meta.name)}</span>`;
  }).join('');
}

function buildingProductionText(data) {
  const parts = [];
  for (const [resource, amount] of Object.entries(data.production || {})) {
    const meta = ALL_META[resource] || { name: resource };
    parts.push(`+${amount}/s ${meta.name.toLowerCase()}`);
  }
  if (data.housing) parts.push(`+${data.housing} logements`);
  if (data.defense && data.targets?.length) parts.push(`${data.defense} défense`);
  if (data.armor) parts.push(`+${data.armor} vitalité max.`);
  return parts.join(' · ') || 'Infrastructure de soutien';
}

function requirementText(requirements) {
  const entries = Object.entries(requirements || {});
  if (!entries.length) return 'Disponible immédiatement';
  return entries.map(([id, amount]) => `${amount} ${BUILDINGS[id]?.name || id}`).join(', ');
}

function showToast(text, tone = 'info', duration = 3200) {
  const toast = document.createElement('div');
  toast.className = `toast ${tone}`;
  toast.textContent = text;
  elements.toastStack.appendChild(toast);
  while (elements.toastStack.childElementCount > 3) elements.toastStack.firstElementChild.remove();
  window.setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(16px)';
    window.setTimeout(() => toast.remove(), 180);
  }, duration);
}

function announce(text) {
  announceTo(elements.gameAnnouncements, text, (callback) => window.setTimeout(callback, 20));
}

function dialogueBlocked() {
  return !state
    || dialogueSuspended
    || Boolean(findActiveModal(modalElements()))
    || Boolean(state.event)
    || Boolean(state.combat)
    || (state.tier >= TIERS.length - 1 && !state.campaign?.celebrated);
}

function showDialogue(entry) {
  const character = DIALOGUE_CHARACTERS[entry?.character];
  if (!character || !state) return;
  activeDialogueId = entry.id;
  state.seenDialogues = Array.isArray(state.seenDialogues) ? state.seenDialogues : [];
  elements.dialogueBubble.dataset.character = entry.character;
  // La Chorale n'a pas de visage : son sceau est la baleine dessinée, pas une lettre.
  elements.dialogueSeal.classList.toggle('has-icon', Boolean(character.icon));
  if (character.icon) elements.dialogueSeal.innerHTML = worldIcon(character.icon);
  else elements.dialogueSeal.textContent = character.seal;
  elements.dialogueRole.textContent = character.role;
  const speaker = character.dream ? state.turtleName : character.name;
  elements.dialogueSpeaker.textContent = speaker;
  elements.dialogueText.textContent = entry.text;
  elements.dialogueCloseBtn.setAttribute('aria-label', `Fermer la réplique de ${speaker}`);
  elements.dialogueBubble.hidden = false;
  if (!state.seenDialogues.includes(entry.id)) {
    state.seenDialogues.push(entry.id);
    saveGame(state, true);
  }
  if (character.voice) audio.play(character.voice);
  announce(`${speaker} : ${entry.text}`);
}

function syncDialogues() {
  if (!state || activeDialogueId || dialogueBlocked()) return;
  const next = pendingDialogues(state)[0];
  if (next) showDialogue(next);
}

function dismissDialogue() {
  if (!state || !activeDialogueId) return;
  const hadFocus = elements.dialogueBubble.contains(document.activeElement);
  activeDialogueId = null;
  elements.dialogueBubble.hidden = true;
  if (hadFocus) elements.gameCanvas.focus({ preventScroll: true });
  syncDialogues();
}

function isVisible(element) {
  return element instanceof HTMLElement && element.getClientRects().length > 0;
}

function modalElements() {
  return [elements.helpModal, elements.settingsModal, elements.eventModal, elements.combatModal, elements.campaignModal, elements.photoModal];
}

// The rest of the game is removed from the tab order and the accessibility
// tree while a dialog is open, so a virtual cursor cannot wander behind it.
function syncModalState() {
  setBackgroundInert([elements.startScreen, elements.gameApp], Boolean(findActiveModal(modalElements())));
}

function rememberModalFocus() {
  modalReturnFocus = captureModalFocus({
    document,
    isVisible,
    isEligible: (active) => !active.closest('.modal-layer'),
  });
}

function restoreModalFocus() {
  restoreFocusTo({ candidate: modalReturnFocus, fallback: elements.gameCanvas, isVisible });
  modalReturnFocus = null;
}

function focusModalTitle(title) {
  title?.focus({ preventScroll: true });
}

function renderHelpStep() {
  const scenes = [...elements.helpScenes.querySelectorAll('[data-help-step]')];
  helpStep = Math.max(0, Math.min(scenes.length - 1, helpStep));
  for (const scene of scenes) {
    const active = Number(scene.dataset.helpStep) === helpStep;
    scene.hidden = !active;
    scene.classList.toggle('active', active);
  }
  elements.helpStepLabel.textContent = `Étape ${helpStep + 1} sur ${scenes.length}`;
  elements.helpBackBtn.hidden = helpStep === 0;
  elements.helpNextBtn.hidden = helpStep === scenes.length - 1;
  elements.helpDoneBtn.hidden = helpStep !== scenes.length - 1;
}

function openHelp(step = 0) {
  if (!state) return;
  rememberModalFocus();
  helpStep = step;
  elements.helpStoryLead.textContent = `${state.turtleName}, jeune tortue, confie sa carapace à ${state.cityName}. Une Maison-coquille est déjà debout ; l’équilibre entre la cité et l’être qui la porte décidera de leur avenir.`;
  renderHelpStep();
  elements.helpModal.hidden = false;
  syncModalState();
  focusModalTitle(elements.helpModal.querySelector('[data-help-step]:not([hidden]) h2'));
  audio.play('click');
}

function closeHelp() {
  if (elements.helpModal.hidden) return;
  dialogueSuspended = false;
  elements.helpModal.hidden = true;
  syncModalState();
  if (state) {
    state.tutorialStep = Math.max(1, Number(state.tutorialStep) || 0);
    saveGame(state, true);
  }
  restoreModalFocus();
}

const GRAPHICS_LABELS = { auto: 'Automatique', high: 'Élevée', light: 'Légère' };
const TEXT_SCALE_LABELS = { 1: 'Normale', 1.15: 'Grande', 1.3: 'Très grande' };

function applySettings() {
  const settings = state?.settings || {};
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  document.body.classList.toggle('reduce-motion', Boolean(settings.reduceMotion));
  document.body.classList.toggle('high-contrast', Boolean(settings.highContrast));
  document.documentElement.style.setProperty('--text-scale', String(settings.textScale || 1));
  audio.setVolumes({ sound: settings.soundVolume, ambient: settings.ambientVolume, music: settings.musicVolume });
  ui.reduceMotion = Boolean(settings.reduceMotion) || prefersReduced;
  if (state) renderer?.setGraphics(settings.graphics);
}

function renderSettings() {
  const settings = state?.settings;
  if (!settings) return;
  elements.reduceMotionSwitch.classList.toggle('on', settings.reduceMotion);
  elements.reduceMotionSwitch.setAttribute('aria-checked', String(settings.reduceMotion));
  elements.highContrastSwitch.classList.toggle('on', settings.highContrast);
  elements.highContrastSwitch.setAttribute('aria-checked', String(settings.highContrast));
  const confirmDestructive = settings.confirmDestructive !== false;
  elements.confirmDestructiveSwitch.classList.toggle('on', confirmDestructive);
  elements.confirmDestructiveSwitch.setAttribute('aria-checked', String(confirmDestructive));
  const activeScale = elements.textScaleOptions.contains(document.activeElement)
    ? document.activeElement.dataset.scale
    : null;
  elements.textScaleOptions.innerHTML = TEXT_SCALES.map((scale) => `
    <button class="segmented-option ${scale === settings.textScale ? 'active' : ''}" data-scale="${scale}" type="button" role="radio" aria-checked="${scale === settings.textScale}">${TEXT_SCALE_LABELS[scale]}</button>`).join('');
  if (activeScale) {
    elements.textScaleOptions.querySelector(`[data-scale="${activeScale}"]`)?.focus({ preventScroll: true });
  }
  const graphicsFocused = elements.graphicsOptions.contains(document.activeElement);
  elements.graphicsOptions.innerHTML = Object.entries(GRAPHICS_LABELS).map(([id, label]) => `
    <button class="segmented-option ${id === settings.graphics ? 'active' : ''}" data-graphics="${id}" type="button" role="radio" aria-checked="${id === settings.graphics}">${label}</button>`).join('');
  if (graphicsFocused) elements.graphicsOptions.querySelector('.active')?.focus({ preventScroll: true });
  const soundPercent = Math.round(settings.soundVolume * 100);
  const ambientPercent = Math.round(settings.ambientVolume * 100);
  elements.soundVolume.value = String(soundPercent);
  elements.ambientVolume.value = String(ambientPercent);
  elements.soundVolumeValue.textContent = `${soundPercent} %`;
  elements.ambientVolumeValue.textContent = `${ambientPercent} %`;
  const musicPercent = Math.round(settings.musicVolume * 100);
  elements.musicVolume.value = String(musicPercent);
  elements.musicVolumeValue.textContent = `${musicPercent} %`;
  elements.musicVolume.setAttribute('aria-valuetext', `${musicPercent} %`);
  // Les sorties restent muettes (aria-live="off") : la valeur est portée par le curseur.
  elements.soundVolume.setAttribute('aria-valuetext', `${soundPercent} %`);
  elements.ambientVolume.setAttribute('aria-valuetext', `${ambientPercent} %`);
}

function updateSetting(patch, persist = true) {
  if (!state?.settings) return;
  state.settings = { ...state.settings, ...patch };
  applySettings();
  renderSettings();
  if (persist) saveGame(state, false);
}

function openSettings() {
  if (!state) return;
  rememberModalFocus();
  renderSettings();
  elements.settingsModal.hidden = false;
  syncModalState();
  focusModalTitle(elements.settingsTitle);
  audio.play('click');
}

function closeSettings() {
  if (elements.settingsModal.hidden) return;
  elements.settingsModal.hidden = true;
  syncModalState();
  restoreModalFocus();
}

// Les actions destructrices ne demandent confirmation que si le joueur l'a
// laissé activé dans les réglages.
function confirmDestructive(message) {
  if (state?.settings?.confirmDestructive === false) return true;
  return window.confirm(message);
}

function campaignStatsHtml() {
  const allies = state.worldNodes.filter((node) => !node.defeated && node.relation >= 25).length;
  const defeated = state.worldNodes.filter((node) => node.defeated).length;
  const legacyDone = LEGACY_GOALS.filter((goal) => goal.value(state) >= goal.target).length;
  const achievementsDone = ACHIEVEMENTS.filter((achievement) => state.achievements?.includes(achievement.id)).length;
  const metWorlds = state.worldNodes.filter((node) => !node.defeated && (node.visited || node.explored));
  const faithful = metWorlds.reduce((best, node) => (!best || node.relation > best.relation ? node : best), null);
  const values = [
    ['Temps de jeu', formatDuration(state.totalSeconds)],
    ['Âge atteint', TIERS[state.tier].name],
    ['Jours vécus', state.day],
    ['Habitants', Math.floor(state.population)],
    ['Bâtiments', countBuildings(state)],
    ['Expéditions', state.stats.expeditionsCompleted],
    ['Raids gagnés', state.stats.raidsWon],
    ['Mondes alliés', allies],
    ['Mondes vaincus', defeated],
    ['Ennemis vaincus', state.stats.enemiesDefeated],
    ['Héritages', `${legacyDone}/${LEGACY_GOALS.length}`],
    ['Succès', `${achievementsDone}/${ACHIEVEMENTS.length}`],
    ['Monde le plus fidèle', faithful ? faithful.name : 'Aucun'],
  ];
  return values.map(([label, value]) => {
    const isText = typeof value === 'string';
    return `<div class="campaign-stat"><strong class="${isText ? 'stat-text' : ''}">${isText ? esc(value) : formatNumber(value)}</strong><span>${esc(label)}</span></div>`;
  }).join('');
}

function openCampaignConclusion() {
  if (!state || state.tier < TIERS.length - 1) return;
  rememberModalFocus();
  const ending = determineEnding(state);
  state.campaign = {
    ...(state.campaign || {}),
    completedAt: state.campaign?.completedAt || Date.now(),
    ending: ending.id,
    celebrated: false,
  };
  elements.campaignTitle.textContent = ending.title;
  elements.campaignLead.textContent = ending.lead;
  elements.campaignEpilogue.innerHTML = `<p>${esc(ending.epilogue)}</p><blockquote>« ${esc(ending.proverb)} »</blockquote>`;
  elements.campaignStats.innerHTML = campaignStatsHtml();
  elements.campaignModal.hidden = false;
  syncModalState();
  focusModalTitle(elements.campaignTitle);
  saveGame(state, false);
  audio.play('victory');
}

function closeCampaignConclusion() {
  if (elements.campaignModal.hidden) return;
  elements.campaignModal.hidden = true;
  syncModalState();
  if (state) {
    state.campaign = { ...(state.campaign || {}), completedAt: state.campaign?.completedAt || Date.now(), celebrated: true };
    saveGame(state, false);
  }
  restoreModalFocus();
  renderAll(true);
}

function trapModalFocus(event, modal) {
  return trapModalFocusIn(event, modal, { document, isVisible });
}

function selectPanel(panel) {
  ui.activePanel = panel;
  for (const button of elements.commandTabs.querySelectorAll('button[data-panel]')) {
    const active = button.dataset.panel === panel;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  if (panel === 'world') setView('world');
  renderPanels(true);
}

function stopBuilding() {
  ui.selectedBuildId = null;
  elements.gameCanvas.classList.remove('build-cursor');
}

// Barre de chantier : ce que l'on pose, son prix et la sortie, toujours sous les yeux.
function renderBuildBar() {
  const id = ui.view === 'shell' ? ui.selectedBuildId : null;
  document.body.classList.toggle('is-building', Boolean(id));
  elements.buildBar.hidden = !id;
  if (!id) return;
  const cost = buildingCostAt(state, id);
  const ready = canAfford(state, cost);
  const spots = activeTiles(state).filter((tile) => !tile.building && BUILDINGS[id].allowed.includes(tile.terrain)).length;
  const advice = !ready ? 'Ressources insuffisantes' : spots ? 'Touchez une case éclairée' : 'Aucun terrain libre pour lui';
  const html = `${buildingIcon(id)}<span><strong>${esc(BUILDINGS[id].name)}</strong><small class="${ready && spots ? '' : 'lacking'}">${advice}</small><small>${resourceListHtml(cost, state, true)}</small></span>`;
  if (elements.buildBarInfo.dataset.html !== html) {
    elements.buildBarInfo.dataset.html = html;
    elements.buildBarInfo.innerHTML = html;
  }
}

function setView(view) {
  ui.view = view;
  renderer?.setMode(view);
  elements.shellViewBtn.classList.toggle('active', view === 'shell');
  elements.worldViewBtn.classList.toggle('active', view === 'world');
  elements.shellViewBtn.setAttribute('aria-pressed', String(view === 'shell'));
  elements.worldViewBtn.setAttribute('aria-pressed', String(view === 'world'));
  elements.cameraControls.hidden = view !== 'shell';
  if (view === 'world') {
    stopBuilding();
  }
  renderTopUI();
  renderPanels(true);
}

function enterGame(nextState, isNew = false) {
  state = nextState;
  ui.newGame = isNew;
  ui.activePanel = 'build';
  ui.buildCategory = 'all';
  ui.codexCategory = 'peuples';
  ui.selectedBuildId = null;
  ui.selectedTile = null;
  lastEconomySummaryAt = 0;
  economyTrendBaseline = null;
  economyTrendResult = null;
  activeEconomyAlerts = new Map();
  economyAlertsInitialized = false;
  ui.selectedWorldNodeId = state.selectedWorldNodeId || null;
  ui.view = 'shell';
  ui.dismissedCombatId = null;
  activeDialogueId = null;
  elements.dialogueBubble.hidden = true;
  dialogueSuspended = (isNew || Number(state.tutorialStep) < 1) && state.tier === 0;
  elements.startScreen.hidden = true;
  elements.gameApp.hidden = false;
  applySettings();

  if (!renderer) renderer = new TurtleRenderer(elements.gameCanvas, elements.worldCanvas, state.settings.graphics);
  else renderer.setGraphics(state.settings.graphics);
  renderer.setMode('shell');
  renderer.resetCamera();
  elements.cameraControls.hidden = false;
  for (const message of state.messages) seenMessages.add(message.id);
  lastCombatId = state.combat?.id || null;
  lastCombatOutcome = state.combat?.outcome || null;
  lastPendingRaid = Boolean(state.pendingRaid);
  raidEars.id = null;
  elements.commandPanel.classList.remove('mobile-open');
  elements.inspectorPanel.classList.remove('mobile-open');
  renderAll(true);
  renderSettings();
  saveGame(state, true);
  if ((isNew || Number(state.tutorialStep) < 1) && state.tier === 0) {
    window.setTimeout(() => openHelp(0), 0);
  } else if (state.tier >= TIERS.length - 1 && !state.campaign?.celebrated) {
    window.setTimeout(openCampaignConclusion, 0);
  } else {
    elements.gameCanvas.focus({ preventScroll: true });
  }
}

function updateResourceBar(economy) {
  elements.resourceBar.innerHTML = Object.entries(RESOURCE_META).map(([resource, meta]) => {
    const value = state.resources[resource] || 0;
    const rate = economy.net[resource] || 0;
    const rateClass = rate > 0.005 ? 'positive' : rate < -0.005 ? 'negative' : '';
    return `<div class="resource-chip" title="${esc(meta.name)}" aria-label="${esc(meta.name)} : ${formatNumber(value)}, ${esc(formatRate(rate))}">
      <span class="resource-icon">${resourceIcon(resource)}</span>
      <strong>${formatNumber(value)}</strong>
      <small class="${rateClass}">${formatRate(rate)}</small>
      <span class="sr-only">${esc(meta.name)}</span>
    </div>`;
  }).join('');
}

function setSummaryText(element, text) {
  if (element && element.textContent !== text) element.textContent = text;
}

function summaryRate(rate) {
  if (Math.abs(rate) < 0.005) return 'stable';
  const precision = Math.abs(rate) < 1 ? 2 : 1;
  return `${rate > 0 ? '+' : '−'}${Math.abs(rate).toFixed(precision).replace('.', ',')} par seconde`;
}

function summarySigned(value) {
  if (Math.abs(value) < 0.05) return '0';
  return `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(Math.abs(value) < 10 ? 1 : 0).replace('.', ',')}`;
}

// Une tendance compare les stocks au relevé précédent, pas la production
// instantanée : elle reste silencieuse et ne sert qu’au résumé persistant.
function updateEconomyTrend(now) {
  if (!economyTrendBaseline) {
    economyTrendBaseline = { at: now, resources: { ...state.resources } };
    return economyTrendResult;
  }
  if (now - economyTrendBaseline.at < ECONOMY_TREND_WINDOW_MS) return economyTrendResult;
  economyTrendResult = {};
  for (const resource of Object.keys(RESOURCE_META)) {
    const delta = (state.resources[resource] || 0) - (economyTrendBaseline.resources[resource] || 0);
    economyTrendResult[resource] = {
      delta,
      label: delta > 0.5 ? 'en hausse' : delta < -0.5 ? 'en baisse' : 'stable',
    };
  }
  economyTrendBaseline = { at: now, resources: { ...state.resources } };
  return economyTrendResult;
}

// Les seuils sont volontairement hystérétiques : une alerte active ne se
// referme qu’une fois la situation franchement revenue au vert. Une alerte
// n’est annoncée qu’à l’ouverture ou à la fermeture, jamais à chaque tick.
function economyAlertRules(economy) {
  const food = state.resources.food || 0;
  const foodLow = Math.max(8, state.population * 2.5);
  const rules = [
    {
      id: 'food',
      test: () => food < foodLow || economy.net.food < -0.02,
      clear: () => food > foodLow * 1.2 && economy.net.food > 0.02,
      label: () => {
        const parts = [];
        if (food < foodLow) parts.push(`vivres bas (${formatNumber(food)})`);
        if (economy.net.food < -0.02) parts.push(`vivres en baisse (${summaryRate(economy.net.food)})`);
        return parts.join(' et ') || 'vivres à surveiller';
      },
    },
    {
      id: 'housing',
      test: () => state.population >= economy.housing,
      clear: () => state.population <= economy.housing - 1,
      label: () => `logement saturé (${Math.floor(state.population)}/${economy.housing})`,
    },
    {
      id: 'workers',
      test: () => economy.workerEfficiency < 0.72,
      clear: () => economy.workerEfficiency > 0.8,
      label: () => `ouvriers insuffisants (efficacité ${Math.round(economy.workerEfficiency * 100)} %)`,
    },
    {
      id: 'defense',
      test: () => economy.defense < 8,
      clear: () => economy.defense > 10,
      label: () => `défense faible (${Math.round(economy.defense)})`,
    },
    {
      id: 'satiety',
      test: () => state.satiety < 35,
      clear: () => state.satiety > 40,
      label: () => `satiété basse (${Math.round(state.satiety)} %)`,
    },
  ];
  for (const [resource, meta] of Object.entries(RESOURCE_META)) {
    if (resource === 'food') continue;
    rules.push({
      id: `resource-${resource}`,
      test: () => (economy.net[resource] || 0) < -0.02,
      clear: () => (economy.net[resource] || 0) > 0.02,
      label: () => {
        const stock = state.resources[resource] || 0;
        const rate = economy.net[resource] || 0;
        const name = meta.name.toLowerCase();
        if (stock < 5) return `${name} presque épuisé (${formatNumber(stock)}) et en baisse (${summaryRate(rate)})`;
        return `${name} en baisse (${summaryRate(rate)})`;
      },
    });
  }
  return rules;
}

function evaluateEconomyAlerts(economy) {
  const next = new Map();
  for (const rule of economyAlertRules(economy)) {
    const wasActive = activeEconomyAlerts.has(rule.id);
    const active = wasActive ? !rule.clear() : rule.test();
    if (active) next.set(rule.id, rule.label());
  }
  const added = [...next].filter(([id]) => !activeEconomyAlerts.has(id));
  const removed = [...activeEconomyAlerts].filter(([id]) => !next.has(id));
  activeEconomyAlerts = next;
  if (economyAlertsInitialized && (added.length || removed.length)) {
    const messages = [];
    if (added.length) messages.push(`Nouvelles alertes économiques : ${added.map(([, label]) => label).join(' ; ')}.`);
    if (removed.length) messages.push(`Alertes économiques levées : ${removed.map(([, label]) => label).join(' ; ')}.`);
    announce(messages.join(' '));
  }
  economyAlertsInitialized = true;
  return [...next.values()];
}

function renderEconomySummary(economy) {
  if (!state || !elements.economySummary) return;
  const now = performance.now();
  if (now - lastEconomySummaryAt < 1000) return;
  lastEconomySummaryAt = now;
  const resources = Object.entries(RESOURCE_META)
    .map(([id, meta]) => `${meta.name} ${formatNumber(state.resources[id] || 0)}`)
    .join(' ; ');
  const production = Object.entries(RESOURCE_META)
    .map(([id, meta]) => `${meta.name} ${summaryRate(economy.net[id] || 0)}`)
    .join(' ; ');
  const trends = updateEconomyTrend(now);
  const trendText = trends
    ? `Tendances des stocks sur 30 secondes : ${Object.entries(trends)
      .map(([id, trend]) => `${RESOURCE_META[id].name} ${trend.label} (${summarySigned(trend.delta)})`)
      .join(' ; ')}.`
    : 'Tendances des stocks : observation en cours.';
  const alerts = evaluateEconomyAlerts(economy);
  setSummaryText(elements.economyResources, `Ressources : ${resources}.`);
  setSummaryText(elements.economyProduction, `Production nette : ${production}.`);
  setSummaryText(elements.economyTrends, trendText);
  setSummaryText(elements.economyAlerts, alerts.length ? `Alertes : ${alerts.join(' ; ')}.` : 'Alertes : aucune.');
}

function raidActive() {
  return Boolean(state?.combat && !state.combat.outcome);
}

// Les boutons sont créés une fois : le focus survit aux mises à jour de recharge.
function renderPowerBar() {
  const active = raidActive();
  elements.powerBar.hidden = !active;
  if (!active) return;
  if (!elements.powerBar.childElementCount) {
    elements.powerBar.innerHTML = Object.entries(COMBAT_POWERS).map(([id, power]) => `
      <button class="power-button" data-power="${id}" type="button" title="${esc(power.text)}" aria-keyshortcuts="${power.key}">
        <kbd aria-hidden="true">${power.key}</kbd><strong>${esc(power.name)}</strong><span class="power-cost">${resourceListHtml(power.cost)}</span><span class="power-state"></span>
      </button>`).join('') + `
      <button class="power-button" data-power="target" type="button" title="Désigne l’assaillant suivant : les défenses le visent d’abord et le frappent 20 % plus fort." aria-keyshortcuts="V">
        <kbd aria-hidden="true">V</kbd><strong>Cibler</strong><span class="power-cost">Suivant</span>
      </button>`;
  }
  const salvo = state.combat.enemies.some((enemy) => enemy.hp > 0 && enemy.salvo > 0);
  for (const [id, power] of Object.entries(COMBAT_POWERS)) {
    const button = elements.powerBar.querySelector(`[data-power="${id}"]`);
    const wait = state.combat.powers[id];
    const urged = salvo && (id === 'shell' || id === 'surge');
    button.classList.toggle('urged', Boolean(urged));
    const running = state.combat[`${id}Time`] > 0;
    const ready = wait <= 0 && canAfford(state, power.cost);
    button.style.setProperty('--cool', String(wait / power.cooldown));
    button.classList.toggle('running', running);
    button.setAttribute('aria-disabled', String(!ready));
    button.querySelector('.power-state').textContent = running ? 'Actif' : wait > 0 ? `${Math.ceil(wait)} s` : ready ? 'Prêt' : 'Manque';
  }
}

function triggerPower(id) {
  if (!raidActive()) return;
  if (id === 'target') {
    const alive = state.combat.enemies.filter((enemy) => enemy.hp > 0 && enemy.distance <= ARRIVAL).sort((a, b) => a.distance - b.distance);
    const current = alive.findIndex((enemy) => enemy.uid === state.combat.focusId);
    if (alive.length && !(alive.length === 1 && current === 0)) designateEnemy(alive[(current + 1) % alive.length].uid);
    return;
  }
  const result = useCombatPower(state, id);
  if (!result.ok) {
    audio.play('error');
    showToast(result.reason, 'warn');
    return;
  }
  audio.play(id);
  announce(`${COMBAT_POWERS[id].name}. ${COMBAT_POWERS[id].text}`);
  renderPowerBar();
}

function designateEnemy(uid) {
  const result = focusEnemy(state, uid);
  if (!result.ok) return;
  audio.play('click');
  announce(result.focused
    ? `Cible désignée : ${ENEMY_TYPES[result.enemy.id].name}${result.enemy.captain ? ', capitaine' : ''}. ${ENEMY_ROLES[result.enemy.id].text}`
    : 'Tir libre.');
}

function showAgeBanner() {
  const tier = TIERS[state.tier];
  elements.ageBanner.innerHTML = `<span>${['Premier', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième'][state.tier]} âge</span><strong>${esc(tier.name)}</strong>`;
  elements.ageBanner.hidden = false;
  window.clearTimeout(ageBannerTimer);
  ageBannerTimer = window.setTimeout(() => { elements.ageBanner.hidden = true; }, 4200);
}

function updateRaidBanner() {
  renderPowerBar();
  if (state.combat && !state.combat.outcome) {
    const alive = state.combat.enemies.filter((enemy) => enemy.hp > 0).length;
    elements.raidBanner.hidden = false;
    const charging = state.combat.enemies.find((enemy) => enemy.hp > 0 && enemy.salvo > 0);
    elements.raidBanner.classList.toggle('charging', Boolean(charging));
    elements.raidBanner.textContent = charging ? `Le capitaine charge · ${Math.ceil(charging.salvo)} s · Repli ou Ressac` : `${state.combat.type === 'air' ? 'RAID AÉRIEN' : 'RAID MARITIME'} · ${alive} ennemi${alive > 1 ? 's' : ''}${state.combat.enemies.some((enemy) => enemy.captain && enemy.hp > 0) ? ' · capitaine' : ''}`;
  } else if (state.pendingRaid) {
    elements.raidBanner.classList.remove('charging');
    elements.raidBanner.hidden = false;
    elements.raidBanner.textContent = `MENACE ${state.pendingRaid.type === 'air' ? 'AÉRIENNE' : 'MARITIME'} · impact dans ${Math.max(0, Math.ceil(state.pendingRaid.countdown))} s`;
  } else {
    elements.raidBanner.hidden = true;
  }
}

// Récompenses d'archipel déjà gagnées et non réclamées : le badge de l'onglet
// Chronique les signale sans devoir ouvrir le panneau.
function renderChronicleTabBadge() {
  const ready = availableSideQuests(state).filter((quest) => (
    state.completedSideQuests.includes(quest.id) && !state.claimedSideQuests.includes(quest.id)
  )).length;
  elements.chronicleReadyBadge.hidden = ready === 0;
  elements.chronicleReadyBadge.textContent = ready > 9 ? '9+' : String(ready);
  elements.chronicleReadyLabel.textContent = ready > 0
    ? `${ready} récompense${ready > 1 ? 's' : ''} d’archipel prête${ready > 1 ? 's' : ''}`
    : '';
}

function renderTopUI() {
  if (!state) return;
  renderBuildBar();
  const touchInput = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const economy = getEconomy(state);
  elements.brandCity.textContent = state.cityName;
  elements.brandTier.textContent = TIERS[state.tier].name;
  renderChronicleTabBadge();
  updateResourceBar(economy);
  renderEconomySummary(economy);
  elements.pauseBtn.innerHTML = controlIcon(state.paused ? 'play' : 'pause');
  elements.pauseBtn.classList.toggle('active', state.paused);
  elements.pauseBtn.setAttribute('aria-pressed', String(state.paused));
  elements.speedBtn.textContent = `×${state.gameSpeed}`;
  elements.soundBtn.classList.toggle('active', audio.enabled);
  elements.soundBtn.setAttribute('aria-pressed', String(audio.enabled));
  elements.worldStatus.innerHTML = `<strong>Jour ${state.day}</strong><span>${phaseName(state.dayProgress)} · ${esc(state.weather)}</span><span>${esc(state.voyage.heading ? `Vers ${REGION_BY_ID[state.voyage.heading].short} · ${Math.ceil(state.voyage.remaining)} s` : regionOf(state).short)}</span><span>Défense ${Math.round(economy.defense)}</span>`;
  updateRaidBanner();

  if (ui.view === 'world') {
    elements.canvasHint.textContent = 'Sélectionnez une créature-monde pour explorer, commercer ou lancer un assaut.';
  } else if (ui.selectedBuildId) {
    elements.canvasHint.textContent = `${BUILDINGS[ui.selectedBuildId].name} sélectionné — ${touchInput ? 'touchez' : 'cliquez sur'} une case compatible. Échap pour annuler.`;
  } else if (state.combat && !state.combat.outcome) {
    elements.canvasHint.textContent = touchInput ? 'Touchez un assaillant pour concentrer les tirs.' : 'Cliquez sur un assaillant pour concentrer les tirs. R, C et T : pouvoirs de la tortue.';
  } else {
    elements.canvasHint.textContent = touchInput
      ? 'Touchez une case pour l’inspecter. Pincez à deux doigts pour zoomer.'
      : 'Cliquez sur une case pour l’inspecter. Utilisez la molette pour zoomer.';
  }
}

function renderBuildPanel() {
  const unlocked = unlockedBuildingIds(state);
  const filtered = unlocked.filter((id) => ui.buildCategory === 'all' || BUILDINGS[id].category === ui.buildCategory);
  const nextTier = TIERS[state.tier + 1];
  const selected = ui.selectedBuildId ? BUILDINGS[ui.selectedBuildId] : null;

  return `<div class="section-block">
    ${selected ? `<div class="selected-build-banner">
      <strong>${buildingIcon(ui.selectedBuildId)} ${esc(selected.name)}</strong>
      <small>${esc(selected.description)}</small>
      <div class="inline-actions"><button class="small-button" data-action="cancel-build" type="button">Annuler la pose</button></div>
    </div>` : `<div class="info-card"><h3>Édifier sur la carapace</h3><p>Choisissez un bâtiment, puis cliquez sur une case. Le terrain et les voisins modifient les rendements.</p></div>`}

    <div class="filter-row" aria-label="Filtres de bâtiments">
      ${BUILD_CATEGORIES.map((category) => `<button class="filter-chip ${ui.buildCategory === category.id ? 'active' : ''}" data-action="build-category" data-id="${category.id}" type="button">${esc(category.name)}</button>`).join('')}
    </div>

    <div class="building-list">
      ${filtered.map((id) => {
        const data = BUILDINGS[id];
        const cost = buildingCostAt(state, id);
        const affordable = canAfford(state, cost);
        const count = countBuildings(state, id);
        return `<button class="building-card ${ui.selectedBuildId === id ? 'active' : ''}" data-action="select-build" data-id="${id}" type="button">
          <span class="building-icon">${buildingIcon(id)}</span>
          <span class="building-body">
            <span class="building-title-row"><strong>${esc(data.name)}</strong><small>${count > 0 ? `×${count}` : affordable ? 'Disponible' : 'À financer'}</small></span>
            <small>${esc(buildingProductionText(data))}</small>
            <span class="cost-row">${resourceListHtml(cost, state, true)}</span>
          </span>
        </button>`;
      }).join('') || `<div class="empty-state"><div><div class="empty-symbol">${buildingIcon('home')}</div><p>Aucun bâtiment dans cette catégorie.</p></div></div>`}
    </div>

    ${nextTier ? `<div class="info-card gold"><h3>Prochain âge : ${esc(nextTier.name)}</h3><p>${nextTier.unlocks.map((id) => BUILDINGS[id].name).join(' · ')}</p></div>` : ''}
  </div>`;
}

function renderExpeditionPanel() {
  const crewsBusy = Boolean(state.event || state.pendingRaid || state.combat);
  return `<div class="section-block">
    <div class="info-card"><h3>Partir au-delà du dos</h3><p>Les missions consomment des vivres. Les ports ouvrent la mer, les aérodromes le ciel et l’académie accélère les départs.</p></div>

    ${state.expeditions.length ? `<div class="section-title-row"><h3>Équipes en route</h3><small>${state.expeditions.length}/${2 + (countBuildings(state, 'academy') > 0 ? 1 : 0)}</small></div>
      <div class="card-list">${state.expeditions.map((running) => {
        const data = EXPEDITIONS.find((item) => item.id === running.dataId);
        const percent = 100 * (1 - running.remaining / running.total);
        return `<article class="expedition-card">
          <div class="card-header"><div><span class="card-symbol">${expeditionIcon(data.id)}</span><div><h4>${esc(data.name)}</h4><small>${data.mode === 'air' ? 'Voie aérienne' : data.mode === 'sea' ? 'Voie maritime' : 'Route mixte'}</small></div></div><small>${formatDuration(running.remaining)}</small></div>
          <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, percent)}%"></div></div>
          <div class="progress-labels"><span>En route</span><span>${Math.floor(percent)} %</span></div>
        </article>`;
      }).join('')}</div>` : ''}

    <div class="section-title-row"><h3>Missions disponibles</h3><small>${EXPEDITIONS.length} routes</small></div>
    <div class="card-list">
      ${EXPEDITIONS.map((data) => {
        const available = expeditionAvailable(state, data);
        const foodCost = Math.max(8, Math.ceil(data.duration * 0.32));
        const capacity = state.expeditions.length < 2 + (countBuildings(state, 'academy') > 0 ? 1 : 0);
        const canLaunch = available && capacity && !crewsBusy && state.resources.food >= foodCost;
        return `<article class="expedition-card ${available ? '' : 'locked'}">
          <div class="card-header"><div><span class="card-symbol">${expeditionIcon(data.id)}</span><div><h4>${esc(data.name)}</h4><small>${formatDuration(data.duration)} · danger ${Math.round(data.danger * 100)} %${HOME_WATERS[data.id] ? ` · ${HOME_WATERS[data.id] === state.voyage.region ? 'dans ses eaux : butin +25 %' : `butin +25 % depuis ${REGION_BY_ID[HOME_WATERS[data.id]].short}`}` : ''}</small></div></div></div>
          <p class="card-description">${esc(data.description)}</p>
          <div class="cost-row"><span class="cost-chip ${state.resources.food < foodCost ? 'missing' : ''}"><span>${resourceIcon('food')}</span>${foodCost}</span><span class="cost-chip">Requis : ${esc(requirementText(data.requirements))}</span></div>
          <div class="cost-row">${Object.entries(data.reward).map(([resource, range]) => `<span class="cost-chip production-chip"><span>${resourceIcon(resource)}</span>${range[0]}–${range[1]}</span>`).join('')}</div>
          <button class="small-button ${canLaunch ? 'accent' : ''}" data-action="start-expedition" data-id="${data.id}" type="button" ${canLaunch ? '' : 'disabled'}>${crewsBusy ? 'Équipages mobilisés' : available ? capacity ? 'Préparer le départ' : 'Équipes occupées' : 'Infrastructure manquante'}</button>
        </article>`;
      }).join('')}
    </div>
  </div>`;
}

// Ce que le rituel apporte en plus des seuils : les bâtiments du nouvel âge et
// les positions de l'archipel que l'éveil révèle sur la carte.
function renderUnlockPreview(next, worlds) {
  const kinds = [...new Set(worlds.map((node) => node.kind))];
  const chip = (icon, label) => `<span class="unlock-chip">${icon}<span>${esc(label)}</span></span>`;
  return `<div class="unlock-block">
    <div class="unlock-heading"><strong>Ce que l’éveil ouvre</strong><small>${next.unlocks.length} bâtiment${next.unlocks.length > 1 ? 's' : ''} · ${worlds.length} monde${worlds.length > 1 ? 's' : ''}</small></div>
    <div class="unlock-group">
      <span class="unlock-label">Bâtiments ouverts</span>
      <div class="unlock-grid">${next.unlocks.map((id) => chip(buildingIcon(id), BUILDINGS[id].name)).join('')}</div>
    </div>
    <div class="unlock-group">
      <span class="unlock-label">Mondes révélés</span>
      <div class="unlock-grid">${kinds.length
        ? kinds.map((kind) => chip(worldIcon(kind), `${WORLD_KIND_LABELS[kind] || 'Monde inconnu'}${worlds.filter((node) => node.kind === kind).length > 1 ? ` ×${worlds.filter((node) => node.kind === kind).length}` : ''}`)).join('')
        : '<span class="unlock-empty">Aucune nouvelle carte : l’archipel connu est complet.</span>'}</div>
    </div>
  </div>`;
}

function renderEvolutionPanel() {
  const economy = getEconomy(state);
  const current = TIERS[state.tier];
  const next = TIERS[state.tier + 1];
  const validation = canEvolve(state);
  const nextWorlds = next
    ? state.worldNodes.slice(revealedWorldCount(state), revealedWorldCount(state, state.tier + 1)).filter((node) => !node.discovered)
    : [];
  const path = TIERS.map((tier, index) => `<div class="tier-step ${index < state.tier ? 'completed' : index === state.tier ? 'current' : ''}">
    <span class="step-index">${index < state.tier ? '✓' : index + 1}</span>
    <div><strong>${esc(tier.name)}</strong><small>${activeTiles({ tiles: state.tiles, tier: index }).length} cases · ${tier.populationCap} habitants max.</small></div>
  </div>`).join('');

  return `<div class="section-block">
    <div class="info-card gold"><h3>${esc(state.turtleName)} — ${esc(current.name)}</h3><p>${esc(current.description)}</p></div>

    <div class="metric-grid">
      ${metricCard('Satiété', state.satiety, 100, `${Math.round(state.satiety)} %`, 'satiety')}
      ${metricCard('Croissance', state.growth, next?.growthRequired || state.growth, `${formatNumber(state.growth, true)}${next ? `/${next.growthRequired}` : ''}`, 'growth')}
      ${metricCard('Harmonie', state.harmony, 100, `${Math.round(state.harmony)} %`, 'harmony')}
      ${metricCard('Vitalité', state.vitality, economy.maxVitality, `${Math.round(state.vitality)}/${Math.round(economy.maxVitality)}`, 'vitality')}
    </div>

    ${renderMood(economy)}
    <button class="button secondary full" data-action="feed-turtle" type="button" ${state.resources.food >= 28 && state.satiety < 99 ? '' : 'disabled'}>Nourrir ${esc(state.turtleName)} · 28 vivres</button>

    ${next ? `<article class="tier-card">
      <div class="card-header"><div><span class="card-symbol">${questIcon('tier')}</span><div><h4>Éveil vers ${esc(next.name)}</h4><small>${activeTiles({ tiles: state.tiles, tier: state.tier + 1 }).length} cases · ${next.populationCap} habitants</small></div></div></div>
      <p class="card-description">${esc(next.description)}</p>
      <div class="requirement-list">
        ${requirementItem('Prospérité', state.prosperity, next.prosperityRequired)}
        ${requirementItem('Essence', state.resources.spirit, next.spiritRequired)}
        ${requirementItem('Croissance', state.growth, next.growthRequired)}
        ${requirementItem('Harmonie', state.harmony, 45)}
        ${requirementItem('Satiété', state.satiety, 35)}
      </div>
      ${renderUnlockPreview(next, nextWorlds)}
      <div class="cost-row"><span class="cost-chip">Rituel : ${resourceIcon('spirit')} ${Math.ceil(next.spiritRequired * 0.45)}</span></div>
      <button class="button primary full" data-action="evolve" type="button" ${validation.ok ? '' : 'disabled'}>Faire grandir la tortue-monde</button>
      ${validation.ok ? '' : `<small>${esc(validation.reason)}</small>`}
    </article>` : `<div class="info-card gold"><h3>Forme elder accomplie</h3><p>${esc(state.turtleName)} porte désormais un royaume vivant. Continuez à fédérer ou dominer l’archipel.</p></div>`}

    ${renderDoctrine()}
    <div class="section-title-row"><h3>Chemin des âges</h3><small>${TIERS.length} formes</small></div>
    <div class="tier-path">${path}</div>
  </div>`;
}

function metricCard(label, value, max, text, className) {
  const percent = max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 100;
  return `<div class="metric-card" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${Math.max(0, max)}" aria-valuenow="${Math.max(0, value)}"><div class="metric-head"><span>${esc(label)}</span><strong>${esc(text)}</strong></div><div class="bar-track"><div class="bar-fill ${className}" style="width:${percent}%"></div></div></div>`;
}

function requirementItem(label, value, needed) {
  const done = value >= needed;
  return `<div class="requirement-item ${done ? 'done' : 'missing'}"><span>${esc(label)}</span><strong>${formatNumber(value, true)} / ${formatNumber(needed, true)}</strong></div>`;
}

// Le Grand Tour en cercle : où nage la tortue, ce qu'elle a vu, où le courant peut la mener.
function voyageRing() {
  const { voyage } = state;
  const at = (index, r = 78) => { const a = (index / REGIONS.length) * Math.PI * 2 - Math.PI / 2; return [160 + Math.cos(a) * r * 1.38, 100 + Math.sin(a) * r]; };
  const here = REGIONS.indexOf(regionOf(state));
  let to = voyage.heading ? REGIONS.indexOf(REGION_BY_ID[voyage.heading]) : here;
  if (Math.abs(to - here) > 1) to += to > here ? -REGIONS.length : REGIONS.length;
  const [tx, ty] = at(here + (to - here) * crossing(state));
  return `<svg class="voyage-ring" viewBox="0 0 320 222" role="img" aria-label="Grand Tour : ${esc(regionOf(state).name)}, ${voyage.seen.length} eaux sur six pendant ce tour.">
    <ellipse cx="160" cy="100" rx="107.6" ry="78" class="voyage-path"/>
    ${REGIONS.map((region, index) => {
      const [x, y] = at(index);
      const known = voyage.known.includes(region.id);
      return `<g class="voyage-stop ${index === here ? 'here' : ''} ${voyage.seen.includes(region.id) ? 'seen' : ''} ${known ? '' : 'unknown'}"><circle cx="${x}" cy="${y}" r="17"/><svg x="${x - 10}" y="${y - 10}" width="20" height="20" viewBox="0 0 24 24">${regionIconPath(region.id)}</svg><text x="${x}" y="${y + 31}">${esc(region.short)}</text></g>`;
    }).join('')}
    ${voyage.heading ? `<circle class="voyage-boat" cx="${tx}" cy="${ty}" r="6"/>` : ''}
    <text class="voyage-count" x="160" y="98">${voyage.seen.length}/${REGIONS.length}</text><text class="voyage-note" x="160" y="116">${voyage.tours ? `${voyage.tours} tour${voyage.tours > 1 ? 's' : ''} bouclé${voyage.tours > 1 ? 's' : ''}` : 'eaux de ce tour'}</text>
  </svg>`;
}

function renderVoyage() {
  const { voyage } = state;
  const region = regionOf(state);
  const cost = voyageCost(state);
  return `<div class="section-title-row"><h3>Le Grand Tour</h3><small>${esc(region.short)}</small></div>
    <article class="node-card voyage-card">
      ${voyageRing()}
      <p class="card-description">${esc(region.text)}</p>
      <div class="detail-row"><span>Effet de ces eaux</span><strong>${esc(region.effect)}</strong></div>
      ${voyage.heading ? `<div class="progress-track"><div class="progress-fill" style="width:${crossing(state) * 100}%"></div></div>
        <div class="progress-labels"><span>Cap sur ${esc(REGION_BY_ID[voyage.heading].name)}</span><span>${Math.ceil(voyage.remaining)} s</span></div>`
    : neighbours(voyage.region).map((next, index) => {
      const reason = voyageBlocked(state, next.id);
      return `<button class="voyage-choice" data-action="set-course" data-id="${next.id}" type="button" ${reason ? 'disabled' : ''}>
          <span class="card-symbol">${regionIcon(next.id)}</span>
          <span><strong>${index ? 'Remonter vers' : 'Suivre le courant vers'} ${esc(next.name)}</strong><small>${esc(reason || next.effect)}</small></span>
          <span class="cost-chip">${resourceIcon('food')} ${cost.food}</span>
        </button>`;
    }).join('')}
    </article>`;
}

function renderDoctrine() {
  if (state.tier < DOCTRINE_TIER) return '';
  const cost = doctrineCost(state).spirit;
  return `<div class="section-title-row"><h3>Doctrine de guerre</h3><small>${state.doctrine ? esc(DOCTRINES[state.doctrine].name) : 'À choisir'}</small></div>
    <div class="inline-actions doctrine-choices">
      ${Object.entries(DOCTRINES).map(([id, doctrine]) => `<button class="small-button ${state.doctrine === id ? 'accent' : ''}" data-action="choose-doctrine" data-id="${id}" type="button" aria-pressed="${state.doctrine === id}" ${state.doctrine === id || state.combat || (cost && state.resources.spirit < cost) ? 'disabled' : ''}><strong>${esc(doctrine.name)}</strong><small>${esc(doctrine.text)}</small></button>`).join('')}
    </div>
    ${cost ? `<small>En changer coûte ${cost} essence.</small>` : ''}`;
}

function renderMood(economy) {
  const mood = turtleMood(state, economy.maxVitality);
  const { count, mended } = state.scars;
  return `<article class="info-card mood-card" data-mood="${mood.id}">
    <h3>${esc(state.turtleName)} · ${esc(mood.name)}</h3><p>${esc(mood.text)}</p>
    ${count ? `<p class="scar-note">${count - mended ? `${count - mended} fissure${count - mended > 1 ? 's' : ''} ouverte${count - mended > 1 ? 's' : ''}` : 'Aucune fissure ouverte'}${mended ? `, ${mended} refermée${mended > 1 ? 's' : ''} d’or` : ''}.</p>` : ''}
    <button class="small-button" data-action="greet-turtle" type="button" ${raidActive() ? 'disabled' : ''}>${state.greetedOn === state.day ? 'Lui parler' : 'Poser la main sur elle'}</button>
  </article>`;
}

function renderWorldPanel() {
  const nodes = state.worldNodes.filter((node) => node.discovered);
  return `<div class="section-block">
    <div class="info-card"><h3>L’archipel des géants</h3><p>D’autres peuples vivent sur des tortues, baleines, raies célestes et monstres-mondes. Vos décisions modifient durablement leurs relations.</p></div>
    <button class="button primary full" data-action="set-view" data-view="world" type="button">Ouvrir la carte de l’archipel</button>
    ${renderVoyage()}
    <div class="section-title-row"><h3>Mondes connus</h3><small>${nodes.length}/${state.worldNodes.length}</small></div>
    <div class="card-list">
      ${nodes.map((node) => {
        const relation = relationInfo(node.relation);
        return `<article class="node-card ${node.defeated ? 'locked' : ''}">
          <div class="card-header"><div><span class="card-symbol">${worldIcon(node.kind)}</span><div><h4>${esc(node.name)}</h4><small>${esc(node.faction)}</small></div></div><span class="node-relation ${relation.className}">${relation.label} ${node.relation > 0 ? '+' : ''}${node.relation}</span></div>
          <p class="card-description">${esc(node.description)}</p>
          <div class="stat-pairs"><div class="stat-pair"><span>Puissance</span><strong>${Math.round(node.power)}</strong></div><div class="stat-pair"><span>Accès</span><strong>${node.altitude === 'air' ? 'Ciel' : 'Mer'}</strong></div></div>
          <button class="small-button" data-action="select-node" data-id="${node.id}" type="button" ${node.defeated ? 'disabled' : ''}>Observer ce monde</button>
        </article>`;
      }).join('')}
    </div>
  </div>`;
}

function renderLegacyGoals() {
  const completed = LEGACY_GOALS.filter((goal) => goal.value(state) >= goal.target).length;
  return `<section id="chronicle-legacy" class="chronicle-section" aria-labelledby="chronicle-legacy-title">
    <div class="section-title-row"><h3 id="chronicle-legacy-title">Héritages du monde</h3><small>${completed}/${LEGACY_GOALS.length}</small></div>
    <div class="legacy-grid">
      ${LEGACY_GOALS.map((goal) => {
        const value = Math.max(0, goal.value(state));
        const done = value >= goal.target;
        return `<article class="legacy-goal ${done ? 'done' : ''}"><span>${goalIcon(goal.id)}</span><div><strong>${esc(goal.title)}</strong><small>${done ? 'Accompli' : 'Objectif de mode libre'}</small></div><em>${formatNumber(Math.min(value, goal.target))}/${goal.target}</em></article>`;
      }).join('')}
    </div>
  </section>`;
}

// Objectifs optionnels : les plus proches d'abord, les récompenses prêtes en
// tête. Ils n'apparaissent qu'aux paliers qui les ouvrent.
function sideQuestStatus(quest) {
  if (state.claimedSideQuests.includes(quest.id)) return 'claimed';
  if (state.completedSideQuests.includes(quest.id)) return 'ready';
  if (state.tier < (quest.minTier || 0)) return 'locked';
  return 'active';
}

// Liste complète : prêtes d'abord, puis en cours, reçues et enfin celles des
// âges à venir, pour que le joueur voie tout l'horizon de l'archipel.
function renderSideQuests() {
  const rank = { ready: 0, active: 1, claimed: 2, locked: 3 };
  const entries = SIDE_QUESTS
    .map((quest) => ({ quest, status: sideQuestStatus(quest) }))
    .sort((a, b) => rank[a.status] - rank[b.status]);
  const completed = entries.filter((entry) => entry.status === 'ready' || entry.status === 'claimed').length;
  const ready = entries.filter((entry) => entry.status === 'ready').length;
  return `<section id="chronicle-archipelago" class="chronicle-section" aria-labelledby="chronicle-archipelago-title">
    <div class="section-title-row"><h3 id="chronicle-archipelago-title">Objectifs de l’archipel</h3><small>${completed}/${SIDE_QUESTS.length}</small></div>
    ${ready ? `<p class="side-quest-ready">${ready} récompense${ready > 1 ? 's' : ''} prête${ready > 1 ? 's' : ''} à recevoir.</p>` : ''}
    <div class="side-quest-list">
      ${entries.map(({ quest, status }) => {
        const value = status === 'locked' ? 0 : Math.min(quest.amount, questValue(state, quest));
        const percent = Math.min(100, value / quest.amount * 100);
        return `<article class="side-quest ${status}">
          <span class="eyebrow">${esc(quest.faction)}</span>
          <strong>${esc(quest.title)}</strong>
          <p>${esc(quest.text)}</p>
          ${status === 'locked'
            ? `<small class="side-quest-hint">S’ouvre au rang ${esc(TIERS[quest.minTier].name)}.</small>`
            : `<div class="progress-track" role="progressbar" aria-label="Progression de ${esc(quest.title)}" aria-valuemin="0" aria-valuemax="${quest.amount}" aria-valuenow="${value}"><div class="progress-fill" style="width:${percent}%"></div></div>
               <div class="progress-labels"><span>${formatNumber(value, true)} / ${quest.amount}</span><span>${Math.floor(percent)} %</span></div>
               <div class="cost-row">${resourceListHtml(quest.reward)}</div>`}
          ${status === 'ready' ? `<button class="small-button accent" data-action="claim-side-quest" data-id="${quest.id}" type="button">Recevoir la récompense</button>`
            : status === 'claimed' ? '<small class="side-quest-hint">Récompense reçue.</small>' : ''}
        </article>`;
      }).join('')}
    </div>
  </section>`;
}

// Journal de campagne : les cinq actes, leurs quinze quêtes et la voix de
// chaque acte. L'objectif courant reste rappelé dans l'Observatoire ; ici, il
// est simplement marqué « actuelle » pour situer le joueur dans le récit.
function renderCampaignJournal() {
  const currentId = currentQuest(state)?.id || null;
  const questState = (quest) => {
    if (quest.id === currentId) {
      return { id: 'current', label: state.completedQuests.includes(quest.id) ? 'Actuelle · à réclamer' : 'Actuelle' };
    }
    if (state.completedQuests.includes(quest.id)) return { id: 'done', label: 'Accomplie' };
    return { id: 'upcoming', label: 'À venir' };
  };
  const totalDone = QUESTS.filter((quest) => state.completedQuests.includes(quest.id)).length;

  return `<section id="chronicle-campaign" class="chronicle-section" aria-labelledby="chronicle-campaign-title">
    <div class="section-title-row"><h3 id="chronicle-campaign-title">Journal de campagne</h3><small>${totalDone}/${QUESTS.length}</small></div>
    <div class="campaign-journal">
      ${CAMPAIGN_ACTS.map((act) => {
        const quests = act.questIds.map((id) => QUESTS.find((quest) => quest.id === id)).filter(Boolean);
        const done = quests.filter((quest) => state.completedQuests.includes(quest.id)).length;
        const isCurrent = Boolean(currentId && act.questIds.includes(currentId));
        return `<article class="journal-act ${isCurrent ? 'current' : ''} ${done === quests.length ? 'done' : ''}">
          <header class="journal-act-head">
            <span class="journal-chapter">${esc(act.numeral)}</span>
            <div><span class="journal-act-label">Acte ${esc(act.numeral)}</span><strong>${esc(act.name)}</strong><small><span class="journal-act-tier">${esc(act.tier)}</span> · <span class="journal-act-voice">${esc(act.voice)}</span></small></div>
            <em>${done}/${quests.length}</em>
          </header>
          <p class="journal-ambience">« ${esc(act.ambience)} »</p>
          <ol class="journal-quests">
            ${quests.map((quest) => {
              const status = questState(quest);
              return `<li class="journal-quest ${status.id}"${status.id === 'current' ? ' aria-current="step"' : ''}>
                <span class="journal-icon" aria-hidden="true">${questIcon(quest.type)}</span>
                <strong>${esc(quest.title)}</strong>
                <span class="journal-state">${status.label}</span>
              </li>`;
            }).join('')}
          </ol>
        </article>`;
      }).join('')}
    </div>
  </section>`;
}

function achievementGlyph(achievement) {
  const [type, value] = achievement.icon;
  if (type === 'goal') return goalIcon(value);
  if (type === 'building') return buildingIcon(value);
  if (type === 'world') return worldIcon(value);
  return questIcon(value);
}

// Les vingt succès : les acquis restent marqués, les autres montrent leur
// progression réelle sans jamais bloquer la partie.
function renderAchievements() {
  const unlocked = new Set(state.achievements || []);
  const count = ACHIEVEMENTS.filter((achievement) => unlocked.has(achievement.id)).length;
  return `<section id="chronicle-achievements" class="chronicle-section" aria-labelledby="chronicle-achievements-title">
    <div class="section-title-row"><h3 id="chronicle-achievements-title">Succès du voyage</h3><small>${count}/${ACHIEVEMENTS.length}</small></div>
    <div class="achievement-list">
      ${ACHIEVEMENTS.map((achievement) => {
        const done = unlocked.has(achievement.id);
        const value = Math.min(achievement.target, achievementValue(achievement, state));
        const percent = Math.min(100, value / achievement.target * 100);
        return `<article class="achievement ${done ? 'done' : ''}">
          <span class="achievement-glyph" aria-hidden="true">${achievementGlyph(achievement)}</span>
          <div class="achievement-copy">
            <strong>${esc(achievement.title)}</strong>
            <small>${esc(achievement.text)}</small>
            ${done ? '' : `<div class="progress-track" role="progressbar" aria-label="Progression de ${esc(achievement.title)}" aria-valuemin="0" aria-valuemax="${achievement.target}" aria-valuenow="${value}"><div class="progress-fill" style="width:${percent}%"></div></div>`}
          </div>
          <em>${done ? 'Accompli' : `${formatNumber(value)}/${achievement.target}`}</em>
        </article>`;
      }).join('')}
    </div>
  </section>`;
}

// Sommaire du panneau Chronique : cinq ancres collantes pour rejoindre
// directement une section sans parcourir les milliers de pixels du panneau.
function chronicleSectionNav() {
  const journalDone = QUESTS.filter((quest) => state.completedQuests.includes(quest.id)).length;
  const legacyDone = LEGACY_GOALS.filter((goal) => goal.value(state) >= goal.target).length;
  const sideDone = SIDE_QUESTS.filter((quest) => ['ready', 'claimed'].includes(sideQuestStatus(quest))).length;
  const achievementDone = ACHIEVEMENTS.filter((achievement) => (state.achievements || []).includes(achievement.id)).length;
  const items = [
    { target: 'chronicle-campaign', label: 'Campagne', full: 'Journal de campagne', count: `${journalDone}/${QUESTS.length}` },
    { target: 'chronicle-legacy', label: 'Héritages', full: 'Héritages du monde', count: `${legacyDone}/${LEGACY_GOALS.length}` },
    { target: 'chronicle-archipelago', label: 'Archipel', full: 'Objectifs de l’archipel', count: `${sideDone}/${SIDE_QUESTS.length}` },
    { target: 'chronicle-achievements', label: 'Succès', full: 'Succès du voyage', count: `${achievementDone}/${ACHIEVEMENTS.length}` },
    { target: 'chronicle-log', label: 'Voyage', full: 'Journal du voyage', count: `Jour ${state.day}` },
  ];
  return `<nav class="chronicle-nav" aria-label="Sections de la chronique">
    ${items.map((item) => `<button type="button" data-action="chronicle-jump" data-target="${item.target}" aria-label="${esc(item.full)} — ${esc(item.count)}"><span>${esc(item.label)}</span><small>${esc(item.count)}</small></button>`).join('')}
  </nav>`;
}

function renderChroniclePanel() {
  const stats = state.stats;
  return `<div class="section-block">
    ${chronicleSectionNav()}

    <div class="stat-pairs">
      <div class="stat-pair"><span>Bâtiments posés</span><strong>${stats.buildingsPlaced}</strong></div>
      <div class="stat-pair"><span>Expéditions</span><strong>${stats.expeditionsCompleted}</strong></div>
      <div class="stat-pair"><span>Raids remportés</span><strong>${stats.raidsWon}</strong></div>
      <div class="stat-pair"><span>Ennemis vaincus</span><strong>${stats.enemiesDefeated}</strong></div>
      <div class="stat-pair"><span>Mondes visités</span><strong>${stats.worldsVisited}</strong></div>
      <div class="stat-pair"><span>Échanges</span><strong>${stats.trades}</strong></div>
    </div>

    ${renderCampaignJournal()}

    ${renderLegacyGoals()}

    ${renderSideQuests()}

    ${renderAchievements()}

    <div class="info-card danger"><h3>Éprouver les défenses</h3><p>Lance immédiatement un véritable raid. Les dégâts et récompenses sont conservés.</p>
      <div class="inline-actions" style="margin-top:9px">
        <button class="small-button danger" data-action="manual-raid" data-type="sea" type="button" ${state.combat || state.pendingRaid ? 'disabled' : ''}>Raid maritime</button>
        <button class="small-button danger" data-action="manual-raid" data-type="air" type="button" ${state.combat || state.pendingRaid ? 'disabled' : ''}>Raid aérien</button>
      </div>
    </div>

    <div class="info-card"><h3>Sauvegarde</h3><p>La partie est enregistrée automatiquement dans le profil ${getActiveProfile()}. Vous pouvez aussi exporter un fichier JSON pour la transférer.</p>
      <p class="save-seed">Graine de l’archipel : <strong>${state.seed}</strong>.</p>
      <div class="inline-actions" style="margin-top:9px">
        <button class="small-button" data-action="manual-save" type="button">Sauvegarder</button>
        <button class="small-button" data-action="export-save" type="button">Exporter</button>
        <button class="small-button" data-action="import-save" type="button">Importer</button>
        <button class="small-button" data-action="copy-seed" type="button">Copier le lien de la graine</button>
        <button class="small-button danger" data-action="reset-game" type="button">Nouvelle partie</button>
      </div>
    </div>

    <div class="info-card"><h3>Mode photo</h3><p>Composez une image PNG de la carapace, encadrée d’une plaque gravée au nom de ${esc(state.cityName)}, puis téléchargez-la.</p>
      <div class="inline-actions" style="margin-top:9px">
        <button class="small-button accent" data-action="open-photo" type="button">${controlIcon('photo')} Créer une photo de la carapace</button>
      </div>
    </div>

    <section id="chronicle-log" class="chronicle-section" aria-labelledby="chronicle-log-title">
      <div class="section-title-row"><h3 id="chronicle-log-title">Journal du voyage</h3><small>Jour ${state.day} · ${state.messages.length} note${state.messages.length > 1 ? 's' : ''}</small></div>
      <div class="message-list">${state.messages.map((message) => `<div class="message-item ${message.tone}"><span class="message-dot"></span><div><p>${esc(message.text)}</p><time>${message.at < 1 ? 'Départ' : `J${Math.max(1, Math.floor(message.at / 72) + 1)}`}</time></div></div>`).join('')}</div>
    </section>
  </div>`;
}

function commandPanelHtml() {
  if (ui.activePanel === 'build') return renderBuildPanel();
  if (ui.activePanel === 'expeditions') return renderExpeditionPanel();
  if (ui.activePanel === 'evolution') return renderEvolutionPanel();
  if (ui.activePanel === 'world') return renderWorldPanel();
  if (ui.activePanel === 'codex') return renderCodexPanel();
  return renderChroniclePanel();
}

function codexGlyph(entry) {
  if (entry.iconType === 'building') return buildingIcon(entry.iconValue);
  if (entry.iconType === 'enemy') return enemyIcon(entry.iconValue);
  if (entry.iconType === 'region') return regionIcon(entry.iconValue);
  if (entry.iconType === 'expedition') return expeditionIcon(entry.iconValue);
  if (entry.iconType === 'faction') return goalIcon('allies');
  return worldIcon(entry.iconValue);
}

function codexEntryHtml(entry) {
  return `<details class="codex-entry ${entry.unlocked ? 'unlocked' : 'locked'}">
    <summary>
      <span class="codex-glyph" aria-hidden="true">${codexGlyph(entry)}</span>
      <span class="codex-entry-heading">
        <strong>${esc(entry.title)}</strong>
        <small>${esc(entry.subtitle)}</small>
      </span>
      <span class="codex-state">${entry.unlocked ? 'Révélé' : 'À découvrir'}</span>
    </summary>
    <div class="codex-entry-body">
      ${entry.unlocked
        ? `<p>${esc(entry.description)}</p>`
        : `<p class="codex-locked-copy">Cette page attend encore d’être écrite.</p><p class="codex-unlock-hint">${esc(entry.unlockHint)}</p>`}
    </div>
  </details>`;
}

function renderCodexPanel() {
  const codex = buildCodex(state);
  const active = codex.categories.find((category) => category.id === ui.codexCategory) || codex.categories[0];
  if (active.id !== ui.codexCategory) ui.codexCategory = active.id;

  return `<div class="section-block codex-panel">
    <div class="info-card codex-intro">
      <h3>Chronique du monde</h3>
      <p>Un codex vivant, nourri par les âges traversés et les mondes approchés. Les pages encore fermées s’ouvriront au fil de votre histoire.</p>
      <div class="codex-progress"><strong>${codex.unlocked} / ${codex.total}</strong><span>entrées révélées</span></div>
    </div>

    <div class="filter-row codex-filters" role="group" aria-label="Catégories du codex">
      ${codex.categories.map((category) => `<button class="filter-chip codex-filter ${category.id === active.id ? 'active' : ''}" data-action="codex-category" data-id="${category.id}" type="button" aria-pressed="${category.id === active.id}">${esc(category.name)} <small>${category.unlocked}/${category.total}</small></button>`).join('')}
    </div>

    <div class="section-title-row codex-heading"><h3>${esc(active.name)}</h3><small>${active.unlocked}/${active.total}</small></div>
    <p class="codex-category-description">${esc(active.description)}</p>
    <div class="codex-list">${active.entries.map(codexEntryHtml).join('')}</div>
  </div>`;
}

function renderQuestCard() {
  const quest = currentQuest(state);
  if (!quest)   return `<article class="quest-card ready"><span class="eyebrow">DESTIN ACCOMPLI</span><h3>${questIcon('victory')} Chronique complète</h3><p>Tous les objectifs fondateurs sont achevés. Le monde continue librement.</p></article>`;
  const value = questValue(state, quest);
  const percent = Math.min(100, value / quest.amount * 100);
  const ready = state.completedQuests.includes(quest.id) && !state.claimedQuests.includes(quest.id);
  return `<article class="quest-card ${ready ? 'ready' : ''}">
    <span class="eyebrow">OBJECTIF ACTUEL</span>
    <h3>${questIcon(quest.type)} ${esc(quest.title)}</h3>
    <p>${esc(quest.text)}</p>
    <div class="progress-track" role="progressbar" aria-label="Progression de l’objectif" aria-valuemin="0" aria-valuemax="${quest.amount}" aria-valuenow="${value}"><div class="progress-fill" style="width:${percent}%"></div></div>
    <div class="progress-labels"><span>${formatNumber(value, true)} / ${quest.amount}</span><span>${Math.floor(percent)} %</span></div>
    <div class="cost-row">${resourceListHtml(quest.reward)}</div>
    ${ready ? `<button class="small-button accent" data-action="claim-quest" data-id="${quest.id}" type="button">Recevoir la récompense</button>` : ''}
  </article>`;
}

function renderVitalSummary(economy) {
  const damaged = damagedTiles(state).length;
  return `<div class="metric-grid">
    ${metricCard('Population', state.population, economy.housing, `${Math.floor(state.population)}/${economy.housing}`, 'population')}
    ${metricCard('Vitalité', state.vitality, economy.maxVitality, `${Math.round(state.vitality)}/${Math.round(economy.maxVitality)}`, 'vitality')}
    ${metricCard('Harmonie', state.harmony, 100, `${Math.round(state.harmony)} %`, 'harmony')}
    ${metricCard('Satiété', state.satiety, 100, `${Math.round(state.satiety)} %`, 'satiety')}
  </div>${damaged ? `<button class="small-button repair-all" data-action="repair-all" type="button" ${raidActive() ? 'disabled' : ''}>Réparer ${damaged > 1 ? `les ${damaged} bâtiments abîmés` : 'le bâtiment abîmé'}</button>` : ''}`;
}

function renderEconomyInspector(economy) {
  return `${renderMood(economy)}<article class="info-card">
    <h3>${esc(state.cityName)}</h3>
    <p>${esc(TIERS[state.tier].subtitle)}. ${activeTiles(state).length} cases éveillées sur la carapace.</p>
  </article>
  <div class="stat-pairs">
    <div class="stat-pair"><span>Ouvriers</span><strong>${Math.floor(state.population * 0.72)}/${economy.workersRequired}</strong></div>
    <div class="stat-pair"><span>Efficacité</span><strong>${Math.round(economy.workerEfficiency * 100)} %</strong></div>
    <div class="stat-pair"><span>Défense mer</span><strong>${Math.round(economy.seaDefense)}</strong></div>
    <div class="stat-pair"><span>Défense air</span><strong>${Math.round(economy.airDefense)}</strong></div>
  </div>
  <article class="info-card"><h3>Conseil de la cité</h3><p>${economy.net.food < 0 ? 'Les vivres diminuent. Ajoutez des fermes ou des réservoirs avant d’accueillir de nouveaux habitants.' : economy.workerEfficiency < 0.72 ? 'Les bâtiments manquent d’ouvriers. Construisez des maisons et laissez la population croître.' : economy.defense < 8 ? 'La cité reste vulnérable. Une tour de vigie limitera les dégâts du prochain raid.' : 'La cité est stable. Préparez la prochaine évolution ou ouvrez une route vers l’archipel.'}</p></article>`;
}

function rankHtml(tile, data) {
  if (data.unique) return '';
  const check = validateUpgrade(state, tile.x, tile.y);
  const level = tile.building.level || 1;
  return `<div class="detail-row"><span>Rang</span><strong>${level} / ${MAX_BUILDING_LEVEL} · rendement ×${formatNumber(levelFactor(tile.building), true)}</strong></div>
    ${check.cost ? `<div class="inline-actions"><button class="small-button upgrade-button" data-action="upgrade-building" type="button" ${check.ok ? '' : 'disabled'}>Passer au rang ${check.level} · ${resourceListHtml(check.cost, state, true)}</button></div>
    ${check.ok ? '' : `<p class="card-description">${esc(check.reason)}</p>`}` : ''}`;
}

function renderTileInspector(tile) {
  const terrain = TERRAIN[tile.terrain];
  if (!tile.building) {
    const compatible = unlockedBuildingIds(state)
      .filter((id) => BUILDINGS[id].allowed.includes(tile.terrain))
      .slice(0, 4)
      .map((id) => BUILDINGS[id].name)
      .join(' · ');
    return `<article class="tile-card">
      <div class="tile-title"><div><h3>${esc(terrain.name)}</h3><small>Case ${tile.x + 1}, ${tile.y + 1}</small></div><span class="tile-symbol">${terrainIcon(tile.terrain)}</span></div>
      <p class="card-description">Case libre de la carapace. ${terrain.production ? `Affinité naturelle : ${RESOURCE_META[terrain.production]?.name || terrain.production}.` : 'Terrain polyvalent.'}</p>
      <div class="detail-row"><span>Constructible</span><strong>${compatible ? 'Oui' : 'Non'}</strong></div>
      <div class="info-card"><h3>Constructions adaptées</h3><p>${compatible || 'Aucun bâtiment actuellement débloqué.'}</p></div>
      <button class="small-button" data-action="open-build-for-tile" type="button">Choisir un bâtiment</button>
    </article>`;
  }

  const data = BUILDINGS[tile.building.id];
  const hp = tile.building.hp;
  return `<article class="tile-card">
    <div class="tile-title"><div><h3>${buildingIcon(tile.building.id)} ${esc(data.name)}</h3><small>${esc(terrain.name)}${tile.building.level > 1 ? ` · rang ${tile.building.level}` : ''}</small></div><span class="tile-symbol">${buildingIcon(tile.building.id)}</span></div>
    <p class="card-description">${esc(data.description)}</p>
    <div class="progress-track"><div class="progress-fill ${hp < 45 ? 'danger' : ''}" style="width:${Math.max(0, hp)}%"></div></div>
    <div class="progress-labels"><span>Intégrité</span><span>${Math.round(hp)} %</span></div>
    <div class="detail-row"><span>Production</span><strong>${esc(buildingProductionText(data))}</strong></div>
    <div class="detail-row"><span>Ouvriers</span><strong>${data.workers || 0}</strong></div>
    ${data.defense && data.targets?.length ? `<div class="detail-row"><span>Défense</span><strong>${data.defense} · ${data.targets.map((target) => target === 'air' ? 'Ciel' : 'Mer').join(' + ')}</strong></div>` : ''}
    ${data.armor ? `<div class="detail-row"><span>Armure</span><strong>+${data.armor} vitalité max.</strong></div>` : ''}
    ${rankHtml(tile, data)}
    <div class="inline-actions">
      <button class="small-button" data-action="repair-building" type="button" ${hp >= 99.5 ? 'disabled' : ''}>Réparer</button>
      <button class="small-button danger" data-action="demolish-building" type="button">Démolir</button>
    </div>
  </article>`;
}

function renderWorldNodeInspector(node) {
  const relation = relationInfo(node.relation);
  const seaAvailable = countBuildings(state, 'harbor') > 0;
  const airAvailable = countBuildings(state, 'skyDock') + countBuildings(state, 'aerie') > 0;
  const accessAvailable = node.altitude === 'air' ? airAvailable : seaAvailable;
  const assaultMode = node.altitude === 'air' ? 'air' : 'sea';
  const cooldown = Math.max(0, Math.ceil(Number(node.cooldown) || 0));
  const crewsBusy = Boolean(state.event || state.pendingRaid || state.combat);
  const actionsLocked = node.defeated || !accessAvailable || cooldown > 0 || crewsBusy;
  const tradeCost = node.preferred === 'spirit' ? { spirit: 12 } : { food: 24 };
  return `<article class="node-card">
    <div class="card-header"><div><span class="card-symbol">${worldIcon(node.kind)}</span><div><h4>${esc(node.name)}</h4><small>${esc(node.faction)}</small></div></div><span class="node-relation ${relation.className}">${relation.label} ${node.relation > 0 ? '+' : ''}${node.relation}</span></div>
    <p class="card-description">${esc(node.description)}</p>
    <div class="stat-pairs">
      <div class="stat-pair"><span>Puissance</span><strong>${Math.round(node.power)}</strong></div>
      <div class="stat-pair"><span>Milieu</span><strong>${node.altitude === 'air' ? 'Céleste' : 'Maritime'}</strong></div>
      <div class="stat-pair"><span>Visité</span><strong>${node.visited ? 'Oui' : 'Non'}</strong></div>
      <div class="stat-pair"><span>État</span><strong>${node.defeated ? 'Vaincu' : cooldown > 0 ? `Retour dans ${cooldown} s` : accessAvailable ? 'Disponible' : node.altitude === 'air' ? 'Voie aérienne requise' : 'Port requis'}</strong></div>
    </div>
    ${relationNote(node.relation) ? `<p class="card-description relation-note">${relationNote(node.relation)}</p>` : ''}
    <div class="section-title-row"><h3>Diplomatie</h3><small>Les choix persistent</small></div>
    <div class="inline-actions">
      <button class="small-button" data-action="explore-node" data-id="${node.id}" type="button" ${actionsLocked || state.resources.food < 18 ? 'disabled' : ''}>${cooldown > 0 ? `Équipage en route · ${cooldown} s` : node.visited ? `Revisiter · ${resourceIcon('food')} 18` : `Première approche · ${resourceIcon('food')} 18`}</button>
      <button class="small-button" data-action="trade-node" data-id="${node.id}" type="button" ${actionsLocked || node.relation <= -25 || !canAfford(state, tradeCost) ? 'disabled' : ''}>Échanger · ${resourceListHtml(tradeCost)}</button>
    </div>
    <div class="section-title-row"><h3>Assaut</h3><small>Coût : ${resourceIcon('food')} 26 · ${resourceIcon('pearls')} 6</small></div>
    <div class="inline-actions">
      <button class="small-button danger" data-action="attack-node" data-id="${node.id}" type="button" ${node.defeated || !accessAvailable || cooldown > 0 || crewsBusy ? 'disabled' : ''}>${assaultMode === 'air' ? 'Assaut aérien' : 'Assaut maritime'}</button>
    </div>
  </article>`;
}

function inspectorHtml() {
  const economy = getEconomy(state);
  let context = '';
  if (ui.view === 'world' && ui.selectedWorldNodeId) {
    const node = state.worldNodes.find((item) => item.id === ui.selectedWorldNodeId);
    context = node ? renderWorldNodeInspector(node) : renderEconomyInspector(economy);
  } else if (ui.view === 'shell' && ui.selectedTile) {
    const tile = getTile(state, ui.selectedTile.x, ui.selectedTile.y);
    context = tile && isTileActive(state, tile.x, tile.y) ? renderTileInspector(tile) : renderEconomyInspector(economy);
  } else {
    context = renderEconomyInspector(economy);
  }

  return `<div class="section-block">${renderVitalSummary(economy)}${renderQuestCard()}${context}</div>`;
}

function panelFocusSnapshot(root) {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !root.contains(active)) return null;
  const entries = Object.entries(active.dataset || {});
  return entries.length ? entries : null;
}

function restorePanelFocus(root, snapshot) {
  if (!snapshot) return;
  const candidates = [...root.querySelectorAll('button:not([disabled]), [href], [tabindex]')].filter(isVisible);
  const match = candidates.find((item) => snapshot.every(([key, value]) => item.dataset[key] === value));
  (match || candidates[0])?.focus({ preventScroll: true });
}

function syncElementAttributes(current, next) {
  for (const attribute of [...current.attributes]) {
    if (!next.hasAttribute(attribute.name)) current.removeAttribute(attribute.name);
  }
  for (const attribute of [...next.attributes]) {
    if (current.getAttribute(attribute.name) !== attribute.value) current.setAttribute(attribute.name, attribute.value);
  }
}

// Met à jour un nœud existant au lieu de le remplacer : un contrôle qui a le
// focus garde son identité, son texte et ses attributs changent sur place.
function morphNode(current, next) {
  if (current.nodeName !== next.nodeName) {
    current.replaceWith(next.cloneNode(true));
    return;
  }
  if (current.nodeType !== Node.ELEMENT_NODE) {
    if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
    return;
  }
  syncElementAttributes(current, next);
  morphChildren(current, next);
}

// Réutilise les nœuds dans l'ordre : on ne détache jamais un nœud existant,
// on insère les nouveaux avant lui et on ne retire qu'en fin de liste les
// nœuds qui n'existent plus. La position du focus est donc préservée tant que
// la balise correspond, ce qui évite un retour au <body> et une nouvelle
// annonce du même contrôle à chaque rafraîchissement.
function morphChildren(currentParent, nextParent) {
  const nextNodes = [...nextParent.childNodes];
  let cursor = currentParent.firstChild;
  for (const nextNode of nextNodes) {
    if (!cursor) {
      currentParent.appendChild(nextNode.cloneNode(true));
      continue;
    }
    if (cursor.nodeName === nextNode.nodeName) {
      morphNode(cursor, nextNode);
      cursor = cursor.nextSibling;
      continue;
    }
    currentParent.insertBefore(nextNode.cloneNode(true), cursor);
  }
  while (currentParent.childNodes.length > nextNodes.length) {
    currentParent.lastChild.remove();
  }
}

function refreshPanel(root, html, focused, snapshot) {
  // Toujours sur place : recréer un bouton sous le doigt ferait perdre le toucher
  // (un bouton touché ne prend pas le focus sur iOS). Le défilement ne bouge pas.
  // Seul un contrôle réellement supprimé par la nouvelle vue (ou devenu
  // désactivé) fait perdre le focus, et mérite alors la restauration.
  const template = document.createElement('template');
  template.innerHTML = html;
  morphChildren(root, template.content);
  if (focused && !root.contains(document.activeElement)) restorePanelFocus(root, snapshot);
}

function renderPanels(force = false) {
  if (!state) return;
  const active = document.activeElement;
  const commandFocused = elements.commandContent.contains(active);
  const inspectorFocused = elements.inspectorContent.contains(active);
  const commandSnapshot = commandFocused ? panelFocusSnapshot(elements.commandContent) : null;
  const inspectorSnapshot = inspectorFocused ? panelFocusSnapshot(elements.inspectorContent) : null;
  // Le panneau focalisé est rafraîchi sur place : le focus reste sur le même
  // contrôle et le lecteur d'écran ne le répète pas.
  refreshPanel(elements.commandContent, commandPanelHtml(), commandFocused, commandSnapshot);
  refreshPanel(elements.inspectorContent, inspectorHtml(), inspectorFocused, inspectorSnapshot);
  renderBoardMirror();
  for (const button of elements.commandTabs.querySelectorAll('button[data-panel]')) {
    const activeTab = button.dataset.panel === ui.activePanel;
    button.classList.toggle('active', activeTab);
    button.setAttribute('aria-pressed', String(activeTab));
  }
  if (force) lastPanelRender = performance.now();
}

function renderEventModal() {
  if (!state?.event) {
    const wasOpen = !elements.eventModal.hidden;
    elements.eventModal.hidden = true;
    lastRenderedEventId = null;
    if (wasOpen) {
      syncModalState();
      restoreModalFocus();
    }
    return;
  }
  if (!elements.eventModal.hidden && lastRenderedEventId === state.event.id) return;
  const opening = elements.eventModal.hidden;
  if (opening) rememberModalFocus();
  elements.eventModal.hidden = false;
  lastRenderedEventId = state.event.id;
  elements.eventSymbol.innerHTML = eventIcon(state.event.id);
  elements.eventTitle.textContent = state.event.title;
  elements.eventText.textContent = state.event.text;
  elements.eventChoices.innerHTML = state.event.choices.map((choice, index) => {
    const available = !choice.cost || canAfford(state, choice.cost);
    return `<button class="choice-button" data-choice="${index}" type="button" ${available ? '' : 'disabled'}>
      <strong>${esc(choice.label)}</strong>
      <small>${choice.cost ? `Coût : ${stripTags(resourceListHtml(choice.cost))}` : 'Aucun coût'} · Effet : ${stripTags(resourceListHtml(choice.effect || {}))}</small>
    </button>`;
  }).join('');
  if (opening) {
    syncModalState();
    focusModalTitle(elements.eventTitle);
  }
}

function stripTags(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.textContent?.replace(/\s+/g, ' ').trim() || '';
}

function renderCombatModal() {
  const combat = state?.combat;
  if (!combat?.outcome || ui.dismissedCombatId === combat.id) {
    const wasOpen = !elements.combatModal.hidden;
    elements.combatModal.hidden = true;
    lastRenderedCombatKey = null;
    if (wasOpen) {
      syncModalState();
      restoreModalFocus();
    }
    return;
  }
  const combatKey = `${combat.id}-${combat.outcome}`;
  if (!elements.combatModal.hidden && lastRenderedCombatKey === combatKey) return;
  const opening = elements.combatModal.hidden;
  if (opening) rememberModalFocus();
  elements.combatModal.hidden = false;
  lastRenderedCombatKey = combatKey;
  const victory = combat.outcome === 'victory';
  elements.combatResultSymbol.innerHTML = combatIcon(victory ? 'victory' : 'defeat');
  elements.combatResultTitle.textContent = victory ? (combat.breaches ? 'La carapace a survécu' : 'La carapace tient bon') : 'La tortue a dû plonger';
  elements.combatResultText.textContent = victory
    ? `${combat.kills || 0} assaillant${(combat.kills || 0) > 1 ? 's ont' : ' a'} été neutralisé${(combat.kills || 0) > 1 ? 's' : ''}${combat.breaches ? ` et ${combat.breaches} ont atteint le dos` : ''}. Le résultat modifie les récompenses et le prestige du monde.`
    : `La cité a survécu, mais ${state.turtleName} est blessée. Réparez les quartiers, restaurez les vivres et renforcez les défenses.`;
  elements.combatReward.innerHTML = victory ? rewardListHtml(combat.reward) : `<span class="reward-chip">Dégâts subis : ${Math.round(combat.damageTaken)}</span>`;
  const { food, pearls } = combat.looted;
  if (food || pearls) elements.combatReward.insertAdjacentHTML('beforeend', `<span class="reward-chip looted">Pillé : ${resourceIcon('food')} ${food} · ${resourceIcon('pearls')} ${pearls}</span>`);
  if (opening) {
    syncModalState();
    focusModalTitle(elements.combatResultTitle);
  }
}

function renderAll(force = false) {
  renderTopUI();
  renderPanels(force);
  renderEventModal();
  renderCombatModal();
  if (force) {
    lastTopRender = performance.now();
    lastPanelRender = performance.now();
  }
}

function handleResult(result, successMessage = null, sound = 'click') {
  if (!result?.ok) {
    audio.play('error');
    showToast(result?.reason || 'Action impossible.', 'danger');
    return false;
  }
  audio.play(sound);
  if (successMessage) showToast(successMessage, 'good');
  renderAll(true);
  return true;
}

// Elle répond d'un mouvement, d'un son et d'un mot sur son humeur.
function greet() {
  const result = greetTurtle(state);
  if (!handleResult(result, null, 'greet')) return;
  renderer.greet();
  showToast(`${state.turtleName} : ${result.text}`, result.fresh ? 'good' : 'info');
}

function handleCommandAction(action, target) {
  if (!state) return;
  switch (action) {
    case 'select-build': {
      const id = target.dataset.id;
      ui.selectedBuildId = ui.selectedBuildId === id ? null : id;
      if (ui.selectedBuildId && window.matchMedia('(pointer: coarse)').matches) renderer.approach();
      if (ui.selectedBuildId) {
        setView('shell');
        elements.gameCanvas.classList.add('build-cursor');
        // Au doigt, le panneau s'efface : la carapace doit être visible pour poser.
        elements.commandPanel.classList.remove('mobile-open');
        elements.inspectorPanel.classList.remove('mobile-open');
        audio.play('click');
      } else {
        elements.gameCanvas.classList.remove('build-cursor');
      }
      renderAll(true);
      break;
    }
    case 'cancel-build':
      stopBuilding();
      renderAll(true);
      break;
    case 'build-category':
      ui.buildCategory = target.dataset.id;
      renderPanels(true);
      break;
    case 'codex-category':
      ui.codexCategory = CODEX_CATEGORIES.some((category) => category.id === target.dataset.id)
        ? target.dataset.id
        : 'peuples';
      renderPanels(true);
      break;
    case 'start-expedition':
      handleResult(startExpedition(state, target.dataset.id), null, 'build');
      break;
    case 'claim-side-quest':
      handleResult(claimSideQuest(state, target.dataset.id), null, 'quest');
      break;
    case 'set-course':
      if (handleResult(setCourse(state, target.dataset.id), null, 'depart')) setView('shell');
      break;
    case 'choose-doctrine':
      handleResult(chooseDoctrine(state, target.dataset.id), null, 'upgrade');
      break;
    case 'greet-turtle':
      greet();
      break;
    case 'repair-all':
      handleResult(repairAll(state), null, 'build');
      break;
    case 'feed-turtle':
      handleResult(feedTurtle(state), null, 'build');
      break;
    case 'evolve': {
      const before = state.tier;
      const result = evolve(state);
      if (handleResult(result, null, 'evolve') && state.tier !== before) {
        renderer.resetCamera();
        ui.selectedTile = null;
        setView('shell');
        renderer.celebrate();
        showAgeBanner();
        saveGame(state, false);
        if (state.tier === TIERS.length - 1) window.setTimeout(openCampaignConclusion, ui.reduceMotion ? 220 : 3200);
      }
      break;
    }
    case 'set-view':
      setView(target.dataset.view || 'world');
      break;
    case 'select-node': {
      ui.selectedWorldNodeId = target.dataset.id;
      state.selectedWorldNodeId = ui.selectedWorldNodeId;
      setView('world');
      elements.inspectorPanel.classList.add('mobile-open');
      const node = state.worldNodes.find((item) => item.id === target.dataset.id);
      announce(node ? `${node.name} sélectionné. ${node.faction}. Puissance ${Math.round(node.power)}.` : 'Monde sélectionné.');
      audio.play('click');
      break;
    }
    case 'manual-raid':
      if (handleResult(startRaid(state, target.dataset.type), null, 'alert')) setView('shell');
      break;
    case 'chronicle-jump': {
      const section = elements.commandContent.querySelector(`#${target.dataset.target}`);
      if (!section) break;
      // Saut instantané : le panneau est réécrit à chaque tick de simulation,
      // ce qui interrompt un défilement animé avant son arrivée. La marge est
      // calculée sur la hauteur réelle du sommaire collant (texte agrandi,
      // largeur mobile) pour que le titre ne passe jamais dessous.
      const nav = elements.commandContent.querySelector('.chronicle-nav');
      const margin = nav ? Math.ceil(nav.getBoundingClientRect().height) + 18 : 118;
      section.style.scrollMarginTop = `${margin}px`;
      section.scrollIntoView({ block: 'start', behavior: 'auto' });
      const heading = section.querySelector('h3');
      if (heading) announce(`Section ${heading.textContent}.`);
      audio.play('click');
      break;
    }
    case 'manual-save':
      if (saveGame(state, false)) {
        audio.play('quest');
        showToast('Partie sauvegardée.', 'good');
      } else showToast('La sauvegarde a échoué.', 'danger');
      break;
    case 'export-save':
      exportSave();
      break;
    case 'import-save':
      importSave();
      break;
    case 'copy-seed':
      copySeedLink();
      break;
    case 'open-photo':
      openPhoto();
      break;
    case 'reset-game':
      if (confirmDestructive('Quitter cette partie et revenir au menu principal ? La sauvegarde du profil reste disponible tant qu’une nouvelle partie ne la remplace pas.')) {
        saveGame(state, false);
        state = null;
        elements.gameApp.hidden = true;
        elements.startScreen.hidden = false;
        syncModalState();
        modalReturnFocus = null;
        activeDialogueId = null;
        dialogueSuspended = false;
        elements.dialogueBubble.hidden = true;
        renderProfilePicker();
        elements.cityNameInput.focus({ preventScroll: true });
      }
      break;
    default:
      break;
  }
}

function handleInspectorAction(action, target) {
  if (!state) return;
  switch (action) {
    case 'claim-quest':
      handleResult(claimQuest(state, target.dataset.id), null, 'quest');
      break;
    case 'open-build-for-tile':
      selectPanel('build');
      elements.commandPanel.classList.add('mobile-open');
      break;
    case 'repair-building':
      if (ui.selectedTile) handleResult(repairBuilding(state, ui.selectedTile.x, ui.selectedTile.y), null, 'build');
      break;
    case 'upgrade-building':
      if (ui.selectedTile) handleResult(upgradeBuilding(state, ui.selectedTile.x, ui.selectedTile.y), null, 'upgrade');
      break;
    case 'demolish-building':
      if (ui.selectedTile && confirmDestructive('Démolir ce bâtiment et récupérer 40 % des matériaux ?')) {
        handleResult(demolishBuilding(state, ui.selectedTile.x, ui.selectedTile.y), null, 'build');
      }
      break;
    case 'explore-node':
      handleResult(exploreNode(state, target.dataset.id), null, 'quest');
      break;
    case 'trade-node':
      handleResult(tradeWithNode(state, target.dataset.id), null, 'quest');
      break;
    case 'attack-node': {
      const result = attackNode(state, target.dataset.id);
      if (handleResult(result, null, 'alert')) setView('shell');
      break;
    }
    default:
      handleCommandAction(action, target);
  }
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function formatProfileDate(timestamp) {
  if (!timestamp) return '';
  try {
    return new Date(timestamp).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

function renderProfilePicker() {
  if (!elements.profilePicker) return;
  const active = getActiveProfile();
  elements.profilePicker.innerHTML = SAVE_PROFILES.map((id) => {
    const summary = profileSummary(id);
    const detail = summary.empty
      ? 'Vide'
      : `${summary.cityName} · Jour ${summary.day}${formatProfileDate(summary.savedAt) ? ` · ${formatProfileDate(summary.savedAt)}` : ''}`;
    const isActive = id === active;
    return `<button class="profile-option ${isActive ? 'active' : ''}" data-profile="${id}" type="button" aria-pressed="${isActive}" aria-label="Profil ${id} — ${esc(summary.empty ? 'vide' : detail)}">
      <strong>Profil ${id}</strong>
      <small>${esc(detail)}</small>
    </button>`;
  }).join('');
  const summary = profileSummary(active);
  elements.profileHint.textContent = summary.empty
    ? `Le profil ${active} est vide : une nouvelle partie s’y enregistrera.`
    : `Profil ${active} : ${summary.cityName}, jour ${summary.day}, ${TIERS[summary.tier].name}.`;
  elements.continueBtn.disabled = summary.empty;
}

function parseSeed(value) {
  const raw = String(value ?? '').trim();
  if (!/^\d{1,10}$/.test(raw)) return null;
  const seed = Number(raw);
  return Number.isSafeInteger(seed) ? Math.min(seed, 2_000_000_000) : null;
}

function applySeedFromLocation() {
  let seed = null;
  try {
    seed = parseSeed(new URLSearchParams(window.location.search).get('seed'));
  } catch {
    seed = null;
  }
  if (seed === null) return;
  elements.seedInput.value = String(seed);
  elements.seedHint.hidden = false;
}

function seedShareUrl() {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('seed', String(state.seed));
  return url.toString();
}

async function copySeedLink() {
  if (!state) return;
  const link = seedShareUrl();
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(link);
      copied = true;
    }
  } catch {
    copied = false;
  }
  if (copied) showToast(`Lien de la graine ${state.seed} copié.`, 'good');
  else window.prompt('Copiez ce lien pour rejouer le même archipel :', link);
  audio.play('click');
}

let photoObjectUrl = null;
let photoFilename = '';
const photoCanvas = document.createElement('canvas');

// La photo reprend la vue Carapace sans sélection ni fantôme de construction,
// puis la restaure : le joueur retrouve son écran tel quel en fermant la modale.
function composePhoto() {
  if (!state || !renderer) return null;
  const caption = photoCaption(state);
  const previousMode = renderer.mode;
  const previousSelection = renderer.selectedTile;
  const previousHover = renderer.hoverTile;
  const previousNode = renderer.selectedNodeId;
  renderer.setMode('shell');
  renderer.selectedTile = null;
  renderer.selectedNodeId = null;
  renderer.render(state, { ...ui, selectedTile: null, selectedBuildId: null }, 0);
  drawPhoto(photoCanvas, renderer.snapshot(), caption);
  renderer.setMode(previousMode);
  renderer.selectedTile = previousSelection;
  renderer.hoverTile = previousHover;
  renderer.selectedNodeId = previousNode;
  renderer.render(state, ui, 0);
  return caption;
}

function openPhoto() {
  if (!state || !renderer) return;
  const caption = composePhoto();
  if (!caption) return;
  rememberModalFocus();
  photoFilename = caption.filename;
  photoCanvas.toBlob((blob) => {
    if (!blob) {
      showToast('La photo n’a pas pu être créée.', 'danger');
      return;
    }
    if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
    photoObjectUrl = URL.createObjectURL(blob);
    elements.photoPreview.src = photoObjectUrl;
    elements.photoPreview.alt = `Carapace de ${state.cityName} portée par ${state.turtleName}, jour ${state.day}.`;
  }, 'image/png');
  elements.photoModal.hidden = false;
  syncModalState();
  focusModalTitle(elements.photoTitle);
  audio.play('click');
}

function closePhoto() {
  if (elements.photoModal.hidden) return;
  elements.photoModal.hidden = true;
  syncModalState();
  restoreModalFocus();
}

function downloadPhoto() {
  if (!photoObjectUrl || !photoFilename) return;
  const link = document.createElement('a');
  link.href = photoObjectUrl;
  link.download = photoFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  audio.play('quest');
  showToast('Photo de la carapace téléchargée.', 'good');
}

function exportSave() {
  if (!state) return;
  const payload = JSON.stringify(state, null, 2);
  const filename = `terra-testudo-${state.cityName.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'save'}.json`;
  downloadFile(payload, filename, 'application/json');
  audio.play('quest');
  showToast('Sauvegarde exportée.', 'good');
}

function exportChronicle() {
  if (!state) return;
  const { filename, content } = buildChronicle(state, LEGACY_GOALS);
  downloadFile(content, filename, 'text/markdown;charset=utf-8');
  audio.play('quest');
  showToast('Chronique exportée en Markdown.', 'good');
}

function importSave() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const imported = hydrateGame(parsed, true);
      if (!imported) throw new Error('Format invalide');
      enterGame(imported, false);
      saveGame(imported, false);
      showToast('Sauvegarde importée.', 'good');
      audio.play('quest');
    } catch (error) {
      console.error(error);
      showToast('Ce fichier de sauvegarde est invalide.', 'danger');
      audio.play('error');
    }
  }, { once: true });
  input.click();
}

function touchPoint(event) {
  const rect = elements.gameCanvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function touchMidpoint(first, second) {
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
}

function touchSpan(first, second) {
  return Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
}

function handleCanvasClick(event) {
  if (!state || state.event || suppressTap) return;
  audio.ensure();
  if (ui.view === 'world') {
    const nodeId = renderer.hitTestWorldNode(event.clientX, event.clientY);
    if (nodeId) {
      ui.selectedWorldNodeId = nodeId;
      state.selectedWorldNodeId = nodeId;
      renderer.selectedNodeId = nodeId;
      elements.inspectorPanel.classList.add('mobile-open');
      const node = state.worldNodes.find((item) => item.id === nodeId);
      announce(node ? `${node.name} sélectionné. ${node.faction}. Puissance ${Math.round(node.power)}.` : 'Monde sélectionné.');
      audio.play('click');
      renderAll(true);
    }
    return;
  }

  if (raidActive()) {
    const uid = renderer.hitTestEnemy(event.clientX, event.clientY);
    if (uid) {
      designateEnemy(uid);
      return;
    }
  }

  const tilePosition = renderer.hitTestTile(state, event.clientX, event.clientY);
  if (!tilePosition && !ui.selectedBuildId && renderer.hitTestHead(event.clientX, event.clientY)) greet();
  if (!tilePosition) return;
  ui.selectedTile = tilePosition;
  renderer.selectedTile = tilePosition;
  announceSelectedTile();
  if (ui.selectedBuildId) {
    if (state.combat && !state.combat.outcome) {
      showToast('Impossible de construire pendant un raid.', 'warn');
      audio.play('error');
    } else {
      const result = placeBuilding(state, ui.selectedBuildId, tilePosition.x, tilePosition.y);
      handleResult(result, null, result.ok ? 'build' : 'error');
    }
  } else {
    audio.play('click');
    renderPanels(true);
    if (window.innerWidth <= 720) elements.inspectorPanel.classList.add('mobile-open');
  }
}

const NEIGHBOR_DIRECTIONS = [
  ['nord', 0, -1],
  ['est', 1, 0],
  ['sud', 0, 1],
  ['ouest', -1, 0],
];

function tileDescription(tile) {
  const bounds = activeBounds(state);
  const terrain = TERRAIN[tile.terrain]?.name || 'Terrain inconnu';
  const occupant = tile.building ? BUILDINGS[tile.building.id]?.name || 'Bâtiment' : 'case libre';
  return `Case ${tile.x - bounds.start + 1}, ${tile.y - bounds.start + 1}, ${terrain}, ${occupant}.`;
}

function neighborhoodDescription() {
  if (!state || !ui.selectedTile) return '';
  const { x, y } = ui.selectedTile;
  const parts = NEIGHBOR_DIRECTIONS.map(([label, dx, dy]) => {
    if (!isTileActive(state, x + dx, y + dy)) return `${label} hors carapace`;
    const tile = getTile(state, x + dx, y + dy);
    if (!tile) return `${label} hors carapace`;
    const terrain = TERRAIN[tile.terrain]?.name || 'Terrain inconnu';
    const occupant = tile.building ? BUILDINGS[tile.building.id]?.name || 'Bâtiment' : 'libre';
    return `${label} ${terrain}, ${occupant}`;
  });
  return `Voisinage : ${parts.join(' ; ')}.`;
}

function syncGridSelection({ focus = false } = {}) {
  if (!state || !elements.boardMirror) return;
  const bounds = activeBounds(state);
  const roving = ui.selectedTile || {
    x: Math.floor((bounds.start + bounds.end) / 2),
    y: Math.floor((bounds.start + bounds.end) / 2),
  };
  for (const cell of elements.boardMirror.querySelectorAll('[role="gridcell"]')) {
    const isRoving = Number(cell.dataset.gridX) === roving.x && Number(cell.dataset.gridY) === roving.y;
    const tabIndex = isRoving ? 0 : -1;
    const selectedState = String(Boolean(ui.selectedTile) && isRoving);
    if (cell.tabIndex !== tabIndex) cell.tabIndex = tabIndex;
    if (cell.getAttribute('aria-selected') !== selectedState) cell.setAttribute('aria-selected', selectedState);
    if (isRoving && focus && !findActiveModal(modalElements())) cell.focus({ preventScroll: true });
  }
}

function focusGridCell() {
  if (!state || !ui.selectedTile || !elements.boardMirror) return;
  const cell = elements.boardMirror.querySelector(
    `[role="gridcell"][data-grid-x="${ui.selectedTile.x}"][data-grid-y="${ui.selectedTile.y}"]`,
  );
  if (cell && !findActiveModal(modalElements())) cell.focus({ preventScroll: true });
}

function renderBoardMirror() {
  if (!state || !elements.boardMirror) return;
  if (ui.view !== 'shell') {
    if (boardMirrorSignature !== 'world') {
      boardMirrorSignature = 'world';
      elements.boardMirror.innerHTML = '<p>Vue Archipel active. Revenez à la vue Carapace pour parcourir la grille.</p>';
    }
    return;
  }
  const bounds = activeBounds(state);
  // La signature se calcule sans construire les cases : la grille n'est
  // reconstruite que lorsqu'un terrain ou un bâtiment change, pas à chaque
  // seconde de simulation ni à chaque déplacement du focus.
  let signature = `${state.tier}:${bounds.size}`;
  for (const tile of state.tiles) {
    if (isTileActive(state, tile.x, tile.y)) {
      const { x, y } = tile;
      signature += `|${x},${y},${tile?.terrain || ''},${tile?.building?.id || ''}`;
    }
  }
  if (signature === boardMirrorSignature) {
    syncGridSelection();
    return;
  }
  const hadFocus = elements.boardMirror.contains(document.activeElement);
  const roving = ui.selectedTile || {
    x: Math.floor((bounds.start + bounds.end) / 2),
    y: Math.floor((bounds.start + bounds.end) / 2),
  };
  const rows = [];
  for (let y = bounds.start; y <= bounds.end; y += 1) {
    const cells = [];
    for (let x = bounds.start; x <= bounds.end; x += 1) {
      if (!isTileActive(state, x, y)) continue;
      const tile = getTile(state, x, y);
      const label = tile ? tileDescription(tile) : 'Case indisponible.';
      const cellIndex = x - bounds.start + 1;
      const isRoving = x === roving.x && y === roving.y;
      const isSelected = Boolean(ui.selectedTile) && isRoving;
      cells.push(`<div role="gridcell" tabindex="${isRoving ? 0 : -1}" aria-selected="${isSelected}" aria-colindex="${cellIndex}" data-grid-x="${x}" data-grid-y="${y}" aria-label="${esc(label)}"></div>`);
    }
    rows.push(`<div role="row" aria-rowindex="${y - bounds.start + 1}">${cells.join('')}</div>`);
  }
  elements.boardMirror.innerHTML = `<div role="grid" aria-label="Carapace, grille de ${bounds.size} par ${bounds.size}" aria-rowcount="${bounds.size}" aria-colcount="${bounds.size}" aria-describedby="boardGridHelp">${rows.join('')}</div>`;
  boardMirrorSignature = signature;
  syncGridSelection({ focus: hadFocus });
}

function selectedTileDescription() {
  if (!state || !ui.selectedTile) return 'Aucune case sélectionnée.';
  const tile = getTile(state, ui.selectedTile.x, ui.selectedTile.y);
  if (!tile) return 'Case indisponible.';
  return tileDescription(tile);
}

function announceSelectedTile(extra = '') {
  announce(`${selectedTileDescription()}${extra ? ` ${extra}` : ''}`);
}

function setSelectedTile(x, y, announceTile = true) {
  if (!state) return false;
  const bounds = activeBounds(state);
  const next = {
    x: Math.max(bounds.start, Math.min(bounds.end, x)),
    y: Math.max(bounds.start, Math.min(bounds.end, y)),
  };
  if (!isTileActive(state, next.x, next.y)) return false;
  const changed = !ui.selectedTile || ui.selectedTile.x !== next.x || ui.selectedTile.y !== next.y;
  ui.selectedTile = next;
  renderer.selectedTile = next;
  if (changed) renderPanels(true);
  if (announceTile) announceSelectedTile();
  return changed;
}

function moveTileSelection(dx, dy, announceTile = true) {
  if (!state || ui.view !== 'shell') return false;
  const bounds = activeBounds(state);
  const start = ui.selectedTile || {
    x: Math.floor((bounds.start + bounds.end) / 2),
    y: Math.floor((bounds.start + bounds.end) / 2),
  };
  const moved = setSelectedTile(start.x + dx, start.y + dy, announceTile);
  renderer.revealTile(ui.selectedTile?.x ?? start.x, ui.selectedTile?.y ?? start.y);
  return moved;
}

function handleBoardGridKeydown(event) {
  if (!state || ui.view !== 'shell') return;
  const cell = event.target.closest('[role="gridcell"]');
  if (!cell) return;
  const directions = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  const direction = directions[event.key];
  if (direction) {
    event.preventDefault();
    const moved = moveTileSelection(direction[0], direction[1], false);
    if (!moved) return;
    focusGridCell();
    announce(neighborhoodDescription());
    return;
  }
  if (event.key === 'Enter') {
    if (event.repeat) return;
    event.preventDefault();
    setSelectedTile(Number(cell.dataset.gridX), Number(cell.dataset.gridY), false);
    activateSelectedTile();
    focusGridCell();
  }
}

function activateSelectedTile() {
  if (!state) return;
  if (ui.view !== 'shell') {
    selectPanel('world');
    const firstWorld = elements.commandContent.querySelector('[data-action="select-node"]')
      || elements.commandContent.querySelector('button:not([disabled])');
    firstWorld?.focus({ preventScroll: true });
    announce('Panneau Archipel ouvert. Choisissez un monde dans la liste.');
    return;
  }
  if (!ui.selectedTile) moveTileSelection(0, 0);
  if (!ui.selectedBuildId) {
    renderPanels(true);
    announceSelectedTile('Inspection ouverte.');
    return;
  }
  if (state.combat && !state.combat.outcome) {
    showToast('Impossible de construire pendant un raid.', 'warn');
    announce('Construction impossible pendant un raid.');
    audio.play('error');
    return;
  }
  const id = ui.selectedBuildId;
  const result = placeBuilding(state, id, ui.selectedTile.x, ui.selectedTile.y);
  if (handleResult(result, null, result.ok ? 'build' : 'error')) {
    announceSelectedTile(`${BUILDINGS[id].name} construit.`);
  } else {
    announce(result.reason || 'Construction impossible.');
  }
}

let salvoHeard = false;

function processAudioCues(now) {
  if (!state) return;
  const sourceNode = state.combat?.sourceNodeId
    ? state.worldNodes.find((node) => node.id === state.combat.sourceNodeId)
    : null;
  audio.setScene({
    tier: state.tier,
    fosses: Boolean(state.event?.id === 'longSilence' || sourceNode?.kind === 'leviathan'),
  });
  audio.setMood({ weather: state.weather, region: regionOf(state).id, tier: state.tier, night: skyLight(state.dayProgress).night > 0.5, raid: raidActive(), falls: renderer.fallsVolume() });
  const combatId = state.combat?.id || null;
  if (combatId && combatId !== lastCombatId) {
    audio.play('alert');
    if (!state.stats.raidsWon && !state.stats.raidsLost) showToast('Premier raid : désignez une cible et usez des pouvoirs de la tortue.', 'warn', 6500);
    lastCombatId = combatId;
  }
  if (state.combat?.enemies.some((enemy) => enemy.hp > 0 && enemy.salvo > 0)) {
    if (!salvoHeard) audio.play('charge');
    salvoHeard = true;
  } else {
    if (salvoHeard && state.combat?.enemies.some((enemy) => enemy.hp > 0 && enemy.salvo === 'done')) audio.play('salvo');
    salvoHeard = false;
  }
  for (const { name, pan } of raidEars.listen(state.combat, now)) audio.play(name, pan);
  const outcome = state.combat?.outcome || null;
  if (outcome && outcome !== lastCombatOutcome) {
    audio.play(outcome === 'victory' ? 'victory' : 'dive');
    lastCombatOutcome = outcome;
  }
  if (!state.combat) {
    lastCombatId = null;
    lastCombatOutcome = null;
  }
  const pending = Boolean(state.pendingRaid);
  if (pending && !lastPendingRaid) audio.play('alert');
  lastPendingRaid = pending;
}

function processMessages() {
  if (!state) return;
  const unseen = state.messages.filter((message) => !seenMessages.has(message.id)).slice(0, 3).reverse();
  for (const message of unseen) {
    seenMessages.add(message.id);
    showToast(message.text, message.tone, message.tone === 'danger' ? 4400 : 3200);
  }
  if (seenMessages.size > 160) {
    const keep = new Set(state.messages.map((message) => message.id));
    for (const id of seenMessages) if (!keep.has(id)) seenMessages.delete(id);
  }
}

// À la manette, un panneau ou une fenêtre se parcourt comme une liste.
function padFocus(scope, action) {
  const active = document.activeElement;
  if (action === 'confirm') {
    if (scope.contains(active)) active.click();
    return;
  }
  const step = { up: -1, left: -1, down: 1, right: 1 }[action];
  if (!step) return;
  if (active.type === 'range' && (action === 'left' || action === 'right')) {
    if (step > 0) active.stepUp();
    else active.stepDown();
    active.dispatchEvent(new Event('change'));
    return;
  }
  const items = [...scope.querySelectorAll('button:not([disabled]), input, a[href]')].filter(isVisible);
  const index = items.indexOf(active);
  items[index < 0 ? 0 : (index + step + items.length) % items.length]?.focus();
}

function handlePadAction(action) {
  audio.ensure();
  if (!state) {
    padFocus(elements.startScreen, action);
    return;
  }
  const modal = findActiveModal(modalElements());
  if (action === 'back') {
    elements.gameCanvas.focus({ preventScroll: true });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return;
  }
  if (modal) {
    padFocus(modal, action);
    return;
  }
  const panel = [elements.commandPanel, elements.inspectorPanel].find((item) => item.contains(document.activeElement));
  if (panel && ['up', 'down', 'left', 'right', 'confirm'].includes(action)) {
    const picksBuilding = action === 'confirm' && document.activeElement.dataset.action === 'select-build';
    padFocus(panel, action);
    if (picksBuilding) {
      panel.classList.remove('mobile-open');
      elements.gameCanvas.focus({ preventScroll: true });
    }
    return;
  }
  const moves = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  if (moves[action]) moveTileSelection(...moves[action]);
  else if (action === 'confirm') activateSelectedTile();
  else if (action === 'zoomIn') renderer.setZoom(-1);
  else if (action === 'zoomOut') renderer.setZoom(1);
  else if (action === 'view') setView(ui.view === 'world' ? 'shell' : 'world');
  else if (action === 'pause') elements.pauseBtn.click();
  else if (raidActive()) triggerPower(action);
  else if (action === 'surge' || action === 'volley') {
    // Hors raid, ces deux boutons ouvrent la construction et l'observatoire.
    const target = action === 'surge' ? elements.commandPanel : elements.inspectorPanel;
    if (action === 'surge') selectPanel('build');
    target.classList.add('mobile-open');
    target.querySelector(action === 'surge' ? '[data-action="select-build"]:not([disabled])' : '.inspector-content button:not([disabled])')?.focus();
  }
}

function pollGamepad(now) {
  const pad = navigator.getGamepads?.().find((item) => item?.connected && item.mapping === 'standard');
  if (pad) for (const action of readPad(pad, padHeld, now)) handlePadAction(action);
}

function frame(now) {
  const delta = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  pollGamepad(now);
  if (state && renderer) {
    const simulationBlocked = !elements.helpModal.hidden
      || !elements.settingsModal.hidden
      || !elements.campaignModal.hidden
      || !elements.photoModal.hidden
      || Boolean(state.event)
      || Boolean(state.combat?.outcome);
    if (!simulationBlocked) simulateSecond(state, delta);
    renderer.selectedTile = ui.selectedTile;
    renderer.selectedNodeId = ui.selectedWorldNodeId;
    const renderDelta = ui.reduceMotion ? 0 : delta;
    renderer.watchPace(now);
    renderer.render(state, ui, renderDelta);
    processAudioCues(now);
    processMessages();
    syncDialogues();

    if (now - lastTopRender > 250) {
      renderTopUI();
      renderEventModal();
      renderCombatModal();
      lastTopRender = now;
    }
    if (now - lastPanelRender > 1000) {
      renderPanels();
      lastPanelRender = now;
    }
    if (now - lastAutosave > 12000) {
      saveGame(state, true);
      lastAutosave = now;
    }
  }
  requestAnimationFrame(frame);
}

function bindEvents() {
  elements.startVersion.textContent = GAME_VERSION;
  applySeedFromLocation();
  renderProfilePicker();

  elements.profilePicker.addEventListener('click', (event) => {
    const button = event.target.closest('[data-profile]');
    if (!button) return;
    if (!setActiveProfile(Number(button.dataset.profile))) return;
    renderProfilePicker();
    audio.play('click');
  });

  elements.newGameForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const profile = getActiveProfile();
    if (hasSave(profile) && !window.confirm(`Fonder un nouveau monde remplacera les sauvegardes du profil ${profile}. Exportez-les d’abord si vous souhaitez les conserver. Continuer ?`)) return;
    const form = new FormData(elements.newGameForm);
    const seed = parseSeed(form.get('seed'));
    const next = createGame({
      cityName: form.get('cityName'),
      turtleName: form.get('turtleName'),
      difficulty: form.get('difficulty'),
      ...(seed === null ? {} : { seed }),
    });
    deleteSave(profile);
    saveGame(next, false);
    enterGame(next, true);
    audio.ensure();
  });

  elements.continueBtn.addEventListener('click', () => {
    const loaded = loadGame();
    if (!loaded) {
      elements.continueBtn.disabled = true;
      showToast('Aucune sauvegarde valide trouvée.', 'danger');
      return;
    }
    enterGame(loaded, false);
    audio.ensure();
  });

  elements.commandTabs.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-panel]');
    if (button) selectPanel(button.dataset.panel);
  });

  elements.commandContent.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (target) handleCommandAction(target.dataset.action, target);
  });

  elements.inspectorContent.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (target) handleInspectorAction(target.dataset.action, target);
  });

  elements.gameCanvas.addEventListener('pointerdown', (event) => {
    if (!state || !renderer || ui.view !== 'shell' || event.button > 0) return;
    panGesture = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    if (event.pointerType !== 'touch') return;
    touchPoints.set(event.pointerId, touchPoint(event));
    try { elements.gameCanvas.setPointerCapture(event.pointerId); } catch { /* synthetic pointer */ }
    if (touchPoints.size > 1) panGesture = null;
    if (touchPoints.size !== 2) return;
    const [first, second] = [...touchPoints.values()];
    const midpoint = touchMidpoint(first, second);
    pinchGesture = {
      startDistance: touchSpan(first, second),
      startMidX: midpoint.x,
      startMidY: midpoint.y,
      startZoom: renderer.camera.zoom,
      startOriginX: renderer.layout?.originX ?? renderer.width * 0.5,
      startOriginY: renderer.layout?.originY ?? renderer.height * 0.42,
    };
    window.clearTimeout(suppressTapTimer);
    suppressTap = true;
  });

  const endTouchPointer = (event) => {
    if (panGesture?.id === event.pointerId) {
      // Le clic qui suit un glissement ne doit ni inspecter ni construire.
      if (panGesture.moved && event.pointerType !== 'touch') window.setTimeout(() => { suppressTap = false; }, 0);
      panGesture = null;
      elements.gameCanvas.classList.remove('is-panning');
    }
    if (event.pointerType !== 'touch') return;
    touchPoints.delete(event.pointerId);
    if (touchPoints.size < 2) pinchGesture = null;
    if (touchPoints.size === 0) {
      window.clearTimeout(suppressTapTimer);
      suppressTapTimer = window.setTimeout(() => { suppressTap = false; }, 350);
    }
  };
  window.addEventListener('pointerup', endTouchPointer);
  window.addEventListener('pointercancel', endTouchPointer);

  elements.gameCanvas.addEventListener('pointermove', (event) => {
    if (!state || !renderer) return;
    if (event.pointerType === 'touch' && touchPoints.has(event.pointerId)) {
      touchPoints.set(event.pointerId, touchPoint(event));
      if (pinchGesture) {
        const [first, second] = [...touchPoints.values()];
        if (first && second) {
          const midpoint = touchMidpoint(first, second);
          renderer.applyPinch({
            scale: touchSpan(first, second) / pinchGesture.startDistance,
            startZoom: pinchGesture.startZoom,
            startOriginX: pinchGesture.startOriginX,
            startOriginY: pinchGesture.startOriginY,
            startMidX: pinchGesture.startMidX,
            startMidY: pinchGesture.startMidY,
            midX: midpoint.x,
            midY: midpoint.y,
          });
          return;
        }
      }
    }
    if (panGesture?.id === event.pointerId) {
      const dx = event.clientX - panGesture.x;
      const dy = event.clientY - panGesture.y;
      if (panGesture.moved || Math.hypot(dx, dy) > (event.pointerType === 'touch' ? 12 : 6)) {
        if (!panGesture.moved) {
          window.clearTimeout(suppressTapTimer);
          suppressTap = true;
          try { elements.gameCanvas.setPointerCapture(event.pointerId); } catch { /* synthetic pointer */ }
          elements.gameCanvas.classList.add('is-panning');
        }
        renderer.panBy(dx, dy);
        Object.assign(panGesture, { x: event.clientX, y: event.clientY, moved: true });
        return;
      }
    }
    renderer.updateHover(state, event.clientX, event.clientY);
  });
  elements.gameCanvas.addEventListener('pointerleave', () => {
    if (!renderer) return;
    renderer.hoverTile = null;
    renderer.hoverNodeId = null;
  });
  elements.gameCanvas.addEventListener('click', handleCanvasClick);
  elements.gameCanvas.addEventListener('keydown', (event) => {
    const directions = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (directions[event.key]) {
      event.preventDefault();
      moveTileSelection(...directions[event.key]);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      activateSelectedTile();
    }
  });
  elements.boardMirror.addEventListener('keydown', handleBoardGridKeydown);
  elements.gameCanvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    renderer?.setZoom(event.deltaY, event.clientX, event.clientY);
  }, { passive: false });
  elements.gameCanvas.addEventListener('dblclick', () => { if (!suppressTap) renderer?.resetCamera(); });

  elements.powerBar.addEventListener('click', (event) => {
    const button = event.target.closest('[data-power]');
    if (button) triggerPower(button.dataset.power);
  });
  elements.shellViewBtn.addEventListener('click', () => setView('shell'));
  elements.worldViewBtn.addEventListener('click', () => setView('world'));

  elements.pauseBtn.addEventListener('click', () => {
    if (!state || state.event) return;
    state.paused = !state.paused;
    audio.play('click');
    renderTopUI();
  });

  elements.speedBtn.addEventListener('click', () => {
    if (!state) return;
    const speeds = [1, 2, 4];
    const index = speeds.indexOf(state.gameSpeed);
    state.gameSpeed = speeds[(index + 1) % speeds.length];
    state.paused = false;
    audio.play('click');
    renderTopUI();
  });

  elements.saveBtn.addEventListener('click', () => {
    if (!state) return;
    if (saveGame(state, false)) {
      showToast('Partie sauvegardée.', 'good');
      audio.play('quest');
    }
  });

  elements.soundBtn.addEventListener('click', () => {
    const enabled = audio.toggle();
    elements.soundBtn.classList.toggle('active', enabled);
    showToast(enabled ? 'Son activé.' : 'Son coupé.', 'info');
  });

  elements.settingsBtn.addEventListener('click', openSettings);
  elements.closeSettingsBtn.addEventListener('click', closeSettings);
  elements.reduceMotionSwitch.addEventListener('click', () => {
    updateSetting({ reduceMotion: !state?.settings?.reduceMotion });
    audio.play('click');
  });
  elements.highContrastSwitch.addEventListener('click', () => {
    updateSetting({ highContrast: !state?.settings?.highContrast });
    audio.play('click');
  });
  elements.confirmDestructiveSwitch.addEventListener('click', () => {
    updateSetting({ confirmDestructive: state?.settings?.confirmDestructive === false });
    audio.play('click');
  });
  elements.textScaleOptions.addEventListener('click', (event) => {
    const button = event.target.closest('[data-scale]');
    if (!button) return;
    updateSetting({ textScale: Number(button.dataset.scale) });
    audio.play('click');
  });
  elements.musicVolume.addEventListener('input', (event) => updateSetting({ musicVolume: Number(event.target.value) / 100 }, false));
  elements.musicVolume.addEventListener('change', (event) => updateSetting({ musicVolume: Number(event.target.value) / 100 }));
  elements.soundVolume.addEventListener('input', (event) => updateSetting({ soundVolume: Number(event.target.value) / 100 }, false));
  elements.soundVolume.addEventListener('change', (event) => updateSetting({ soundVolume: Number(event.target.value) / 100 }));
  elements.ambientVolume.addEventListener('input', (event) => updateSetting({ ambientVolume: Number(event.target.value) / 100 }, false));
  elements.ambientVolume.addEventListener('change', (event) => updateSetting({ ambientVolume: Number(event.target.value) / 100 }));

  elements.helpBtn.addEventListener('click', () => openHelp(0));
  elements.closeHelpBtn.addEventListener('click', closeHelp);
  elements.helpDoneBtn.addEventListener('click', closeHelp);
  elements.helpBackBtn.addEventListener('click', () => {
    helpStep -= 1;
    renderHelpStep();
    elements.helpScenes.querySelector('[data-help-step]:not([hidden]) h2')?.focus({ preventScroll: true });
  });
  elements.helpNextBtn.addEventListener('click', () => {
    helpStep += 1;
    renderHelpStep();
    elements.helpScenes.querySelector('[data-help-step]:not([hidden]) h2')?.focus({ preventScroll: true });
  });

  elements.campaignExportBtn.addEventListener('click', exportChronicle);
  elements.campaignContinueBtn.addEventListener('click', closeCampaignConclusion);
  elements.photoDownloadBtn.addEventListener('click', downloadPhoto);
  elements.closePhotoBtn.addEventListener('click', closePhoto);

  elements.eventChoices.addEventListener('click', (event) => {
    const button = event.target.closest('[data-choice]');
    if (!button || !state?.event) return;
    const result = resolveEvent(state, Number(button.dataset.choice));
    handleResult(result, null, result.ok ? 'quest' : 'error');
  });

  elements.closeCombatBtn.addEventListener('click', () => {
    if (!state?.combat) return;
    ui.dismissedCombatId = state.combat.id;
    closeCombat(state);
    renderCombatModal();
    renderAll(true);
  });

  elements.mobileCommandBtn.addEventListener('click', () => {
    elements.commandPanel.classList.add('mobile-open');
    elements.inspectorPanel.classList.remove('mobile-open');
  });
  $('#buildBarList').addEventListener('click', () => {
    selectPanel('build');
    elements.commandPanel.classList.add('mobile-open');
  });
  $('#buildBarDone').addEventListener('click', () => {
    stopBuilding();
    renderAll(true);
    elements.gameCanvas.focus({ preventScroll: true });
  });
  elements.graphicsOptions.addEventListener('click', (event) => {
    const button = event.target.closest('[data-graphics]');
    if (button) updateSetting({ graphics: button.dataset.graphics });
  });
  elements.mobileInspectorBtn.addEventListener('click', () => {
    elements.inspectorPanel.classList.add('mobile-open');
    elements.commandPanel.classList.remove('mobile-open');
  });
  elements.zoomOutBtn.addEventListener('click', () => renderer?.setZoom(1));
  elements.zoomInBtn.addEventListener('click', () => renderer?.setZoom(-1));
  elements.recenterBtn.addEventListener('click', () => renderer?.recenter());
  elements.closeCommandMobile.addEventListener('click', () => elements.commandPanel.classList.remove('mobile-open'));
  elements.closeInspectorMobile.addEventListener('click', () => elements.inspectorPanel.classList.remove('mobile-open'));
  elements.dialogueCloseBtn.addEventListener('click', dismissDialogue);

  window.addEventListener('keydown', (event) => {
    if (!state) return;
    const activeModal = findActiveModal(modalElements());
    if (activeModal) {
      trapModalFocus(event, activeModal);
      if (event.key === 'Escape') {
        if (activeModal === elements.helpModal) closeHelp();
        else if (activeModal === elements.settingsModal) closeSettings();
        else if (activeModal === elements.campaignModal) closeCampaignConclusion();
        else if (activeModal === elements.photoModal) closePhoto();
      }
      return;
    }
    if (event.key === 'Escape' && !elements.dialogueBubble.hidden) {
      event.preventDefault();
      dismissDialogue();
      return;
    }
    if (event.key === 'Escape') {
      stopBuilding();
      elements.commandPanel.classList.remove('mobile-open');
      elements.inspectorPanel.classList.remove('mobile-open');
      renderAll(true);
      return;
    }
    // Les pouvoirs restent joignables après un clic sur leur barre ou sur une case.
    const typing = event.target instanceof HTMLElement && Boolean(event.target.closest('input, select, textarea'));
    if (raidActive() && !typing && !event.ctrlKey && !event.metaKey && !event.altKey && !event.repeat) {
      const key = event.key.toUpperCase();
      const power = key === 'V' ? 'target' : Object.keys(COMBAT_POWERS).find((id) => COMBAT_POWERS[id].key === key);
      if (power) {
        triggerPower(power);
        return;
      }
    }
    // Space and the letter/digit shortcuts must not steal native activation
    // from a focused button, switch, link or form control.
    const interactive = event.target instanceof HTMLElement
      && Boolean(event.target.closest('button, a[href], input, select, textarea, [contenteditable="true"], [role="button"], [role="switch"], [role="radio"], [role="gridcell"]'));
    if (interactive || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (event.code === 'Space') {
      event.preventDefault();
      state.paused = !state.paused;
      renderTopUI();
    } else if (['1', '2', '3'].includes(event.key)) {
      state.gameSpeed = [1, 2, 4][Number(event.key) - 1];
      state.paused = false;
      renderTopUI();
    } else if (event.key.toLowerCase() === 'm') {
      setView(ui.view === 'world' ? 'shell' : 'world');
    } else if (event.key.toLowerCase() === 'b') {
      selectPanel('build');
      elements.commandPanel.classList.add('mobile-open');
    }
  });

  window.addEventListener('beforeunload', () => {
    if (state) saveGame(state, true);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state) saveGame(state, true);
    audio.setHidden(document.hidden);
  });
}

bindEvents();
window.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change', () => {
  if (state) applySettings();
});
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
