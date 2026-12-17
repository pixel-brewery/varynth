import { Prisma } from '@prisma/client';
import { transactionalQuery } from '@pixel-brewery/archipel-platform-database';
import { z } from 'zod';
import {
  ProjectFolderJournalSchema,
  type ProjectFolderJournal,
} from '../folders/ProjectFolderJournal.js';
import type { IProjectFolderBinding } from '../models/entities/IProjectFolderBinding.js';
import type { IProjectFolderState } from '../models/entities/IProjectFolderState.js';
import { ProjectError } from '../models/errors/ProjectError.js';

const errorSchema = z
  .strictObject({ code: z.string().min(1).max(80), message: z.string().min(1).max(500) })
  .nullable();

function binding(record: {
  id: string;
  projectId: string;
  path: string;
  syncedRevision: number | null;
  lastError: unknown;
  managedFiles: unknown;
}): IProjectFolderBinding {
  const journal = ProjectFolderJournalSchema.safeParse(record.managedFiles);
  const error = errorSchema.safeParse(record.lastError);
  if (!journal.success || !error.success)
    throw new ProjectError(
      'FOLDER_STATE_INVALID',
      'The saved folder binding is invalid and was preserved.',
      409,
    );
  return {
    id: record.id,
    projectId: record.projectId,
    path: record.path,
    syncedRevision: record.syncedRevision,
    error: error.data,
    journal: journal.data,
  };
}

async function head(transaction: Prisma.TransactionClient, id: string, expectedRevision?: number) {
  const project = await transaction.project.findUnique({ where: { id } });
  if (!project) throw new ProjectError('PROJECT_NOT_FOUND', 'The project was not found.', 404);
  if (expectedRevision !== undefined && project.currentRevision !== expectedRevision)
    throw new ProjectError(
      'REVISION_CONFLICT',
      'The project changed. Reload it before synchronizing.',
      409,
    );
  return project;
}

/** The only folder owner that accesses Prisma; filesystem work never runs in its transactions. */
export class ProjectFolderQueryFactory {
  public static get(projectId: string) {
    return transactionalQuery('projects.folder.get', async (transaction) => {
      const project = await head(transaction, projectId);
      const record = await transaction.projectFolder.findUnique({ where: { projectId } });
      return { project, folder: record ? binding(record) : null };
    });
  }

  public static bind(projectId: string, path: string, expectedRevision: number) {
    return transactionalQuery('projects.folder.bind', async (transaction) => {
      await head(transaction, projectId, expectedRevision);
      const locked = await transaction.project.updateMany({
        where: { id: projectId, currentRevision: expectedRevision },
        data: { currentRevision: expectedRevision },
      });
      if (locked.count !== 1)
        throw new ProjectError(
          'REVISION_CONFLICT',
          'The project changed. Reload it before binding a folder.',
          409,
        );
      const occupied = await transaction.projectFolder.findUnique({ where: { path } });
      if (occupied && occupied.projectId !== projectId)
        throw new ProjectError(
          'FOLDER_ALREADY_BOUND',
          'The selected managed folder is bound to another project.',
          409,
        );
      const current = await transaction.projectFolder.findUnique({ where: { projectId } });
      if (current?.path === path) return binding(current);
      if (current) await transaction.projectFolder.delete({ where: { id: current.id } });
      return binding(
        await transaction.projectFolder.create({
          data: { projectId, path, managedFiles: { version: 1, files: {} } },
        }),
      );
    });
  }

  public static begin(
    id: string,
    projectId: string,
    expectedRevision: number,
    journal: ProjectFolderJournal,
  ) {
    return transactionalQuery('projects.folder.begin', async (transaction) => {
      await head(transaction, projectId, expectedRevision);
      const locked = await transaction.project.updateMany({
        where: { id: projectId, currentRevision: expectedRevision },
        data: { currentRevision: expectedRevision },
      });
      if (locked.count !== 1)
        throw new ProjectError(
          'REVISION_CONFLICT',
          'The project changed. Reload it before synchronizing.',
          409,
        );
      const updated = await transaction.projectFolder.updateMany({
        where: { id, projectId },
        data: { managedFiles: journal, lastError: Prisma.DbNull },
      });
      if (updated.count !== 1)
        throw new ProjectError(
          'FOLDER_BINDING_CHANGED',
          'The folder binding changed. Reload it before synchronizing.',
          409,
        );
    });
  }

  public static complete(id: string, revision: number, files: Record<string, string>) {
    return transactionalQuery('projects.folder.complete', (transaction) =>
      transaction.projectFolder.updateMany({
        where: { id },
        data: {
          syncedRevision: revision,
          lastError: Prisma.DbNull,
          managedFiles: { version: 1, files },
        },
      }),
    );
  }

  public static fail(id: string, error: NonNullable<IProjectFolderState['error']>) {
    return transactionalQuery('projects.folder.fail', (transaction) =>
      transaction.projectFolder.updateMany({ where: { id }, data: { lastError: error } }),
    );
  }

  public static detach(projectId: string) {
    return transactionalQuery('projects.folder.detach', async (transaction) => {
      const project = await head(transaction, projectId);
      const removed = await transaction.projectFolder.deleteMany({ where: { projectId } });
      return { project, changed: removed.count > 0 };
    });
  }

  public static scan(after?: string) {
    return transactionalQuery('projects.folder.scan', async (transaction) => {
      const records = await transaction.projectFolder.findMany({
        ...(after ? { where: { id: { gt: after } } } : {}),
        orderBy: { id: 'asc' },
        take: 32,
        include: { project: { select: { currentRevision: true } } },
      });
      return {
        projectIds: records
          .filter(
            (record) =>
              record.syncedRevision !== record.project.currentRevision ||
              ProjectFolderJournalSchema.safeParse(record.managedFiles).data?.pending,
          )
          .map((record) => record.projectId),
        next: records.length === 32 ? records.at(-1)!.id : undefined,
      };
    });
  }
}
