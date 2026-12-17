import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
@Component({
  selector: 'varynth-root',
  imports: [RouterOutlet],
  templateUrl: './AppView.html',
  styleUrl: './AppView.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppView {}
