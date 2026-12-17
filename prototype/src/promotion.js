const components = [
  {
    name: 'Split',
    slug: 'split',
    icon: 'choose-columns',
    description: 'Panels flexibel aufteilen.',
  },
  {
    name: 'Table',
    slug: 'table',
    icon: 'choose-columns',
    description: 'Daten klar strukturieren.',
  },
  {
    name: 'Color Picker',
    slug: 'color-picker',
    icon: 'contrast',
    description: 'Farben präzise auswählen.',
  },
  { name: 'Button', slug: 'button', icon: 'stop', description: 'Ein Baustein. Alle Zustände.' },
];

/** A session-only recommendation; a dismissal never restarts on navigation. */
export function createComponentPromotion({
  onChange,
  random = Math.random,
  schedule = setTimeout,
  cancel = clearTimeout,
}) {
  const choose = (previous) => {
    const candidates = components.filter((component) => component !== previous);
    return candidates[Math.floor(random() * candidates.length)];
  };
  let current = choose();
  let visible = true;
  let timer;
  let disposed = false;

  return {
    get current() {
      return current;
    },
    get visible() {
      return visible;
    },
    dismiss() {
      if (!visible || disposed) return;
      visible = false;
      // A fresh random component returns after two to five minutes.
      const delay = 120_000 + Math.floor(random() * 180_001);
      timer = schedule(() => {
        timer = undefined;
        if (disposed) return;
        current = choose(current);
        visible = true;
        onChange();
      }, delay);
      onChange();
    },
    dispose() {
      disposed = true;
      if (timer !== undefined) cancel(timer);
    },
  };
}
