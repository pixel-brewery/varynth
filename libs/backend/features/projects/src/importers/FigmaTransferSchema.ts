import { z } from 'zod';
import { JsonObjectSchema, JsonValueSchema } from '../domain/index.js';
import { FIGMA_TRANSFER_LIMITS } from './FigmaTransferLimits.js';

const id = z.string().min(1).max(160);
const mode = z.looseObject({ id, name: z.string().min(1).max(160) });

/** Versioned external data contract. Unknown JSON fields remain in the preserved original manifest. */
export const FigmaTransferSchema = z
  .looseObject({
    format: z.literal('varynth-figma-transfer'),
    version: z.literal(1),
    source: z.looseObject({
      fileName: z.string().max(300),
      pageId: id,
      pageName: z.string().max(300),
      exportedAt: z.iso.datetime(),
    }),
    contexts: z
      .array(
        z.looseObject({
          id,
          label: z.string().min(1).max(160),
          modes: z.record(z.string(), z.string()),
        }),
      )
      .min(1)
      .max(FIGMA_TRANSFER_LIMITS.contexts),
    collections: z
      .array(
        z.looseObject({
          id,
          name: z.string().min(1).max(160),
          modes: z.array(mode).min(1).max(40),
        }),
      )
      .max(FIGMA_TRANSFER_LIMITS.collections),
    variables: z
      .array(
        z.looseObject({
          id,
          name: z.string().min(1).max(300),
          collectionId: id,
          resolvedType: z.string().min(1).max(40),
          description: z.string().max(50_000).optional(),
          valuesByMode: z.record(z.string(), JsonValueSchema),
        }),
      )
      .max(FIGMA_TRANSFER_LIMITS.variables),
    styles: z
      .array(
        z.looseObject({
          id,
          name: z.string().min(1).max(160),
          type: z.string().min(1).max(40),
          description: z.string().max(50_000).optional(),
          value: JsonObjectSchema,
        }),
      )
      .max(FIGMA_TRANSFER_LIMITS.styles),
    components: z
      .array(
        z.looseObject({
          id,
          name: z.string().min(1).max(160),
          type: z.enum(['COMPONENT', 'COMPONENT_SET']),
          description: z.string().max(50_000).optional(),
          properties: JsonObjectSchema,
          bindings: z
            .array(
              z.looseObject({ nodeId: id, property: z.string().min(1).max(120), variableId: id }),
            )
            .max(FIGMA_TRANSFER_LIMITS.bindingsPerComponent),
          previewPath: z.string().min(1).max(512).optional(),
        }),
      )
      .max(FIGMA_TRANSFER_LIMITS.components),
    assets: z
      .array(
        z.looseObject({
          path: z.string().min(1).max(512),
          mediaType: z.literal('image/png'),
          byteLength: z.number().int().min(24).max(FIGMA_TRANSFER_LIMITS.previewBytes),
        }),
      )
      .max(FIGMA_TRANSFER_LIMITS.previews),
    diagnostics: z
      .array(
        z.looseObject({ code: z.string().min(1).max(100), message: z.string().min(1).max(1_000) }),
      )
      .max(200),
    extensions: JsonObjectSchema,
  })
  .superRefine((value, context) => {
    const unique = (values: string[], label: string): void => {
      if (values.length !== new Set(values).size)
        context.addIssue({ code: 'custom', message: `Duplicate Figma ${label}.` });
    };
    unique(
      value.collections.map((item) => item.id),
      'collection',
    );
    unique(
      value.variables.map((item) => item.id),
      'variable',
    );
    unique(
      value.styles.map((item) => item.id),
      'style',
    );
    unique(
      value.components.map((item) => item.id),
      'component',
    );
    unique(
      value.contexts.map((item) => item.id),
      'context',
    );
    unique(
      value.assets.map((item) => item.path),
      'asset path',
    );
    const collections = new Map(value.collections.map((item) => [item.id, item]));
    for (const collection of value.collections)
      unique(
        collection.modes.map((item) => item.id),
        'mode',
      );
    for (const profile of value.contexts) {
      if (
        Object.keys(profile.modes).length !== collections.size ||
        [...collections].some(
          ([key, collection]) => !collection.modes.some((entry) => entry.id === profile.modes[key]),
        )
      ) {
        context.addIssue({
          code: 'custom',
          message:
            'Every context must explicitly choose one existing mode for every selected collection.',
        });
      }
    }
    for (const variable of value.variables) {
      if (!collections.has(variable.collectionId))
        context.addIssue({
          code: 'custom',
          message: 'A variable references an unselected collection.',
        });
    }
  });
export type FigmaTransfer = z.output<typeof FigmaTransferSchema>;
