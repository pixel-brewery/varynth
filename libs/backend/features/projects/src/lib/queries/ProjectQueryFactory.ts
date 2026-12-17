// #region Imports
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { Prisma } from '@prisma/client';
import {
  transactionalQuery,
  type IRepositoryQuery,
} from '@pixel-brewery/archipel-platform-database';
import type { ProjectDelegate } from '@varynth/backend-database';
import { parseDesignDocument, remapBlobReferences } from '../../domain/index.js';
import type { DesignDocument } from '../../domain/index.js';
import type { IArchiveArtifacts, IImportArtifact } from '../../importers/ImportTypes.js';
import type { IProject } from '../models/entities/IProject.js';
import type { IProjectState } from '../models/entities/IProjectState.js';
import type { IProjectFilter } from '../models/entities/IProjectFilter.js';
import type { IProjectCommit } from '../models/entities/IProjectCommit.js';
import type { IProjectMutationResult } from '../models/entities/IProjectMutationResult.js';
import type { IRevisionState } from '../models/entities/IRevisionState.js';
import type { IRevisionPage } from '../models/entities/IRevisionPage.js';
import { ProjectError } from '../models/errors/ProjectError.js';
import type { IProjectArtifact } from '../models/entities/IProjectArtifact.js';
// #endregion

async function readState(
  transaction: Prisma.TransactionClient,
  id: string,
): Promise<IProjectState> {
  const project = await transaction.project.findUnique({ where: { id } });
  if (!project) throw new ProjectError('PROJECT_NOT_FOUND', 'The project was not found.', 404);
  const revision = await transaction.revision.findUnique({
    where: { projectId_number: { projectId: id, number: project.currentRevision } },
  });
  if (!revision)
    throw new ProjectError('PROJECT_STATE_INVALID', 'The saved project head is unavailable.', 409);
  return { ...project, document: parseDesignDocument(revision.snapshot) };
}

function assertExpected(project: IProject, expectedRevision: number): void {
  if (project.currentRevision !== expectedRevision)
    throw new ProjectError(
      'REVISION_CONFLICT',
      'The project changed. Reload it before saving again.',
      409,
    );
}

function assertWritable(project: IProject, proposal?: IProjectCommit): void {
  const restoreOnly =
    proposal?.metadata?.archived === false &&
    proposal.metadata.name === undefined &&
    proposal.metadata.namespace === undefined;
  if (project.archivedAt && !restoreOnly)
    throw new ProjectError(
      'PROJECT_ARCHIVED',
      'Restore the archived project before changing it.',
      409,
    );
}

async function verifyReferences(
  transaction: Prisma.TransactionClient,
  projectId: string,
  document: DesignDocument,
): Promise<void> {
  const select = { id: true, name: true, mediaType: true, sha256: true };
  const [assets, originals] = await Promise.all([
    transaction.asset.findMany({
      where: { projectId, id: { in: document.assetRefs.map((entry) => entry.id) } },
      select,
    }),
    transaction.originalImport.findMany({
      where: { projectId, id: { in: document.sourceRefs.map((entry) => entry.id) } },
      select,
    }),
  ]);
  const verify = (references: DesignDocument['assetRefs'], records: typeof assets): void => {
    const byId = new Map(records.map((record) => [record.id, record]));
    for (const reference of references) {
      const stored = byId.get(reference.id);
      if (
        !stored ||
        stored.sha256 !== reference.sha256 ||
        stored.name !== reference.path ||
        stored.mediaType !== reference.mediaType
      ) {
        throw new ProjectError(
          'INVALID_BLOB_REFERENCE',
          'A referenced file is missing, changed or belongs to another project.',
        );
      }
    }
  };
  verify(document.assetRefs, assets);
  verify(document.sourceRefs, originals);
}

async function insertArtifacts(
  transaction: Prisma.TransactionClient,
  projectId: string,
  proposal: IProjectCommit,
): Promise<void> {
  if (!proposal.imported) return;
  if (proposal.imported.originals.length) {
    await transaction.originalImport.createMany({
      data: proposal.imported.originals.map((artifact) => ({
        id: artifact.id,
        projectId,
        name: artifact.path,
        mediaType: artifact.mediaType,
        profile: proposal.importFormat ?? 'varynth',
        sha256: artifact.sha256,
        bytes: Uint8Array.from(artifact.bytes),
      })),
    });
  }
  if (proposal.imported.assets.length) {
    await transaction.asset.createMany({
      data: proposal.imported.assets.map((artifact) => ({
        id: artifact.id,
        projectId,
        name: artifact.path,
        mediaType: artifact.mediaType,
        sha256: artifact.sha256,
        bytes: Uint8Array.from(artifact.bytes),
      })),
    });
  }
}

async function readArtifacts(
  transaction: Prisma.TransactionClient,
  projectId: string,
  document: DesignDocument,
): Promise<IArchiveArtifacts> {
  await verifyReferences(transaction, projectId, document);
  const originals = await transaction.originalImport.findMany({
    where: { projectId, id: { in: document.sourceRefs.map((entry) => entry.id) } },
  });
  const assets = await transaction.asset.findMany({
    where: { projectId, id: { in: document.assetRefs.map((entry) => entry.id) } },
  });
  const artifact = (record: {
    id: string;
    name: string;
    mediaType: string;
    sha256: string;
    bytes: Uint8Array;
  }): IImportArtifact => ({
    id: record.id,
    path: record.name,
    mediaType: record.mediaType,
    sha256: record.sha256,
    bytes: Uint8Array.from(record.bytes),
  });
  return { originals: originals.map(artifact), assets: assets.map(artifact) };
}

/** Typed query definitions; this is the only feature owner that touches Prisma. */
export class ProjectQueryFactory {
  // #region Methods
  public static list(filter: IProjectFilter): IRepositoryQuery<ProjectDelegate, IProject[]> {
    return {
      name: 'projects.list',
      run: (model) =>
        model.findMany({
          where: {
            ...(filter.filter === 'active'
              ? { archivedAt: null }
              : filter.filter === 'archived'
                ? { archivedAt: { not: null } }
                : {}),
            ...(filter.q
              ? {
                  OR: [
                    { name: { contains: filter.q, mode: 'insensitive' } },
                    { namespace: { contains: filter.q, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          take: filter.limit,
        }),
    };
  }

  public static get(id: string) {
    return transactionalQuery('projects.get', (transaction) => readState(transaction, id));
  }

  public static create(name: string, namespace: string, document: DesignDocument) {
    return transactionalQuery('projects.create', async (transaction): Promise<IProjectState> => {
      const project = await transaction.project.create({
        data: { name, namespace, currentRevision: 1 },
      });
      await verifyReferences(transaction, project.id, document);
      await transaction.revision.create({
        data: { projectId: project.id, number: 1, message: 'Project created.', snapshot: document },
      });
      return { ...project, document };
    });
  }

  /** One compare-and-swap for manual, token, import, AI and plugin proposals. */
  public static commit(id: string, expectedRevision: number, proposal: IProjectCommit) {
    return transactionalQuery(
      'projects.commit',
      async (transaction): Promise<IProjectMutationResult> => {
        const current = await readState(transaction, id);
        assertExpected(current, expectedRevision);
        assertWritable(current, proposal);
        const document = proposal.document ?? current.document;
        const name = proposal.metadata?.name ?? current.name;
        const namespace = proposal.metadata?.namespace ?? current.namespace;
        const archivedAt =
          proposal.metadata?.archived === undefined
            ? current.archivedAt
            : proposal.metadata.archived
              ? (current.archivedAt ?? new Date())
              : null;
        await insertArtifacts(transaction, id, proposal);
        await verifyReferences(transaction, id, document);
        if (
          proposal.skipUnchanged &&
          !proposal.imported &&
          name === current.name &&
          namespace === current.namespace &&
          archivedAt?.getTime() === current.archivedAt?.getTime() &&
          isDeepStrictEqual(document, current.document)
        ) {
          return { project: current, changed: false };
        }
        const next = expectedRevision + 1;
        const moved = await transaction.project.updateMany({
          where: { id, currentRevision: expectedRevision },
          data: { name, namespace, archivedAt, currentRevision: next },
        });
        if (moved.count !== 1)
          throw new ProjectError(
            'REVISION_CONFLICT',
            'The project changed. Reload it before saving again.',
            409,
          );
        await transaction.revision.create({
          data: {
            projectId: id,
            number: next,
            message: proposal.message,
            label: proposal.label ?? null,
            snapshot: document,
          },
        });
        return { project: await readState(transaction, id), changed: true };
      },
    );
  }

  public static duplicate(id: string, expectedRevision: number, name?: string, namespace?: string) {
    return transactionalQuery('projects.duplicate', async (transaction): Promise<IProjectState> => {
      const source = await readState(transaction, id);
      assertExpected(source, expectedRevision);
      assertWritable(source);
      const originals = await readArtifacts(transaction, id, source.document);
      const assets: Record<string, string> = {};
      const sources: Record<string, string> = {};
      for (const artifact of originals.assets) assets[artifact.id] = randomUUID();
      for (const artifact of originals.originals) sources[artifact.id] = randomUUID();
      const document = remapBlobReferences(source.document, { assets, sources });
      const project = await transaction.project.create({
        data: {
          name: name ?? `${source.name.slice(0, 190)} (copy)`,
          namespace: namespace ?? source.namespace,
        },
      });
      await insertArtifacts(transaction, project.id, {
        message: 'Project duplicated.',
        importFormat: 'varynth',
        imported: {
          document,
          diagnostics: [],
          originals: originals.originals.map((artifact) => ({
            ...artifact,
            id: sources[artifact.id]!,
          })),
          assets: originals.assets.map((artifact) => ({ ...artifact, id: assets[artifact.id]! })),
        },
      });
      await verifyReferences(transaction, project.id, document);
      await transaction.revision.create({
        data: {
          projectId: project.id,
          number: 1,
          message: 'Project duplicated.',
          snapshot: document,
        },
      });
      return { ...project, document };
    });
  }

  public static delete(id: string, expectedRevision: number) {
    return transactionalQuery('projects.delete', async (transaction): Promise<IProject> => {
      const project = await transaction.project.findUnique({ where: { id } });
      if (!project) throw new ProjectError('PROJECT_NOT_FOUND', 'The project was not found.', 404);
      assertExpected(project, expectedRevision);
      if (!project.archivedAt)
        throw new ProjectError(
          'PROJECT_NOT_ARCHIVED',
          'Archive the project before deleting it permanently.',
          409,
        );

      // Lock the parent under both conditions before removing any children. A
      // concurrent restore must win this gate or wait until deletion commits.
      const locked = await transaction.project.updateMany({
        where: { id, currentRevision: expectedRevision, archivedAt: { not: null } },
        data: { currentRevision: expectedRevision },
      });
      if (locked.count !== 1)
        throw new ProjectError(
          'REVISION_CONFLICT',
          'The project changed. Reload it before deleting it.',
          409,
        );
      await transaction.revision.deleteMany({ where: { projectId: id } });
      await transaction.originalImport.deleteMany({ where: { projectId: id } });
      await transaction.asset.deleteMany({ where: { projectId: id } });
      await transaction.project.delete({ where: { id } });
      return project;
    });
  }

  public static revisions(id: string, limit: number, before?: number) {
    return transactionalQuery('projects.revisions', async (transaction): Promise<IRevisionPage> => {
      if (!(await transaction.project.findUnique({ where: { id }, select: { id: true } })))
        throw new ProjectError('PROJECT_NOT_FOUND', 'The project was not found.', 404);
      const records = await transaction.revision.findMany({
        where: { projectId: id, ...(before ? { number: { lt: before } } : {}) },
        orderBy: { number: 'desc' },
        take: limit + 1,
        select: {
          id: true,
          projectId: true,
          number: true,
          label: true,
          message: true,
          createdAt: true,
        },
      });
      const items = records.slice(0, limit);
      return { items, nextBefore: records.length > limit ? (items.at(-1)?.number ?? null) : null };
    });
  }

  public static revision(id: string, number: number) {
    return transactionalQuery('projects.revision', async (transaction): Promise<IRevisionState> => {
      const revision = await transaction.revision.findUnique({
        where: { projectId_number: { projectId: id, number } },
      });
      if (!revision)
        throw new ProjectError('REVISION_NOT_FOUND', 'The project revision was not found.', 404);
      const { snapshot, ...metadata } = revision;
      return { ...metadata, document: parseDesignDocument(snapshot) };
    });
  }

  public static archive(id: string, number?: number) {
    return transactionalQuery('projects.archive', async (transaction) => {
      const project = await readState(transaction, id);
      const revision = number ?? project.currentRevision;
      const stored = await transaction.revision.findUnique({
        where: { projectId_number: { projectId: id, number: revision } },
      });
      if (!stored)
        throw new ProjectError('REVISION_NOT_FOUND', 'The project revision was not found.', 404);
      const document = parseDesignDocument(stored.snapshot);
      return {
        project,
        revision,
        document,
        artifacts: await readArtifacts(transaction, id, document),
      };
    });
  }

  public static artifact(
    id: string,
    revision: number,
    kind: 'asset' | 'original',
    artifactId: string,
  ) {
    return transactionalQuery(
      'projects.artifact',
      async (transaction): Promise<IProjectArtifact> => {
        const saved = await transaction.revision.findUnique({
          where: { projectId_number: { projectId: id, number: revision } },
        });
        if (!saved)
          throw new ProjectError('REVISION_NOT_FOUND', 'The project revision was not found.', 404);
        const document = parseDesignDocument(saved.snapshot);
        const reference = (kind === 'asset' ? document.assetRefs : document.sourceRefs).find(
          (entry) => entry.id === artifactId,
        );
        if (!reference)
          throw new ProjectError(
            'ARTIFACT_NOT_REFERENCED',
            'The file is not referenced by this project revision.',
            404,
          );
        const record =
          kind === 'asset'
            ? await transaction.asset.findFirst({ where: { id: artifactId, projectId: id } })
            : await transaction.originalImport.findFirst({
                where: { id: artifactId, projectId: id },
              });
        if (
          !record ||
          record.name !== reference.path ||
          record.mediaType !== reference.mediaType ||
          record.sha256 !== reference.sha256 ||
          createHash('sha256').update(record.bytes).digest('hex') !== reference.sha256
        ) {
          throw new ProjectError(
            'ARTIFACT_INTEGRITY',
            'The preserved file is missing or failed its integrity check.',
            409,
          );
        }
        return {
          name: record.name,
          mediaType: record.mediaType,
          sha256: record.sha256,
          bytes: Uint8Array.from(record.bytes),
          image: null,
        };
      },
    );
  }
  // #endregion
}
