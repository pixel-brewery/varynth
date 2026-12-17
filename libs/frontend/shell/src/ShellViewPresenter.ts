import { computed, inject, Injectable } from '@angular/core';
import { NavigationEnd, PRIMARY_OUTLET, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { asyncCommand, command, ViewPresenter } from '@pixel-brewery/presenter-angular';
import {
  HostInfo,
  ThemePreferences,
  WorkspaceContext,
  ServerEventsService,
} from '@varynth/frontend-core';
import { ComponentPromotion } from './ComponentPromotion';
import { shellLoc } from './locale/de';
interface IShellNavigationItem {
  name: string;
  path: string;
  icon: string;
  active: boolean;
  count?: number;
}
const projectPages = [
  { section: 'overview', name: shellLoc.overview, icon: 'folder-open' },
  { section: 'tokens', name: shellLoc.tokens, icon: 'stop' },
  { section: 'themes', name: shellLoc.themes, icon: 'contrast' },
  { section: 'components', name: shellLoc.components, icon: 'choose-columns' },
  { section: 'assets', name: shellLoc.assets, icon: 'image' },
  { section: 'documentation', name: shellLoc.documentation, icon: 'code' },
  { section: 'versions', name: shellLoc.versions, icon: 'restore' },
  { section: 'settings', name: shellLoc.projectSettings, icon: 'settings' },
] as const;
@Injectable()
export class ShellViewPresenter extends ViewPresenter {
  private readonly _router = inject(Router);
  private readonly _context = inject(WorkspaceContext);
  private readonly _theme = inject(ThemePreferences);
  private readonly _host = inject(HostInfo);
  private readonly _events = inject(ServerEventsService);
  private readonly _promotion = inject(ComponentPromotion);
  private readonly _url = toSignal(
    this._router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this._router.url),
    ),
    { initialValue: this._router.url },
  );
  private readonly _route = computed(() => this._router.parseUrl(this._url()));
  private readonly _breadcrumbProject = computed(() => {
    const project = this._context.selected();
    const segments = this._route().root.children[PRIMARY_OUTLET]?.segments;
    if (
      !project ||
      !segments ||
      segments.length < 3 ||
      segments[0]?.path !== 'projects' ||
      segments[1]?.path !== project.id
    )
      return null;
    return { label: project.name, href: `/projects/${encodeURIComponent(project.id)}/overview` };
  });
  private readonly _navigate = asyncCommand<string>(async (path) => {
    await this._router.navigateByUrl(path);
  });
  private readonly _toggle = command<void>(() => this._theme.toggle());
  private readonly _dismiss = command<void>(() => this._promotion.dismiss());
  private readonly _retryEvents = command<void>(
    () => this._events.retry(),
    computed(() => this._events.status() === 'disconnected'),
  );
  private readonly _projectNav = computed(() => {
    const project = this._context.selected();
    return project
      ? projectPages.map((item) => ({
          name: item.name,
          path: `/projects/${project.id}/${item.section}`,
          icon: item.icon,
          active: this._url().split('?')[0] === `/projects/${project.id}/${item.section}`,
          count: project.counts?.[item.section],
        }))
      : [];
  });
  private readonly _projectGroups = computed<
    readonly { nested: boolean; items: readonly IShellNavigationItem[] }[]
  >(() => {
    const items = this._projectNav();
    const navigation = this._context.navigation();
    if (!navigation || !navigation.items.length) return [{ nested: false, items }];
    return [
      { nested: false, items: items.slice(0, 2) },
      {
        nested: true,
        items: navigation.items.map((item) => ({
          name: item.label,
          path: item.href,
          icon: item.icon,
          active: item.active,
          count: item.count,
        })),
      },
      { nested: false, items: items.slice(2) },
    ];
  });
  private readonly _navigationNote = computed(() => this._context.navigation()?.note ?? null);
  private readonly _globalNav = computed(() => {
    const path = this._url().split('?')[0];
    const creating = path === '/projects/new';
    const importing =
      creating && new URLSearchParams(this._url().split('?')[1]).get('next') === 'import';
    const project = this._context.selected();
    const importPath = project ? `/projects/${project.id}/import` : '/projects/new?next=import';
    return [
      {
        name: shellLoc.projects,
        path: '/projects',
        icon: 'folder',
        active: path === '/projects' || (creating && !importing),
      },
      {
        name: shellLoc.import,
        path: importPath,
        icon: 'import',
        active: importing || (!!project && path === importPath),
      },
    ];
  });
  private readonly _extras = computed(() =>
    [
      { name: shellLoc.connections, path: '/connections', icon: 'link' },
      { name: shellLoc.assistant, path: '/assistant', icon: 'sparkle' },
      { name: shellLoc.plugins, path: '/plugins', icon: 'add' },
    ].map((item) => ({ ...item, active: this._url().split('?')[0] === item.path })),
  );
  private readonly _title = computed(() => {
    const path = this._url().split(/[?#]/, 1)[0];
    if (path === '/projects/new')
      return this._route().queryParams['next'] === 'import' ? shellLoc.import : shellLoc.newProject;
    const segments = this._route().root.children[PRIMARY_OUTLET]?.segments;
    if (segments?.[0]?.path === 'projects' && segments.length >= 3) {
      const section = segments[2]?.path;
      return section === 'import'
        ? shellLoc.import
        : (projectPages.find((page) => page.section === section)?.name ?? shellLoc.workspace);
    }
    return (
      [
        ...this._globalNav(),
        ...this._projectNav(),
        ...this._extras(),
        { name: shellLoc.settings, path: '/settings' },
        { name: shellLoc.account, path: '/account' },
        { name: shellLoc.foundations, path: '/foundations' },
      ].find((item) => item.path === path)?.name ?? shellLoc.workspace
    );
  });
  private readonly _ad = computed(() => shellLoc.cards[this._promotion.index()]!);
  public get loc() {
    return shellLoc;
  }
  public get title() {
    return this._title;
  }
  public get breadcrumbProject() {
    return this._breadcrumbProject;
  }
  public get surface() {
    return this._host.surface;
  }
  public get isMacDesktop() {
    return this._host.isMacDesktop;
  }
  public get selected() {
    return this._context.selected;
  }
  public get globalNav() {
    return this._globalNav;
  }
  public get projectNav() {
    return this._projectNav;
  }
  public get projectGroups() {
    return this._projectGroups;
  }
  public get navigationNote() {
    return this._navigationNote;
  }
  public get mode() {
    return this._theme.mode;
  }
  public get workspaceName() {
    return this._theme.workspaceName;
  }
  public get extras() {
    return this._extras;
  }
  public get navigate() {
    return this._navigate;
  }
  public get toggleMode() {
    return this._toggle;
  }
  public get ad() {
    return this._ad;
  }
  public get adVisible() {
    return this._promotion.visible;
  }
  public get dismissAd() {
    return this._dismiss;
  }
  public get eventStatus() {
    return this._events.status;
  }
  public get retryEvents() {
    return this._retryEvents;
  }
  public override initialize(): void {
    if (this.initialized() || this.disposed()) return;
    super.initialize();
    this._events.start();
  }
}
