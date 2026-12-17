// #region Imports
import { Inject, Injectable } from '@nestjs/common';
import { PluginEventsService } from '@varynth/backend-plugins';
import { ProjectEventsService } from '@varynth/backend-projects';
import { map, merge, type Observable } from 'rxjs';
import type { IRuntimeInvalidation } from './IRuntimeInvalidation.js';
import { RuntimeEventSource } from './RuntimeEventSource.js';
// #endregion

/**
 * Adapts the two actual feature producers at the application assembly boundary.
 *
 * Runtime stream lifecycle depends only on its port; feature payloads/wire actions
 * remain unchanged. Features depend on core/database and never on runtime assembly.
 *
 * @public
 */
@Injectable()
export class FeatureRuntimeEventSource extends RuntimeEventSource {
  // #region Fields
  private readonly _events: Observable<IRuntimeInvalidation>;
  // #endregion

  // #region Ctor

  /**
   * Composes post-commit streams without adding polling, replay or business mutations.
   *
   * @param projects - Public project invalidation producer.
   * @param plugins - Public plugin invalidation producer.
   * @public
   */
  public constructor(
    @Inject(ProjectEventsService) projects: ProjectEventsService,
    @Inject(PluginEventsService) plugins: PluginEventsService,
  ) {
    super();
    this._events = merge(
      projects.events$.pipe(
        map((payload): IRuntimeInvalidation => ({ action: 'projects:invalidated', payload })),
      ),
      plugins.events$.pipe(
        map((payload): IRuntimeInvalidation => ({ action: 'plugins:invalidated', payload })),
      ),
    );
  }

  // #endregion

  // #region Properties

  /** @inheritdoc */
  public get events(): Observable<IRuntimeInvalidation> {
    return this._events;
  }

  // #endregion
}
