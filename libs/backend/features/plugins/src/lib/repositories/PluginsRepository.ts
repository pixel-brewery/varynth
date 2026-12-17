import { Inject, Injectable } from '@nestjs/common';
import { DatabaseService } from '@varynth/backend-database';
import {
  RepositoryBase,
  type DelegateArgs,
  type DelegateReturnTypes,
} from '@pixel-brewery/archipel-platform-database';
import type { LocalPlugin, Prisma } from '@prisma/client';

@Injectable()
export class PluginsRepository extends RepositoryBase<
  Prisma.LocalPluginDelegate,
  DelegateArgs<Prisma.LocalPluginDelegate>,
  DelegateReturnTypes<Prisma.LocalPluginDelegate>,
  LocalPlugin
> {
  public constructor(@Inject(DatabaseService) database: DatabaseService) {
    super(database, database.localPlugin);
  }
}
