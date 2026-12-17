import { randomUUID } from 'node:crypto';
import type { IAiInstance, IAiProfile } from '@pixel-brewery/synapse-core';
import { ProfileSessionStoreBase } from '@pixel-brewery/synapse-runtime';

/** API-key credential generations are volatile, just like the corresponding secrets. */
export class SessionProfileStore extends ProfileSessionStoreBase {
  private readonly _generations = new Map<string, string>();
  public override async bind(instance: IAiInstance): Promise<string | undefined> {
    return this.read(instance.profile);
  }
  public override async read(profile: IAiProfile): Promise<string | undefined> {
    return this._generations.get(profile.id);
  }
  public override async advance(profile: IAiProfile): Promise<string> {
    const generation = randomUUID();
    this._generations.set(profile.id, generation);
    return generation;
  }
}
