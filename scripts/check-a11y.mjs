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
  assert.equal(dialogs.length, 5, 'les cinq modales doivent rester des dialogues');
  for (const dialog of dialogs) {
    assert.equal(attribute(dialog, 'aria-modal'), 'true', 'chaque dialogue doit être modal');
    const labelId = attribute(dialog, 'aria-labelledby');
    assert.ok(labelId, 'chaque dialogue doit être nommé par son titre');
    const title = elementTag(labelId);
    assert.match(title, /\btabindex="-1"/, `le titre #${labelId} doit rester focalisable par programme`);
  }

  console.log('✓ sémantique : cinq dialogues modaux nommés, titres focalisables et régions live cohérentes.');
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
  assert.match(main, /from '\.\/a11y\.js';/, 'main.js doit déléguer la mécanique à src/a11y.js');
  assert.match(main, /trapModalFocus\(event, activeModal\)/, 'le gestionnaire clavier doit appeler le piège de focus');
  const modals = functionBody('modalElements');
  for (const name of ['helpModal', 'settingsModal', 'eventModal', 'combatModal', 'campaignModal']) {
    assert.match(modals, new RegExp(`elements\\.${name}`), `${name} doit rester dans la liste des modales`);
  }
  for (const name of ['openHelp', 'closeHelp', 'openSettings', 'closeSettings', 'openCampaignConclusion', 'closeCampaignConclusion', 'renderEventModal', 'renderCombatModal']) {
    assert.match(functionBody(name), /syncModalState\(\)/, `${name} doit synchroniser le fond inerte`);
  }
  for (const name of ['openHelp', 'openSettings', 'openCampaignConclusion', 'renderEventModal', 'renderCombatModal']) {
    assert.match(functionBody(name), /rememberModalFocus\(\)/, `${name} doit mémoriser le focus de retour`);
  }
  for (const name of ['closeHelp', 'closeSettings', 'closeCampaignConclusion', 'renderEventModal', 'renderCombatModal']) {
    assert.match(functionBody(name), /restoreModalFocus\(\)/, `${name} doit restaurer le focus`);
  }

  console.log('✓ câblage : les cinq modales ouvrent, inertent, mémorisent et restaurent le focus via le module.');
}
