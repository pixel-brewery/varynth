// #region Imports
import { Inject, Injectable } from '@nestjs/common';
import {
  DatabaseService,
  type ProjectDelegate,
  type ProjectModel,
} from '@varynth/backend-database';
import {
  RepositoryBase,
  type DelegateArgs,
  type DelegateReturnTypes,
} from '@pixel-brewery/archipel-platform-database';
// #endregion

/** Owns project queries and multi-model transactional orchestration. */
@Injectable()
export class ProjectsRepository extends RepositoryBase<
  ProjectDelegate,
  DelegateArgs<ProjectDelegate>,
  DelegateReturnTypes<ProjectDelegate>,
  ProjectModel
> {
  // #region Ctor
  public constructor(@Inject(DatabaseService) database: DatabaseService) {
    super(database, database.project);
  }
  // #endregion
}
