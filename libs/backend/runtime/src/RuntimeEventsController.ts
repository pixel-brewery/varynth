// #region Imports
import { Controller, Inject, Req, Sse, type MessageEvent } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';
import type { Observable } from 'rxjs';
import { RuntimeEventsService } from './RuntimeEventsService.js';
// #endregion

/**
 * Declares the sole authenticated browser/desktop event stream.
 *
 * Runtime transport and session lifecycle remain independent of feature payloads.
 *
 * @public
 */
@ApiExcludeController()
@Controller()
export class RuntimeEventsController {
  // #region Ctor

  /**
   * Connects the declared endpoint to its runtime-owned stream lifecycle.
   *
   * @param events - Session-scoped event transport owner.
   * @public
   */
  public constructor(
    @Inject(RuntimeEventsService) private readonly _events: RuntimeEventsService,
  ) {}
  // #endregion

  // #region Methods

  /**
   * Observes committed invalidations through the authenticated local session.
   *
   * @param request - Request admitted by the existing local access owner.
   * @returns The established non-replaying SSE stream.
   * @public
   */
  @Sse('events')
  public events(@Req() request: Request): Observable<MessageEvent> {
    return this._events.observe(request);
  }
  // #endregion
}
