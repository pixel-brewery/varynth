import { Catch, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import {
  ProblemDetailException,
  ProblemDetailExceptionFilter,
} from '@pixel-brewery/archipel-platform-core';
import { AssistanceError } from '../models/AssistanceError.js';

@Catch(AssistanceError)
export class AssistanceExceptionFilter implements ExceptionFilter<AssistanceError> {
  private readonly _problems = new ProblemDetailExceptionFilter();
  public catch(error: AssistanceError, host: ArgumentsHost): void {
    this._problems.catch(
      new ProblemDetailException(error.status, {
        title: 'Assistance operation failed',
        detail: error.message,
        code: error.code,
      }),
      host,
    );
  }
}
