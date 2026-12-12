import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CharacterShowcaseAsset } from '../../../core/models/showcase.models';
import { CharacterAssetPreviewMediaComponent } from './character-asset-preview-media.component';

describe('CharacterAssetPreviewMediaComponent', () => {
  const baseAsset: CharacterShowcaseAsset = {
    id: 'asset-1',
    actorId: 'actor-billionaire',
    mediaAssetId: 'm-1',
    slot: 'GALLERY',
    intent: 'showcase',
    vectorTag: null,
    title: 'Миллиардер · Мастер Выжимания ROI',
    caption: null,
    url: '/api/media/m-1/file/full',
    thumbnailUrl: '/api/media/m-1/file/thumb',
    filename: null,
    mimeType: 'image/png',
    sourceAssetId: null,
    style: null,
    prompt: null,
    tags: [],
    visibility: 'PUBLIC',
    sortOrder: 0,
    usageCount: 3,
    source: 'SHOWCASE_DB',
    createdAt: '2026-12-10T00:00:00.000Z',
  };

  let fixture: ComponentFixture<CharacterAssetPreviewMediaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CharacterAssetPreviewMediaComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(CharacterAssetPreviewMediaComponent);
  });

  it('reserves space with shimmer skeleton while full image is loading, then fades in on load', () => {
    fixture.componentRef.setInput('asset', baseAsset);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="preview-media-skeleton"]')).toBeTruthy();
    expect(el.querySelector('[data-testid="preview-media-loading-pill"]')?.textContent).toContain(
      'Загрузка изображения',
    );
    const fullImg = el.querySelector(`img[src="${baseAsset.url}"]`) as HTMLImageElement;
    expect(fullImg).toBeTruthy();
    expect(fullImg.classList.contains('opacity-0')).toBeTrue();

    fixture.componentInstance.onImageLoad(baseAsset.url);
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="preview-media-skeleton"]')).toBeNull();
    expect(el.querySelector('[data-testid="preview-media-loading-pill"]')).toBeNull();
    expect(fullImg.classList.contains('opacity-100')).toBeTrue();
  });

  it('shows clean error fallback when full image fails to load', () => {
    fixture.componentRef.setInput('asset', baseAsset);
    fixture.detectChanges();

    fixture.componentInstance.onImageError(baseAsset.url);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="preview-media-error"]')?.textContent).toContain(
      'Не удалось загрузить изображение',
    );
  });
});
