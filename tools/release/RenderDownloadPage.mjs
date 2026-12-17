// #region Imports

import {
  IsReleaseVersion,
  releaseArchitecture,
  releasePlatforms,
  releaseRepository,
} from './ReleaseContract.mjs';

// #endregion

const sourceUrl = `https://github.com/${releaseRepository}`;
const regions = ['availability', 'downloads'];

/**
 * Renders the landing page with its download regions filled from verified release metadata.
 *
 * The source page in `site/index.html` marks two regions with
 * `<!-- varynth:<name>:start -->` and `<!-- varynth:<name>:end -->`. Without a published
 * release the source content stays unchanged; with a release, the hero links to the
 * downloads and a script-free download section lists Stable (and a newer Canary).
 *
 * @param {string} template Source landing page.
 * @param {unknown} catalog Published releases and channel selections.
 * @returns {string} The complete page.
 * @public
 */
export function RenderDownloadPage(template, catalog) {
  ValidateDownloadCatalog(catalog);
  if (typeof template !== 'string') throw new Error('The landing page template must be text.');
  if (!catalog.releases.length) {
    for (const region of regions) findRegion(template, region);
    return template;
  }
  const stable = catalog.releases.find((release) => release.version === catalog.stable);
  const canary = catalog.releases.find((release) => release.version === catalog.canary);
  let page = replaceRegion(template, 'availability', renderAvailability(stable));
  page = replaceRegion(
    page,
    'downloads',
    [
      renderRelease(stable, 'stable'),
      canary.version !== stable.version ? renderRelease(canary, 'canary') : '',
      renderOtherReleases(),
    ]
      .filter(Boolean)
      .join('\n'),
  );
  return page;
}

/**
 * Validates the download catalog shape, including the empty pre-release catalog.
 *
 * @param {unknown} catalog Catalog written by `CollectDownloadMetadata`.
 * @returns {void}
 * @public
 */
export function ValidateDownloadCatalog(catalog) {
  if (
    !isRecord(catalog) ||
    catalog.schemaVersion !== 1 ||
    !Array.isArray(catalog.releases) ||
    catalog.releases.length > 10000
  ) {
    throw new Error('The download catalog has an invalid schema.');
  }
  if (catalog.releases.length === 0) {
    if (catalog.stable !== null || catalog.canary !== null) {
      throw new Error('An empty download catalog cannot select a channel release.');
    }
    return;
  }
  if (!IsReleaseVersion(catalog.stable) || !IsReleaseVersion(catalog.canary)) {
    throw new Error('A non-empty download catalog must select Stable and Canary.');
  }
  const versions = new Set();
  for (const release of catalog.releases) {
    if (
      !isRecord(release) ||
      !IsReleaseVersion(release.version) ||
      versions.has(release.version) ||
      typeof release.publishedAt !== 'string' ||
      !Number.isFinite(Date.parse(release.publishedAt)) ||
      release.htmlUrl !== `${sourceUrl}/releases/tag/v${release.version}` ||
      !isRecord(release.manifest) ||
      release.manifest.schemaVersion !== 1 ||
      release.manifest.version !== release.version ||
      !Array.isArray(release.manifest.files) ||
      release.manifest.files.length !== releasePlatforms.length
    ) {
      throw new Error('The download catalog contains invalid or duplicate release metadata.');
    }
    for (const platform of releasePlatforms) {
      const files = release.manifest.files.filter((file) => file?.platform === platform.id);
      const file = files[0];
      if (
        files.length !== 1 ||
        file.architecture !== releaseArchitecture ||
        file.name !== platform.fileName(release.version) ||
        !Number.isSafeInteger(file.bytes) ||
        file.bytes <= 0 ||
        typeof file.sha256 !== 'string' ||
        !/^[a-f0-9]{64}$/u.test(file.sha256) ||
        file.url !==
          `${sourceUrl}/releases/download/v${release.version}/${encodeURIComponent(file.name)}`
      ) {
        throw new Error(
          `Release ${release.version} must provide a valid ${platform.label} ARM64 installer.`,
        );
      }
    }
    versions.add(release.version);
  }
  if (!versions.has(catalog.stable) || !versions.has(catalog.canary)) {
    throw new Error('Both download channels must select a complete published release.');
  }
}

function renderAvailability(stable) {
  return `<div class="actions">
              <a class="button primary" href="#downloads">Download Varynth</a>
              <a class="button" href="${sourceUrl}#run-locally">Run it locally</a>
              <a class="button" href="${sourceUrl}/blob/main/docs/README.md">Read the docs</a>
            </div>
            <p class="platforms">
              Version ${escapeHtml(stable.version)} for macOS, Windows and Linux on ARM64. Varynth
              also runs from source in the browser.
            </p>`;
}

function renderRelease(release, channel) {
  const isStable = channel === 'stable';
  const date = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(release.publishedAt));
  const id = isStable ? 'downloads' : 'canary';

  return `        <section class="section downloads" id="${id}" aria-labelledby="${id}-title">
          <p class="eyebrow">${isStable ? 'Stable release' : 'Canary release'}</p>
          <h2 id="${id}-title">${isStable ? 'Download Varynth' : 'Try the newest release'}</h2>
          <p class="release-meta">
            Version ${escapeHtml(release.version)} <span aria-hidden="true">·</span>
            <time datetime="${escapeHtml(release.publishedAt)}">${escapeHtml(date)}</time>
            <span aria-hidden="true">·</span>
            <a href="${escapeHtml(release.htmlUrl)}">Release notes <span aria-hidden="true">↗</span></a>
          </p>
          ${isStable ? '' : '<p>An earlier look at new changes. Choose Stable for everyday use.</p>\n          '}<div class="cards download-grid">
${releasePlatforms.map((platform) => renderDownload(release, platform, channel)).join('\n')}
          </div>
${isStable ? renderInstallationNote() : ''}        </section>`;
}

function renderDownload(release, platform, channel) {
  const artifact = release.manifest.files.find((file) => file.platform === platform.id);
  const size = `${(artifact.bytes / 1024 / 1024).toFixed(1)} MiB`;
  const variant = channel === 'stable' ? 'button primary' : 'button';

  return `            <article class="card download-card" aria-labelledby="${channel}-${platform.id}-title">
              <h3 id="${channel}-${platform.id}-title">${platform.label}</h3>
              <p class="hardware">${escapeHtml(platform.hardware)}</p>
              <a
                class="${variant}"
                href="${escapeHtml(artifact.url)}"
                aria-label="Download Varynth ${escapeHtml(release.version)} for ${platform.label} ARM64"
                >Download for ${platform.label}</a
              >
              <p class="file-meta">${platform.extension} installer <span aria-hidden="true">·</span> ${size}</p>
              <p>${escapeHtml(platform.instruction)}</p>
              <details class="checksum">
                <summary>SHA-256 checksum</summary>
                <code>${escapeHtml(artifact.sha256)}</code>
              </details>
            </article>`;
}

function renderInstallationNote() {
  return `          <aside class="installation-note" aria-labelledby="installation-title">
            <h3 id="installation-title">Before you install</h3>
            <p>
              These installers support ARM64 computers only. The macOS app has an ad-hoc seal and is
              not notarized; the Windows and Linux installers are unsigned. Gatekeeper or SmartScreen
              may ask for your approval. On macOS, follow <code>Read me first - Open Varynth.txt</code>
              in the disk image.
            </p>
            <p>
              Review the <a href="${sourceUrl}">source</a> and compare the SHA-256 checksum before
              running a download. The MIT license provides Varynth as-is, without warranty.
            </p>
          </aside>
`;
}

function renderOtherReleases() {
  return `        <section class="section" aria-labelledby="other-releases">
          <h2 id="other-releases">Looking for another version?</h2>
          <p>Every published version, its installers and its changes are listed on GitHub.</p>
          <p><a href="${sourceUrl}/releases">Browse all releases <span aria-hidden="true">↗</span></a></p>
        </section>`;
}

function findRegion(page, name) {
  const start = `<!-- varynth:${name}:start -->`;
  const end = `<!-- varynth:${name}:end -->`;
  const startIndex = page.indexOf(start);
  const endIndex = page.indexOf(end);
  if (
    startIndex < 0 ||
    endIndex < startIndex ||
    page.indexOf(start, startIndex + 1) >= 0 ||
    page.indexOf(end, endIndex + 1) >= 0
  ) {
    throw new Error(`The landing page must contain exactly one ${name} region.`);
  }
  return { startIndex: startIndex + start.length, endIndex };
}

function replaceRegion(page, name, content) {
  const { startIndex, endIndex } = findRegion(page, name);
  const indentation = /\n([ \t]*)$/u.exec(page.slice(0, endIndex))?.[1] ?? '';
  return `${page.slice(0, startIndex)}\n${content.replace(/^\s+/u, indentation)}\n${indentation}${page.slice(endIndex)}`;
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
