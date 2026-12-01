import { Component } from '@angular/core';
import { GeneralUtils } from '../../shared/generalutils';

@Component({
  selector: 'app-telefonia-banner',
  standalone: true,
  templateUrl: './telefonia-banner.component.html',
  styleUrl: './telefonia-banner.component.scss',
})
export class TelefoniaBannerComponent {
  readonly generalUtils = new GeneralUtils();
  readonly whatsappUrl = this.generalUtils.criarLinkWhatsApp(
    { position: 'hero' },
    'Olá! Vim pelo site e quero conhecer a telefonia móvel da SP-Link.',
  );
}
