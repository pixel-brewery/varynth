// #region Imports
import { EnvironmentConfigStrategy } from '@pixel-brewery/archipel-platform-configuration';
import { DB_AUTO_CONNECTION } from '@pixel-brewery/archipel-platform-database';
// #endregion

/** Supplies the embedded client's lifecycle flag as the boolean consumed by Archipel 0.1.31. */
export class LocalRuntimeConfigStrategy extends EnvironmentConfigStrategy {
  public override has(key: string): boolean {
    return key === DB_AUTO_CONNECTION.key || super.has(key);
  }

  public override resolve<T>(key: string): T {
    // ConfigService.tryGet does not parse strings in the consumed version.
    // The strategy's public generic seam deliberately supplies this fixed typed policy.
    // get() parses its raw resolver; tryGet() delegates directly to tryResolve().
    return key === DB_AUTO_CONNECTION.key ? ('false' as T) : super.resolve<T>(key);
  }

  public override tryResolve<T>(key: string, fallback: T): T {
    return key === DB_AUTO_CONNECTION.key ? (false as T) : super.tryResolve<T>(key, fallback);
  }
}
