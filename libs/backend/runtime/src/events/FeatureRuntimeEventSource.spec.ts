import { describe, expect, it } from 'vitest';
import { ProjectEventsService } from '@varynth/backend-projects';
import { PluginEventsService } from '@varynth/backend-plugins';
import type { IRuntimeInvalidation } from './IRuntimeInvalidation.js';
import { FeatureRuntimeEventSource } from './FeatureRuntimeEventSource.js';

describe('runtime assembly event adapter', () => {
  it('preserves both committed feature envelopes and releases producer subscriptions', () => {
    const projects = new ProjectEventsService();
    const plugins = new PluginEventsService();
    const source = new FeatureRuntimeEventSource(projects, plugins);
    const received: IRuntimeInvalidation[] = [];
    const subscription = source.events.subscribe((event) => received.push(event));
    const project = {
      type: 'projects.invalidated',
      projectId: 'fixture-project',
      revision: 2,
      reason: 'revision',
    } as const;
    const plugin = {
      type: 'plugins.invalidated',
      pluginId: 'fixture-plugin',
      reason: 'state',
    } as const;

    projects.publish(project);
    plugins.publish(plugin);

    expect(received).toEqual([
      { action: 'projects:invalidated', payload: project },
      { action: 'plugins:invalidated', payload: plugin },
    ]);
    subscription.unsubscribe();
    projects.publish({ ...project, revision: 3 });
    expect(received).toHaveLength(2);
    projects.onModuleDestroy();
    plugins.onModuleDestroy();
  });
});
