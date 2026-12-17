// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { EmptyStateComponent } from '@pixel-brewery/mosaik-elements-angular/components/empty';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import {
  SegmentComponent,
  SegmentItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/segment';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { TokenInspectorPresenter } from '../../presenters/workspace/TokenInspectorPresenter';
import { TokenReferencesView } from './TokenReferencesView';
import { TokenSpecimenView } from './TokenSpecimenView';
import { TokenUsageView } from './TokenUsageView';
import { TokenValueEditorView } from './TokenValueEditorView';
// #endregion

@Component({
  selector: 'varynth-token-inspector',
  imports: [
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    SegmentComponent,
    SegmentItemComponent,
    TokenValueEditorView,
    TokenSpecimenView,
    TokenReferencesView,
    TokenUsageView,
  ],
  providers: [provideViewPresenter(TokenInspectorPresenter)],
  templateUrl: './TokenInspectorView.html',
  styleUrl: './TokenInspectorView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokenInspectorView extends View<TokenInspectorPresenter> {}
