import { AfterViewInit, Component, DestroyRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { Carousel, CarouselModule } from 'primeng/carousel';
import { CarouselTouchDirectionDirective } from '../carousel-plans/carousel-touch-direction.directive';
import { GoogleRatingsArtwork, googleRatingsArtworks } from './google-ratings-artwork';
import { GeneralUtils } from '../../shared/generalutils';
import { TelefoniaBannerComponent } from './telefonia-banner.component';

type HeroSlide =
  | { id: GoogleRatingsArtwork['id']; artwork: GoogleRatingsArtwork }
  | { id: 'telefonia' }
  | { id: 'internet'; image: string; width: number; height: number; alt: string };

@Component({
  selector: 'app-banner-principal', standalone: true, imports: [CarouselModule, CarouselTouchDirectionDirective, TelefoniaBannerComponent],
  templateUrl: './banner-principal.component.html', styleUrl: './banner-principal.component.scss'
})
export class BannerPrincipalComponent implements OnInit, AfterViewInit {
  @ViewChild(Carousel) carousel!: Carousel;
  readonly slides: HeroSlide[] = [
    ...googleRatingsArtworks.map(artwork => ({ id: artwork.id, artwork })),
    { id: 'telefonia' },
    { id: 'internet', image: 'assets/banner/familia-aberta', width: 1512, height: 1040,
      alt: 'Família sorrindo e usando celulares, tablet e notebook conectados à internet' },
  ];
  page = 0;
  readonly generalUtils = new GeneralUtils();
  readonly whatsappUrl = this.generalUtils.criarLinkWhatsApp({ position: 'hero' });
  readonly playing = signal(false);
  private readonly destroyRef = inject(DestroyRef);
  private userPaused = false;
  private motionPaused = false;
  private keyboardFocused = false;
  private autoplayUpdatePending = false;
  private destroyed = false;

  ngOnInit(): void {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.motionPaused = motion.matches;
    this.playing.set(this.shouldAutoplay());
    const onMotion = () => { this.motionPaused = motion.matches; this.scheduleAutoplay(); };
    const onVisibility = () => this.scheduleAutoplay();
    motion.addEventListener('change', onMotion);
    document.addEventListener('visibilitychange', onVisibility);
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      motion.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
    });
  }

  ngAfterViewInit(): void {
    this.scheduleAutoplay();
  }

  toggle(): void {
    this.userPaused = this.playing();
    // Explicitly starting rotation also overrides the initial motion preference.
    if (!this.userPaused) this.motionPaused = false;
    this.scheduleAutoplay();
  }
  focus(event: FocusEvent): void {
    const target = event.target;
    this.keyboardFocused = target instanceof Element && target.matches(':focus-visible') && !target.closest('.hero__pause');
    this.scheduleAutoplay();
  }
  focusOut(): void {
    this.keyboardFocused = false;
    this.scheduleAutoplay();
  }
  pageChanged(page: number): void {
    this.page = page;
    this.scheduleAutoplay();
  }
  scheduleAutoplay(): void {
    if (this.autoplayUpdatePending) return;
    this.autoplayUpdatePending = true;
    // PrimeNG stops its timer after manual navigation; restore the requested
    // state once that handler and the current render have finished.
    queueMicrotask(() => {
      this.autoplayUpdatePending = false;
      if (this.destroyed || !this.carousel) return;
      const play = this.shouldAutoplay();
      if (play && !this.carousel.isPlaying()) this.carousel.startAutoplay();
      else if (!play && this.carousel.isPlaying()) this.carousel.stopAutoplay();
      this.playing.set(play);
    });
  }
  private shouldAutoplay(): boolean {
    return this.slides.length > 1 && !this.userPaused && !this.motionPaused && !this.keyboardFocused && !document.hidden;
  }
}
