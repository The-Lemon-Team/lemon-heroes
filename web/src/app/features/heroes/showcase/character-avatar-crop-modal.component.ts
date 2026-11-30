import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalOverlayDirective } from '../../../core/directives/modal-overlay.directive';

export interface CroppedAvatarPayload {
  file?: Blob;
  dataBase64?: string;
  filename: string;
  mimeType: string;
}

const CROP_VIEWPORT_PX = 280;
const EXPORT_SIZE_PX = 1024;

@Component({
  selector: 'app-character-avatar-crop-modal',
  standalone: true,
  imports: [FormsModule, ModalOverlayDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-avatar-crop-modal.component.html',
})
export class CharacterAvatarCropModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly actorName = input.required<string>();
  readonly sourceDataUrl = input<string | null>(null);
  readonly sourceFilename = input<string>('avatar.png');
  readonly submitting = input<boolean>(false);

  readonly close = output<void>();
  readonly confirmCrop = output<CroppedAvatarPayload>();

  readonly zoom = signal<number>(1.2);
  readonly offsetX = signal<number>(0);
  readonly offsetY = signal<number>(0);
  readonly naturalWidth = signal<number>(1024);
  readonly naturalHeight = signal<number>(1024);
  readonly isDragging = signal<boolean>(false);

  private dragStartX = 0;
  private dragStartY = 0;
  private dragOriginX = 0;
  private dragOriginY = 0;
  private loadedImage: HTMLImageElement | null = null;

  readonly imageStyle = computed(() => {
    const natW = this.naturalWidth() || 1;
    const natH = this.naturalHeight() || 1;
    const baseScale = Math.max(CROP_VIEWPORT_PX / natW, CROP_VIEWPORT_PX / natH);
    const scale = baseScale * this.zoom();
    const renderW = natW * scale;
    const renderH = natH * scale;
    return {
      width: `${renderW}px`,
      height: `${renderH}px`,
      transform: `translate(calc(-50% + ${this.offsetX()}px), calc(-50% + ${this.offsetY()}px))`,
    };
  });

  constructor() {
    effect(
      () => {
        const src = this.sourceDataUrl();
        const open = this.isOpen();
        if (!open || !src) {
          this.loadedImage = null;
          return;
        }
        this.resetTransform();
        const img = new Image();
        img.onload = () => {
          this.loadedImage = img;
          this.naturalWidth.set(img.naturalWidth || 1024);
          this.naturalHeight.set(img.naturalHeight || 1024);
        };
        img.src = src;
      },
      { allowSignalWrites: true },
    );
  }

  onZoomChange(val: number): void {
    this.zoom.set(Math.min(3, Math.max(1, Number(val) || 1)));
    this.clampOffsets();
  }

  onPointerDown(event: PointerEvent): void {
    event.preventDefault();
    this.isDragging.set(true);
    this.dragStartX = event.clientX;
    this.dragStartY = event.clientY;
    this.dragOriginX = this.offsetX();
    this.dragOriginY = this.offsetY();
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.isDragging()) return;
    this.offsetX.set(this.dragOriginX + (event.clientX - this.dragStartX));
    this.offsetY.set(this.dragOriginY + (event.clientY - this.dragStartY));
    this.clampOffsets();
  }

  onPointerUp(): void {
    this.isDragging.set(false);
  }

  onConfirm(): void {
    const src = this.sourceDataUrl();
    if (!src || this.submitting()) return;

    const img = this.loadedImage;
    if (!img) {
      this.confirmCrop.emit({
        ...(src.startsWith('data:') ? { dataBase64: src } : {}),
        filename: this.toWebpFilename(this.sourceFilename()),
        mimeType: 'image/webp',
      });
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = EXPORT_SIZE_PX;
    canvas.height = EXPORT_SIZE_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const natW = img.naturalWidth || 1024;
    const natH = img.naturalHeight || 1024;
    const baseScale = Math.max(CROP_VIEWPORT_PX / natW, CROP_VIEWPORT_PX / natH);
    const displayScale = baseScale * this.zoom();
    const ratio = EXPORT_SIZE_PX / CROP_VIEWPORT_PX;

    const drawW = natW * displayScale * ratio;
    const drawH = natH * displayScale * ratio;
    const drawX = (EXPORT_SIZE_PX - drawW) / 2 + this.offsetX() * ratio;
    const drawY = (EXPORT_SIZE_PX - drawH) / 2 + this.offsetY() * ratio;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    canvas.toBlob(
      (blob) => {
        if (blob) {
          this.confirmCrop.emit({
            file: blob,
            filename: this.toWebpFilename(this.sourceFilename()),
            mimeType: blob.type || 'image/webp',
          });
        } else {
          const dataBase64 = canvas.toDataURL('image/png');
          this.confirmCrop.emit({
            dataBase64,
            filename: this.toWebpFilename(this.sourceFilename(), 'png'),
            mimeType: 'image/png',
          });
        }
      },
      'image/webp',
      0.92,
    );
  }

  onDismiss(): void {
    if (this.submitting()) return;
    this.resetTransform();
    this.close.emit();
  }

  private clampOffsets(): void {
    const natW = this.naturalWidth() || 1;
    const natH = this.naturalHeight() || 1;
    const baseScale = Math.max(CROP_VIEWPORT_PX / natW, CROP_VIEWPORT_PX / natH);
    const scale = baseScale * this.zoom();
    const maxOffsetX = Math.max(0, (natW * scale - CROP_VIEWPORT_PX) / 2);
    const maxOffsetY = Math.max(0, (natH * scale - CROP_VIEWPORT_PX) / 2);
    this.offsetX.set(Math.min(maxOffsetX, Math.max(-maxOffsetX, this.offsetX())));
    this.offsetY.set(Math.min(maxOffsetY, Math.max(-maxOffsetY, this.offsetY())));
  }

  private resetTransform(): void {
    this.zoom.set(1.2);
    this.offsetX.set(0);
    this.offsetY.set(0);
    this.isDragging.set(false);
  }

  private toWebpFilename(name: string, ext = 'webp'): string {
    const stem = (name || 'avatar').replace(/\.[^.]+$/, '');
    return `${stem}-cropped.${ext}`;
  }
}

