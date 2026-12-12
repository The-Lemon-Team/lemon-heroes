import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'feed',
    loadComponent: () =>
      import('./features/feed/hero-feed-page.component').then((m) => m.HeroFeedPageComponent),
    title: 'Лента Персонажей | Lemon Heroes',
  },
  {
    path: 'heroes',
    loadComponent: () =>
      import('./features/heroes/hero-directory-page.component').then(
        (m) => m.HeroDirectoryPageComponent,
      ),
    title: 'Каталог Героев | Lemon Heroes',
  },
  {
    path: 'heroes/:actorId/edit',
    loadComponent: () =>
      import('./features/heroes/edit/hero-edit-page.component').then(
        (m) => m.HeroEditPageComponent,
      ),
    title: 'Редактирование Персонажа | Lemon Heroes',
  },
  {
    path: 'heroes/:actorId',
    loadComponent: () =>
      import('./features/heroes/showcase/character-showcase-page.component').then(
        (m) => m.CharacterShowcasePageComponent,
      ),
    title: 'Профиль & Витрина Героя | Lemon Heroes',
  },
  {
    path: 'towers',
    loadComponent: () =>
      import('./features/towers/tower-directory-page.component').then(
        (m) => m.TowerDirectoryPageComponent,
      ),
    title: 'Башни Lemon | Lemon Heroes',
  },
  {
    path: 'towers/:slug',
    loadComponent: () =>
      import('./features/towers/tower-profile-page.component').then(
        (m) => m.TowerProfilePageComponent,
      ),
    title: 'Профиль башни | Lemon Heroes',
  },
  {
    path: 'portfolio',
    loadComponent: () =>
      import('./features/portfolio/portfolio-catalog-page.component').then(
        (m) => m.PortfolioCatalogPageComponent,
      ),
    title: 'Портфолио Героев | Lemon Heroes',
  },
  {
    path: 'cards',
    loadComponent: () =>
      import('./features/cards/card-store-page.component').then((m) => m.CardStorePageComponent),
    title: 'Лор-карточки и Истории | Lemon Heroes',
  },  {
    path: 'studio',
    loadComponent: () =>
      import('./features/studio/asset-studio-page.component').then(
        (m) => m.AssetStudioPageComponent,
      ),
    title: 'Студия Ассетов & Промптов | Lemon Heroes',
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'feed',
  },
  {
    path: '**',
    redirectTo: 'feed',
  },
];
