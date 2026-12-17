import { makeTokens, demoComponents, definition, resolve, referenceChain } from './fixture.js';
import { createComponentPromotion } from './promotion.js';
import {
  renderAdditionalScreen,
  handleScreenAction,
  bindScreenInputs,
  projectDraftCount,
  renderProjectDraft,
} from './screens.js';

const state = {
  view: 'overview',
  mode: 'light',
  context: 'light',
  group: 'Farben',
  query: '',
  selected: 'color.brand.primary',
  draft: null,
  inspector: 'details',
  ai: false,
  importStep: 1,
  source: 'Claude Design',
  packageSelected: false,
  toast: '',
  projectQuery: '',
  edits: 0,
};
state.surface = 'desktop';
state.workspaceName = 'Workspace';
state.aiPrompt = 'Die Markenfarbe soll etwas ruhiger wirken.';
const screenTitles = {
  projects: 'Projekte',
  'new-project': 'Neues Projekt',
  overview: 'Übersicht',
  tokens: 'Tokens',
  themes: 'Themes',
  components: 'Komponenten',
  assets: 'Assets',
  documentation: 'Dokumentation',
  versions: 'Versionen',
  import: 'Importieren',
  plugins: 'Plugins',
  connections: 'Verbindungen',
  assistant: 'KI-Assistent',
  settings: 'Einstellungen',
  account: 'Konto',
  foundations: 'Design-System',
};
const projectViews = new Set([
  'overview',
  'tokens',
  'themes',
  'components',
  'assets',
  'documentation',
  'versions',
  'assistant',
]);
const layout = {
  sidebar: window.innerWidth <= 1300 ? 192 : 216,
  inspector: window.innerWidth <= 1300 ? 280 : 312,
};
const splitDividerWidth = 4; // Half the selected Soho spacing unit, matching CSS.
// Percentage initialization avoids Split 0.1.185 interpreting an initial pixel
// position as collapsed before its first size measurement. Locks retain pixels.
const splitPosition = (pixels, width) =>
  `${((pixels + splitDividerWidth / 2) / Math.max(1, width)) * 100}%`;
const promotion = createComponentPromotion({ onChange: renderPromotion });
let tokens = makeTokens();
let applyAppMode;
let toastTimer;
let renderedView;
const drafts = new Map();
const draftKey = () => `${state.context}:${state.selected}`;
function rememberDraft() {
  if (state.draft) drafts.set(draftKey(), { ...state.draft });
  else drafts.delete(draftKey());
}
function restoreDraft() {
  state.draft = drafts.has(draftKey()) ? { ...drafts.get(draftKey()) } : null;
}
function draftHint(value) {
  if (state.draft && !validDraft())
    return 'Bitte eine gültige Farbe oder existierende Referenz eingeben.';
  if (state.draft) return 'Ungespeicherter Entwurf. Die Vorschau zeigt deine Änderung.';
  return value.startsWith('{')
    ? 'Der Alias erhält die Verbindung zum Ursprung.'
    : 'Änderungen sind zunächst ein lokaler Entwurf.';
}

const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
const icon = (name, cls = '') =>
  `<mosaik-icon icon="${name}" class="${cls}" aria-hidden="true"></mosaik-icon>`;
const button = (label, action, options = {}) =>
  `<mosaik-button label="${escape(label)}" data-action="${action}" ${options.icon ? `icon="${options.icon}"` : ''} ${options.id ? `id="${options.id}"` : ''} variant="${options.variant ?? 'neutral'}" appearance="${options.solid ? 'solid' : options.outline ? 'outline' : 'plain'}" size="${options.size ?? 'small'}" ${options.disabled ? 'disabled' : ''} ${options.aria ? `aria-label="${escape(options.aria)}"` : ''}></mosaik-button>`;
const badge = (label, variant = 'neutral') =>
  `<mosaik-badge label="${escape(label)}" variant="${variant}" appearance="soft" size="small"></mosaik-badge>`;
const wordmark = () =>
  `<div class="wordmark"><svg class="brand-mark" viewBox="0 0 28 28" aria-hidden="true"><path d="m4 6 10 17L24 6M9 6l5 8 5-8"/></svg><span>varynth<span class="wordmark-dot">.</span></span></div>`;
const groupCount = (name) =>
  name === 'Alle Tokens' ? tokens.length : tokens.filter((token) => token.group === name).length;
const navItem = (id, label, glyph, count = '') =>
  `<mosaik-menu-item label="${label}" icon="${glyph}" size="small" data-action="nav:${id}" ${state.view === id || (id === 'projects' && state.view === 'new-project') ? 'is-active' : ''}>${count ? `<span slot="end" class="nav-count">${count}</span>` : ''}</mosaik-menu-item>`;

function sidebar() {
  return `<aside class="sidebar" slot="start" aria-label="Navigation">
    <div class="sidebar-brand">${wordmark()}${badge('Design preview')}</div>
    <div class="sidebar-body">
    <div class="workspace-label">ARBEITSBEREICH</div>
    <mosaik-menu class="main-navigation">
      ${navItem('projects', 'Projekte', 'folder', String(2 + projectDraftCount()))}
      ${navItem('import', 'Importieren', 'import')}
    </mosaik-menu>
    <div class="sidebar-divider"></div>
    <div class="section-label">ORBIT DEMO ${button('', 'nav:projects', { icon: 'chevron-down', aria: 'Projekt wechseln' })}</div>
    <mosaik-menu class="project-navigation">${navItem('overview', 'Übersicht', 'folder-open')}${navItem('tokens', 'Tokens', 'stop', '24')}</mosaik-menu>
    ${
      state.view === 'tokens'
        ? `
      <mosaik-menu class="group-navigation">${[
        ['Alle Tokens', 'stop'],
        ['Farben', 'contrast'],
        ['Typografie', 'heading'],
        ['Abstand', 'auto-fit-column'],
        ['Radius', 'stop'],
      ]
        .map(
          ([group, glyph]) =>
            `<mosaik-menu-item label="${group}" icon="${glyph}" size="small" data-action="group:${group}" ${state.group === group ? 'is-active' : ''}><span slot="end" class="nav-count">${groupCount(group)}</span></mosaik-menu-item>`,
        )
        .join('')}</mosaik-menu>
      <div class="sidebar-note collection-note">${icon('link')}<span>6 verbundene Aliasse</span></div>`
        : ''
    }
    <mosaik-menu class="project-navigation">${navItem('themes', 'Themes', 'contrast', '2')}${navItem('components', 'Komponenten', 'choose-columns', '3')}${navItem('assets', 'Assets', 'folder', '4')}${navItem('documentation', 'Dokumentation', 'code', '4')}${navItem('versions', 'Versionen', 'restore')}</mosaik-menu>
    <div class="section-label">WERKZEUGE</div><mosaik-menu>${navItem('assistant', 'KI-Assistent', 'sparkle')}${navItem('connections', 'Verbindungen', 'link')}${navItem('plugins', 'Plugins', 'add')}</mosaik-menu>
    </div>
    <div class="sidebar-bottom"><div id="mosaik-promotion">${promotionMarkup()}</div><div class="sidebar-divider"></div>
      <mosaik-menu>${navItem('settings', 'Einstellungen', 'contrast')}${navItem('foundations', 'Varynth Design-System', 'contrast')}</mosaik-menu>
      <div class="local-state"><span class="local-dot"></span><span>Lokaler Designentwurf</span><span class="version">v0.1</span></div>
    </div>
  </aside>`;
}

function promotionMarkup() {
  if (!promotion.visible) return '';
  const component = promotion.current;
  return `<article class="component-promotion" aria-label="Mosaik-Komponenten entdecken">
    <mosaik-anchor id="mosaik-promotion-link" underline="never" aria-label="${component.name} auf der Mosaik-Webseite ansehen (neuer Tab)">
      <div slot="label" class="promotion-content"><span class="promotion-eyebrow">Mosaik · Anzeige</span><div class="promotion-title">${icon(component.icon)}<strong>${component.name}</strong></div><p>${component.description}</p><span class="promotion-cta">Komponente ansehen ${icon('arrow-right')}</span></div>
    </mosaik-anchor>
    ${button('', 'dismiss-promotion', { icon: 'clear', aria: 'Mosaik-Anzeige schließen' })}
  </article>`;
}

function bindPromotionLink() {
  const link = document.getElementById('mosaik-promotion-link');
  if (link) {
    link.href = `https://beta.mosaik.breadstone.de/components/${promotion.current.slug}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
}

function renderPromotion() {
  const host = document.getElementById('mosaik-promotion');
  if (host) {
    host.innerHTML = promotionMarkup();
    bindPromotionLink();
  }
}

function topbar() {
  const title = screenTitles[state.view];
  return `<header class="topbar"><div class="breadcrumb"><span>${escape(state.workspaceName)}</span>${icon('chevron-right')}${projectViews.has(state.view) ? `<span>Orbit Demo</span>${icon('chevron-right')}` : ''}<strong>${title}</strong></div>
    <div class="topbar-end"><span class="prototype-indicator">${state.surface === 'desktop' ? 'Desktop' : 'Web'} · Interaktiver Entwurf</span>${button('Konto', 'nav:account')}${button('', 'toggle-mode', { icon: state.mode === 'light' ? 'moon' : 'sun', aria: state.mode === 'light' ? 'Varynth dunkel darstellen' : 'Varynth hell darstellen' })}</div></header>`;
}

function contexts() {
  return `<div class="context-control"><span>System-Theme</span><mosaik-segment size="small"><mosaik-segment-item label="Light" data-action="context:light" ${state.context === 'light' ? 'is-checked' : ''}></mosaik-segment-item><mosaik-segment-item label="Dark" data-action="context:dark" ${state.context === 'dark' ? 'is-checked' : ''}></mosaik-segment-item></mosaik-segment></div>`;
}

function tokenTable() {
  const rows = tokens
    .filter(
      (token) =>
        (state.group === 'Alle Tokens' || token.group === state.group) &&
        `${token.id} ${token.type} ${definition(token, state.context)}`
          .toLowerCase()
          .includes(state.query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(!definition(a, state.context).startsWith('{')) -
        Number(!definition(b, state.context).startsWith('{')),
    );
  if (!rows.length)
    return `<div class="empty-results">${icon('search')}<h3>Keine passenden Tokens</h3><p>Versuche einen anderen Namen oder wähle eine andere Gruppe.</p>${button('Suche zurücksetzen', 'clear-search', { outline: true })}</div>`;
  return `<mosaik-table id="token-table" appearance="plain" columns="minmax(205px, 1.45fr) minmax(110px, .7fr) minmax(130px, 1fr) 84px" selection-mode="single" selection-type="row" class="token-table">
    <mosaik-table-header><mosaik-table-header-row>${['Token', 'Wert / Referenz', 'Aufgelöst', 'Typ'].map((text) => `<mosaik-table-header-cell text="${text}"></mosaik-table-header-cell>`).join('')}</mosaik-table-header-row></mosaik-table-header>
    <mosaik-table-body>${rows
      .map((token) => {
        const value = definition(token, state.context);
        const resolved = resolve(tokens, token.id, state.context, state.draft);
        const selected = token.id === state.selected;
        return `<mosaik-table-body-row value="${token.id}" ${selected ? 'is-selected' : ''} data-token="${token.id}">
        <mosaik-table-body-cell><div class="token-name">${token.type === 'color' ? `<span class="token-color" style="--specimen-color:${escape(resolved)}" aria-label="Farbwert ${escape(resolved)}"></span>` : `<span class="token-symbol">${token.group === 'Typografie' ? 'Aa' : token.group === 'Radius' ? '◜' : '↔'}</span>`}<code>${token.id}</code></div></mosaik-table-body-cell>
        <mosaik-table-body-cell><code class="raw-value ${value.startsWith('{') ? 'reference-value' : ''}">${escape(value)}</code></mosaik-table-body-cell>
        <mosaik-table-body-cell><code class="resolved-value">${escape(resolved)}</code></mosaik-table-body-cell>
        <mosaik-table-body-cell><span class="type-label">${token.type === 'fontFamily' ? 'font' : token.type === 'dimension' ? 'dim' : token.type}</span></mosaik-table-body-cell>
      </mosaik-table-body-row>`;
      })
      .join('')}</mosaik-table-body>
  </mosaik-table><footer class="table-footer"><span>${rows.length} von ${tokens.length} Tokens</span><span>${icon('link')} Referenzen werden aufgelöst</span></footer>`;
}

function specimen() {
  const draft = state.draft && validDraft() ? state.draft : null;
  const primary = resolve(tokens, 'color.action.background', state.context, draft);
  const text = resolve(tokens, 'color.text.primary', state.context, draft);
  const canvas = resolve(tokens, 'color.background.canvas', state.context, draft);
  return `<div class="component-specimen" data-mosaik-exception="Noninteractive rendering of managed design-system data" style="--specimen-brand:${escape(primary)};--specimen-text:${escape(text)};--specimen-surface:${escape(canvas)};--specimen-on-brand:${escape(resolve(tokens, 'color.action.foreground', state.context, draft))}">
    <div class="specimen-orbit">◌ <strong>orbit</strong><span>PRODUCT DESIGN SYSTEM</span></div>
    <h3>Small details.<br>Greater possibilities.</h3><p>Ein konsistentes System.<br>Für alles, was als Nächstes kommt.</p>
    <mosaik-button label="Los geht’s" icon="arrow-right" appearance="solid" variant="primary" size="small" class="specimen-button" data-action="specimen-demo"></mosaik-button>
    <div class="specimen-bottom"><span class="specimen-mini-dot"></span><span>Button / Primary</span><span>${state.context === 'light' ? 'Light' : 'Dark'}</span></div>
  </div>`;
}

function inspector() {
  const token = tokens.find((entry) => entry.id === state.selected) ?? tokens[8];
  const value = definition(token, state.context);
  const resolved = resolve(tokens, token.id, state.context, validDraft() ? state.draft : null);
  const chain = referenceChain(tokens, token.id, state.context);
  return `<aside class="inspector" slot="end" aria-label="Token-Inspector"><div class="inspector-heading"><span>${icon('panel-right')} Inspector</span>${badge(state.draft ? 'Bearbeitet' : 'Aktuell', state.draft ? 'warning' : 'neutral')}</div>
    <div class="inspector-scroll"><div class="inspector-token-type">${token.type === 'color' ? 'FARBE' : token.group.toUpperCase()} ${value.startsWith('{') ? badge('Alias') : badge('Primitiv')}</div>
      <h2>${token.id.split('.').slice(-2).join('.')}</h2><code class="full-token-name">${token.id}</code><p class="token-description">${token.description}</p>
      <div class="inspector-tabs">${button('Eigenschaften', 'inspector:details', { outline: state.inspector === 'details' })}${button('Verwendung', 'inspector:usage', { outline: state.inspector === 'usage' })}${button('KI', 'inspector:ai', { icon: 'sparkle', outline: state.inspector === 'ai' })}</div>
      ${
        state.inspector === 'ai'
          ? aiPanel(token)
          : state.inspector === 'usage'
            ? usagePanel(token)
            : `<section class="inspector-section"><div class="label-row"><label>Wert im ${state.context === 'light' ? 'Light' : 'Dark'}-Theme</label><span>${value.startsWith('{') ? 'Referenz' : 'Direkter Wert'}</span></div>
        <mosaik-textbox id="token-value" aria-label="Tokenwert bearbeiten" value="${escape(state.draft?.id === token.id ? state.draft.value : value)}" size="small"></mosaik-textbox>
        <div class="editor-hint ${state.draft && !validDraft() ? 'invalid' : ''}" id="value-hint">${draftHint(value)}</div>
        ${token.type === 'color' ? `<div class="resolved-color-block"><div class="resolved-color" style="--specimen-color:${escape(resolved)}"></div><div><span>Aufgelöster Wert</span><code id="resolved-inspector-value">${escape(resolved)}</code></div><mosaik-color-picker id="color-editor" value="${escape(resolved)}" aria-label="Farbe auswählen" ${value.startsWith('{') ? 'disabled' : ''}></mosaik-color-picker></div>` : `<div class="property-value"><span>Aufgelöster Wert</span><code>${escape(resolved)}</code></div>`}
        <div class="inspector-actions">${button('Verwerfen', 'discard', { id: 'discard-value', disabled: !state.draft })}${button('Übernehmen', 'apply', { solid: true, variant: 'primary', id: 'apply-value', disabled: !state.draft || !validDraft() })}</div>
      </section>
      <section class="inspector-section"><div class="section-heading"><h3>Im Kontext</h3><span>Verknüpftes Beispiel</span></div><div id="specimen-wrap">${specimen()}</div><p class="preview-note">Demo-Komponente mit expliziter Tokenbindung.</p></section>
      <section class="inspector-section"><div class="section-heading"><h3>Beziehungen</h3>${badge(`${chain.length - 1} ${chain.length === 2 ? 'Referenz' : 'Referenzen'}`)}</div>
        <div class="reference-chain">${chain
          .reverse()
          .map(
            (id, index) =>
              `${index ? `<div class="chain-connector">↓</div>` : ''}<div class="chain-node ${id === token.id ? 'current' : ''}">${icon(id === token.id ? 'link' : 'stop')}<code>${id}</code>${id !== token.id ? button('', 'select:' + id, { icon: 'arrow-right', aria: 'Token ' + id + ' öffnen' }) : ''}</div>`,
          )
          .join('')}</div>
      </section>
      <div class="source-note">${icon('folder-open')}<div><span>Quelle</span><strong>Orbit Demo / tokens.json</strong></div>${badge('Demo')}</div>`
      }
    </div></aside>`;
}

function usagePanel(token) {
  const names = demoComponents.filter((component) =>
    referenceChain(tokens, component.binding, state.context).includes(token.id),
  );
  return `<section class="inspector-section"><h3>Verbundene Komponenten</h3><p class="muted">Dokumentierte Bindungen aus dem Demo-System.</p>${names.length ? names.map((component) => `<div class="usage-row">${icon('stop')}<div><strong>${component.name}</strong><span>${component.variant}</span></div>${icon('link')}</div>`).join('') : `<p class="empty-copy">Für diesen Token ist keine direkte Komponentenbindung hinterlegt.</p>`}</section><section class="inspector-section"><h3>Vorschau</h3>${specimen()}</section>`;
}

function aiPanel(token) {
  const affectedAliases = tokens.filter(
    (entry) =>
      entry.id !== 'color.blue.600' &&
      referenceChain(tokens, entry.id, 'light').includes('color.blue.600'),
  ).length;
  const affectedComponents = demoComponents.filter((component) =>
    referenceChain(tokens, component.binding, 'light').includes('color.blue.600'),
  ).length;
  return `<section class="inspector-section ai-section"><div class="ai-orb">${icon('sparkle')}</div><h3>Ein Gedanke weiter.</h3><p>Bearbeite dein System im Gespräch. Der ausgewählte Token bleibt Teil des Kontexts.</p><div class="ai-context">${icon('link')}<code>${token.id}</code></div>
    <mosaik-textbox id="ai-prompt" label="Was möchtest du verändern?" value="${escape(state.aiPrompt)}" multiline multiline-rows="3"></mosaik-textbox>
    ${button('Vorschlag ansehen', 'ai-propose', { icon: 'sparkle', solid: true, variant: 'primary' })}<p class="preview-note">Simulierter Vorschlag für diesen Designentwurf.</p>
    ${state.ai ? `<div class="ai-proposal"><div class="label-row"><strong>Eine gezielte Änderung</strong>${badge('Demo')}</div><code>color.blue.600</code><div class="color-diff"><span style="--specimen-color:${resolve(tokens, 'color.blue.600', 'light')}"></span><code>${resolve(tokens, 'color.blue.600', 'light')}</code>${icon('arrow-right')}<span style="--specimen-color:#4f46e5"></span><code>#4f46e5</code></div><p>Betroffene Bindungen im Light-Theme: ${affectedAliases} Aliasse · ${affectedComponents} Komponenten.</p>${button('Änderung übernehmen', 'ai-apply', { outline: true })}</div>` : ''}</section>`;
}

function tokenWorkspace() {
  return `<mosaik-split id="inspector-split" class="workspace-page" orientation="horizontal" fit="both" lock="end" position="${splitPosition(layout.inspector, window.innerWidth - layout.sidebar - splitDividerWidth)}" min="280px" max="480px" aria-label="Tokenliste und Inspector"><section class="workspace-main" slot="start"><div class="page-heading"><div><div class="eyebrow">ORBIT DEMO ${badge('Lokales Projekt')}</div><h1>Design beginnt<br class="heading-break"> im Detail<span class="title-dot">.</span></h1><p>Eine Sprache. 24 Tokens. Alles miteinander verbunden.</p></div><div class="heading-actions">${button('Demo zurücksetzen', 'reset', { icon: 'restore' })}</div></div>
    <div class="workspace-toolbar"><div class="toolbar-heading"><h2>${state.group}</h2>${badge(groupCount(state.group))}</div>${contexts()}</div>
    <div class="filter-toolbar"><mosaik-searchbox id="token-search" placeholder="Tokens suchen …" aria-label="Tokens suchen" value="${escape(state.query)}" size="small"></mosaik-searchbox><div class="filter-end">${badge('6 Aliasse')}${button('KI-Assistent', 'inspector:ai', { icon: 'sparkle', outline: true })}</div></div>
    <div id="token-table-container">${tokenTable()}</div>
    <div class="workspace-bottom"><div class="context-caption">${icon('info')}<span>Du bearbeitest das <strong>${state.context === 'light' ? 'Light' : 'Dark'}-Theme</strong> von Orbit. Varynths Oberfläche bleibt unabhängig.</span></div><div class="mini-palette">${['color.blue.500', 'color.blue.600', 'color.blue.700', 'color.mint.500'].map((id) => `<span style="--specimen-color:${resolve(tokens, id, state.context, state.draft)}" title="${id}"></span>`).join('')}</div></div>
  </section>${inspector()}</mosaik-split>`;
}

function projectCard({ name, subtitle, action, preview, status, count }) {
  return `<mosaik-card class="project-card"><div slot="content" class="project-card-inner"><div class="project-preview ${preview}" style="--project-canvas:${resolve(tokens, 'color.background.canvas', state.context)};--project-text:${resolve(tokens, 'color.text.primary', state.context)};--project-brand:${resolve(tokens, 'color.brand.primary', state.context)};--project-on-brand:${resolve(tokens, 'color.action.foreground', state.context)}">${preview === 'orbit-project' ? `<div class="project-orbit-ui"><div class="tiny-orbit">◌ orbit</div><h3>Your next<br>great idea.</h3>${button('Make it happen', 'specimen-demo', { solid: true, variant: 'primary', icon: 'arrow-right' })}<div class="abstract-orbit"><span></span><span></span><span></span></div></div>` : `<div class="varynth-project-preview">${wordmark()}<div class="foundation-lines"><span>Aa</span><span>Aa</span><span>Aa</span></div><div class="foundation-palette">${[50, 200, 400, 600, 900].map((n) => `<i style="--palette-value:var(--mosaik-color-neutral-${n})"></i>`).join('')}</div></div>`}</div><div class="project-card-content"><div class="label-row"><h2>${name}</h2>${badge(status)}</div><p>${subtitle}</p><div class="project-meta">${icon('stop')}<span>${count}</span><span class="meta-dot">·</span>${icon('contrast')}<span>Light + Dark</span></div></div></div><div slot="actions" class="project-card-actions"><span>${preview === 'orbit-project' ? 'Zuletzt gerade eben' : 'Designgrundlage · v0.1'}</span>${button('Öffnen', action, { icon: 'arrow-right', outline: true })}</div></mosaik-card>`;
}

function projectsPage() {
  const cards = [
    {
      name: 'Orbit Demo',
      subtitle: 'Eine Marke, viele Möglichkeiten.',
      action: 'nav:overview',
      preview: 'orbit-project',
      status: 'Demo-System',
      count: '24 Tokens · 3 Komponenten',
    },
    {
      name: 'Varynth UI',
      subtitle: 'Die Designgrundlage dieses Workspace.',
      action: 'nav:foundations',
      preview: 'varynth-project',
      status: 'Designentwurf',
      count: 'Mosaik Soho',
    },
  ];
  return `<section class="projects-page"><div class="page-heading"><div><div class="eyebrow">DEIN WORKSPACE</div><h1>Gute Systeme.<br>Ein gemeinsamer Ort<span class="title-dot">.</span></h1><p>Entdecken, verstehen und weiterentwickeln.</p></div><div class="page-actions">${button('Projekt anlegen', 'new-project-start', { icon: 'add', solid: true, variant: 'primary', size: 'medium' })}${button('System importieren', 'nav:import', { icon: 'import', outline: true })}</div></div>
    <div class="project-toolbar"><div class="toolbar-heading"><h2>Deine Projekte</h2>${badge(String(2 + projectDraftCount()))}</div><mosaik-searchbox id="project-search" placeholder="Projekte suchen …" value="${escape(state.projectQuery)}" aria-label="Projekte suchen" size="small"></mosaik-searchbox></div>
    <div class="project-grid">${cards.map(projectCard).join('')}${renderProjectDraft(screenContext())}${!state.projectQuery ? `<div class="import-project-tile">${icon('import')}<h3>Bring dein System mit.</h3><p>Aus Claude Design, Tokens Studio,<br>Mosaik oder als Token-Datei.</p>${button('Import entdecken', 'nav:import', { icon: 'arrow-right', outline: true })}</div>` : ''}</div>
    <div class="empty-results" id="project-empty" hidden>${icon('search')}<h3>Keine passenden Projekte</h3><p>Versuche einen anderen Namen.</p>${button('Projektsuche zurücksetzen', 'clear-project-search', { outline: true })}</div>
    <div class="workspace-principle"><span class="principle-number">01 /</span><div><h3>Ein System ist mehr als eine Farbpalette.</h3><p>Tokens, Komponenten und Regeln bekommen einen gemeinsamen Kontext.</p></div><div class="principle-diagram"><span>Tokens</span><i></i><span>Komponenten</span><i></i><span>Richtlinien</span></div></div>
    <p class="page-footnote">Die Projekte sind kuratierte Beispieldaten für den Designprototyp.</p></section>`;
}

function importPage() {
  const sources = [
    ['Claude Design', 'code', 'Design-System-Paket'],
    ['Tokens Studio', 'stop', 'JSON / Token-Sets'],
    ['Mosaik', 'contrast', 'Theme und Dokumentation'],
    ['Figma', 'choose-columns', 'Transferpaket'],
  ];
  return `<section class="import-page"><div class="page-heading"><div><div class="eyebrow">DEIN SYSTEM, DEIN AUSGANGSPUNKT</div><h1>Aus vielen Quellen.<br>Ein klares System<span class="title-dot">.</span></h1><p>Erst verstehen, was ankommt. Dann übernehmen.</p></div>${badge('Import-Demonstration')}</div>
    <div class="import-steps">${['Quelle wählen', 'Inhalte zuordnen', 'Import prüfen'].map((label, index) => `<div class="import-step ${state.importStep === index + 1 ? 'active' : ''} ${state.importStep > index + 1 ? 'complete' : ''}"><span>${state.importStep > index + 1 ? '✓' : `0${index + 1}`}</span><strong>${label}</strong>${index < 2 ? '<i></i>' : ''}</div>`).join('')}</div>
    <div class="import-content">${
      state.importStep === 1
        ? `<div class="import-intro"><h2>Wo beginnt dein Design-System?</h2><p>Wähle eine Quelle und probiere den Ablauf mit einem Beispielpaket.</p></div><div class="source-grid">${sources.map(([name, glyph, description]) => `<mosaik-button appearance="plain" variant="neutral" data-action="source:${name}" class="surface-button source-card ${state.source === name ? 'selected' : ''}" aria-label="${name} als Quelle wählen" aria-pressed="${state.source === name}"><div slot="label" class="surface-content">${icon(glyph)}<strong>${name}</strong><span>${description}</span>${state.source === name ? icon('success-circle', 'source-check') : ''}</div></mosaik-button>`).join('')}</div><div class="package-drop">${icon(state.packageSelected ? 'folder-open' : 'upload')}<h3>${state.packageSelected ? 'orbit-design-system.zip' : 'Ein guter Anfang liegt schon bereit.'}</h3><p>${state.packageSelected ? '24 Tokens · 3 Komponenten · Light/Dark' : 'Das Demo-Paket zeigt dir die nächsten Schritte.'}</p>${button(state.packageSelected ? 'Demopaket ausgewählt' : 'Demopaket auswählen', 'choose-package', { outline: true, icon: state.packageSelected ? 'checkmark' : 'folder-open' })}</div>`
        : state.importStep === 2
          ? `<div class="import-intro"><h2>Alles bekommt seinen Platz.</h2><p>Die Zuordnung hält Definitionen, Vorschauen und Originalquellen zusammen.</p></div><div class="mapping-list">${[
              ['tokens.json', 'Tokens und Referenzen', '24 Tokens'],
              ['themes.json', 'Theme-Kontexte', 'Light / Dark'],
              ['api/components/', 'Komponentenkatalog', '3 Komponenten'],
              ['README.md', 'Richtlinien', 'Markdown'],
              ['assets/', 'Originaldateien', 'Erhalten'],
            ]
              .map(
                ([file, target, count]) =>
                  `<div class="mapping-row"><code>${file}</code>${icon('arrow-right')}<span>${target}</span>${badge(count)}</div>`,
              )
              .join(
                '',
              )}</div><mosaik-message variant="info" header="Originale bleiben erhalten" content="Die Quelle wird dokumentiert. Nicht interpretierte Inhalte bleiben als Quelldateien verfügbar."></mosaik-message>`
          : `<div class="import-intro"><h2>Bereit für den gemeinsamen Kontext.</h2><p>Prüfe die Zusammenfassung, bevor das Demo-System geöffnet wird.</p></div><div class="import-summary">${[
              ['24', 'Tokens'],
              ['6', 'Aliasse'],
              ['2', 'Theme-Kontexte'],
              ['3', 'Komponenten'],
            ]
              .map(([value, label]) => `<div><strong>${value}</strong><span>${label}</span></div>`)
              .join(
                '',
              )}</div><div class="review-line">${icon('success-circle')}<span>Alle Referenzen des Beispielpakets sind auflösbar.</span></div><div class="review-line">${icon('success-circle')}<span>Light- und Dark-Werte werden getrennt übernommen.</span></div><mosaik-message variant="warning" header="Eine Grenze bleibt sichtbar" content="Das Komponenten-Bundle wird als Quelle erhalten. Eine ausführbare Originalvorschau wird in dieser Demo nicht importiert."></mosaik-message>`
    }
    <div class="import-footer"><span>${icon('info')} Dieser Ablauf verwendet ausschließlich Beispieldaten.</span><div>${state.importStep > 1 ? button('Zurück', 'import-back', { icon: 'arrow-left' }) : ''}${button(state.importStep === 3 ? 'Demo-System öffnen' : 'Weiter', state.importStep === 3 ? 'import-apply' : 'import-next', { icon: 'arrow-right', solid: true, variant: 'primary', disabled: state.importStep === 1 && !state.packageSelected })}</div></div></div></section>`;
}

function foundationsPage() {
  const palette = ['primary', 'secondary', 'tertiary', 'neutral'];
  return `<section class="foundations-page"><div class="page-heading"><div><div class="eyebrow">VARYNTH / FOUNDATION 01 ${badge('Mosaik Soho')}</div><h1>Alles greift<br>ineinander<span class="title-dot">.</span></h1><p>Eine ruhige Oberfläche für präzise Gestaltungsentscheidungen.</p></div><div class="foundation-mode-note">${icon(state.mode === 'light' ? 'sun' : 'moon')}<strong>${state.mode === 'light' ? 'Light' : 'Dark'} foundations</strong><span>Inter · Soho · 8 px Basis</span></div></div>
    <div class="foundation-intro"><div><span class="eyebrow">DIE HALTUNG</span><p>Die Inhalte dürfen leuchten.<br>Das Werkzeug schafft Klarheit.</p></div><div><span>01 — Neutraler Rahmen</span><span>02 — Sichtbare Beziehungen</span><span>03 — Kontext vor Dekoration</span></div></div>
    <div class="foundation-grid"><mosaik-card class="foundation-card"><div slot="content"><div class="foundation-label"><span>01 / TYPOGRAFIE</span><span>Inter Variable</span></div><div class="type-hero">Aa<span>→</span></div><h2 class="type-headline">Klar bis ins Detail.</h2><p class="type-body">Gestaltung wird verständlich, wenn die richtigen Dinge zusammenfinden.</p><div class="type-specs"><span>Headline / 30–48</span><span>Body / 14</span><span>Caption / 12</span></div><div class="type-alphabet">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz<br>0123456789 — {} / #</div></div></mosaik-card>
      <mosaik-card class="foundation-card"><div slot="content"><div class="foundation-label"><span>02 / FARBE</span><span>Semantisch, in beiden Modi</span></div><div class="palette-groups">${palette.map((name) => `<div class="palette-group"><div><strong>${{ primary: 'Primary', secondary: 'Secondary', tertiary: 'Tertiary', neutral: 'Neutral' }[name]}</strong><code>${name}</code></div><div class="palette-ramp">${[50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((step) => `<span style="--palette-value:var(--mosaik-color-${name}-${step})" title="${name}.${step}"></span>`).join('')}</div></div>`).join('')}</div><div class="status-badges">${badge('Verfügbar', 'success')}${badge('Hinweis', 'info')}${badge('Prüfen', 'warning')}${badge('Fehler', 'danger')}</div></div></mosaik-card>
      <mosaik-card class="foundation-card"><div slot="content"><div class="foundation-label"><span>03 / KOMPONENTEN</span><span>Echte Mosaik-Bausteine</span></div><h2>Ein gemeinsames Verhalten.</h2><div class="control-specimens">${button('Primäre Aktion', 'foundation-action', { solid: true, variant: 'primary', size: 'medium' })}${button('Sekundär', 'foundation-action', { outline: true, size: 'medium' })}${button('Deaktiviert', 'foundation-action', { outline: true, size: 'medium', disabled: true })}</div><div class="field-specimens"><mosaik-textbox label="Projektname" value="Orbit Design System"></mosaik-textbox><mosaik-textbox label="Deaktiviert" value="Nicht verfügbar" disabled></mosaik-textbox></div><div class="control-specimens"><mosaik-checkbox label="Änderungen prüfen" is-checked></mosaik-checkbox>${badge('Ausgewählt')}</div></div></mosaik-card>
      <mosaik-card class="foundation-card"><div slot="content"><div class="foundation-label"><span>04 / FORM & RHYTHMUS</span><span>Aus dem Theme</span></div><div class="shape-specimens"><div class="shape large-radius">10<span>Radius / px</span></div><div class="shape stroke-shape">1<span>Kontur / px</span></div><div class="shape space-shape">8<span>Basiseinheit / px</span></div></div><div class="spacing-scale">${[1, 2, 3, 4, 6].map((unit) => `<div><span>${unit * 8}</span><i style="width:calc(var(--mosaik-layout-space) * ${unit})"></i></div>`).join('')}</div><p class="muted">Abstände strukturieren. Konturen trennen.<br>Farbe beschreibt Bedeutung.</p></div></mosaik-card></div>
    <div class="foundation-outro"><div>${wordmark()}<p>Designed to make systems make sense.</p></div><span>Soho als Basis. Varynth als gemeinsamer Kontext.</span>${button('Zum Token-Arbeitsbereich', 'nav:tokens', { icon: 'arrow-right', outline: true })}</div></section>`;
}

function validDraft() {
  if (!state.draft) return true;
  const token = tokens.find((entry) => entry.id === state.draft.id);
  if (!token) return false;
  if (token.type !== 'color') return Boolean(state.draft.value.trim());
  if (/^#[\da-f]{6}([\da-f]{2})?$/i.test(state.draft.value)) return true;
  const ref = /^\{([^}]+)\}$/.exec(state.draft.value);
  return Boolean(
    ref &&
    tokens.some((entry) => entry.id === ref[1]) &&
    /^#[\da-f]{6}/i.test(resolve(tokens, state.draft.id, state.context, state.draft)),
  );
}

function updateDraft(value) {
  const token = tokens.find((entry) => entry.id === state.selected);
  state.draft = { id: state.selected, value: String(value) };
  if (state.draft.value === definition(token, state.context)) state.draft = null;
  rememberDraft();
  const valid = validDraft();
  const hint = document.getElementById('value-hint');
  if (hint) {
    hint.classList.toggle('invalid', !valid);
    hint.textContent = draftHint(definition(token, state.context));
  }
  const apply = document.getElementById('apply-value');
  if (apply) apply.disabled = !state.draft || !valid;
  const discard = document.getElementById('discard-value');
  if (discard) discard.disabled = !state.draft;
  const heading = document.querySelector('.inspector-heading mosaik-badge');
  if (heading) {
    heading.label = state.draft ? 'Bearbeitet' : 'Aktuell';
    heading.variant = state.draft ? 'warning' : 'neutral';
  }
  const valueNode = document.getElementById('resolved-inspector-value');
  if (valueNode)
    valueNode.textContent = resolve(
      tokens,
      state.selected,
      state.context,
      valid ? state.draft : null,
    );
  const preview = document.getElementById('specimen-wrap');
  if (preview) preview.innerHTML = specimen();
  const table = document.getElementById('token-table-container');
  if (table) {
    table.innerHTML = tokenTable();
    bindTable();
  }
  const color = document.querySelector('.resolved-color');
  if (color && valid)
    color.style.setProperty(
      '--specimen-color',
      resolve(tokens, state.selected, state.context, state.draft),
    );
}

function notify(message) {
  state.toast = message;
  let host = document.querySelector('.toast');
  if (!host) {
    host = document.createElement('div');
    host.className = 'toast';
    host.setAttribute('role', 'status');
    document.body.append(host);
  }
  host.innerHTML = `${icon('checkmark')}<span>${escape(message)}</span>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    host.remove();
    state.toast = '';
  }, 3200);
}

function bindTable() {
  const table = document.getElementById('token-table');
  table?.addEventListener('tableSelectionChanged', (event) => {
    if (
      !table.isConnected ||
      table !== document.getElementById('token-table') ||
      state.view !== 'tokens'
    )
      return;
    const value = event.detail?.selectedRows?.[0]?.value ?? table.selectedValues?.[0];
    if (value && value !== state.selected) {
      rememberDraft();
      state.selected = String(value);
      restoreDraft();
      render();
    }
  });
}

function bindSplit(id, key, label) {
  const split = document.getElementById(id);
  if (!split) return;
  split.intl.resizeLabel = label;
  split.requestUpdate();
  split.addEventListener('splitReposition', (event) => {
    if (event.target !== split || !split.isConnected) return;
    const pixels = split.positionInPixels;
    // Split's position is the divider center; retain the visible panel width.
    if (Number.isFinite(pixels) && pixels > 0) {
      const [min, max] = key === 'sidebar' ? [192, 320] : [280, 480];
      layout[key] = Math.round(Math.min(max, Math.max(min, pixels - splitDividerWidth / 2)));
    }
  });
}

function screenContext() {
  return {
    state,
    tokens,
    button,
    badge,
    icon,
    escape,
    contexts,
    render,
    notify,
    navigate: (view) => {
      location.hash = view;
    },
    color: (id) => resolve(tokens, id, state.context, validDraft() ? state.draft : null),
    commitToken: (id, value) => {
      if (drafts.has(`light:${id}`)) return false;
      const token = tokens.find((item) => item.id === id);
      if (!token) return false;
      const previous = token.value;
      token.value = value;
      if (
        token.type === 'color' &&
        !/^#[\da-f]{6}([\da-f]{2})?$/i.test(resolve(tokens, id, 'light'))
      ) {
        token.value = previous;
        return false;
      }
      state.edits++;
      return true;
    },
  };
}

function renderPage() {
  const firstScreens = {
    tokens: tokenWorkspace,
    projects: projectsPage,
    import: importPage,
    foundations: foundationsPage,
  };
  return firstScreens[state.view]?.() ?? renderAdditionalScreen(state.view, screenContext());
}

function render() {
  const focused = document.activeElement;
  const focusedId = focused?.id;
  const focusedAction = focused?.getAttribute?.('data-action');
  const sidebarScroll = document.querySelector('.sidebar-body')?.scrollTop ?? 0;
  const mainScroll = document.querySelector('.app-view')?.scrollTop ?? 0;
  const routeChanged = renderedView !== state.view;
  renderedView = state.view;
  const root = document.getElementById('app');
  root.innerHTML = `<mosaik-split id="navigation-split" class="app-shell" orientation="horizontal" fit="both" lock="start" position="${splitPosition(layout.sidebar, window.innerWidth)}" min="192px" max="320px" aria-label="Navigation und Arbeitsbereich">${sidebar()}<div class="app-content" slot="end">${topbar()}<div class="app-view ${state.view === 'tokens' ? 'token-view' : ''}">${renderPage()}</div></div></mosaik-split>`;
  bindSplit('navigation-split', 'sidebar', 'Breite der Navigation ändern');
  bindSplit('inspector-split', 'inspector', 'Breite des Inspectors ändern');
  bindPromotionLink();
  bindScreenInputs();
  const renderedShell = root.firstElementChild;
  bindTable();
  document.getElementById('token-search')?.addEventListener('input', (event) => {
    state.query = String(event.detail ?? event.currentTarget.value ?? '');
    const container = document.getElementById('token-table-container');
    container.innerHTML = tokenTable();
    bindTable();
  });
  document.getElementById('project-search')?.addEventListener('input', (event) => {
    state.projectQuery = String(event.detail ?? event.currentTarget.value ?? '');
    filterProjects();
  });
  if (state.view === 'projects') filterProjects();
  document
    .getElementById('token-value')
    ?.addEventListener('input', (event) => updateDraft(event.currentTarget.value));
  document.getElementById('ai-prompt')?.addEventListener('input', (event) => {
    state.aiPrompt = String(event.currentTarget.value ?? '');
  });
  document.getElementById('color-editor')?.addEventListener('colorChanged', (event) => {
    const input = document.getElementById('token-value');
    if (input) input.value = event.detail;
    updateDraft(event.detail);
  });
  requestAnimationFrame(() => {
    if (!renderedShell.isConnected) return;
    if (focusedId || focusedAction) {
      const replacement = focusedId
        ? document.getElementById(focusedId)
        : [...root.querySelectorAll('[data-action]')].find(
            (element) => element.getAttribute('data-action') === focusedAction,
          );
      replacement?.focus({ preventScroll: true });
    }
    const sidebarBody = root.querySelector('.sidebar-body');
    if (sidebarBody) sidebarBody.scrollTop = sidebarScroll;
    if (routeChanged)
      root
        .querySelector('.sidebar-body mosaik-menu-item[data-action^="nav:"][is-active]')
        ?.scrollIntoView({ block: 'nearest' });
    const main = root.querySelector('.app-view');
    if (main) main.scrollTop = routeChanged ? 0 : mainScroll;
  });
}

function filterProjects() {
  const query = state.projectQuery.toLowerCase();
  let matches = 0;
  for (const card of document.querySelectorAll('.project-card')) {
    card.hidden = !card.textContent.toLowerCase().includes(query);
    if (!card.hidden) matches++;
  }
  const tile = document.querySelector('.import-project-tile');
  if (tile) tile.hidden = Boolean(query);
  const empty = document.getElementById('project-empty');
  if (empty) empty.hidden = matches > 0;
}

function action(name) {
  const [command, ...parts] = name.split(':');
  const value = parts.join(':');
  if (command === 'nav') {
    location.hash = value;
    return;
  }
  if (command === 'dismiss-promotion') {
    const restoreFocus = document.activeElement?.getAttribute('data-action') === name;
    promotion.dismiss();
    if (restoreFocus)
      document.querySelector('.sidebar-bottom mosaik-menu-item')?.focus({ preventScroll: true });
    return;
  }
  if (handleScreenAction(command, value, screenContext())) return;
  if (command === 'toggle-mode') {
    state.mode = state.mode === 'light' ? 'dark' : 'light';
    applyAppMode(state.mode);
    render();
    return;
  }
  if (command === 'group') {
    state.group = value;
    state.query = '';
    render();
    return;
  }
  if (command === 'context') {
    rememberDraft();
    state.context = value;
    restoreDraft();
    render();
    return;
  }
  if (command === 'select') {
    rememberDraft();
    state.selected = value;
    restoreDraft();
    state.inspector = 'details';
    render();
    return;
  }
  if (command === 'inspector') {
    state.inspector = value;
    render();
    return;
  }
  if (command === 'clear-search') {
    state.query = '';
    render();
    return;
  }
  if (command === 'clear-project-search') {
    state.projectQuery = '';
    render();
    return;
  }
  if (command === 'discard') {
    state.draft = null;
    rememberDraft();
    render();
    return;
  }
  if (command === 'apply' && state.draft && validDraft()) {
    const token = tokens.find((entry) => entry.id === state.draft.id);
    if (state.context === 'dark') token.dark = state.draft.value;
    else token.value = state.draft.value;
    state.edits += 1;
    state.draft = null;
    rememberDraft();
    render();
    notify('Änderung im Demo-Projekt übernommen.');
    return;
  }
  if (command === 'reset') {
    tokens = makeTokens();
    drafts.clear();
    state.draft = null;
    state.ai = false;
    state.context = 'light';
    render();
    notify('Demo-System zurückgesetzt.');
    return;
  }
  if (command === 'ai-propose') {
    state.ai = true;
    render();
    return;
  }
  if (command === 'ai-apply') {
    if (!screenContext().commitToken('color.blue.600', '#4f46e5')) {
      notify('Bitte zuerst den offenen Light-Entwurf dieses Tokens übernehmen oder verwerfen.');
      return;
    }
    rememberDraft();
    state.context = 'light';
    restoreDraft();
    state.ai = false;
    state.inspector = 'details';
    render();
    notify('Demo-Vorschlag übernommen.');
    return;
  }
  if (command === 'source') {
    state.source = value;
    state.packageSelected = false;
    render();
    return;
  }
  if (command === 'choose-package') {
    state.packageSelected = true;
    render();
    return;
  }
  if (command === 'import-next' && (state.packageSelected || state.importStep > 1)) {
    state.importStep = Math.min(3, state.importStep + 1);
    render();
    return;
  }
  if (command === 'import-back') {
    state.importStep = Math.max(1, state.importStep - 1);
    render();
    return;
  }
  if (command === 'import-apply') {
    state.importStep = 1;
    state.packageSelected = false;
    location.hash = 'tokens';
    notify('Orbit Demo geöffnet. Der Importablauf war eine Simulation.');
    return;
  }
  if (command === 'foundation-action') {
    notify('Mosaik-Aktionszustand im Design-System.');
    return;
  }
  if (command === 'specimen-demo') {
    notify('Komponentenbeispiel – keine Produktaktion.');
  }
}

export function start(options) {
  applyAppMode = options.applyAppMode;
  const fromHash = () => {
    rememberDraft();
    const view = location.hash.slice(1);
    state.view = Object.hasOwn(screenTitles, view) ? view : 'overview';
    restoreDraft();
    render();
    window.scrollTo(0, 0);
  };
  document.addEventListener('click', (event) => {
    const trigger = event
      .composedPath()
      .find((node) => node instanceof HTMLElement && node.hasAttribute('data-action'));
    if (trigger && !trigger.disabled) action(trigger.dataset.action);
  });
  window.addEventListener('hashchange', fromHash);
  fromHash();
  window.addEventListener('pagehide', () => promotion.dispose(), { once: true });
  window.varynthPrototype = {
    getState: () => ({ ...state, tokens: structuredClone(tokens) }),
    resolve: (id) => resolve(tokens, id, state.context, state.draft),
  };
}
