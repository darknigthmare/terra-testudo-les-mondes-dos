// Mécanique d'accessibilité des dialogues, isolée du DOM applicatif pour être
// vérifiée par le QA avec un DOM minimal et déterministe : piège de focus, fond
// inerte, restauration du focus et annonces live.

export const MODAL_FOCUSABLE_SELECTOR = 'button:not([disabled]):not([hidden]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

export function activeModal(modals) {
  return modals.find((modal) => !modal.hidden) || null;
}

export function setBackgroundInert(backgrounds, inert) {
  for (const element of backgrounds) {
    if (inert) element.setAttribute('inert', '');
    else element.removeAttribute('inert');
  }
}

// Renvoie true quand la touche a été détournée. Un titre tabindex="-1" n'est
// pas dans la liste des contrôles : Tab doit entrer dans la modale et
// Shift+Tab doit rejoindre son dernier contrôle.
export function trapModalFocus(event, modal, { document, isVisible }) {
  if (event.key !== 'Tab') return false;
  const focusable = [...modal.querySelectorAll(MODAL_FOCUSABLE_SELECTOR)].filter((item) => isVisible(item));
  if (!focusable.length) return false;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const index = focusable.indexOf(document.activeElement);
  if (event.shiftKey) {
    if (index <= 0) {
      event.preventDefault();
      last.focus();
      return true;
    }
    return false;
  }
  if (index === -1 || index === focusable.length - 1) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}

export function captureModalFocus({ document, isVisible, isEligible = () => true }) {
  const active = document.activeElement;
  if (!active || active === document.body || !isVisible(active) || !isEligible(active)) return null;
  return active;
}

export function restoreModalFocus({ candidate, fallback, isVisible }) {
  const target = isVisible(candidate) ? candidate : isVisible(fallback) ? fallback : null;
  target?.focus({ preventScroll: true });
  return target;
}

// Vider la région avant d'écrire permet de réannoncer un message identique.
export function announceTo(region, text, schedule = (callback) => setTimeout(callback, 20)) {
  if (!region) return;
  region.textContent = '';
  schedule(() => { region.textContent = text; });
}
