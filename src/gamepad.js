// Manette standard : traduit boutons et stick en actions, avec répétition des directions.
const BUTTONS = {
  0: 'confirm', 1: 'back', 2: 'surge', 3: 'volley', 4: 'target', 5: 'shell',
  6: 'zoomOut', 7: 'zoomIn', 8: 'view', 9: 'pause', 12: 'up', 13: 'down', 14: 'left', 15: 'right',
};
const REPEATS = new Set(['up', 'down', 'left', 'right', 'zoomIn', 'zoomOut']);
const FIRST_REPEAT = 380;
const NEXT_REPEAT = 130;

// `held` garde, par action, l'heure de la prochaine répétition ; il est modifié sur place.
export function readPad(pad, held, now) {
  const pressed = new Set();
  pad.buttons.forEach((button, index) => {
    if (BUTTONS[index] && (button.pressed || button.value > 0.5)) pressed.add(BUTTONS[index]);
  });
  const [x = 0, y = 0] = pad.axes;
  if (Math.max(Math.abs(x), Math.abs(y)) > 0.55) {
    if (Math.abs(x) > Math.abs(y)) pressed.add(x > 0 ? 'right' : 'left');
    else pressed.add(y > 0 ? 'down' : 'up');
  }
  const actions = [];
  for (const action of pressed) {
    if (!held.has(action)) {
      held.set(action, now + FIRST_REPEAT);
      actions.push(action);
    } else if (REPEATS.has(action) && now >= held.get(action)) {
      held.set(action, now + NEXT_REPEAT);
      actions.push(action);
    }
  }
  for (const action of held.keys()) if (!pressed.has(action)) held.delete(action);
  return actions;
}
