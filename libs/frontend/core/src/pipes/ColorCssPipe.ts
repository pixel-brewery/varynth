import { Pipe, type PipeTransform } from '@angular/core';
/** Safely projects supported managed color data into a specimen, never application theme tokens. */
@Pipe({ name: 'colorCss' })
export class ColorCssPipe implements PipeTransform {
  public transform(value: unknown): string {
    if (typeof value === 'string' && /^#[a-f\d]{6}([a-f\d]{2})?$/i.test(value)) return value;
    if (
      typeof value === 'object' &&
      value !== null &&
      'colorSpace' in value &&
      value.colorSpace === 'srgb' &&
      'components' in value &&
      Array.isArray(value.components)
    ) {
      const components: unknown[] = value.components;
      if (
        components.length === 3 &&
        components.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1)
      ) {
        const alpha =
          'alpha' in value && typeof value.alpha === 'number'
            ? Math.max(0, Math.min(1, value.alpha))
            : 1;
        return `rgb(${components.map((v) => Math.round(Number(v) * 255)).join(' ')} / ${alpha})`;
      }
    }
    return 'transparent';
  }
}
