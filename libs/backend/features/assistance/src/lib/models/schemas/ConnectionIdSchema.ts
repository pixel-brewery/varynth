import { z } from 'zod';

export const ConnectionIdSchema = z.enum([
  'openai-api',
  'anthropic-api',
  'codex-native',
  'claude-native',
]);
