import type { PluginManifest, PluginPackage } from './PluginPackage.js';
import type { DesignDocument } from '@varynth/backend-projects';

export interface ILocalPlugin {
  readonly schemaVersion: PluginPackage['schemaVersion'];
  readonly id: string;
  readonly manifest: PluginManifest;
  readonly source: string;
  readonly fingerprint: string;
  readonly enabled: boolean;
  readonly removedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
export interface IPluginInspection {
  readonly package: PluginPackage;
  readonly fingerprint: string;
}
export interface IPluginProposal {
  readonly projectId: string;
  readonly baseRevision: number;
  readonly document: DesignDocument;
  readonly message: string;
}
