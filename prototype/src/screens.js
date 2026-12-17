import { demoComponents, definition, resolve, referenceChain } from './fixture.js';

const documents = [
  {
    id: 'start',
    title: 'Mit Orbit starten',
    category: 'Einstieg',
    text: '# Mit Orbit starten\n\nOrbit verbindet gemeinsame Grundlagen mit konkreten Komponenten. Beginne mit den semantischen Tokens und wähle den passenden Theme-Kontext.\n\n## Eine gemeinsame Sprache\nVerwende color.brand.primary für die Markenfarbe. Direkte Palettenwerte gehören in die Grundlagen, nicht in jede einzelne Komponente.\n\n## Vom Token zur Oberfläche\nPrüfe Änderungen an einer gebundenen Komponente. Light und Dark teilen dieselbe Bedeutung und dürfen unterschiedliche Werte auflösen.',
  },
  {
    id: 'principles',
    title: 'Gestaltungsprinzipien',
    category: 'Grundlagen',
    text: '# Gestaltungsprinzipien\n\nKlarheit beginnt bei Beziehungen. Ein Token beschreibt eine Entscheidung, eine Komponente macht sie benutzbar.\n\n## Bedeutung vor Einzelwerten\nBenenne Tokens nach ihrer Aufgabe. Halte ursprüngliche Definitionen und aufgelöste Werte gemeinsam sichtbar.\n\n## Veränderungen mit Kontext\nZeige, welche Komponenten und Themes von einer Änderung betroffen sind. Prüfe einen Vorschlag, bevor du ihn übernimmst.',
  },
  {
    id: 'button',
    title: 'Buttons einsetzen',
    category: 'Komponenten',
    text: '# Buttons einsetzen\n\nDie primäre Aktion führt einen klaren nächsten Schritt aus. Unterstützende Aktionen bleiben ruhig und verständlich beschriftet.\n\n## Zustände\nDefault und Disabled gehören zur gemeinsamen Komponente. Beschreibe den Grund, wenn eine Aktion gerade nicht verfügbar ist.\n\n## Tokenbindung\nButton / Primary verwendet color.action.background und color.action.foreground. Die Bindung bleibt in beiden Themes erhalten.',
  },
  {
    id: 'accessibility',
    title: 'Zugänglichkeit',
    category: 'Richtlinien',
    text: '# Zugänglichkeit\n\nEine Oberfläche braucht mehr als eine gute Farbpalette. Prüfe die Bedienung mit der Tastatur und im jeweiligen Theme.\n\n## Wahrnehmbare Zustände\nVerwende Farbe zusammen mit Text oder Struktur. Ein sichtbarer Fokus zeigt, welches Element als Nächstes bedient wird.\n\n## Verständliche Aktionen\nBeschrifte Felder und Icon-Aktionen eindeutig. Halte Fehlermeldung und passende Korrekturmöglichkeit beim betroffenen Feld.',
  },
];
const assets = [
  {
    id: 'mark',
    name: 'Orbit Mark',
    file: 'orbit-mark.svg',
    type: 'SVG',
    size: '2,4 KB',
    use: 'Header, Navigation',
    rights: 'Demo-Original',
    kind: 'logo',
  },
  {
    id: 'wordmark',
    name: 'Orbit Wordmark',
    file: 'orbit-wordmark.svg',
    type: 'SVG',
    size: '4,1 KB',
    use: 'Produkt und Dokumentation',
    rights: 'Demo-Original',
    kind: 'wordmark',
  },
  {
    id: 'font',
    name: 'Inter Variable',
    file: 'inter-variable.woff2',
    type: 'Font',
    size: 'Variable Schrift',
    use: 'Alle Textrollen',
    rights: 'Open Font License 1.1',
    kind: 'font',
  },
  {
    id: 'orbit',
    name: 'Orbit Rings',
    file: 'orbit-rings.svg',
    type: 'SVG',
    size: '3,2 KB',
    use: 'Editoriale Flächen',
    rights: 'Demo-Original',
    kind: 'rings',
  },
];
const plugins = [
  {
    id: 'mosaik-export',
    name: 'Mosaik Export',
    description: 'Theme-Tokens und Dokumentation als zusammenhängendes Paket.',
    icon: 'contrast',
    version: '0.4.0',
    installed: true,
    enabled: true,
    permissions: ['Tokens und Themes lesen', 'Exportdateien erstellen'],
  },
  {
    id: 'token-check',
    name: 'Token Check',
    description: 'Referenzen, Typen und Benennung im Projekt prüfen.',
    icon: 'checkmark',
    version: '0.3.2',
    installed: true,
    enabled: true,
    permissions: ['Tokens lesen', 'Prüfergebnisse zum Projekt hinzufügen'],
  },
  {
    id: 'figma-bridge',
    name: 'Figma Bridge',
    description: 'Variablen zuordnen und Änderungen vor einem Abgleich prüfen.',
    icon: 'choose-columns',
    version: '0.2.0',
    installed: false,
    enabled: false,
    permissions: ['Tokens lesen und nach Bestätigung ändern', 'Mit Figma kommunizieren'],
  },
  {
    id: 'docs-helper',
    name: 'Docs Companion',
    description: 'Komponentenbindungen in verständliche Richtlinien übersetzen.',
    icon: 'code',
    version: '0.1.0',
    installed: false,
    enabled: false,
    permissions: [
      'Komponenten und Dokumentation lesen',
      'Dokumententwürfe nach Bestätigung ändern',
    ],
  },
];
const connections = [
  {
    id: 'figma',
    name: 'Figma',
    icon: 'choose-columns',
    description: 'Variablen, Collections und Komponenten',
    connected: false,
  },
  {
    id: 'cloud',
    name: 'Varynth Cloud',
    icon: 'folder',
    description: 'Projekte gemeinsam nutzen und abgleichen',
    connected: false,
  },
  {
    id: 'git',
    name: 'Git Repository',
    icon: 'code',
    description: 'Versionierte Token- und Quelldateien',
    connected: false,
  },
  {
    id: 'synapse',
    name: 'Synapse',
    icon: 'sparkle',
    description: 'Installierte Assistenten in der Desktop-App',
    connected: false,
  },
];
const projectDrafts = [];
const view = {
  checked: false,
  component: 'Button',
  componentState: 'Default',
  componentNotes: new Set(),
  asset: 'mark',
  assetQuery: '',
  document: 'start',
  documentEditing: false,
  documentDraft: '',
  version: 'v0.5.0',
  review: false,
  approved: false,
  published: false,
  publishedSnapshot: null,
  reviewComment: '',
  pluginTab: 'installed',
  plugin: '',
  connection: 'figma',
  connectionReview: false,
  conflict: false,
  conflictChoice: '',
  assistantKind: 'tokens',
  assistantPrompt:
    'Die Markenfarbe soll ruhiger wirken. Zeige die Auswirkungen auf die verbundenen Komponenten.',
  assistantProposal: false,
  assistantApplied: false,
  assistantError: '',
  assistantTarget: null,
  settingsFeedback: '',
  accountStep: 'email',
  accountEmail: 'alex@example.invalid',
  accountWorkspace: 'Orbit Workspace',
  signedIn: false,
  accountReturn: 'overview',
  newProject: { name: '', namespace: '', description: '', created: false, error: '' },
};

const card = (content, extra = '', id = '') =>
  `<mosaik-card class="product-card ${extra}" ${id ? `id="${id}"` : ''}><div slot="content">${content}</div></mosaik-card>`;
function heading(c, title, description, actions = '', eyebrow = 'ORBIT DEMO') {
  return `<div class="page-heading product-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}<span class="title-dot">.</span></h1><p>${description}</p></div><div class="page-actions">${actions}</div></div>`;
}
function table(c, headers, rows, columns) {
  return `<mosaik-table class="product-table" appearance="plain" columns="${columns}" selection-mode="none"><mosaik-table-header><mosaik-table-header-row>${headers.map((label) => `<mosaik-table-header-cell text="${c.escape(label)}"></mosaik-table-header-cell>`).join('')}</mosaik-table-header-row></mosaik-table-header><mosaik-table-body>${rows.map((row) => `<mosaik-table-body-row>${row.map((cell) => `<mosaik-table-body-cell>${cell}</mosaik-table-body-cell>`).join('')}</mosaik-table-body-row>`).join('')}</mosaik-table-body></mosaik-table>`;
}
const message = (title, text, variant = 'info') =>
  `<mosaik-message variant="${variant}" header="${title}" content="${text}"></mosaik-message>`;
const swatch = (c, value) =>
  `<span class="inline-color"><i style="--specimen-color:${c.escape(value)}"></i><code>${c.escape(value)}</code></span>`;
const managedStyle = (c) =>
  `--managed-brand:${c.color('color.brand.primary')};--managed-on-brand:${c.color('color.action.foreground')};--managed-surface:${c.color('color.background.canvas')};--managed-text:${c.color('color.text.primary')}`;

function overview(c) {
  const problems = c.tokens.filter((token) =>
    /Referenz fehlt|Zyklische Referenz/.test(resolve(c.tokens, token.id, c.state.context)),
  );
  return `<section class="product-page">${heading(c, 'Ein gemeinsames System', 'Tokens, Komponenten und Regeln im Zusammenhang. Du arbeitest mit Orbit Demo.', c.button('System prüfen', 'system-check', { solid: true, variant: 'primary' }), 'PROJEKTÜBERSICHT')}
    <div class="system-summary"><div class="system-monogram">◌</div><div><h2>Orbit Design System</h2><p>Eine Marke, viele Möglichkeiten.</p></div>${c.badge(`${view.published ? 'v0.7.0' : 'v0.6.0'} · Demo`)}${c.contexts()}${c.button('Projekt-Einstellungen', 'nav:settings', { icon: 'contrast', outline: true })}</div>
    <div class="metric-grid">${[
      [c.tokens.length, 'Tokens', '6 semantische Aliasse', 'tokens'],
      [demoComponents.length, 'Komponenten', 'Explizit mit Tokens verbunden', 'components'],
      [2, 'Themes', 'Light und Dark', 'themes'],
      [documents.length, 'Richtlinien', 'Gemeinsame Entscheidungen', 'documentation'],
    ]
      .map(
        ([value, label, note, route]) =>
          `<mosaik-button appearance="plain" variant="neutral" class="surface-button metric-tile" data-action="nav:${route}" aria-label="${label} öffnen"><div slot="label" class="surface-content"><span>${label}</span><strong>${value}</strong><small>${note}</small>${c.icon('arrow-right')}</div></mosaik-button>`,
      )
      .join('')}</div>
    ${view.checked ? message(problems.length ? 'Bitte Referenzen prüfen' : 'Das System ist verbunden', `${c.tokens.length} Demo-Tokens geprüft. ${problems.length} nicht auflösbare Referenzen. Die Prüfung bleibt auf die Beispieldaten begrenzt.`, problems.length ? 'warning' : 'success') : ''}
    <div class="product-columns"><div class="product-stack">${card(`<div class="section-heading"><h2>Von der Grundlage zur Anwendung</h2>${c.badge('Orbit Demo')}</div><div class="system-relationship"><div>${c.icon('stop')}<strong>Tokens</strong><span>Definitionen &amp; Aliasse</span></div><span>→</span><div>${c.icon('choose-columns')}<strong>Komponenten</strong><span>Varianten &amp; Bindungen</span></div><span>→</span><div>${c.icon('code')}<strong>Richtlinien</strong><span>Kontext &amp; Verwendung</span></div></div><div class="product-card-footer">${c.button('Komponenten ansehen', 'nav:components', { outline: true })}${c.button('Richtlinien lesen', 'nav:documentation')}</div>`)}
    ${card(`<div class="section-heading"><h2>Aktivität</h2><span>Beispielhistorie</span></div><div class="activity-list"><div>${c.icon('checkmark')}<p><strong>v0.6.0 freigegeben</strong><span>Token-Beziehungen und Komponenten gemeinsam geprüft.</span></p>${c.button('Ansehen', 'nav:versions')}</div><div>${c.icon('import')}<p><strong>Orbit als Paket übernommen</strong><span>Originalquellen, Themes und Richtlinien zusammengeführt.</span></p>${c.badge('Demo')}</div><div>${c.icon('link')}<p><strong>${connections.find((item) => item.id === 'figma').connected ? 'Figma als Demo verbunden' : 'Figma noch nicht verbunden'}</strong><span>Quelle wählen und den Abgleich im Entwurf durchspielen.</span></p>${c.button('Verbinden', 'nav:connections')}</div></div>`)}</div>
    ${card(`<h2>Dein nächster Schritt</h2><p class="product-copy">Prüfe zuerst die Bedeutungen deiner Tokens. Danach wird sichtbar, wo dein System bereits konsistent ist.</p><div class="next-step-list">${c.button('Tokens und Referenzen', 'nav:tokens', { icon: 'arrow-right', outline: true })}${c.button('Theme-Kontexte vergleichen', 'nav:themes', { icon: 'arrow-right', outline: true })}${c.button('Eine Änderung mit KI prüfen', 'nav:assistant', { icon: 'sparkle', outline: true })}</div><div class="source-note">${c.icon('folder-open')}<div><span>Projektquelle</span><strong>Orbit Demo / Design-Paket</strong></div></div>`)}</div></section>`;
}

function themes(c) {
  const ids = [
    'color.brand.primary',
    'color.action.background',
    'color.action.foreground',
    'color.text.primary',
    'color.background.canvas',
  ];
  return `<section class="product-page">${heading(c, 'Bedeutung bleibt. Werte passen sich an', 'Vergleiche die Kontexte deines Systems. Varynths Oberfläche bleibt davon unabhängig.', c.contexts(), 'THEMES & KONTEXTE')}
    <div class="theme-grid">${['light', 'dark'].map((mode) => `<mosaik-button appearance="plain" variant="neutral" class="surface-button theme-choice ${c.state.context === mode ? 'selected' : ''}" data-action="context:${mode}" aria-label="${mode === 'light' ? 'Light' : 'Dark'}-Theme auswählen" aria-pressed="${c.state.context === mode}"><div slot="label" class="surface-content"><div class="theme-miniature" style="--managed-surface:${resolve(c.tokens, 'color.background.canvas', mode)};--managed-text:${resolve(c.tokens, 'color.text.primary', mode)};--managed-brand:${resolve(c.tokens, 'color.brand.primary', mode)}"><span>◌ orbit</span><strong>Ein System.<br>Jeder Kontext.</strong><div class="theme-miniature-bars"><i></i><i></i><i></i></div></div><div class="theme-choice-label"><strong>${mode === 'light' ? 'Light' : 'Dark'}</strong>${c.badge(c.state.context === mode ? 'Ausgewählt' : 'Verfügbar', c.state.context === mode ? 'primary' : 'neutral')}</div><p>${mode === 'light' ? 'Helle Arbeitsflächen und präzise Inhalte.' : 'Dunkle Flächen mit angepassten semantischen Farben.'}</p></div></mosaik-button>`).join('')}</div>
    ${card(
      `<div class="section-heading"><h2>Ein Name, zwei Auflösungen</h2><span>5 ausgewählte semantische Tokens</span></div>${table(
        c,
        ['Token', 'Light', 'Dark', 'Definition'],
        ids.map((id) => [
          `<code>${id}</code>`,
          swatch(c, resolve(c.tokens, id, 'light')),
          swatch(c, resolve(c.tokens, id, 'dark')),
          c.badge(
            definition(
              c.tokens.find((t) => t.id === id),
              'light',
            ) ===
              definition(
                c.tokens.find((t) => t.id === id),
                'dark',
              )
              ? 'Gemeinsam'
              : 'Je Kontext',
          ),
        ]),
        'minmax(210px,1.5fr) minmax(130px,1fr) minmax(130px,1fr) 110px',
      )}<div class="product-card-footer"><p>Die Tabelle zeigt angewendete Werte. Entwürfe bleiben im Token-Workspace.</p>${c.button('Aktiven Kontext bearbeiten', 'nav:tokens', { icon: 'arrow-right', outline: true })}</div>`,
    )}
    ${message('Semantische Verbindung erhalten', 'Ein Theme-Wechsel ändert die Auflösung. Die Namen und Komponentenbindungen bleiben gleich.')}</section>`;
}

function componentPreview(c, name, disabled = false) {
  if (name === 'Link')
    return `<mosaik-anchor id="component-example-link" class="managed-link" label="Mehr über Orbit erfahren" underline="hover" ${disabled ? 'disabled' : ''}></mosaik-anchor>`;
  if (name === 'Badge')
    return `<mosaik-badge class="managed-badge" label="Neu im System" variant="primary" appearance="solid"></mosaik-badge>`;
  return `<mosaik-button class="managed-button" label="Weiter gestalten" icon="arrow-right" variant="primary" appearance="solid" ${disabled ? 'disabled' : ''} data-action="component-example"></mosaik-button>`;
}
function componentsPage(c) {
  const selected = demoComponents.find((item) => item.name === view.component);
  return `<section class="product-page">${heading(c, 'Bausteine mit Verbindung', 'Varianten, Tokens und Verwendung an einem Ort.', c.contexts(), 'KOMPONENTEN')}
    <div class="catalog-layout"><div class="catalog-navigation"><mosaik-menu>${demoComponents.map((item) => `<mosaik-menu-item label="${item.name}" icon="stop" data-action="component-select:${item.name}" ${item.name === view.component ? 'is-active' : ''}><span slot="end">${item.name === 'Button' ? '2' : '1'}</span></mosaik-menu-item>`).join('')}</mosaik-menu><div class="catalog-note">${c.badge('3 Demo-Komponenten')}<p>Originalquellen und gerenderte Beispiele bleiben unterscheidbar.</p></div></div>
    <div class="product-stack">${card(
      `<div class="section-heading"><div><div class="eyebrow">ORBIT / ${view.component.toUpperCase()}</div><h2>${view.component}</h2></div>${c.badge('Tokengebunden', 'success')}</div><p class="product-copy">${{ Button: 'Eine klare Aktion mit gemeinsamen Zuständen.', Link: 'Ein verständlicher Weg zu weiterführenden Inhalten.', Badge: 'Ein kurzer Hinweis mit semantischer Bedeutung.' }[view.component]}</p><div class="specimen-toolbar"><span>Zustand</span><mosaik-segment size="small">${[
        'Default',
        'Disabled',
      ]
        .filter((state) => view.component !== 'Badge' || state === 'Default')
        .map(
          (state) =>
            `<mosaik-segment-item label="${state}" data-action="component-state:${state}" ${state === view.componentState ? 'is-checked' : ''}></mosaik-segment-item>`,
        )
        .join(
          '',
        )}</mosaik-segment><span>${c.state.context === 'light' ? 'Light' : 'Dark'}</span></div><div class="managed-preview" style="${managedStyle(c)}">${componentPreview(c, selected.name, view.componentState === 'Disabled')}</div><p class="preview-note">Gerendertes Beispiel mit expliziter Tokenbindung. Kein importiertes Komponenten-Bundle.</p>`,
    )}
    ${card(`<div class="section-heading"><h2>Verbundene Tokens</h2>${c.button('Im Workspace öffnen', 'nav:tokens', { icon: 'arrow-right' })}</div>${table(c, ['Eigenschaft', 'Token', 'Aufgelöst'], [['Markenfarbe', `<code>${selected.binding}</code>`, swatch(c, c.color(selected.binding))], ...(view.component === 'Button' ? [['Text auf Aktion', '<code>color.action.foreground</code>', swatch(c, c.color('color.action.foreground'))]] : [])], 'minmax(130px,.8fr) minmax(230px,1.5fr) minmax(130px,1fr)')}`)}
    ${card(`<div class="section-heading"><h2>Verwendung &amp; Richtlinien</h2>${c.button('Dokumentation öffnen', 'nav:documentation', { icon: 'arrow-right' })}</div><p class="product-copy">${view.component === 'Button' ? 'Verwende eine primäre Aktion pro Aufgabe. Halte unterstützende Aktionen neutral und benenne ihren Zweck.' : 'Verwende semantische Tokens und prüfe Inhalt, Zustand und Theme gemeinsam.'}</p>${view.componentNotes.has(view.component) ? message('KI-Hinweis im Entwurf', 'Beschreibe den Zweck der Komponente, bevor du eine zusätzliche Variante einführst.', 'success') : ''}<div class="source-note">${c.icon('code')}<div><span>Dokumentierte Quelle</span><strong>api/components/${view.component.toLowerCase()}/</strong></div>${c.badge('Demo')}</div>`)}</div></div></section>`;
}

function assetArtwork(asset) {
  if (asset.kind === 'font')
    return '<span class="asset-type-art">Aa<span>Inter Variable</span></span>';
  if (asset.kind === 'wordmark')
    return '<span class="asset-word-art">◌ orbit<span>DESIGN SYSTEM</span></span>';
  return `<svg class="asset-orbit-art" viewBox="0 0 180 100" aria-hidden="true"><circle cx="90" cy="50" r="${asset.kind === 'rings' ? 42 : 28}"/><circle cx="90" cy="50" r="${asset.kind === 'rings' ? 29 : 14}"/><circle cx="90" cy="50" r="5"/></svg>`;
}
function assetsPage(c) {
  const selected = assets.find((asset) => asset.id === view.asset);
  return `<section class="product-page">${heading(c, 'Alles, was zur Marke gehört', 'Originaldateien, Schriften und ihre Verwendung bleiben zusammen.', c.button('Importablauf öffnen', 'nav:import', { icon: 'import', outline: true }), 'ASSETS')}
    <div class="product-toolbar"><div>${c.badge('4 Demo-Assets')}${c.badge('SVG + Font')}</div><mosaik-searchbox id="asset-search" value="${c.escape(view.assetQuery)}" aria-label="Assets suchen" placeholder="Assets suchen …"></mosaik-searchbox></div>
    <div class="asset-layout"><div><div class="asset-grid">${assets.map((asset) => card(`<div class="asset-artwork" style="${managedStyle(c)}">${assetArtwork(asset)}</div><div class="section-heading"><h3>${asset.name}</h3>${c.badge(asset.type)}</div><code class="muted">${asset.file}</code><div class="product-card-footer">${c.button('Details', 'asset-select:' + asset.id, { outline: asset.id === view.asset })}<span>${asset.size}</span></div>`, `asset-card ${asset.id === view.asset ? 'asset-selected' : ''}`)).join('')}</div><div id="asset-empty" class="empty-results" hidden>${c.icon('search')}<h3>Keine passenden Assets</h3><p>Versuche einen anderen Namen.</p>${c.button('Assetsuche zurücksetzen', 'asset-clear', { outline: true })}</div></div>
    ${card(`<div class="eyebrow">DATEIDETAILS</div><h2>${selected.name}</h2><div class="asset-detail-art" style="${managedStyle(c)}">${assetArtwork(selected)}</div><dl class="property-list"><div><dt>Datei</dt><dd>${selected.file}</dd></div><div><dt>Typ</dt><dd>${selected.type}</dd></div><div><dt>Verwendung</dt><dd>${selected.use}</dd></div><div><dt>Lizenz / Herkunft</dt><dd>${selected.rights}</dd></div><div><dt>Quelle</dt><dd>Orbit Demo / assets/</dd></div></dl><p class="preview-note">Kuratierte Beispieldaten. Die Ansichten importieren oder laden keine externen Dateien.</p>`)}</div></section>`;
}

function markdown(c, text) {
  const blocks = [];
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) {
      blocks.push(`<p>${paragraph.map(c.escape).join('<br>')}</p>`);
      paragraph = [];
    }
  };
  for (const line of text.split(/\r?\n/)) {
    const title = /^(#{1,2})\s+(.*)$/.exec(line);
    if (title) {
      flush();
      const tag = title[1].length === 1 ? 'h2' : 'h3';
      blocks.push(`<${tag}>${c.escape(title[2])}</${tag}>`);
    } else if (!line.trim()) flush();
    else paragraph.push(line);
  }
  flush();
  return blocks.join('');
}
function documentation(c) {
  const doc = documents.find((item) => item.id === view.document);
  return `<section class="product-page">${heading(c, 'Entscheidungen werden verständlich', 'Richtlinien verbinden das Warum mit dem konkreten Baustein.', view.documentEditing ? `${c.button('Verwerfen', 'doc-discard')}${c.button('Entwurf übernehmen', 'doc-save', { solid: true, variant: 'primary' })}` : c.button('Bearbeiten', 'doc-edit', { solid: true, variant: 'primary' }), 'DOKUMENTATION')}
    <div class="catalog-layout"><div class="catalog-navigation"><mosaik-menu>${documents.map((item) => `<mosaik-menu-item label="${item.title}" icon="code" data-action="doc-select:${item.id}" ${item.id === view.document ? 'is-active' : ''}></mosaik-menu-item>`).join('')}</mosaik-menu><div class="catalog-note">${c.badge('4 Richtlinien')}<p>Ein gemeinsamer Wissensstand für Design und Entwicklung.</p></div></div>
    ${card(`<div class="section-heading"><span>${doc.category} / Orbit</span>${c.badge(view.documentEditing ? 'Entwurf' : 'Aktuelle Fassung', view.documentEditing ? 'warning' : 'neutral')}</div>${view.documentEditing ? `<mosaik-textbox id="document-editor" label="Dokument als Markdown bearbeiten" multiline multiline-rows="16"></mosaik-textbox><p class="preview-note">Änderungen gelten für die aktuelle Demo-Sitzung.</p>` : `<article class="documentation-article">${markdown(c, doc.text)}</article>`}<div class="documentation-links">${c.button('Komponenten ansehen', 'nav:components', { icon: 'choose-columns', outline: true })}${c.button('Mit KI überarbeiten', 'doc-ai', { icon: 'sparkle', outline: true })}</div>`)}</div></section>`;
}

function versions(c) {
  const history = [
    ...(view.published
      ? [['v0.7.0', 'Demo-Release', 'Freigabe und Kommentar zusammengehalten.']]
      : []),
    ['v0.6.0', 'Freigegeben', 'Semantische Farben und Komponentenbindungen.'],
    ['v0.5.0', 'Archiviert', 'Grundlagen und erste Theme-Kontexte.'],
    ['v0.4.0', 'Archiviert', 'Initiales Beispielpaket.'],
  ];
  const snapshots = {
    'v0.4.0': ['#1d4ed8', '#1d4ed8', '8px'],
    'v0.5.0': ['#3b82f6', '#3b82f6', '8px'],
    'v0.6.0': ['#2563eb', '#2563eb', '12px'],
    'v0.7.0': view.publishedSnapshot,
  };
  const before = snapshots[view.version] ?? snapshots['v0.6.0'];
  const changes = ['color.brand.primary', 'color.action.background', 'radius.large'].map(
    (id, index) => [id, before[index], resolve(c.tokens, id, 'light')],
  );
  return `<section class="product-page">${heading(c, 'Veränderung wird nachvollziehbar', 'Vergleiche den Arbeitsstand, prüfe Auswirkungen und gib eine Version bewusst frei.', c.button(view.review ? 'Zur Versionsübersicht' : 'Freigabe prüfen', 'version-review', { solid: true, variant: 'primary' }), 'VERSIONEN & FREIGABEN')}
    <div class="catalog-layout"><div class="catalog-navigation"><mosaik-menu>${history.map(([version, status]) => `<mosaik-menu-item label="${version}" icon="restore" data-action="version-select:${version}" ${view.version === version ? 'is-active' : ''}><span slot="end">${status === 'Archiviert' ? '' : c.icon('checkmark')}</span></mosaik-menu-item>`).join('')}</mosaik-menu><div class="catalog-note"><p>Beispielhistorie des Demo-Projekts. Es wird kein Repository verändert.</p></div></div><div class="product-stack">
    ${card(
      `<div class="section-heading"><div><div class="eyebrow">VERGLEICH / LIGHT</div><h2>${view.version} → Arbeitsstand</h2></div>${c.badge(`${changes.filter((row) => row[1] !== row[2]).length} Änderungen`, changes.some((row) => row[1] !== row[2]) ? 'warning' : 'neutral')}</div>${table(
        c,
        ['Token', 'Vergleichswert', 'Arbeitsstand'],
        changes.map(([name, before, after]) => [
          `<code>${name}</code>`,
          name.startsWith('color') ? swatch(c, before) : `<code>${before}</code>`,
          name.startsWith('color') ? swatch(c, after) : `<code>${after}</code>`,
        ]),
        'minmax(210px,1.4fr) minmax(130px,1fr) minmax(130px,1fr)',
      )}<div class="impact-summary"><div><strong>2</strong><span>abhängige Aliasse</span></div><div><strong>3</strong><span>gebundene Komponenten</span></div><div><strong>2</strong><span>Theme-Kontexte</span></div></div><p class="preview-note">Historische Vergleichswerte sind kuratierte Beispieldaten. Der Arbeitsstand liest die angewendeten Demo-Tokens.</p>`,
      '',
      'version-comparison',
    )}
    ${view.review ? card(`<div class="section-heading"><h2>Freigabe für v0.7.0</h2>${c.badge(view.published ? 'Demo-Release erstellt' : view.approved ? 'Freigegeben' : 'Zur Prüfung', view.approved ? 'success' : 'warning')}</div><div class="review-checks"><p>${c.icon('checkmark')} Token-Beziehungen im Beispiel auflösbar</p><p>${c.icon('checkmark')} Light und Dark bleiben getrennte Kontexte</p><p>${c.icon('info')} Original-Komponenten benötigen eine eigene Laufzeitprüfung</p></div><mosaik-textbox id="review-comment" label="Kommentar zur Freigabe" multiline multiline-rows="3" value="${c.escape(view.reviewComment)}" placeholder="Was wurde geprüft?"></mosaik-textbox><div class="product-card-footer"><span>Freigabe und Veröffentlichung sind getrennte Schritte.</span>${view.approved ? c.button(view.published ? 'Demo-Release erstellt' : 'Demo-Release erstellen', 'version-publish', { solid: true, variant: 'primary', disabled: view.published }) : c.button('Demofreigabe erteilen', 'version-approve', { solid: true, variant: 'primary' })}</div><p class="preview-note">Beide Schritte ändern ausschließlich die Beispielsitzung. Es wird nichts veröffentlicht.</p>`, '', 'version-review-panel') : card(`<h2>Was zu einer Version gehört</h2><p class="product-copy">Definitionen, Kontexte und Quelldateien bilden einen gemeinsamen Stand. Eine Freigabe hält fest, warum eine Änderung übernommen wurde.</p><div class="activity-list">${history.map(([version, status, description]) => `<div>${c.icon('restore')}<p><strong>${version}</strong><span>${description}</span></p>${c.badge(status)}</div>`).join('')}</div>`)}</div></div></section>`;
}

function pluginsPage(c) {
  const items = plugins.filter((plugin) => view.pluginTab === 'discover' || plugin.installed);
  const selected = plugins.find((plugin) => plugin.id === view.plugin);
  return `<section class="product-page">${heading(c, 'Dein Workspace kann mehr', 'Erweiterungen ergänzen das System. Ihre Berechtigungen bleiben sichtbar.', c.button('Demopaket prüfen', 'plugin-package', { icon: 'import', outline: true }), 'PLUGINS')}
    <div class="product-toolbar"><mosaik-segment>${[
      ['installed', 'Installiert'],
      ['discover', 'Entdecken'],
    ]
      .map(
        ([id, label]) =>
          `<mosaik-segment-item label="${label}" data-action="plugin-tab:${id}" ${view.pluginTab === id ? 'is-checked' : ''}></mosaik-segment-item>`,
      )
      .join(
        '',
      )}</mosaik-segment>${c.badge(view.pluginTab === 'discover' ? 'Store-Vorschau' : `${plugins.filter((plugin) => plugin.installed).length} lokale Demo-Plugins`)}</div>
    ${view.pluginTab === 'discover' ? message('Ein Ausblick auf den Plugin-Store', 'Die Einträge zeigen das geplante Entdecken und Prüfen von Erweiterungen. Es werden keine Pakete heruntergeladen.') : ''}
    <div class="plugin-grid">${items.map((plugin) => card(`<div class="plugin-identity"><div class="plugin-icon">${c.icon(plugin.icon)}</div><div><h2>${plugin.name}</h2><span>Beispielpaket · ${plugin.version}</span></div>${c.badge(plugin.installed ? (plugin.enabled ? 'Aktiv' : 'Deaktiviert') : 'Vorschau', plugin.enabled ? 'success' : 'neutral')}</div><p class="product-copy">${plugin.description}</p><div class="plugin-permission-note">${c.icon('info')} ${plugin.permissions.length} Berechtigungen</div><div class="product-card-footer">${c.button(plugin.installed ? 'Details' : 'Paket prüfen', 'plugin-select:' + plugin.id, { outline: true })}${plugin.installed ? c.button(plugin.enabled ? 'Deaktivieren' : 'Aktivieren', 'plugin-toggle:' + plugin.id) : ''}</div>`)).join('')}</div>
    ${selected ? card(`<div class="section-heading"><div><div class="eyebrow">PAKET & BERECHTIGUNGEN</div><h2>${selected.name}</h2></div>${c.button('Schließen', 'plugin-close', { icon: 'clear' })}</div><div class="permission-layout"><div><p class="product-copy">${selected.description}</p><dl class="property-list"><div><dt>Version</dt><dd>${selected.version}</dd></div><div><dt>Herkunft</dt><dd>Lokales Demo-Manifest</dd></div><div><dt>Ausführung</dt><dd>Im Prototyp nicht enthalten</dd></div></dl></div><div><h3>Dieses Plugin möchte</h3><div class="permission-list">${selected.permissions.map((permission) => `<p>${c.icon('link')} ${permission}</p>`).join('')}</div>${message('Bewusst freigeben', 'Prüfe Herkunft und Fähigkeiten, bevor du eine Erweiterung in deinem Workspace aktivierst.', 'warning')}</div></div><div class="product-card-footer"><span>Keine Installation, kein Dateizugriff, keine Plugin-Ausführung.</span>${selected.installed ? c.button('Aus Demo entfernen', 'plugin-remove:' + selected.id, { outline: true }) : c.button('Für Demo aktivieren', 'plugin-install:' + selected.id, { solid: true, variant: 'primary' })}</div>`, '', 'plugin-permissions') : ''}</section>`;
}

function connectionDetails(c, connection) {
  if (connection.id === 'synapse' && c.state.surface === 'web')
    return `${message('Lokale Assistenten brauchen die Desktop-App', 'In der Web-Ansicht stehen die lokalen Synapse-Verbindungen nicht zur Verfügung.')}<div class="product-card-footer">${c.button('Desktop-Ansicht zeigen', 'workspace-surface:desktop', { outline: true })}</div>`;
  if (view.conflict && connection.id === 'figma')
    return `<div class="section-heading"><h3>Ein Wert, zwei Änderungen</h3>${c.badge('Konflikt · Demo', 'warning')}</div><p class="product-copy"><code>color.brand.primary</code> im Light-Kontext. Entscheide vor der Übernahme, welcher Stand gelten soll.</p><div class="conflict-options"><mosaik-button appearance="plain" variant="neutral" class="surface-button conflict-choice ${view.conflictChoice === 'local' ? 'selected' : ''}" data-action="connection-choice:local" aria-pressed="${view.conflictChoice === 'local'}"><div slot="label" class="surface-content"><strong>Lokalen Stand behalten</strong>${swatch(c, resolve(c.tokens, 'color.brand.primary', 'light'))}</div></mosaik-button><mosaik-button appearance="plain" variant="neutral" class="surface-button conflict-choice ${view.conflictChoice === 'source' ? 'selected' : ''}" data-action="connection-choice:source" aria-pressed="${view.conflictChoice === 'source'}"><div slot="label" class="surface-content"><strong>Figma-Beispiel übernehmen</strong>${swatch(c, '#3b82f6')}</div></mosaik-button></div><div class="product-card-footer">${c.button('Abbrechen', 'connection-cancel')}${c.button('Entscheidung in Demo übernehmen', 'connection-resolve', { solid: true, variant: 'primary', disabled: !view.conflictChoice })}</div>`;
  if (view.connectionReview)
    return `<div class="connection-review"><h3>Verbindung bewusst vorbereiten</h3><p class="product-copy">${connection.id === 'figma' ? 'Variablen und Bibliotheksmetadaten lesen. Schreibende Änderungen werden vor der Übernahme geprüft.' : connection.id === 'synapse' ? 'Einen installierten Assistenten über Synapse auswählen. Native Anmeldung und Ausführung bleiben außerhalb dieses Entwurfs.' : connection.id === 'git' ? 'Token- und Quelldateien einem Branch zuordnen. Änderungen vor einer späteren Synchronisation vergleichen.' : 'Projektstände und freigegebene Versionen für einen gemeinsamen Workspace abgleichen.'}</p><div class="permission-list"><p>${c.icon('folder-open')} Zielprojekt: Orbit Demo</p><p>${c.icon('contrast')} Kontexte: Light und Dark</p><p>${c.icon('checkmark')} Änderungen vor dem Übernehmen prüfen</p></div>${message('Verbindungsbeispiel', 'Dieser Schritt verwendet keine Anmeldung, Zugangsdaten oder externe API.')}<div class="product-card-footer">${c.button('Abbrechen', 'connection-cancel')}${c.button('Demoverbindung herstellen', 'connection-confirm', { solid: true, variant: 'primary' })}</div></div>`;
  return `<dl class="property-list"><div><dt>Status</dt><dd>${connection.connected ? 'Verbunden · Demo' : 'Nicht verbunden'}</dd></div><div><dt>Zielprojekt</dt><dd>Orbit Demo</dd></div><div><dt>Quelle</dt><dd>${{ figma: 'Orbit / Product UI.fig', cloud: c.escape(c.state.workspaceName), git: 'Beispielrepository / design-system', synapse: 'Installierter Codex- oder Claude-Assistent' }[connection.id]}</dd></div><div><dt>Umfang</dt><dd>${connection.id === 'synapse' ? 'Ausgewählter Projektkontext' : 'Tokens, Kontexte und dokumentierte Quellen'}</dd></div></dl>${connection.id === 'synapse' ? message('Desktop und Synapse', 'Die Desktop-Ansicht bündelt die Auswahl und Anmeldung installierter Assistenten. Die Vorschau startet keinen Prozess.') : ''}<div class="product-card-footer">${connection.connected ? `${c.button('Demoverbindung trennen', 'connection-disconnect', { outline: true })}${connection.id === 'figma' ? c.button('Konfliktbeispiel prüfen', 'connection-conflict', { solid: true, variant: 'primary' }) : c.button('Verbundenen Bereich öffnen', connection.id === 'synapse' ? 'nav:assistant' : 'nav:versions', { outline: true })}` : c.button(connection.id === 'cloud' && !view.signedIn ? 'Demokonto auswählen' : 'Verbindung vorbereiten', 'connection-prepare', { solid: true, variant: 'primary' })}</div>`;
}
function connectionsPage(c) {
  const connection = connections.find((item) => item.id === view.connection);
  return `<section class="product-page">${heading(c, 'Quellen werden Teil des Systems', 'Verbinde deinen Arbeitsbereich und prüfe, was zwischen den Quellen übertragen wird.', c.badge(`${c.state.surface === 'desktop' ? 'Desktop' : 'Web'}-Ansicht`), 'VERBINDUNGEN')}
    <div class="connection-layout"><div class="connection-list">${connections.map((item) => `<mosaik-button appearance="plain" variant="neutral" class="surface-button connection-item ${item.id === view.connection ? 'selected' : ''}" data-action="connection-select:${item.id}" aria-pressed="${item.id === view.connection}"><div slot="label" class="surface-content"><div class="plugin-icon">${c.icon(item.icon)}</div><div><strong>${item.name}</strong><span>${item.description}</span></div>${c.badge(item.connected ? 'Demo verbunden' : 'Einrichten', item.connected ? 'success' : 'neutral')}</div></mosaik-button>`).join('')}</div>
    ${card(`<div class="section-heading"><div><div class="eyebrow">${connection.id === 'synapse' ? 'LOKALE ASSISTENTEN' : 'QUELLVERBINDUNG'}</div><h2>${connection.name}</h2></div>${c.badge('Design-Demo')}</div>${connectionDetails(c, connection)}`, '', 'connection-detail')}</div>
    ${message('Herkunft bleibt nachvollziehbar', 'Ein Import legt eine Quelle an. Ein späterer Abgleich braucht eine Zuordnung und eine überprüfbare Entscheidung bei Konflikten.')}</section>`;
}

function assistant(c) {
  const kinds = [
    ['tokens', 'Tokens'],
    ['components', 'Komponenten'],
    ['docs', 'Dokumentation'],
  ];
  const kind = view.assistantKind;
  const target = view.assistantProposal
    ? view.assistantTarget
    : { component: view.component, document: view.document };
  const title = {
    tokens: 'Eine ruhigere Markenfarbe',
    components: 'Eine klare Komponentenrichtlinie',
    docs: 'Eine ergänzende Richtlinie',
  }[kind];
  const affectedAliases = c.tokens.filter(
    (token) =>
      token.id !== 'color.blue.600' &&
      referenceChain(c.tokens, token.id, 'light').includes('color.blue.600'),
  ).length;
  const affectedComponents = demoComponents.filter((component) =>
    referenceChain(c.tokens, component.binding, 'light').includes('color.blue.600'),
  ).length;
  return `<section class="product-page">${heading(c, 'Mit Kontext wird ein Vorschlag besser', 'Besprechen, Auswirkungen prüfen und Änderungen bewusst übernehmen.', c.button('Assistenten verbinden', 'assistant-connect', { icon: 'link', outline: true }), 'KI-ARBEITSBEREICH')}
    <div class="assistant-layout"><div class="product-stack">${card(`<div class="assistant-intro">${c.icon('sparkle')}<div><h2>Was möchtest du weiterdenken?</h2><p>Orbit Demo ist der gemeinsame Kontext.</p></div>${c.badge('Simulierte Ausgabe')}</div><div class="assistant-tasks">${kinds.map(([id, label]) => c.button(label, 'assistant-kind:' + id, { outline: kind === id })).join('')}</div><mosaik-textbox id="assistant-prompt" label="Deine Aufgabe" multiline multiline-rows="4" value="${c.escape(view.assistantPrompt)}"></mosaik-textbox><div class="product-card-footer"><span>Keine Modellanfrage in diesem Designprototyp.</span>${c.button('Demovorschlag ansehen', 'assistant-propose', { icon: 'sparkle', solid: true, variant: 'primary' })}</div>`, '', 'assistant-compose')}
    ${view.assistantProposal ? card(`<div class="section-heading"><h2>${title}</h2>${c.badge(view.assistantApplied ? 'Übernommen · Demo' : 'Zur Prüfung', view.assistantApplied ? 'success' : 'warning')}</div><p class="product-copy">${{ tokens: 'Ein gezielter Wertwechsel lässt die semantischen Verbindungen erhalten. Prüfe die abhängigen Komponenten vor der Übernahme.', components: 'Bevor eine neue Variante entsteht, beschreibe Aufgabe und Verwendung der bestehenden Komponente.', docs: 'Halte die Bedeutung eines Tokens gemeinsam mit seiner Verwendung fest.' }[kind]}</p>${kind === 'tokens' ? `<div class="proposal-diff"><code>color.blue.600</code>${swatch(c, view.assistantTarget?.before ?? resolve(c.tokens, 'color.blue.600', 'light'))}${c.icon('arrow-right')}${swatch(c, '#4f46e5')}${c.badge('Light-Kontext')}</div><div class="impact-summary"><div><strong>${affectedAliases}</strong><span>abhängige Aliasse</span></div><div><strong>${affectedComponents}</strong><span>Komponentenbindungen</span></div></div>` : `<blockquote class="proposal-text">${kind === 'components' ? 'Beschreibe den Zweck der Komponente, bevor du eine zusätzliche Variante einführst.' : 'Nutze semantische Tokens, um dieselbe Bedeutung in unterschiedlichen Themes konsistent anzuwenden.'}</blockquote>`}${view.assistantError ? message('Offener Entwurf', view.assistantError, 'warning') : ''}<div class="product-card-footer">${c.button('Vorschlag verwerfen', 'assistant-discard')}${c.button('Vorschlag in Demo übernehmen', 'assistant-apply', { solid: true, variant: 'primary', disabled: view.assistantApplied })}</div>`, '', 'assistant-proposal') : card(`<h2>Ein prüfbarer nächster Schritt</h2><div class="assistant-process"><div><strong>01</strong><span>Projektkontext wählen</span></div><div><strong>02</strong><span>Vorschlag und Folgen ansehen</span></div><div><strong>03</strong><span>Änderung bestätigen</span></div></div><p class="product-copy">Ein Vorschlag verändert dein System erst, wenn du ihn übernimmst.</p>`)}</div>
    ${card(`<div class="eyebrow">AKTIVER KONTEXT</div><h2>Orbit Demo</h2><div class="context-chip-list">${c.badge('24 Tokens')}${c.badge('3 Komponenten')}${c.badge('4 Richtlinien')}${c.badge(c.state.context === 'light' ? 'Light' : 'Dark')}</div><div class="source-note">${c.icon('link')}<div><span>Auswahl</span><strong>${{ tokens: 'color.brand.primary', components: target.component, docs: documents.find((doc) => doc.id === target.document).title }[kind]}</strong></div></div><h3>Ausführung</h3><p class="product-copy">${c.state.surface === 'desktop' ? 'Desktop · installierte Assistenten über Synapse' : 'Web · angebundene Workspace-Assistenten'}</p>${c.badge(connections.find((item) => item.id === 'synapse').connected ? 'Demoverbindung bereit' : 'Design-Demo')}<p class="preview-note">Die drei Vorschläge sind fest hinterlegte Beispiele. Dein Text löst keine Inferenz aus.</p>`)}</div></section>`;
}

function settings(c) {
  return `<section class="product-page">${heading(c, 'Ein Workspace mit klaren Regeln', 'Name, Oberfläche und Zusammenarbeit bewusst festlegen.', c.button('Demo-Einstellungen übernehmen', 'settings-save', { solid: true, variant: 'primary' }), 'EINSTELLUNGEN')}
    ${view.settingsFeedback ? message('Für diese Sitzung übernommen', view.settingsFeedback, 'success') : ''}<div class="product-columns"><div class="product-stack">${card(`<h2>Arbeitsbereich</h2><div class="settings-fields"><mosaik-textbox id="workspace-name" label="Name des Arbeitsbereichs" value="${c.escape(view.workspaceNameDraft ?? c.state.workspaceName)}"></mosaik-textbox><mosaik-textbox label="Aktives Demo-Projekt" value="Orbit Demo" disabled></mosaik-textbox></div><p class="preview-note">Der Name erscheint in der Navigation. Die Änderung bleibt im Prototyp.</p>`)}
    ${card(
      `<div class="section-heading"><h2>App-Oberfläche</h2>${c.badge('Ansicht vergleichen')}</div><mosaik-segment>${[
        ['desktop', 'Desktop-App'],
        ['web', 'Web-App'],
      ]
        .map(
          ([id, label]) =>
            `<mosaik-segment-item label="${label}" data-action="workspace-surface:${id}" ${c.state.surface === id ? 'is-checked' : ''}></mosaik-segment-item>`,
        )
        .join(
          '',
        )}</mosaik-segment><p class="product-copy">${c.state.surface === 'desktop' ? 'Desktop: lokaler Workspace und installierte Assistenten über Synapse.' : 'Web: Workspace und angebundene Cloud-Funktionen. Lokale Assistenten benötigen die Desktop-App.'}</p><div class="product-card-footer"><span>Hell / Dunkel ist unabhängig davon.</span>${c.button('Darstellung wechseln', 'toggle-mode', { icon: c.state.mode === 'light' ? 'moon' : 'sun', outline: true })}</div>`,
    )}
    ${card(`<h2>Verhalten bei Änderungen</h2><dl class="property-list"><div><dt>Import und Abgleich</dt><dd>Vorschau vor der Übernahme</dd></div><div><dt>KI-Vorschläge</dt><dd>Explizit bestätigen</dd></div><div><dt>Plugins</dt><dd>Berechtigungen vor Aktivierung prüfen</dd></div><div><dt>Quellen</dt><dd>Original und Herkunft erhalten</dd></div></dl>`)}</div>
    <div class="product-stack">${card(`<div class="section-heading"><h2>Konto &amp; Zusammenarbeit</h2>${c.badge(view.signedIn ? 'Demokonto' : 'Lokal')}</div><p class="product-copy">${view.signedIn ? `Aktiver Demo-Arbeitsbereich: ${c.escape(view.accountWorkspace)}.` : 'Der lokale Entwurf benötigt kein Konto. Die Cloud-Ansicht zeigt die geplante Anmeldung und Workspace-Auswahl.'}</p>${c.button(view.signedIn ? 'Demokonto ansehen' : 'Anmeldeansicht öffnen', 'nav:account', { icon: 'arrow-right', outline: true })}`)}
    ${card(
      `<h2>Rollen im Team</h2><p class="product-copy">Berechtigungsmodell als Designvorschau.</p>${table(
        c,
        ['Rolle', 'Aufgabe'],
        [
          ['Owner', 'Workspace, Mitglieder und Freigaben'],
          ['Designer', 'Systeme, Tokens und Richtlinien bearbeiten'],
          ['Viewer', 'Systeme und freigegebene Versionen ansehen'],
        ],
        '110px minmax(160px,1fr)',
      )}`,
    )}</div></div></section>`;
}

function account(c) {
  let content;
  if (view.accountStep === 'email')
    content = `<h2>Dein Workspace begleitet dich.</h2><p class="product-copy">Starte lokal oder sieh dir die Anmeldung für einen Cloud-Arbeitsbereich an.</p><mosaik-textbox id="account-email" label="E-Mail" value="${c.escape(view.accountEmail)}" placeholder="name@example.com"></mosaik-textbox>${view.accountError ? message('E-Mail prüfen', view.accountError, 'warning') : ''}<div class="account-actions">${c.button('Demo-Anmeldelink anfordern', 'account-email', { solid: true, variant: 'primary' })}${c.button('Lokal weiterarbeiten', 'nav:overview', { outline: true })}</div><p class="preview-note">Die Adresse wird nicht versendet oder gespeichert. Dieser Ablauf simuliert die Anmeldung.</p>`;
  else if (view.accountStep === 'sent')
    content = `<div class="account-symbol">${c.icon('checkmark')}</div><h2>Der nächste Schritt ist vorbereitet.</h2><p class="product-copy">Ein echtes Produkt würde einen Anmeldelink an <strong>${c.escape(view.accountEmail)}</strong> senden. In dieser Vorschau geht es direkt weiter.</p>${c.badge('Kein E-Mail-Versand')}<div class="account-actions">${c.button('Demo-Anmeldung fortsetzen', 'account-continue', { solid: true, variant: 'primary' })}${c.button('Andere Adresse', 'account-back')}</div>`;
  else if (view.accountStep === 'workspaces')
    content = `<h2>Wo möchtest du gestalten?</h2><p class="product-copy">Wähle einen Beispiel-Arbeitsbereich für die Cloud-Ansicht.</p><div class="workspace-choices">${[
      ['Orbit Workspace', 'Persönlicher Demo-Bereich'],
      ['Design Team', 'Gemeinsamer Demo-Bereich · 3 Mitglieder'],
    ]
      .map(
        ([name, note]) =>
          `<mosaik-button appearance="plain" variant="neutral" class="surface-button workspace-choice ${view.accountWorkspace === name ? 'selected' : ''}" data-action="account-workspace:${name}" aria-pressed="${view.accountWorkspace === name}"><div slot="label" class="surface-content">${c.icon('folder')}<div><strong>${name}</strong><span>${note}</span></div>${view.accountWorkspace === name ? c.icon('checkmark') : ''}</div></mosaik-button>`,
      )
      .join(
        '',
      )}</div><div class="account-actions">${c.button('Demo-Arbeitsbereich öffnen', 'account-open', { solid: true, variant: 'primary' })}</div>`;
  else
    content = `<div class="section-heading"><h2>Demokonto</h2>${c.badge('Nur Designvorschau')}</div><dl class="property-list"><div><dt>Adresse</dt><dd>${c.escape(view.accountEmail)}</dd></div><div><dt>Arbeitsbereich</dt><dd>${c.escape(view.accountWorkspace)}</dd></div><div><dt>Status</dt><dd>Simulierte Sitzung</dd></div></dl><div class="account-actions">${c.button('Arbeitsbereich wechseln', 'account-continue', { outline: true })}${c.button('Demo abmelden', 'account-signout')}</div>`;
  return `<section class="product-page account-page">${heading(c, 'Deine Systeme. Überall im Kontext', 'Eine Anmeldung für die gemeinsame Arbeit; ein direkter Einstieg für lokale Projekte.', '', 'KONTO & WORKSPACE')}
    <div class="account-layout"><div class="account-editorial"><span class="account-brand">varynth<span>.</span></span><h2>Eine Sprache.<br>Ein gemeinsamer Ort.</h2><p>Dein Design-System bleibt als zusammenhängendes Ganzes verständlich.</p><div class="account-benefits"><p>${c.icon('link')} Quellen und Beziehungen behalten</p><p>${c.icon('restore')} Änderungen gemeinsam prüfen</p><p>${c.icon('sparkle')} Vorschläge mit Projektkontext</p></div></div>${card(content)}</div></section>`;
}

function newProject(c) {
  const project = view.newProject;
  if (project.created)
    return `<section class="product-page">${heading(c, c.escape(project.name), 'Dein neuer Projektentwurf ist angelegt. Noch sind keine Design-Inhalte vorhanden.', c.button('Zu allen Projekten', 'nav:projects', { outline: true }), 'LEERES PROJEKT · DEMO')}<div class="empty-project">${c.icon('folder-open')}<h2>Hier beginnt dein System.</h2><p>Importiere ein Beispielpaket oder erkunde zuerst den vorhandenen Orbit-Workspace.</p><div class="context-chip-list">${c.badge('0 Tokens')}${c.badge('0 Komponenten')}${c.badge(project.contexts === 'light' ? 'Light' : 'Light + Dark')}</div><div class="account-actions">${c.button('Demo-Import erkunden', 'nav:import', { solid: true, variant: 'primary', icon: 'import' })}${c.button('Orbit Demo ansehen', 'nav:overview', { outline: true })}</div><p class="preview-note">Dieser leere Projektentwurf zeigt den Startzustand. Der Importablauf verwendet weiterhin das feste Orbit-Beispielpaket.</p></div></section>`;
  return `<section class="product-page">${heading(c, 'Ein guter Anfang braucht einen Rahmen', 'Lege Identität und Kontexte fest, bevor die ersten Inhalte hinzukommen.', c.button('Zurück zu Projekten', 'nav:projects', { icon: 'arrow-left' }), 'NEUES DESIGN-SYSTEM')}
    <div class="product-columns"><div class="product-stack">${card(`<h2>Projektidentität</h2><div class="settings-fields"><mosaik-textbox id="new-project-name" label="Projektname" value="${c.escape(project.name)}" placeholder="z. B. Nova Design System"></mosaik-textbox><mosaik-textbox id="new-project-namespace" label="Namespace" value="${c.escape(project.namespace)}" placeholder="nova"></mosaik-textbox><mosaik-textbox id="new-project-description" label="Beschreibung" value="${c.escape(project.description)}" multiline multiline-rows="3" placeholder="Wofür steht dieses System?"></mosaik-textbox></div>${project.error ? message('Angaben prüfen', project.error, 'warning') : ''}`)}
    ${card(`<h2>Mit welchen Kontexten startest du?</h2><p class="product-copy">Semantische Namen bleiben gemeinsam. Die Werte können pro Kontext abweichen.</p><mosaik-segment><mosaik-segment-item label="Light + Dark" data-action="new-project-contexts:both" ${project.contexts !== 'light' ? 'is-checked' : ''}></mosaik-segment-item><mosaik-segment-item label="Nur Light" data-action="new-project-contexts:light" ${project.contexts === 'light' ? 'is-checked' : ''}></mosaik-segment-item></mosaik-segment><div class="product-card-footer"><span>Lokaler Entwurf · keine Cloud-Anmeldung nötig</span>${c.button('Projektentwurf anlegen', 'new-project-create', { solid: true, variant: 'primary' })}</div>`)}</div>
    ${card(`<div class="eyebrow">DEIN AUSGANGSPUNKT</div><h2>Ein System wächst zusammen.</h2><div class="next-step-list"><p>${c.icon('stop')} Tokens und semantische Beziehungen</p><p>${c.icon('choose-columns')} Komponenten und Zustände</p><p>${c.icon('code')} Richtlinien und Quelldateien</p></div><p class="product-copy">Dieser Einstieg legt den Rahmen an. Der neue Projektentwurf startet bewusst leer.</p>`)}</div></section>`;
}

export function projectDraftCount() {
  return projectDrafts.length;
}
export function renderProjectDraft(c) {
  return projectDrafts
    .map(
      (project) =>
        `<mosaik-card class="project-card"><div slot="content" class="project-card-inner"><div class="project-preview draft-project-preview">${c.icon('folder-open')}<strong>${c.escape(project.name)}</strong>${c.badge('Leeres Projekt')}</div><div class="project-card-content"><div class="label-row"><h2>${c.escape(project.name)}</h2>${c.badge('Entwurf')}</div><p>${c.escape(project.description || 'Ein neuer Ausgangspunkt.')}</p><div class="project-meta">0 Tokens · 0 Komponenten</div></div></div><div slot="actions" class="project-card-actions"><span>Nur für diese Sitzung</span>${c.button('Öffnen', 'project-open:' + project.id, { outline: true, icon: 'arrow-right' })}</div></mosaik-card>`,
    )
    .join('');
}

export function renderAdditionalScreen(name, c) {
  return (
    {
      overview,
      themes,
      components: componentsPage,
      assets: assetsPage,
      documentation,
      versions,
      plugins: pluginsPage,
      connections: connectionsPage,
      assistant,
      settings,
      account,
      'new-project': newProject,
    }[name]?.(c) ?? ''
  );
}

export function handleScreenAction(command, value, c) {
  let revealTarget = '';
  if (command === 'system-check') view.checked = true;
  else if (command === 'component-select') {
    view.component = value;
    view.componentState = 'Default';
  } else if (command === 'component-state') view.componentState = value;
  else if (command === 'component-example') {
    c.notify('Gerendertes Komponentenbeispiel.');
    return true;
  } else if (command === 'asset-select') view.asset = value;
  else if (command === 'asset-clear') view.assetQuery = '';
  else if (command === 'doc-select') {
    if (view.documentEditing) {
      c.notify('Bitte den offenen Dokumententwurf übernehmen oder verwerfen.');
      return true;
    }
    view.document = value;
  } else if (command === 'doc-edit') {
    view.documentEditing = true;
    view.documentDraft = documents.find((doc) => doc.id === view.document).text;
  } else if (command === 'doc-discard') {
    view.documentEditing = false;
    view.documentDraft = '';
  } else if (command === 'doc-save') {
    if (!view.documentDraft.trim()) {
      c.notify('Das Dokument darf nicht leer sein.');
      return true;
    }
    documents.find((doc) => doc.id === view.document).text = view.documentDraft;
    view.documentEditing = false;
    c.notify('Dokument für diese Demo-Sitzung übernommen.');
  } else if (command === 'doc-ai') {
    view.assistantKind = 'docs';
    view.assistantProposal = false;
    view.assistantApplied = false;
    view.assistantPrompt = 'Formuliere eine kurze ergänzende Richtlinie zu semantischen Tokens.';
    c.navigate('assistant');
    return true;
  } else if (command === 'version-select') {
    view.version = value;
    view.review = false;
  } else if (command === 'version-review') {
    view.review = !view.review;
    revealTarget = view.review ? 'version-review-panel' : 'version-comparison';
  } else if (command === 'version-approve') {
    view.approved = true;
    c.notify('Demofreigabe erteilt. Es wurde nichts veröffentlicht.');
  } else if (command === 'version-publish') {
    if (!view.approved) return true;
    view.publishedSnapshot = ['color.brand.primary', 'color.action.background', 'radius.large'].map(
      (id) => resolve(c.tokens, id, 'light'),
    );
    view.published = true;
    view.version = 'v0.7.0';
    c.notify('Demo-Release erstellt. Keine externe Veröffentlichung.');
  } else if (command === 'plugin-tab') {
    view.pluginTab = value;
    view.plugin = '';
  } else if (command === 'plugin-select') {
    view.plugin = value;
    revealTarget = 'plugin-permissions';
  } else if (command === 'plugin-package') {
    view.plugin = 'docs-helper';
    revealTarget = 'plugin-permissions';
    c.notify('Beispielmanifest geöffnet. Keine Datei gelesen.');
  } else if (command === 'plugin-close') view.plugin = '';
  else if (command === 'plugin-toggle') {
    const plugin = plugins.find((item) => item.id === value);
    plugin.enabled = !plugin.enabled;
  } else if (command === 'plugin-install') {
    const plugin = plugins.find((item) => item.id === value);
    plugin.installed = true;
    plugin.enabled = true;
    c.notify('In der Demo aktiviert. Es wird kein Plugin ausgeführt.');
  } else if (command === 'plugin-remove') {
    const plugin = plugins.find((item) => item.id === value);
    plugin.installed = false;
    plugin.enabled = false;
    view.plugin = '';
    c.notify('Aus der Beispielsitzung entfernt.');
  } else if (command === 'connection-select') {
    view.connection = value;
    view.connectionReview = false;
    view.conflict = false;
    view.conflictChoice = '';
    revealTarget = 'connection-detail';
  } else if (command === 'connection-prepare') {
    if (view.connection === 'cloud' && !view.signedIn) {
      view.accountReturn = 'connections';
      view.accountStep = 'email';
      c.navigate('account');
      return true;
    }
    view.connectionReview = true;
    revealTarget = 'connection-detail';
  } else if (command === 'connection-confirm') {
    connections.find((item) => item.id === view.connection).connected = true;
    view.connectionReview = false;
    c.notify('Demoverbindung hergestellt. Kein externer Zugriff.');
  } else if (command === 'connection-disconnect') {
    connections.find((item) => item.id === view.connection).connected = false;
    view.conflict = false;
  } else if (command === 'connection-conflict') {
    view.conflict = true;
    view.conflictChoice = '';
  } else if (command === 'connection-choice') view.conflictChoice = value;
  else if (command === 'connection-cancel') {
    view.connectionReview = false;
    view.conflict = false;
  } else if (command === 'connection-resolve') {
    if (!view.conflictChoice) return true;
    if (
      view.conflictChoice === 'source' &&
      !c.commitToken('color.brand.primary', '{color.blue.500}')
    ) {
      c.notify('Bitte zuerst den offenen Light-Entwurf dieses Tokens übernehmen oder verwerfen.');
      return true;
    }
    view.conflict = false;
    c.notify(
      view.conflictChoice === 'source'
        ? 'Figma-Beispielwert in der Demo übernommen.'
        : 'Lokalen Demo-Stand beibehalten.',
    );
  } else if (command === 'assistant-connect') {
    view.connection = 'synapse';
    c.navigate('connections');
    return true;
  } else if (command === 'assistant-kind') {
    view.assistantKind = value;
    view.assistantProposal = false;
    view.assistantApplied = false;
    view.assistantError = '';
    view.assistantPrompt = {
      tokens:
        'Die Markenfarbe soll ruhiger wirken. Zeige die Auswirkungen auf die verbundenen Komponenten.',
      components: 'Erkläre, wann eine zusätzliche Komponentenvariante sinnvoll ist.',
      docs: 'Ergänze eine kurze Richtlinie zur Verwendung semantischer Tokens.',
    }[value];
  } else if (command === 'assistant-propose') {
    view.assistantTarget = {
      component: view.component,
      document: view.document,
      before: resolve(c.tokens, 'color.blue.600', 'light'),
    };
    view.assistantProposal = true;
    view.assistantApplied = false;
    view.assistantError = '';
    revealTarget = 'assistant-proposal';
  } else if (command === 'assistant-discard') {
    view.assistantProposal = false;
    view.assistantApplied = false;
    view.assistantError = '';
    revealTarget = 'assistant-compose';
  } else if (command === 'assistant-apply') {
    if (!view.assistantProposal || view.assistantApplied) return true;
    if (
      view.assistantKind === 'tokens' &&
      resolve(c.tokens, 'color.blue.600', 'light') !== view.assistantTarget.before
    ) {
      view.assistantError =
        'Der Ausgangswert wurde inzwischen geändert. Bitte den Demovorschlag erneut ansehen.';
      c.render();
      return true;
    }
    if (view.assistantKind === 'tokens' && !c.commitToken('color.blue.600', '#4f46e5')) {
      view.assistantError =
        'Für color.blue.600 ist ein manueller Light-Entwurf offen. Bitte zuerst im Token-Workspace entscheiden.';
      c.render();
      return true;
    }
    if (view.assistantKind === 'components')
      view.componentNotes.add(view.assistantTarget.component);
    if (view.assistantKind === 'docs') {
      if (view.documentEditing && view.document !== view.assistantTarget.document) {
        view.assistantError =
          'Für eine andere Richtlinie ist ein Dokumententwurf offen. Bitte zuerst entscheiden.';
        c.render();
        return true;
      }
      view.document = view.assistantTarget.document;
      const doc = documents.find((item) => item.id === view.document);
      view.documentDraft =
        (view.documentEditing ? view.documentDraft : doc.text) +
        '\n\n## Semantische Anwendung\nNutze semantische Tokens, um dieselbe Bedeutung in unterschiedlichen Themes konsistent anzuwenden.';
      view.documentEditing = true;
    }
    view.assistantError = '';
    view.assistantApplied = true;
    c.notify(
      view.assistantKind === 'docs'
        ? 'Vorschlag zum Dokumententwurf hinzugefügt.'
        : 'Vorschlag für diese Demo-Sitzung übernommen.',
    );
  } else if (command === 'workspace-surface') {
    c.state.surface = value;
    view.settingsFeedback = '';
  } else if (command === 'settings-save') {
    const name = (view.workspaceNameDraft ?? c.state.workspaceName).trim();
    if (!name) {
      c.notify('Bitte einen Namen für den Arbeitsbereich eingeben.');
      return true;
    }
    c.state.workspaceName = name;
    view.settingsFeedback =
      'Der Workspace-Name und die gewählte Ansicht gelten für diese Demo-Sitzung.';
  } else if (command === 'account-email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(view.accountEmail)) {
      view.accountError = 'Bitte eine E-Mail im Format name@example.com eingeben.';
    } else {
      view.accountError = '';
      view.accountStep = 'sent';
    }
  } else if (command === 'account-continue') view.accountStep = 'workspaces';
  else if (command === 'account-back') view.accountStep = 'email';
  else if (command === 'account-workspace') view.accountWorkspace = value;
  else if (command === 'account-open') {
    view.signedIn = true;
    view.accountStep = 'ready';
    c.state.workspaceName = view.accountWorkspace;
    if (view.accountReturn === 'connections') view.connectionReview = true;
    c.navigate(view.accountReturn);
    return true;
  } else if (command === 'account-signout') {
    view.signedIn = false;
    view.accountStep = 'email';
    connections.find((item) => item.id === 'cloud').connected = false;
    c.notify('Demo-Sitzung abgemeldet.');
  } else if (command === 'new-project-contexts') view.newProject.contexts = value;
  else if (command === 'new-project-start') {
    if (view.newProject.created)
      view.newProject = { name: '', namespace: '', description: '', created: false, error: '' };
    c.navigate('new-project');
    return true;
  } else if (command === 'project-open') {
    const project = projectDrafts.find((item) => item.id === value);
    if (project) {
      view.newProject = project;
      c.navigate('new-project');
    }
    return true;
  } else if (command === 'new-project-create') {
    const project = view.newProject;
    if (project.name.trim().length < 2) {
      project.error = 'Bitte einen Projektnamen mit mindestens zwei Zeichen eingeben.';
    } else if (!/^[a-z][a-z0-9-]*$/.test(project.namespace)) {
      project.error =
        'Der Namespace beginnt mit einem Kleinbuchstaben und enthält nur Kleinbuchstaben, Zahlen oder Bindestriche.';
    } else {
      project.name = project.name.trim();
      project.created = true;
      project.error = '';
      project.id = `draft-${projectDrafts.length + 1}`;
      projectDrafts.push(project);
      c.notify('Leerer Projektentwurf für diese Sitzung angelegt.');
    }
  } else return false;
  c.render();
  if (revealTarget) reveal(revealTarget);
  return true;
}

function reveal(id) {
  requestAnimationFrame(() => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
    const title = target.querySelector('h2');
    if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  });
}

export function bindScreenInputs() {
  const bind = (id, handler) =>
    document
      .getElementById(id)
      ?.addEventListener('input', (event) => handler(String(event.currentTarget.value ?? '')));
  bind('asset-search', (value) => {
    view.assetQuery = value;
    filterAssets();
  });
  const editor = document.getElementById('document-editor');
  if (editor) editor.value = view.documentDraft;
  bind('document-editor', (value) => (view.documentDraft = value));
  bind('review-comment', (value) => (view.reviewComment = value));
  bind('assistant-prompt', (value) => (view.assistantPrompt = value));
  bind('workspace-name', (value) => (view.workspaceNameDraft = value));
  bind('account-email', (value) => (view.accountEmail = value));
  bind('new-project-name', (value) => (view.newProject.name = value));
  bind('new-project-namespace', (value) => (view.newProject.namespace = value));
  bind('new-project-description', (value) => (view.newProject.description = value));
  const link = document.getElementById('component-example-link');
  if (link && view.componentState !== 'Disabled') link.href = '#documentation';
  filterAssets();
}
function filterAssets() {
  let matches = 0;
  for (const item of document.querySelectorAll('.asset-card')) {
    item.hidden = !item.textContent.toLowerCase().includes(view.assetQuery.toLowerCase());
    if (!item.hidden) matches++;
  }
  const empty = document.getElementById('asset-empty');
  if (empty) empty.hidden = matches > 0;
}
