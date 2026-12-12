import { Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { IntentionalScrollDirective } from './intentional-scroll.directive';

@Component({
  standalone: true,
  imports: [IntentionalScrollDirective],
  template: `
    <div id="outer" style="height: 120px; overflow-y: auto;">
      <p id="prompt" appIntentionalScroll [appIntentionalScrollDwellMs]="300" style="max-height: 40px;">
        Line 1\nLine 2\nLine 3\nLine 4
      </p>
    </div>
  `,
})
class TestHostComponent {}

describe('IntentionalScrollDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let promptEl: HTMLElement;
  let outerEl: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    promptEl = fixture.nativeElement.querySelector('#prompt');
    outerEl = fixture.nativeElement.querySelector('#outer');
  });

  it('starts locked with overflow-y hidden and unlocks after dwell without outer scroll', fakeAsync(() => {
    expect(promptEl.style.overflowY).toBe('hidden');
    expect(promptEl.getAttribute('data-scroll-unlocked')).toBe('false');

    promptEl.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    tick(200);
    fixture.detectChanges();
    expect(promptEl.style.overflowY).toBe('hidden');

    tick(110);
    fixture.detectChanges();
    expect(promptEl.style.overflowY).toBe('auto');
    expect(promptEl.getAttribute('data-scroll-unlocked')).toBe('true');

    promptEl.dispatchEvent(new PointerEvent('pointerleave'));
    fixture.detectChanges();
    expect(promptEl.style.overflowY).toBe('hidden');
  }));

  it('resets dwell timer while outer page is scrolling and locks again on outer scroll', fakeAsync(() => {
    promptEl.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    tick(250);

    // Outer container scrolls -> dwell resets, stays locked
    outerEl.dispatchEvent(new Event('scroll'));
    tick(200);
    fixture.detectChanges();
    expect(promptEl.style.overflowY).toBe('hidden');

    // Wait remaining dwell after scroll stopped -> unlocks
    tick(110);
    fixture.detectChanges();
    expect(promptEl.style.overflowY).toBe('auto');

    // Subsequent outer scroll locks it again
    outerEl.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(promptEl.style.overflowY).toBe('hidden');

    promptEl.dispatchEvent(new PointerEvent('pointerleave'));
  }));

  it('unlocks immediately on click', () => {
    promptEl.click();
    fixture.detectChanges();
    expect(promptEl.style.overflowY).toBe('auto');
  });
});
