/** Only the small SDK envelope is checked here; the backend domain owner validates its document. */
export function parsePluginResult(
  value: unknown,
  fallbackMessage: string,
): { document: unknown; message: string } {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    !('document' in value) ||
    !Object.hasOwn(value, 'document') ||
    Object.keys(value).some((key) => key !== 'document' && key !== 'message')
  )
    throw new Error('PLUGIN_OUTPUT_INVALID');
  const message =
    'message' in value && value.message !== undefined ? value.message : fallbackMessage;
  if (typeof message !== 'string' || !message.trim() || message.trim().length > 200)
    throw new Error('PLUGIN_OUTPUT_INVALID');
  return { document: value.document, message: message.trim() };
}
