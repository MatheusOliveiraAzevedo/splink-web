import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { CookieConsentService } from '../../shared/services/cookie-consent.service';

@Component({
  selector: 'app-cookies',
  templateUrl: './cookies.component.html',
  styleUrl: './cookies.component.scss'
})
export class CookiesComponent implements OnInit, OnDestroy {

  @ViewChild('modalCookies') modalCookies: ElementRef<HTMLDialogElement>;
  readonly consent = inject(CookieConsentService);
  private openTimer?: ReturnType<typeof setTimeout>;
  private preferencesSubscription?: Subscription;

  ngOnDestroy(): void {
    clearTimeout(this.openTimer);
    this.preferencesSubscription?.unsubscribe();
    this.modalCookies?.nativeElement.close();
  }

  ngOnInit(): void {
    this.preferencesSubscription = this.consent.preferencesRequested.subscribe(() => this.openModalCookies());
    this.checkCookiesShow();
  }

  checkCookiesShow() {
    clearTimeout(this.openTimer);
    if (this.consent.preference() === 'accepted') {
      return;
    }
    this.openTimer = setTimeout(() => {
      this.openModalCookies();
    }, 2000);
  }


  openModalCookies() {
    clearTimeout(this.openTimer);
    if (!this.modalCookies.nativeElement.open) this.modalCookies.nativeElement.showModal();
    this.modalCookies.nativeElement.querySelector<HTMLElement>('#cookies-title')?.focus({ preventScroll: true });
  }

  onDialogKeydown(event: KeyboardEvent) {
    if (event.key !== 'Tab') return;
    const elements = this.modalCookies.nativeElement.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
    const first = elements[0];
    const last = elements[elements.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  refuseCookies() {
    this.consent.choose('rejected');
    this.modalCookies.nativeElement.close();
  }

  acceptCookies() {
    this.consent.choose('accepted');
    this.modalCookies.nativeElement.close();
  }
}
