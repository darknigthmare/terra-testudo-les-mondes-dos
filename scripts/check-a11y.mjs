#!/usr/bin/env node
// Passe d'accessibilité courte et déterministe : elle exerce la mécanique
// réelle de src/a11y.js avec un DOM minimal, puis vérifie la sémantique des
// modales, le câblage dans main.js et les régions live d'index.html.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MODAL_FOCUSABLE_SELECTOR,
  activeModal,
  announceTo,
  captureModalFocus,
  restoreModalFocus,
  setBackgroundInert,
  trapModalFocus,
} from '../src/a11y.js';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function createHarness() {
  const document = { body: { name: 'body' }, activeElement: null };
  document.activeElement = document.body;
  const makeButton = (name, { visible = true } = {}) => {
    const element = {
      name,
      visible,
      focusedWith: null,
      focus(options) {
        document.activeElement = element;
        element.focusedWith = options;
      },
    };
    return element;
  };
  const isVisible = (element) => Boolean(element) && element.visible !== false;
  return { document, makeButton, isVisible };
}

function tabEvent(shiftKey = false) {
  const event = {
    key: 'Tab',
    shiftKey,
    defaultPrevented: false,
    preventDefault() { event.defaultPrevented = true; },
  };
  return event;
}

// --- Piège de focus ---------------------------------------------------------
{
  const { document, makeButton, isVisible } = createHarness();
  const close = makeButton('close');
  const next = makeButton('next');
  const done = makeButton('done');
  const modal = {
    hidden: false,
    querySelectorAll(selector) {
      assert.equal(selector, MODAL_FOCUSABLE_SELECTOR, 'sélecteur des contrôles de modale modifié');
      return [close, next, done];
    },
  };

  document.activeElement = done;
  let event = tabEvent();
  assert.equal(trapModalFocus(event, modal, { document, isVisible }), true);
  assert.equal(event.defaultPrevented, true);
  assert.equal(document.activeElement, close, 'Tab sur le dernier contrôle doit revenir au premier');

  document.activeElement = close;
  event = tabEvent(true);
  assert.equal(trapModalFocus(event, modal, { document, isVisible }), true);
  assert.equal(document.activeElement, done, 'Shift+Tab sur le premier contrôle doit rejoindre le dernier');

  document.activeElement = next;
  event = tabEvent();
  assert.equal(trapModalFocus(event, modal, { document, isVisible }), false);
  assert.equal(event.defaultPrevented, false);
  assert.equal(document.activeElement, next, 'Tab au milieu de la modale reste natif');

  document.activeElement = next;
  event = tabEvent(true);
  assert.equal(trapModalFocus(event, modal, { document, isVisible }), false);
  assert.equal(document.activeElement, next, 'Shift+Tab au milieu de la modale reste natif');

  document.activeElement = document.body;
  event = tabEvent();
  assert.equal(trapModalFocus(event, modal, { document, isVisible }), true);
  assert.equal(document.activeElement, close, 'Tab depuis le titre de la modale doit entrer dans ses contrôles');

  document.activeElement = document.body;
  event = tabEvent(true);
  assert.equal(trapModalFocus(event, modal, { document, isVisible }), true);
  assert.equal(document.activeElement, done, 'Shift+Tab depuis le titre doit rejoindre le dernier contrôle');

  let prevented = false;
  assert.equal(trapModalFocus({ key: 'Escape', preventDefault() { prevented = true; } }, modal, { document, isVisible }), false);
  assert.equal(prevented, false, 'seule la tabulation est piégée');
  assert.equal(trapModalFocus(tabEvent(), { querySelectorAll: () => [] }, { document, isVisible }), false);
  const hiddenControl = makeButton('hidden', { visible: false });
  assert.equal(trapModalFocus(tabEvent(), { querySelectorAll: () => [hiddenControl] }, { document, isVisible }), false);

  console.log('✓ piège de focus : Tab/Shift+Tab bouclent, y compris depuis le titre, et seule la tabulation est détournée.');
}

// --- Fond inerte ------------------------------------------------------------
{
  const makeBackground = () => {
    const attributes = new Map();
    return {
      setAttribute(name, value) { attributes.set(name, value); },
      removeAttribute(name) { attributes.delete(name); },
      hasAttribute(name) { return attributes.has(name); },
    };
  };
  const startScreen = makeBackground();
  const gameApp = makeBackground();
  const hiddenModal = { hidden: true };
  const openModal = { hidden: false };

  assert.equal(activeModal([hiddenModal, openModal]), openModal);
  assert.equal(activeModal([hiddenModal]), null);

  setBackgroundInert([startScreen, gameApp], true);
  assert.ok(startScreen.hasAttribute('inert'), 'le menu doit devenir inerte');
  assert.ok(gameApp.hasAttribute('inert'), 'le jeu doit devenir inerte');
  setBackgroundInert([startScreen, gameApp], true);
  assert.ok(startScreen.hasAttribute('inert'), 'le fond inerte doit rester idempotent');
  setBackgroundInert([startScreen, gameApp], false);
  assert.ok(!startScreen.hasAttribute('inert') && !gameApp.hasAttribute('inert'), 'le fond doit redevenir actif');

  console.log('✓ fond inerte : les deux arrière-plans sont neutralisés puis rendus au clavier.');
}

// --- Restauration du focus --------------------------------------------------
{
  const { document, makeButton, isVisible } = createHarness();
  const opener = makeButton('opener');
  const fallback = makeButton('canvas');

  document.activeElement = opener;
  assert.equal(captureModalFocus({ document, isVisible }), opener);

  document.activeElement = document.body;
  assert.equal(captureModalFocus({ document, isVisible }), null, 'le body ne doit pas être mémorisé');

  const invisible = makeButton('invisible', { visible: false });
  document.activeElement = invisible;
  assert.equal(captureModalFocus({ document, isVisible }), null, 'un contrôle invisible ne doit pas être mémorisé');

  const insideModal = makeButton('inside');
  document.activeElement = insideModal;
  assert.equal(captureModalFocus({ document, isVisible, isEligible: () => false }), null, 'le focus interne à la modale ne doit pas être mémorisé');

  const target = makeButton('target');
  document.activeElement = document.body;
  assert.equal(restoreModalFocus({ candidate: target, fallback, isVisible }), target);
  assert.deepEqual(target.focusedWith, { preventScroll: true });

  const removed = makeButton('removed', { visible: false });
  document.activeElement = document.body;
  assert.equal(restoreModalFocus({ candidate: removed, fallback, isVisible }), fallback, 'le focus doit retomber sur le canvas');
  assert.deepEqual(fallback.focusedWith, { preventScroll: true });

  const noFallback = makeButton('no-fallback', { visible: false });
  document.activeElement = document.body;
  assert.equal(restoreModalFocus({ candidate: removed, fallback: noFallback, isVisible }), null);
  assert.equal(document.activeElement, document.body);

  console.log('✓ restauration du focus : l’ouvreur est retrouvé, sinon le canvas sert de secours.');
}

// --- Annonces live ----------------------------------------------------------
{
  const region = { textContent: 'ancien message' };
  const queued = [];
  announceTo(region, 'Case 3, 4, Bosquet dorsal.', (callback) => queued.push(callback));
  assert.equal(region.textContent, '', 'la région doit être vidée avant l’écriture asynchrone');
  assert.equal(queued.length, 1);
  queued.shift()();
  assert.equal(region.textContent, 'Case 3, 4, Bosquet dorsal.');

  announceTo(region, 'Case 3, 4, Bosquet dorsal.', (callback) => queued.push(callback));
  assert.equal(region.textContent, '', 'un message identique doit être réannoncé');
  queued.shift()();
  assert.equal(region.textContent, 'Case 3, 4, Bosquet dorsal.');
  assert.doesNotThrow(() => announceTo(null, 'ignoré'), 'une région absente ne doit pas lever d’erreur');

  console.log('✓ annonces live : la région est vidée puis réécrite, y compris pour un message identique.');
}

// --- Sémantique des modales et des régions live ----------------------------
const html = await readFile(join(projectRoot, 'index.html'), 'utf8');
const attribute = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? null;
const elementTag = (id) => {
  const match = html.match(new RegExp(`<([a-z0-9-]+)\\b[^>]*\\bid="${id}"[^>]*>`));
  assert.ok(match, `#${id} introuvable dans index.html`);
  return match[0];
};

{
  const announcements = elementTag('gameAnnouncements');
  assert.equal(attribute(announcements, 'aria-live'), 'polite');
  assert.equal(attribute(announcements, 'aria-atomic'), 'true');

  const toasts = elementTag('toastStack');
  assert.equal(attribute(toasts, 'aria-live'), 'polite');
  assert.equal(attribute(toasts, 'aria-atomic'), 'false', 'les toasts ne doivent pas être annoncés en bloc');

  const raidBanner = elementTag('raidBanner');
  assert.equal(attribute(raidBanner, 'aria-hidden'), 'true');
  assert.equal(attribute(raidBanner, 'aria-live'), null, 'la bannière de raid ne doit pas être une région live');
  assert.equal(attribute(raidBanner, 'role'), null, 'la bannière de raid ne doit pas être un statut');

  const stepLabel = elementTag('helpStepLabel');
  assert.equal(attribute(stepLabel, 'role'), 'status');
  assert.equal(attribute(stepLabel, 'aria-live'), 'polite');

  const dialogs = [...html.matchAll(/<div\b[^>]*\brole="dialog"[^>]*>/g)].map((match) => match[0]);
  assert.equal(dialogs.length, 6, 'les six modales doivent rester des dialogues');
  for (const dialog of dialogs) {
    assert.equal(attribute(dialog, 'aria-modal'), 'true', 'chaque dialogue doit être modal');
    const labelId = attribute(dialog, 'aria-labelledby');
    assert.ok(labelId, 'chaque dialogue doit être nommé par son titre');
    const title = elementTag(labelId);
    assert.match(title, /\btabindex="-1"/, `le titre #${labelId} doit rester focalisable par programme`);
  }

  console.log('✓ sémantique : six dialogues modaux nommés, titres focalisables et régions live cohérentes.');
}

// --- Câblage dans main.js ---------------------------------------------------
const main = await readFile(join(projectRoot, 'src/main.js'), 'utf8');
function functionBody(name) {
  const start = main.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `main.js ne déclare plus ${name}`);
  const end = main.indexOf('\nfunction ', start + 1);
  return main.slice(start, end === -1 ? undefined : end);
}

{
  const mirrorTag = elementTag('boardMirror');
  assert.equal(attribute(mirrorTag, 'role'), 'region');
  assert.ok(attribute(mirrorTag, 'aria-label'), '#boardMirror doit être nommé');
  assert.match(html, /id="boardGridHelp"[^>]*>[^<]*flèches/i, 'la grille doit documenter ses flèches');
  assert.match(html, /id="boardGridHelp"[^>]*>[^<]*Entrée/i, 'la grille doit documenter Entrée');
  assert.match(main, /role="grid"/, 'main.js doit rendre une grille ARIA');
  assert.match(main, /role="gridcell"/, 'main.js doit rendre des cases ARIA');
  assert.match(main, /elements\.boardMirror\.addEventListener\('keydown', handleBoardGridKeydown\)/, 'la grille doit capter le clavier');
  assert.match(main, /function handleBoardGridKeydown/, 'le gestionnaire clavier de la grille doit rester défini');
  assert.match(main, /neighborhoodDescription\(\)/, 'les déplacements doivent annoncer le voisinage');
  assert.match(main, /tabindex="\$\{isRoving \? 0 : -1\}"/, 'une seule case doit être dans l’ordre de tabulation');
  assert.match(main, /aria-selected/, 'la case courante doit être sélectionnée');

  console.log('✓ grille de la carapace : grille ARIA, tabindex mobile, flèches, Entrée et annonce du voisinage.');
}

{
  const summaryTag = elementTag('economySummary');
  assert.equal(attribute(summaryTag, 'class'), 'sr-only', 'le résumé doit rester sans refonte visuelle');
  assert.equal(attribute(summaryTag, 'aria-labelledby'), 'economySummaryTitle');
  assert.equal(attribute(summaryTag, 'aria-live'), null, 'le résumé ne doit pas être une région live');
  assert.equal(attribute(summaryTag, 'role'), null, 'le résumé ne doit pas être un statut live');
  for (const id of ['economyResources', 'economyProduction', 'economyTrends', 'economyAlerts']) {
    assert.ok(elementTag(id), `#${id} introuvable`);
  }
  assert.match(main, /function renderEconomySummary\(/, 'le résumé économique doit rester rendu');
  assert.match(main, /renderEconomySummary\(economy\)/, 'le résumé doit être branché au rendu haut');
  assert.doesNotMatch(functionBody('renderEconomySummary'), /announce\(/, 'le résumé ne doit pas annoncer chaque mise à jour');
  assert.match(functionBody('evaluateEconomyAlerts'), /announce\(/, 'seuls les changements d’alertes doivent être annoncés');
  assert.match(main, /Nouvelles alertes économiques/, 'les nouvelles alertes doivent être annoncées');
  assert.match(main, /ECONOMY_TREND_WINDOW_MS = 30000/, 'les tendances doivent utiliser une fenêtre de 30 secondes');

  console.log('✓ résumé économique : persistant, silencieux, alertes annoncées par seuils.');
}

{
  const codexSource = await readFile(join(projectRoot, 'src/codex.js'), 'utf8');
  const codexTab = html.match(/<button[^>]*data-panel="codex"[^>]*>[\s\S]*?<\/button>/)?.[0];
  assert.ok(codexTab, 'l’onglet Codex doit exister');
  assert.match(codexTab, /aria-controls="commandContent"/, 'l’onglet Codex doit contrôler le contenu de commande');
  assert.match(codexTab, />Codex</, 'l’onglet doit être nommé Codex');
  for (const id of ['peuples', 'factions', 'batiments', 'ennemis', 'lieux']) {
    assert.match(codexSource, new RegExp(`id: '${id}'`), `la catégorie ${id} doit rester déclarée`);
  }
  assert.match(main, /function renderCodexPanel\(/, 'le panneau Codex doit rester rendu');
  assert.match(main, /buildCodex\(state\)/, 'le panneau doit consommer le codex');
  assert.match(main, /data-action="codex-category"/, 'les catégories doivent être des contrôles');
  assert.match(main, /<details/, 'les entrées doivent rester des details natifs');
  assert.match(main, /<summary/, 'les entrées doivent rester des summary natifs');
  assert.match(main, /aria-pressed=/, 'les filtres doivent exposer leur état');
  assert.match(main, /case 'codex-category'/, 'le changement de catégorie doit être câblé');
  assert.match(functionBody('renderCodexPanel'), /Chronique du monde/, 'le panneau doit porter le titre de la bible');

  console.log('✓ codex : onglet dédié, catégories à état, entrées details/summary au clavier.');
}

{
  const dialoguesSource = await readFile(join(projectRoot, 'src/dialogues.js'), 'utf8');
  const bubble = elementTag('dialogueBubble');
  assert.ok(bubble, '#dialogueBubble doit exister');
  assert.equal(attribute(bubble, 'role'), 'region', 'la bulle doit être une région nommée');
  assert.match(bubble, /\bhidden\b/, 'la bulle doit rester masquée au repos');
  assert.equal(attribute(bubble, 'aria-labelledby'), 'dialogueSpeaker');
  assert.equal(attribute(bubble, 'aria-describedby'), 'dialogueText');
  assert.ok(elementTag('dialogueSeal'), '#dialogueSeal introuvable');
  assert.ok(elementTag('dialogueRole'), '#dialogueRole introuvable');
  assert.ok(elementTag('dialogueSpeaker'), '#dialogueSpeaker introuvable');
  assert.ok(elementTag('dialogueText'), '#dialogueText introuvable');
  const close = elementTag('dialogueCloseBtn');
  assert.ok(close, '#dialogueCloseBtn introuvable');
  assert.match(close, /type="button"/, 'la fermeture doit être un bouton');
  assert.match(close, /aria-label="Fermer la réplique"/, 'la fermeture doit être nommée');
  for (const name of ['Nerée de la Vigie', 'Sable', 'L’Archiviste Onze-Plumes', 'Mère Tilo', 'Consul Vhar', 'La Chorale des Profondeurs']) {
    assert.ok(dialoguesSource.includes(name), `la voix ${name} doit rester déclarée`);
  }
  assert.match(dialoguesSource, /icon: 'whale'[\s\S]*?voice: 'choir'/, 'la Chorale doit porter un sceau de baleine et une voix chantée');
  for (const trigger of ["type: 'whale'", "type: 'event', eventId: 'whaleSong'", "type: 'silence', outcome: 'end'", "type: 'silence', outcome: 'lull'", "type: 'silence', outcome: 'release'"]) {
    assert.ok(dialoguesSource.includes(trigger), `déclencheur de la Chorale absent : ${trigger}`);
  }
  assert.match(main, /pendingDialogues\(state\)/, 'main.js doit consommer les déclencheurs purs');
  assert.match(main, /function showDialogue\(/, 'la bulle doit avoir un rendu dédié');
  assert.match(main, /function syncDialogues\(/, 'les répliques doivent être sélectionnées à chaque état');
  assert.match(main, /function dismissDialogue\(/, 'la fermeture doit être accessible');
  assert.match(functionBody('dialogueBlocked'), /dialogueSuspended/, 'la réplique initiale doit attendre la fin du tutoriel');
  assert.match(functionBody('dialogueBlocked'), /state\.combat/, 'une réplique ne doit pas interrompre un raid');
  assert.match(main, /elements\.dialogueCloseBtn\.addEventListener\('click', dismissDialogue\)/, 'le bouton Fermer doit fermer la bulle');
  assert.match(main, /event\.key === 'Escape' && !elements\.dialogueBubble\.hidden/, 'Échap doit fermer la bulle');
  assert.match(functionBody('showDialogue'), /announce\(/, 'la réplique doit être annoncée');
  assert.match(functionBody('showDialogue'), /saveGame\(state, true\)/, 'une réplique vue doit être persistée');
  assert.match(functionBody('showDialogue'), /worldIcon\(character\.icon\)/, 'le sceau dessiné de la Chorale doit être rendu');
  assert.match(functionBody('showDialogue'), /audio\.play\(character\.voice\)/, 'la voix chantée doit accompagner la Chorale');

  console.log('✓ dialogues : bulle nommée, fermeture clavier, annonce, cinq voix et la Chorale en didascalies.');
}

{
  assert.match(main, /from '\.\/a11y\.js';/, 'main.js doit déléguer la mécanique à src/a11y.js');
  assert.match(main, /trapModalFocus\(event, activeModal\)/, 'le gestionnaire clavier doit appeler le piège de focus');
  const modals = functionBody('modalElements');
  for (const name of ['helpModal', 'settingsModal', 'eventModal', 'combatModal', 'campaignModal', 'photoModal']) {
    assert.match(modals, new RegExp(`elements\\.${name}`), `${name} doit rester dans la liste des modales`);
  }
  for (const name of ['openHelp', 'closeHelp', 'openSettings', 'closeSettings', 'openCampaignConclusion', 'closeCampaignConclusion', 'renderEventModal', 'renderCombatModal', 'openPhoto', 'closePhoto']) {
    assert.match(functionBody(name), /syncModalState\(\)/, `${name} doit synchroniser le fond inerte`);
  }
  for (const name of ['openHelp', 'openSettings', 'openCampaignConclusion', 'renderEventModal', 'renderCombatModal', 'openPhoto']) {
    assert.match(functionBody(name), /rememberModalFocus\(\)/, `${name} doit mémoriser le focus de retour`);
  }
  for (const name of ['closeHelp', 'closeSettings', 'closeCampaignConclusion', 'renderEventModal', 'renderCombatModal', 'closePhoto']) {
    assert.match(functionBody(name), /restoreModalFocus\(\)/, `${name} doit restaurer le focus`);
  }

  console.log('✓ câblage : les six modales ouvrent, inertent, mémorisent et restaurent le focus via le module.');
}

{
  const achievementsSource = await readFile(join(projectRoot, 'src/achievements.js'), 'utf8');
  assert.match(main, /renderAchievements\(\)/, 'les succès doivent avoir leur section dans la chronique');
  assert.match(main, /target: 'chronicle-achievements'/, 'le sommaire doit rejoindre les succès');
  assert.match(achievementsSource, /export function evaluateAchievements\(/, 'les succès doivent être évalués par un module dédié');
  assert.match(main, /data-action="open-photo"/, 'le mode photo doit être un contrôle');
  assert.match(main, /data-action="copy-seed"/, 'le partage de graine doit être un contrôle');
  assert.match(main, /id="photoModal"|elements\.photoModal/, 'la modale photo doit rester câblée');
  const start = html.match(/<div id="profilePicker"[\s\S]*?<\/div>/)?.[0] || '';
  assert.ok(start, '#profilePicker introuvable');
  assert.match(html, /id="seedInput"/, 'le champ de graine doit exister');
  assert.match(html, /id="confirmDestructiveSwitch"/, 'le réglage de confirmation doit exister');

  console.log('✓ succès, graine partagée, profils, confirmation et mode photo : contrôles présents et câblés.');
}

{
  const css = await readFile(join(projectRoot, 'styles.css'), 'utf8');
  assert.match(css, /@media \(prefers-contrast: more\)/, 'la préférence système de contraste élevé doit être respectée');
  assert.match(css, /summary:focus-visible/, 'les résumés du codex doivent garder un focus visible');
  assert.match(css, /\.dialogue-bubble\[data-character="chorale"\]/, 'la bulle de la Chorale doit avoir son style');
  assert.match(css, /\.dialogue-seal\.has-icon/, 'le sceau dessiné doit avoir son style');
  const closeRule = css.match(/\.dialogue-close\s*\{([^}]*)\}/)?.[1] || '';
  assert.match(closeRule, /min-height:\s*32px/, 'le bouton Fermer de la bulle doit rester une cible tactile de 32 px de haut');
  assert.match(closeRule, /min-width:\s*44px/, 'le bouton Fermer de la bulle doit rester une cible tactile de 44 px de large');
  for (const id of ['reduceMotionHint', 'textScaleHint', 'highContrastHint', 'confirmDestructiveHint']) {
    assert.ok(elementTag(id), `#${id} introuvable`);
  }
  for (const [control, hint] of [
    ['reduceMotionSwitch', 'reduceMotionHint'],
    ['highContrastSwitch', 'highContrastHint'],
    ['confirmDestructiveSwitch', 'confirmDestructiveHint'],
    ['textScaleOptions', 'textScaleHint'],
  ]) {
    assert.equal(attribute(elementTag(control), 'aria-describedby'), hint, `#${control} doit être décrit par #${hint}`);
  }
  for (const id of ['soundVolumeValue', 'ambientVolumeValue']) {
    assert.equal(attribute(elementTag(id), 'aria-live'), 'off', `#${id} ne doit pas être une région live`);
  }
  assert.match(functionBody('renderSettings'), /soundVolume\.setAttribute\('aria-valuetext'/, 'le curseur des effets doit exposer sa valeur');
  assert.match(functionBody('renderSettings'), /ambientVolume\.setAttribute\('aria-valuetext'/, 'le curseur de l’ambiance doit exposer sa valeur');

  console.log('✓ confort : contraste système, focus des résumés, curseurs décrits et réglages reliés à leurs aides.');
}
