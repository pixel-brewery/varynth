import { HttpErrorResponse } from '@angular/common/http';
import { from, map, of, type Observable } from 'rxjs';
import type { IApiFailure } from '@pixel-brewery/ngpel-core';

function failure(error: unknown, body: unknown): IApiFailure {
  const status = error instanceof HttpErrorResponse ? error.status : 0;
  let data: unknown = body;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      data = null;
    }
  }
  const object = typeof data === 'object' && data !== null ? data : {};
  return {
    success: false,
    status,
    problem: {
      status,
      title:
        'title' in object && typeof object.title === 'string'
          ? object.title
          : 'Request unavailable',
      detail:
        'detail' in object && typeof object.detail === 'string'
          ? object.detail
          : 'The local service could not complete the request.',
      ...('code' in object && typeof object.code === 'string' ? { code: object.code } : {}),
    },
  };
}
/** Decodes JSON Problem Details consistently for JSON and binary operations. */
export function toApiFailure(error: unknown): Observable<IApiFailure> {
  const body: unknown = error instanceof HttpErrorResponse ? error.error : null;
  return body instanceof Blob
    ? from(body.text().catch(() => '')).pipe(map((text) => failure(error, text)))
    : of(failure(error, body));
}
