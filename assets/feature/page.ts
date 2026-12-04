import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-__FEATURE_NAME__-page',
  templateUrl: './__FEATURE_NAME__-page.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class __FEATURE_CLASS__Page {}
