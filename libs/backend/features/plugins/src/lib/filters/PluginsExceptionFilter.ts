import { Catch, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import {
  ProblemDetailException,
  ProblemDetailExceptionFilter,
} from '@pixel-brewery/archipel-platform-core';
import { PluginError } from '../domain/PluginError.js';

@Catch(PluginError)
export class PluginsExceptionFilter implements ExceptionFilter<PluginError> {
  private readonly _problems = new ProblemDetailExceptionFilter();
  public catch(error: PluginError, host: ArgumentsHost): void {
    this._problems.catch(
      new ProblemDetailException(error.status, {
        title: 'Local plugin operation failed',
        detail: error.message,
        code: error.code,
      }),
      host,
    );
  }
}
