import {
  transactionalQuery,
  type IRepositoryQuery,
} from '@pixel-brewery/archipel-platform-database';
import type { LocalPlugin, Prisma } from '@prisma/client';
import type { IPluginInspection } from '../domain/ILocalPlugin.js';
import { PluginError } from '../domain/PluginError.js';

export class PluginQueryFactory {
  public static list(): IRepositoryQuery<Prisma.LocalPluginDelegate, LocalPlugin[]> {
    return {
      name: 'plugins.list',
      run: (model) => model.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: 64 }),
    };
  }
  public static get(id: string): IRepositoryQuery<Prisma.LocalPluginDelegate, LocalPlugin | null> {
    return { name: 'plugins.get', run: (model) => model.findUnique({ where: { id } }) };
  }
  public static install(inspection: IPluginInspection) {
    return transactionalQuery('plugins.install', async (transaction) => {
      const same = await transaction.localPlugin.findUnique({
        where: { fingerprint: inspection.fingerprint },
      });
      if (same) return { plugin: same, changed: false };
      const version = await transaction.localPlugin.findUnique({
        where: {
          pluginId_version: {
            pluginId: inspection.package.manifest.id,
            version: inspection.package.manifest.version,
          },
        },
      });
      if (version)
        throw new PluginError(
          'PLUGIN_VERSION_IMMUTABLE',
          'This plugin version already has different immutable content.',
          409,
        );
      const used = new Set(
        (await transaction.localPlugin.findMany({ select: { slot: true }, take: 64 })).map(
          (row) => row.slot,
        ),
      );
      const slot = Array.from({ length: 64 }, (_value, index) => index).find(
        (index) => !used.has(index),
      );
      if (slot === undefined)
        throw new PluginError(
          'PLUGIN_CAPACITY',
          'The local package limit of 64 includes removed packages.',
          409,
        );
      const plugin = await transaction.localPlugin.create({
        data: {
          slot,
          pluginId: inspection.package.manifest.id,
          version: inspection.package.manifest.version,
          manifest: inspection.package.manifest,
          source: inspection.package.source,
          fingerprint: inspection.fingerprint,
        },
      });
      return { plugin, changed: true };
    });
  }
  public static state(id: string, action: 'enable' | 'disable' | 'remove' | 'restore') {
    return transactionalQuery('plugins.state', async (transaction) => {
      const current = await transaction.localPlugin.findUnique({ where: { id } });
      if (!current)
        throw new PluginError('PLUGIN_NOT_FOUND', 'The local plugin was not found.', 404);
      if (action === 'restore' && !current.removedAt) return { plugin: current, changed: false };
      if (current.removedAt && (action === 'enable' || action === 'disable'))
        throw new PluginError(
          'PLUGIN_REMOVED',
          'Restore the package before changing its enabled state.',
          409,
        );
      const data = {
        ...(action === 'enable' ? { enabled: true } : { enabled: false }),
        ...(action === 'remove' ? { removedAt: current.removedAt ?? new Date() } : {}),
        ...(action === 'restore' ? { removedAt: null } : {}),
      };
      if (
        data.enabled === current.enabled &&
        (data.removedAt === undefined || data.removedAt?.getTime() === current.removedAt?.getTime())
      )
        return { plugin: current, changed: false };
      const plugin = await transaction.localPlugin.update({ where: { id }, data });
      return { plugin, changed: true };
    });
  }
}
