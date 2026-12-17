import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { SplitComponent } from '@pixel-brewery/mosaik-elements-angular/components/split';
import {
  MenuComponent,
  MenuItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/menu';
import { ButtonComponent } from '@pixel-brewery/mosaik-elements-angular/components/button';
import { AnchorComponent } from '@pixel-brewery/mosaik-elements-angular/components/anchor';
import { BadgeComponent } from '@pixel-brewery/mosaik-elements-angular/components/badge';
import {
  CardActionsComponent,
  CardComponent,
  CardContentComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/card';
import { DividerComponent } from '@pixel-brewery/mosaik-elements-angular/components/divider';
import { DotComponent } from '@pixel-brewery/mosaik-elements-angular/components/dot';
import { IconComponent } from '@pixel-brewery/mosaik-elements-angular/components/icon';
import { ImageComponent } from '@pixel-brewery/mosaik-elements-angular/components/image';
import {
  BreadcrumbComponent,
  BreadcrumbItemComponent,
} from '@pixel-brewery/mosaik-elements-angular/components/breadcrumb';
import { PaneSizeDirective } from '@varynth/frontend-core';
import { provideViewPresenter, View } from '@pixel-brewery/presenter-angular';
import { ShellViewPresenter } from './ShellViewPresenter';
import { UpdateActionView } from './views/updates/UpdateActionView';

@Component({
  selector: 'varynth-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    SplitComponent,
    MenuComponent,
    MenuItemComponent,
    ButtonComponent,
    AnchorComponent,
    BadgeComponent,
    CardComponent,
    CardContentComponent,
    CardActionsComponent,
    DividerComponent,
    DotComponent,
    IconComponent,
    ImageComponent,
    BreadcrumbComponent,
    BreadcrumbItemComponent,
    PaneSizeDirective,
    UpdateActionView,
  ],
  providers: [provideViewPresenter(ShellViewPresenter)],
  templateUrl: './ShellView.html',
  styleUrl: './ShellView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellView extends View<ShellViewPresenter> {}
