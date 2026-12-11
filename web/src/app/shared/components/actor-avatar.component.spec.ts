import { TestBed } from '@angular/core/testing';
import { ActorAvatarComponent } from './actor-avatar.component';

describe('ActorAvatarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActorAvatarComponent],
    }).compileComponents();
  });

  it('shows shimmer skeleton instead of SVG while pending without an imageUrl', () => {
    const fixture = TestBed.createComponent(ActorAvatarComponent);
    fixture.componentRef.setInput('avatar', 'zeus');
    fixture.componentRef.setInput('pending', true);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="avatar-skeleton"]')).toBeTruthy();
    expect(el.querySelector('svg')).toBeNull();
    expect(el.querySelector('img')).toBeNull();

    fixture.componentRef.setInput('pending', false);
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="avatar-skeleton"]')).toBeNull();
    expect(el.querySelector('svg')).toBeTruthy();
  });

  it('keeps image hidden behind shimmer until load completes and supports priority attributes', () => {
    const fixture = TestBed.createComponent(ActorAvatarComponent);
    fixture.componentRef.setInput('avatar', 'alisa');
    fixture.componentRef.setInput('imageUrl', '/avatars/alisa.png');
    fixture.componentRef.setInput('loading', 'eager');
    fixture.componentRef.setInput('fetchPriority', 'high');
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const img = el.querySelector('img') as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
    expect(img.classList.contains('opacity-0')).toBeTrue();
    expect(el.querySelector('[data-testid="avatar-skeleton"]')).toBeTruthy();

    fixture.componentInstance.onImageLoad('/avatars/alisa.png');
    fixture.detectChanges();
    expect(img.classList.contains('opacity-100')).toBeTrue();
    expect(el.querySelector('[data-testid="avatar-skeleton"]')).toBeNull();
  });
});
