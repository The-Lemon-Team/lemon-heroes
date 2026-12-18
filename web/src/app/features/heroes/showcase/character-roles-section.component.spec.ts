import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { HeroSpecialization } from '@lemon/heroes-sdk';
import { CharacterRolesSectionComponent } from './character-roles-section.component';

describe('CharacterRolesSectionComponent', () => {
  let fixture: ComponentFixture<CharacterRolesSectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CharacterRolesSectionComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(CharacterRolesSectionComponent);
    fixture.componentRef.setInput('actorId', 'actor-alexey');
  });

  it('renders primary and secondary specializations, workMode, and textual roles', () => {
    fixture.componentRef.setInput('specialization', 'RND');
    fixture.componentRef.setInput('secondarySpecializations', ['ARCHITECT', 'ANALYST', 'MANAGER']);
    fixture.componentRef.setInput('workMode', 'LEAD');
    fixture.componentRef.setInput('engineeringRole', 'R&D Lead & AI Agent Architect');
    fixture.componentRef.setInput('everydayRole', 'Генератор идей и двигатель прогресса');
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="hero-roles-section"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="hero-role-primary"]')?.textContent).toContain('R&D / Исследователь');
    const secondary = el.querySelectorAll('[data-testid="hero-role-secondary"]');
    expect(secondary.length).toBe(3);
    expect(el.querySelector('[data-testid="hero-roles-work-mode"]')?.textContent).toContain('Координатор');
    expect(el.textContent).toContain('R&D Lead & AI Agent Architect');
    expect(el.textContent).toContain('Генератор идей и двигатель прогресса');
  });

  it('collapses secondary specializations beyond 5 and expands on toggle', () => {
    const manySecondary: HeroSpecialization[] = [
      'ARCHITECT',
      'ANALYST',
      'MANAGER',
      'DEVELOPER',
      'DESIGNER',
      'QA',
      'DEVOPS',
    ];
    fixture.componentRef.setInput('specialization', 'RND');
    fixture.componentRef.setInput('secondarySpecializations', manySecondary);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('[data-testid="hero-role-secondary"]').length).toBe(5);
    const expandBtn = el.querySelector('[data-testid="hero-roles-expand-btn"]') as HTMLButtonElement;
    expect(expandBtn.textContent).toContain('+ ещё 2');

    expandBtn.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('[data-testid="hero-role-secondary"]').length).toBe(7);
    expect(el.querySelector('[data-testid="hero-roles-collapse-btn"]')).not.toBeNull();
  });

  it('hides the section when no roles are set', () => {
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="hero-roles-section"]')).toBeNull();
  });
});
