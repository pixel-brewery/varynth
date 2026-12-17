// #region Imports
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BusyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/busy';
import { ErrorStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/error-state';
import { ImageComponent } from '@pixel-brewery/mosaik-elements-angular/components/image';
import { ProjectImageDirective } from '../browser/ProjectImageDirective';
import { projectsLoc } from '../loc/projects.de';
// #endregion

/** Shows a stored raster artifact of a project revision with its loading and failure states. */
@Component({
  selector: 'varynth-project-raster-preview',
  imports: [ImageComponent, ProjectImageDirective, BusyStateComponent, ErrorStateComponent],
  templateUrl: './ProjectRasterPreviewComponent.html',
  styleUrl: './ProjectRasterPreviewComponent.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectRasterPreviewComponent {
  public readonly artifactId = input.required<string>();
  public readonly projectId = input.required<string>();
  public readonly revision = input.required<number>();
  public readonly name = input.required<string>();
  public readonly height = input.required<`${number}px`>();
  protected readonly loc = projectsLoc;
}
