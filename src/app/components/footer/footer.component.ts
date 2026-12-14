import { Component, HostBinding, OnInit, inject } from '@angular/core';
import { CookieConsentService } from '../../shared/services/cookie-consent.service';
import { ButtomFooterComponent } from "../buttom-footer/buttom-footer.component";
import { links } from '../../shared/model/links';
import { NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { Router } from '@angular/router';
import { GeneralUtils } from '../../shared/generalutils';
import packageInfo from '../../../../package.json';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [ButtomFooterComponent, NgbTooltipModule],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss'
})
export class FooterComponent {

  constructor(
    private router: Router
  ) {}

  @HostBinding('class') class = 'd-flex justify-content-center bg-color-primary-dark'
  readonly cookieConsent = inject(CookieConsentService);
  links = links
  generalUtils = new GeneralUtils
  version = packageInfo.version

  goToWhatsApp() {
    this.generalUtils.abrirWhatsApp({ position: 'footer' });
  }

  goTo(url) {
    window.open(url, '_blank');
  }

  goHome() {
    this.router.navigate(['/']).then(() => {
      setTimeout(() => {
        this.scrollTo('startBanner');
      }, 500);
    })
  }

  scrollTo(idElement) {
    if (this.router.url !== '/') {
      this.router.navigate(['/']).then(() => {
        setTimeout(() => {
          this.scrollTo(idElement);
        }, 500);
      })
    }
    const element = document.getElementById(idElement);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
