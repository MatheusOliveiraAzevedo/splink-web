import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Subject } from 'rxjs';
import { CookiesComponent } from './cookies.component';
import { CookieConsentService, CookiePreference } from '../../shared/services/cookie-consent.service';

describe('CookiesComponent', () => {
  let component: CookiesComponent;
  let fixture: ComponentFixture<CookiesComponent>;
  let preference: ReturnType<typeof signal<CookiePreference | null>>;
  let requests: Subject<void>;
  let choose: jasmine.Spy;

  beforeEach(async () => {
    preference = signal<CookiePreference | null>('accepted');
    requests = new Subject<void>();
    choose = jasmine.createSpy('choose').and.callFake(value => preference.set(value));
    await TestBed.configureTestingModule({
      imports: [CookiesComponent],
      providers: [{ provide: CookieConsentService, useValue: { preference, preferencesRequested: requests, choose } }],
    }).compileComponents();
    fixture = TestBed.createComponent(CookiesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('does not prompt again after saved acceptance', fakeAsync(() => {
    component.checkCookiesShow();
    tick(2200);
    expect(fixture.nativeElement.querySelector('dialog').open).toBeFalse();
  }));

  it('asks again on initialization after saved refusal', fakeAsync(() => {
    preference.set('rejected');
    component.checkCookiesShow();
    tick(1999);
    expect(fixture.nativeElement.querySelector('dialog').open).toBeFalse();
    tick(1);
    expect(fixture.nativeElement.querySelector('dialog').open).toBeTrue();
  }));

  it('asks a new visitor and lets keyboard focus start on the explanation', fakeAsync(() => {
    preference.set(null);
    component.checkCookiesShow();
    tick(2000);
    expect(fixture.nativeElement.querySelector('dialog').open).toBeTrue();
    expect(document.activeElement?.id).toBe('cookies-title');
  }));

  it('saves an explicit acceptance and closes the dialog', () => {
    component.openModalCookies();
    fixture.nativeElement.querySelector('#save-preferences').click();
    expect(choose).toHaveBeenCalledWith('accepted');
    expect(fixture.nativeElement.querySelector('dialog').open).toBeFalse();
  });

  it('saves an explicit refusal and stays closed during the current visit', fakeAsync(() => {
    component.openModalCookies();
    fixture.nativeElement.querySelector('#reject-cookies').click();
    expect(choose).toHaveBeenCalledWith('rejected');
    tick(5000);
    expect(fixture.nativeElement.querySelector('dialog').open).toBeFalse();
  }));

  it('can reopen preferences through the shared footer action', () => {
    requests.next();
    expect(fixture.nativeElement.querySelector('dialog').open).toBeTrue();
    expect(() => requests.next()).not.toThrow();
  });
});
