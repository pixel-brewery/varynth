/** Fictional design data shared by every prototype screen. */
export const makeTokens = () => [
  {
    id: 'color.blue.50',
    type: 'color',
    group: 'Farben',
    value: '#eff6ff',
    description: 'Die hellste Fläche der blauen Markenpalette.',
  },
  {
    id: 'color.blue.100',
    type: 'color',
    group: 'Farben',
    value: '#dbeafe',
    description: 'Zurückhaltender Hintergrund für hervorgehobene Inhalte.',
  },
  {
    id: 'color.blue.500',
    type: 'color',
    group: 'Farben',
    value: '#3b82f6',
    description: 'Leuchtendes Markenblau für den dunklen Kontext.',
  },
  {
    id: 'color.blue.600',
    type: 'color',
    group: 'Farben',
    value: '#2563eb',
    description: 'Das zentrale Markenblau von Orbit.',
  },
  {
    id: 'color.blue.700',
    type: 'color',
    group: 'Farben',
    value: '#1d4ed8',
    description: 'Kräftiges Blau für aktive Zustände.',
  },
  {
    id: 'color.mint.500',
    type: 'color',
    group: 'Farben',
    value: '#2dd4bf',
    description: 'Die ergänzende Akzentfarbe der Marke.',
  },
  {
    id: 'color.ink.50',
    type: 'color',
    group: 'Farben',
    value: '#f8fafc',
    description: 'Helle neutrale Basis.',
  },
  {
    id: 'color.ink.900',
    type: 'color',
    group: 'Farben',
    value: '#0f172a',
    description: 'Dunkle neutrale Basis.',
  },
  {
    id: 'color.brand.primary',
    type: 'color',
    group: 'Farben',
    value: '{color.blue.600}',
    dark: '{color.blue.500}',
    description:
      'Die primäre Markenfarbe. Ein semantischer Alias, der sich dem aktiven Theme anpasst.',
  },
  {
    id: 'color.action.background',
    type: 'color',
    group: 'Farben',
    value: '{color.brand.primary}',
    description: 'Hintergrund der primären Aktion. Verweist auf die Markenfarbe.',
  },
  {
    id: 'color.action.foreground',
    type: 'color',
    group: 'Farben',
    value: '{color.ink.50}',
    description: 'Inhalt auf primären Aktionsflächen.',
  },
  {
    id: 'color.text.primary',
    type: 'color',
    group: 'Farben',
    value: '{color.ink.900}',
    dark: '{color.ink.50}',
    description: 'Primäre Textfarbe im jeweiligen Kontext.',
  },
  {
    id: 'color.background.canvas',
    type: 'color',
    group: 'Farben',
    value: '{color.ink.50}',
    dark: '{color.ink.900}',
    description: 'Arbeitsfläche des verwalteten Systems.',
  },
  {
    id: 'color.accent',
    type: 'color',
    group: 'Farben',
    value: '{color.mint.500}',
    description: 'Sekundärer Markenakzent.',
  },
  {
    id: 'font.family.base',
    type: 'fontFamily',
    group: 'Typografie',
    value: 'Inter',
    description: 'Die Schriftfamilie der Beispielmarke.',
  },
  {
    id: 'font.size.body',
    type: 'dimension',
    group: 'Typografie',
    value: '14px',
    description: 'Lesetext und Beschriftungen.',
  },
  {
    id: 'font.size.heading',
    type: 'dimension',
    group: 'Typografie',
    value: '24px',
    description: 'Überschrift auf Inhaltsebene.',
  },
  {
    id: 'font.weight.medium',
    type: 'number',
    group: 'Typografie',
    value: '500',
    description: 'Mittlere Schriftstärke.',
  },
  {
    id: 'space.1',
    type: 'dimension',
    group: 'Abstand',
    value: '4px',
    description: 'Kleinster Abstand.',
  },
  {
    id: 'space.2',
    type: 'dimension',
    group: 'Abstand',
    value: '8px',
    description: 'Grundabstand.',
  },
  {
    id: 'space.4',
    type: 'dimension',
    group: 'Abstand',
    value: '16px',
    description: 'Abstand innerhalb von Gruppen.',
  },
  {
    id: 'space.6',
    type: 'dimension',
    group: 'Abstand',
    value: '24px',
    description: 'Abstand zwischen Inhaltsgruppen.',
  },
  {
    id: 'radius.medium',
    type: 'dimension',
    group: 'Radius',
    value: '8px',
    description: 'Konturen von Bedienelementen.',
  },
  {
    id: 'radius.large',
    type: 'dimension',
    group: 'Radius',
    value: '12px',
    description: 'Konturen größerer Flächen.',
  },
];

export const demoComponents = [
  { name: 'Button', variant: 'Primary · Default', binding: 'color.action.background' },
  { name: 'Link', variant: 'Default', binding: 'color.brand.primary' },
  { name: 'Badge', variant: 'Brand', binding: 'color.brand.primary' },
];

export function definition(token, context) {
  return context === 'dark' && token.dark ? token.dark : token.value;
}

export function resolve(tokens, id, context, draft, seen = new Set()) {
  if (seen.has(id)) return 'Zyklische Referenz';
  seen.add(id);
  const token = tokens.find((entry) => entry.id === id);
  if (!token) return 'Referenz fehlt';
  const value = draft?.id === id ? draft.value : definition(token, context);
  const reference = /^\{([^}]+)\}$/.exec(value);
  return reference ? resolve(tokens, reference[1], context, draft, seen) : value;
}

export function referenceChain(tokens, id, context, seen = new Set()) {
  if (seen.has(id)) return [id];
  seen.add(id);
  const token = tokens.find((entry) => entry.id === id);
  const reference = token && /^\{([^}]+)\}$/.exec(definition(token, context));
  return reference ? [id, ...referenceChain(tokens, reference[1], context, seen)] : [id];
}
