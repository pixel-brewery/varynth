import { Pipe, type PipeTransform } from '@angular/core';
/** Preserves typed JSON values rather than substituting diagnostics as values. */
@Pipe({ name: 'valueText' })
export class ValueTextPipe implements PipeTransform {
  public transform(value: unknown): string {
    return typeof value === 'string' ? value : (JSON.stringify(value, null, 2) ?? '');
  }
}
