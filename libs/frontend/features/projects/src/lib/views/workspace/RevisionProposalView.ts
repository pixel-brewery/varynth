// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { MessageComponent } from '@pixel-brewery/mosaik-elements-angular/components/message';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { DefinitionDiffComponent } from '../../components/DefinitionDiffComponent';
import { RevisionProposalPresenter } from '../../presenters/workspace/RevisionProposalPresenter';
// #endregion

@Component({
  selector: 'varynth-revision-proposal',
  imports: [
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    MessageComponent,
    DefinitionDiffComponent,
  ],
  providers: [provideViewPresenter(RevisionProposalPresenter)],
  templateUrl: './RevisionProposalView.html',
  styleUrl: './RevisionProposalView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevisionProposalView extends View<RevisionProposalPresenter> {}
