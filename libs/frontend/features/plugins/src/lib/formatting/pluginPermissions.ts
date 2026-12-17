// #region Imports
import { pluginsLoc } from '../loc/plugins.de';
// #endregion

/** Labels each declared plugin permission for consent and detail lists. */
export function pluginPermissions(
  permissions: readonly string[] | undefined,
): Array<{ permission: string; label: string }> {
  return (
    permissions?.map((permission) => ({
      permission,
      label:
        permission === 'project:read'
          ? pluginsLoc.readPermission
          : permission === 'input:read'
            ? pluginsLoc.inputPermission
            : permission === 'file:write'
              ? pluginsLoc.filePermission
              : permission === 'diagnostics:write'
                ? pluginsLoc.diagnosticsPermission
                : pluginsLoc.writePermission,
    })) ?? []
  );
}
