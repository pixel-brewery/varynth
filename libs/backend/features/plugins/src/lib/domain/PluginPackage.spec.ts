import { describe, expect, it } from 'vitest';
import { inspectPackage } from './PluginPackage.js';

function packet(source = 'export default document => ({ document });') {
  return {
    schemaVersion: 1,
    manifest: {
      id: 'test.local.transform',
      version: '1.0.0',
      name: 'Test transform',
      description: '',
      apiVersion: 1,
      kind: 'transform',
      permissions: ['project:read', 'proposal:write'],
    },
    source,
  };
}

describe('inspectPackage', () => {
  it('treats source as inert data and binds its bytes, metadata and permission set to the fingerprint', () => {
    const source =
      'globalThis.__varynth_plugin_executed = true; throw new Error("must never run in Node");';
    const first = inspectPackage(packet(source));
    expect(Reflect.get(globalThis, '__varynth_plugin_executed')).toBeUndefined();
    const reordered = packet(source);
    reordered.manifest.permissions.reverse();
    expect(inspectPackage(reordered).fingerprint).toBe(first.fingerprint);
    expect(inspectPackage(packet(`${source}\n`)).fingerprint).not.toBe(first.fingerprint);
    expect(first.package.source).toBe(source);
  });
  it('enforces UTF-8 source size, exact capabilities and the supported SDK version', () => {
    expect(() => inspectPackage(packet('a'.repeat(262_144)))).not.toThrow();
    expect(() => inspectPackage(packet('ä'.repeat(200_000)))).toThrow();
    for (const permissions of [
      ['project:read'],
      ['project:read', 'project:read'],
      ['project:read', 'network'],
      ['project:read', 'proposal:write', 'native:execute'],
    ]) {
      const value = packet();
      value.manifest.permissions = permissions;
      expect(() => inspectPackage(value)).toThrow();
    }
    expect(() => inspectPackage({ ...packet(), schemaVersion: 2 })).toThrow();
    expect(() => inspectPackage({ ...packet(), npm: 'untrusted' })).toThrow();
    const wrongRole = packet();
    wrongRole.manifest.kind = 'exporter';
    expect(() => inspectPackage(wrongRole)).toThrow();
  });
});
