// #region Imports
import { Catch, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import {
  ProblemDetailException,
  ProblemDetailExceptionFilter,
} from '@pixel-brewery/archipel-platform-core';
import { DesignDomainError } from '../../domain/index.js';
import { ProjectError } from '../models/errors/ProjectError.js';
// #endregion

/** Keeps domain failures safe while reusing the application's problem transport. */
@Catch(ProjectError, DesignDomainError)
export class ProjectsExceptionFilter implements ExceptionFilter<ProjectError | DesignDomainError> {
  // #region Fields
  private readonly _problems = new ProblemDetailExceptionFilter();
  // #endregion

  // #region Methods
  public catch(error: ProjectError | DesignDomainError, host: ArgumentsHost): void {
    this._problems.catch(
      new ProblemDetailException(error instanceof ProjectError ? error.status : 422, {
        title: 'Project operation failed',
        detail: error.message,
        code: error.code,
      }),
      host,
    );
  }
  // #endregion
}
