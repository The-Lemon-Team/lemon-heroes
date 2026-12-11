import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  TowerMemberItem,
  TowerMembersListComponent,
} from './tower-members-list.component';

function makeHero(index: number): TowerMemberItem {
  return {
    id: `hero-${index}`,
    handle: `hero-${index}`,
    name: `Герой ${index}`,
    title: `Роль ${index}`,
    rankLabel: `Ранг ${index}`,
    avatarIcon: 'alexey',
    avatarImageUrl: null,
  };
}

describe('TowerMembersListComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TowerMembersListComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders empty state when tower has no heroes', () => {
    const fixture = TestBed.createComponent(TowerMembersListComponent);
    fixture.componentRef.setInput('heroes', []);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Пока нет героев, закреплённых за этой башней.');
    expect(el.querySelectorAll('li').length).toBe(0);
  });

  it('renders compact social member chips with links and tooltips', () => {
    const fixture = TestBed.createComponent(TowerMembersListComponent);
    const heroes = [makeHero(1), makeHero(2), makeHero(3)];
    fixture.componentRef.setInput('heroes', heroes);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll('a'));
    expect(links.length).toBe(3);
    expect(links[0].textContent?.trim()).toBe('Герой 1');
    expect(links[0].getAttribute('href')).toBe('/heroes/hero-1');
    expect(links[0].getAttribute('title')).toBe('Герой 1 · Ранг 1 · Роль 1');
  });

  it('collapses overflow above 12 heroes and toggles expansion', () => {
    const fixture = TestBed.createComponent(TowerMembersListComponent);
    const heroes = Array.from({ length: 15 }, (_, i) => makeHero(i + 1));
    fixture.componentRef.setInput('heroes', heroes);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('li').length).toBe(12);

    const toggleBtn = el.querySelector('button') as HTMLButtonElement;
    expect(toggleBtn).toBeTruthy();
    expect(toggleBtn.textContent).toContain('Показать всех (15)');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');

    toggleBtn.click();
    fixture.detectChanges();

    expect(el.querySelectorAll('li').length).toBe(15);
    expect(toggleBtn.textContent).toContain('Свернуть');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
  });
});
