import { Directive, effect, inject, input, signal, untracked } from '@angular/core';
import { ImageComponent } from '@pixel-brewery/mosaik-elements-angular/components/image';
import { ProjectsApiClient } from '../../api/services/ProjectsApiClient';

/** Displays only backend-verified raster bytes and owns its temporary object URL. */
@Directive({ selector: 'mosaik-image[projectPreview]', exportAs: 'projectPreview' })
export class ProjectImageDirective {
  private readonly _image = inject(ImageComponent, { self: true });
  private readonly _api = inject(ProjectsApiClient);
  private readonly _state = signal<'loading' | 'ready' | 'failed'>('loading');
  public readonly projectPreview = input.required<string>();
  public readonly projectId = input.required<string>();
  public readonly revision = input.required<number>();
  public readonly state = this._state.asReadonly();

  public constructor() {
    effect((onCleanup) => {
      const artifactId = this.projectPreview();
      const id = this.projectId();
      const revision = this.revision();
      untracked(() => {
        this._state.set('loading');
        this._image.setInput('src', '');
        let url: string | null = null;
        const loaded = this._image.imageLoaded.subscribe(() => {
          if (url) this._state.set('ready');
        });
        const failed = this._image.imageFailed.subscribe(() => {
          if (url) this._state.set('failed');
        });
        const request = this._api
          .getProjectArtifact$Any({ id, kind: 'asset', artifactId, revision, mode: 'preview' })
          .subscribe({
            next: (result) => {
              if (
                !result.success ||
                !['image/png', 'image/jpeg', 'image/webp'].includes(result.data.type) ||
                result.data.size > 16 * 1024 * 1024
              ) {
                this._state.set('failed');
                return;
              }
              url = URL.createObjectURL(result.data);
              this._image.setInput('src', url);
            },
            error: () => this._state.set('failed'),
          });
        onCleanup(() => {
          request.unsubscribe();
          loaded.unsubscribe();
          failed.unsubscribe();
          this._image.setInput('src', '');
          if (url) URL.revokeObjectURL(url);
        });
      });
    });
  }
}
