import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { routes } from './app.routes';

describe('Lemon Heroes AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideHttpClient(), provideRouter(routes)],
    }).compileComponents();
  });

  it('should create the app shell with navigation', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Lemon Heroes');
    expect(el.textContent).toContain('Лента Героев');
    expect(el.textContent).toContain('Портфолио');
    expect(el.textContent).toContain('Лор-карточки');
  });

  it('should align header, navigation rail, notifications container, and main on max-w-7xl grid', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const headerRow = el.querySelector('header > div:first-child') as HTMLElement;
    const navWrapper = el.querySelector('header > div:nth-child(2) > div') as HTMLElement;
    const main = el.querySelector('main') as HTMLElement;

    expect(headerRow.className).toContain('max-w-7xl');
    expect(headerRow.className).toContain('lg:px-8');
    expect(navWrapper.className).toContain('max-w-7xl');
    expect(navWrapper.className).toContain('lg:px-8');
    expect(main.className).toContain('max-w-7xl');
    expect(main.className).toContain('lg:px-8');
    expect(el.innerHTML).not.toContain('max-w-[1380px]');
  });
});
