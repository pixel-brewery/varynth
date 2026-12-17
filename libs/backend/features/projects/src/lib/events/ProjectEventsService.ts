// #region Imports
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Subject, type Observable } from 'rxjs';
import type { IProjectInvalidation } from './IProjectInvalidation.js';
// #endregion

/** Supplies the feature's one post-commit stream to the shared SSE composition. */
@Injectable()
export class ProjectEventsService implements OnModuleDestroy {
  // #region Fields
  private readonly _events = new Subject<IProjectInvalidation>();
  // #endregion

  // #region Properties
  public readonly events$: Observable<IProjectInvalidation> = this._events.asObservable();
  // #endregion

  // #region Methods
  public publish(event: IProjectInvalidation): void {
    this._events.next(event);
  }

  public onModuleDestroy(): void {
    this._events.complete();
  }
  // #endregion
}
