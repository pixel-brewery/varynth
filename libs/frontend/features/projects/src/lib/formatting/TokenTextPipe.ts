import { Pipe, type PipeTransform } from '@angular/core';
import type { ISchema0 } from '../../api/models/ISchema0';
import { tokenText } from './tokenText';

/** Compact display leaves editable and exported JSON untouched. */
@Pipe({ name: 'tokenText' })
export class TokenTextPipe implements PipeTransform {
  public transform(value: ISchema0): string {
    return tokenText(value);
  }
}
