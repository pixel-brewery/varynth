import type { IMotionSpecimen } from './IMotionSpecimen';

/** Safe presentation data, kept separate from the original/resolved token values. */
export interface ITokenSpecimen {
  kind: 'none' | 'dimension' | 'font' | 'typography' | 'shadow' | 'duration' | 'cubicBezier';
  role?: 'measure' | 'spacing' | 'radius' | 'fontSize';
  valid: boolean;
  bounded: boolean;
  sizeCss?: string;
  radiusCss?: string;
  gapCss?: string;
  fontFamilies: string[];
  fontSizeCss?: string;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacingCss?: string;
  shadowCss?: string;
  curvePath?: string;
  curveGuides?: string;
  motion?: IMotionSpecimen;
  actualDurationMs?: number;
}
