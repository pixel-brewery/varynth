import { DOCUMENT, inject, Injectable } from '@angular/core';
import type { IImportPreviewRequest } from '../../api/models/IImportPreviewRequest';

/** Reads only explicitly selected files; no imported content is executed. */
@Injectable()
export class ProjectFiles {
  private readonly _document = inject(DOCUMENT);

  public async read(files: readonly File[]): Promise<IImportPreviewRequest['files']> {
    if (
      files.length > 512 ||
      files.reduce((total, file) => total + file.size, 0) > 32 * 1024 * 1024 ||
      files.some((file) => file.size > 16 * 1024 * 1024)
    )
      throw new Error('IMPORT_LIMIT');
    return Promise.all(
      files.map(async (file) => ({
        path: file.webkitRelativePath || file.name,
        mediaType: file.type || undefined,
        base64: await this.base64(file),
      })),
    );
  }

  public async encode(
    blob: Blob,
    path: string,
    mediaType: string,
  ): Promise<IImportPreviewRequest['files'][number]> {
    if (blob.size > 16 * 1024 * 1024) throw new Error('IMPORT_LIMIT');
    return { path, mediaType, base64: await this.base64(blob) };
  }

  private base64(file: Blob): Promise<string> {
    const Reader = this._document.defaultView?.FileReader;
    if (!Reader) return Promise.reject(new Error('FILE_READER_UNAVAILABLE'));
    return new Promise((resolve, reject) => {
      const reader = new Reader();
      reader.onload = () =>
        typeof reader.result === 'string'
          ? resolve(reader.result.slice(reader.result.indexOf(',') + 1))
          : reject(new Error('FILE_READ_FAILED'));
      reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
      reader.onabort = () => reject(new Error('FILE_READ_CANCELLED'));
      reader.readAsDataURL(file);
    });
  }
}
