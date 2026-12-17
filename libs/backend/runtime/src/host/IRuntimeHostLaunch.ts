/**
 * Private launcher message; launchUrl is a one-use capability and must not enter logs.
 *
 * @public
 */
export interface IRuntimeHostLaunch {
  readonly application: 'varynth';
  readonly origin: string;
  readonly launchUrl: string;
  readonly reused: boolean;
  /** Private host context for explicitly selected native destinations; never exposed by preload. */
  readonly dataDirectory?: string;
}
