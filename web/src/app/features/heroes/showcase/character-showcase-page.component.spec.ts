import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { CharacterShowcasePageComponent } from './character-showcase-page.component';
import { CharacterAssetDeleteModalComponent } from './character-asset-delete-modal.component';
import { CharacterAssetEditModalComponent } from './character-asset-edit-modal.component';
import { CharacterAssetPreviewModalComponent } from './character-asset-preview-modal.component';
import { CharacterAssetUploadModalComponent } from './character-asset-upload-modal.component';
import { CharacterAvatarCropModalComponent } from './character-avatar-crop-modal.component';
import { CharacterAvatarPreviewModalComponent } from './character-avatar-preview-modal.component';
import { CharacterCardsShelfComponent } from './character-cards-shelf.component';
import { CharacterProfileInsightsComponent } from './character-profile-insights.component';
import { CharacterRelationsPanelComponent } from './character-relations-panel.component';
import { CharacterShowcaseGalleryComponent } from './character-showcase-gallery.component';
import { CharacterViewsStreamComponent } from './character-views-stream.component';
import { ActorAvatarComponent } from '../../../shared/components/actor-avatar.component';
import { CharacterShowcaseService } from '../../../core/services/character-showcase.service';
import { HeroesApiService } from '../../../core/services/heroes-api.service';
import { ProfileService } from '../../../core/services/profile.service';

describe('CharacterShowcasePageComponent', () => {
  let fixture: ComponentFixture<CharacterShowcasePageComponent>;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let loadingFlag = false;

  const mockShowcaseData = {
    actor: {
      id: 'actor-alisa',
      handle: 'alisa_quantum',
      flowId: 'flow-actor-alisa',
      name: 'Алиса',
      title: 'Дизайнер Влажных Облачков',
      category: 'HUMAN' as const,
      categoryLabel: 'Земля (EARTH)',
      avatarIcon: 'alisa',
      avatarImageUrl: '/avatars/alisa.png',
      accentColor: 'violet' as const,
      rankLabel: 'Хранитель Элемента',
      quote: 'Добавим влажных облачков!',
      paradoxPhilosophy: 'Природа и уют',
      favoriteDesire: 'Прогулка с фото',
      affinities: ['земля', 'дизайн'],
      tower: 'EARTH' as const,
      engineeringRole: 'UI/UX Aesthetics Lead',
      workConditions: ['приёмка задач от Старлидера'],
      skills: [
        {
          id: 'wet-clouds-ui-design',
          name: 'Дизайн влажных облачков',
          category: 'DESIGN' as const,
          level: 5 as const,
          description: 'Живая эстетика природы',
          tags: ['ui', 'clouds'],
          isPrimary: true,
        },
      ],
      traits: { charisma: 89, analytical: 99, rebelVersus: 65 },
      voicePitch: 1.1,
      voiceRate: 1.05,
      sampleVoices: { support: 'Да', counter: 'Нет', paradox: 'Баланс' },
      isLead: false,
      voicesCount: 8,
    },
    folderPath: 'universe/characters/actor-alisa',
    seasonsFeedSlug: 'character-actor-alisa',
    assets: [
      {
        id: 'asset-1',
        actorId: 'actor-alisa',
        mediaAssetId: 'hub-1',
        slot: 'HERO_BANNER' as const,
        intent: 'showcase' as const,
        vectorTag: 'wet-clouds-ui',
        title: 'Облачка на закате',
        caption: 'Главный визуальный якорь',
        url: 'https://example.test/clouds.png',
        thumbnailUrl: 'https://example.test/clouds.png',
        filename: 'clouds.png',
        mimeType: 'image/png',
        sourceAssetId: null,
        style: null,
        prompt: null,
        tags: ['character:actor-alisa'],
        visibility: 'PUBLIC' as const,
        isFeatured: true,
        sortOrder: 0,
        usageCount: 2,
        source: 'SHOWCASE_DB' as const,
        createdAt: '2026-11-29T01:00:00.000Z',
      },
    ],
    views: [
      {
        id: 'view-1',
        boardId: 'board-tower-earth',
        dateKey: '2026-11-29',
        time: '01:30',
        type: 'proposal',
        eventKind: 'manual' as const,
        actorId: 'actor-alisa',
        actorName: 'Алиса',
        title: 'Взгляд на влажные облачка',
        text: 'Эстетика природы для агентов',
        moodEmoji: '🌧️',
        tags: ['vector:wet-clouds-ui'],
        mediaAttachments: [],
        isPinnedToHero: true,
        votesCount: 5,
        seasonsNoteId: null,
        seasonsSyncedAt: null,
        createdAt: '2026-11-29T01:30:00.000Z',
      },
      {
        id: 'view-2-event',
        boardId: 'board-tower-earth',
        dateKey: '2026-11-29',
        time: '02:00',
        type: 'action',
        eventKind: 'card_created' as const,
        actorId: 'actor-alisa',
        actorName: 'Алиса',
        title: 'Новая карточка героя: Кибер-Очки',
        text: 'Добавлена карточка',
        moodEmoji: '🃏',
        tags: ['hero-card', 'event:card_created'],
        mediaAttachments: [],
        isPinnedToHero: false,
        votesCount: 0,
        seasonsNoteId: null,
        seasonsSyncedAt: null,
        createdAt: '2026-11-29T02:00:00.000Z',
      },
    ],
    developmentVectors: [
      {
        tag: 'wet-clouds-ui',
        label: 'wet-clouds-ui',
        source: 'NOTE' as const,
        notesCount: 1,
        assetsCount: 1,
      },
    ],
    seasonsFeed: { connected: true, total: 1, items: [] },
    cards: [
      {
        id: 'card-cyber-1',
        heroId: 'actor-alisa',
        slug: 'alisa-cyber',
        title: 'Алиса · Cyber City',
        subtitle: 'Cyberpunk',
        description: 'Киберпанк-образ',
        cardType: 'ERA' as const,
        rarity: 'EPIC' as const,
        era: 'cyberpunk',
        intent: 'showcase' as const,
        tower: 'EARTH' as const,
        artworkUrl: null,
        thumbnailUrl: null,
        mediaAssetId: null,
        prompt: null,
        style: null,
        tags: ['cyberpunk'],
        stats: {},
        visibility: 'PUBLIC' as const,
        isFeatured: true,
        createdByProfileId: null,
        createdAt: '2026-11-29T01:00:00.000Z',
        updatedAt: '2026-11-29T01:00:00.000Z',
      },
      {
        id: 'card-lemon-1',
        heroId: 'actor-alisa',
        slug: 'alisa-lemon-team',
        title: 'Алиса · Lemon Team',
        subtitle: 'Lemon Team',
        description: 'Командная карточка',
        cardType: 'IDENTITY' as const,
        rarity: 'RARE' as const,
        era: 'lemon-team',
        intent: 'support' as const,
        tower: 'EARTH' as const,
        artworkUrl: null,
        thumbnailUrl: null,
        mediaAssetId: null,
        prompt: null,
        style: null,
        tags: ['lemon-team'],
        stats: {},
        visibility: 'PUBLIC' as const,
        isFeatured: false,
        createdByProfileId: null,
        createdAt: '2026-11-29T01:00:00.000Z',
        updatedAt: '2026-11-29T01:00:00.000Z',
      },
    ],
    relations: {
      outgoing: [
        {
          id: 'rel-1',
          sourceHeroId: 'actor-alisa',
          targetHeroId: 'actor-yunosha',
          targetHeroName: 'Юноша',
          targetHeroAvatarIcon: 'yunosha',
          targetHeroAvatarImageUrl: null,
          relationType: 'ALLY' as const,
          note: 'Дизайн и вайб',
          createdByProfileId: null,
          createdAt: '2026-11-29T01:00:00.000Z',
        },
      ],
      incoming: [],
      followersCount: 0,
      followingCount: 1,
    },
    agentBrief: {
      recommendedAssetIds: ['hub-1'],
      exampleDecisionsCount: 1,
      summaryPromptHint: 'Алиса (EARTH): Природа и уют',
    },
  };

  beforeEach(async () => {
    loadingFlag = false;
    paramMap$ = new BehaviorSubject(convertToParamMap({ actorId: 'actor-alisa' }));
    const mockShowcaseService = {
      showcase: () => mockShowcaseData,
      loading: () => loadingFlag,
      error: () => null,
      submitting: () => false,
      deletingAssetId: () => null,
      updatingAssetId: () => null,
      settingAvatarUrl: () => null,
      uploadProgress: () => null,
      clearShowcase: jasmine.createSpy('clearShowcase'),
      loadShowcase: jasmine.createSpy('loadShowcase').and.resolveTo(),
      addAsset: jasmine.createSpy('addAsset').and.resolveTo(mockShowcaseData.assets[0]),
      addAssetsBatch: jasmine.createSpy('addAssetsBatch').and.resolveTo(mockShowcaseData.assets),
      toggleFeatured: jasmine.createSpy('toggleFeatured').and.resolveTo(),
      updateAsset: jasmine.createSpy('updateAsset').and.resolveTo(mockShowcaseData.assets[0]),
      deleteAsset: jasmine.createSpy('deleteAsset').and.resolveTo(),
      publishViewNote: jasmine.createSpy('publishViewNote').and.resolveTo({}),
      setAvatar: jasmine.createSpy('setAvatar').and.resolveTo({
        actorId: 'actor-alisa',
        avatarImageUrl: 'https://example.test/clouds.png',
      }),
      upsertSkill: jasmine.createSpy('upsertSkill').and.resolveTo([]),
      deleteSkill: jasmine.createSpy('deleteSkill').and.resolveTo([]),
    };

    await TestBed.configureTestingModule({
      imports: [CharacterShowcasePageComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: paramMap$.asObservable() },
        },
        { provide: CharacterShowcaseService, useValue: mockShowcaseService },
        {
          provide: HeroesApiService,
          useValue: {
            heroes: () => [],
            loadHeroes: jasmine.createSpy('loadHeroes').and.resolveTo([]),
            getHeroPathway: jasmine.createSpy('getHeroPathway').and.resolveTo([]),
            listAchievements: jasmine.createSpy('listAchievements').and.resolveTo([]),
            addRelation: jasmine.createSpy('addRelation').and.resolveTo({}),
            removeRelation: jasmine.createSpy('removeRelation').and.resolveTo(),
          },
        },
        { provide: ProfileService, useValue: { activeHeroId: () => 'actor-alexey' } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CharacterShowcasePageComponent);
    fixture.detectChanges();
  });

  it('renders Alisa Character Showcase with assets, views, and agent brief', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Алиса · Character Showcase');
    expect(el.textContent).toContain('Облачка на закате');
    expect(el.textContent).toContain('Взгляд на влажные облачка');
    expect(el.textContent).toContain('character-actor-alisa');
    expect(el.textContent).toContain('Дизайн влажных облачков');
  });

  it('queues and submits multiple items via CharacterAssetUploadModalComponent', () => {
    const modalFixture = TestBed.createComponent(CharacterAssetUploadModalComponent);
    modalFixture.componentRef.setInput('isOpen', true);
    modalFixture.componentRef.setInput('actorName', 'Алиса');
    modalFixture.detectChanges();

    const modal = modalFixture.componentInstance;
    const emitted: any[] = [];
    modal.submitAssets.subscribe((items) => emitted.push(items));

    modal.slot = 'HERO_BANNER';
    modal.vectorTag = 'wet-clouds-ui';
    modal.caption = 'Тестовая загрузка';
    modal.prompt = 'Arcane sky with glowing clouds';
    modal.urlDraft = 'https://example.test/one.png';
    modal.addUrlToQueue();
    modal.urlDraft = 'https://example.test/two.png';
    modal.addUrlToQueue();
    modalFixture.detectChanges();

    expect(modal.queuedItems().length).toBe(2);
    expect(modal.totalToUpload()).toBe(2);

    modal.onSubmit();
    expect(emitted.length).toBe(1);
    expect(emitted[0].length).toBe(2);
    expect(emitted[0][0].url).toBe('https://example.test/one.png');
    expect(emitted[0][0].prompt).toBe('Arcane sky with glowing clouds');
    expect(emitted[0][1].url).toBe('https://example.test/two.png');

    // Keeps form and queue filled while upload runs
    expect(modal.queuedItems().length).toBe(2);
    expect(modal.slot).toBe('HERO_BANNER');
    expect(modal.vectorTag).toBe('wet-clouds-ui');
    expect(modal.caption).toBe('Тестовая загрузка');

    // Disables controls and renders explicit loading state when submitting
    modalFixture.componentRef.setInput('submitting', true);
    modalFixture.componentRef.setInput('uploadProgress', { done: 1, total: 2 });
    modalFixture.detectChanges();

    const modalEl: HTMLElement = modalFixture.nativeElement;
    const fieldset = modalEl.querySelector('fieldset') as HTMLFieldSetElement;
    expect(fieldset.disabled).toBeTrue();
    const banner = modalEl.querySelector('[data-testid="upload-loading-banner"]');
    expect(banner?.textContent).toContain('Загружаем файлы в витрину (1 из 2)...');
    expect(modalEl.textContent).toContain('Загрузка 1/2...');

    // Resets only after modal closes
    modalFixture.componentRef.setInput('submitting', false);
    modalFixture.componentRef.setInput('isOpen', false);
    modalFixture.detectChanges();
    expect(modal.queuedItems().length).toBe(0);
    expect(modal.slot).toBe('ATTENTION_HOOK');
    expect(modal.vectorTag).toBe('');
    expect(modal.prompt).toBe('');
  });

  it('renders real PNG/JPG <img> avatar in ActorAvatarComponent with SVG fallback on error', () => {
    const avatarFixture = TestBed.createComponent(ActorAvatarComponent);
    avatarFixture.componentRef.setInput('avatar', 'alisa');
    avatarFixture.componentRef.setInput('imageUrl', '/avatars/alisa.png');
    avatarFixture.detectChanges();

    const img = avatarFixture.nativeElement.querySelector('img') as HTMLImageElement | null;
    expect(img).toBeTruthy();
    expect(img?.getAttribute('src')).toBe('/avatars/alisa.png');

    avatarFixture.componentInstance.onImageError('/avatars/alisa.png');
    avatarFixture.detectChanges();
    expect(avatarFixture.nativeElement.querySelector('img')).toBeNull();
    expect(avatarFixture.nativeElement.querySelector('svg')).toBeTruthy();
  });

  it('hides previous character immediately when navigating to another character while loading', () => {
    loadingFlag = true;
    paramMap$.next(convertToParamMap({ actorId: 'actor-alexey' }));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Загрузка Character Showcase...');
    expect(el.textContent).not.toContain('Алиса · Character Showcase');
  });

  it('supports interactive zoom and confirmCrop in CharacterAvatarCropModalComponent', () => {
    const cropFixture = TestBed.createComponent(CharacterAvatarCropModalComponent);
    cropFixture.componentRef.setInput('isOpen', true);
    cropFixture.componentRef.setInput('actorName', 'Алиса');
    cropFixture.componentRef.setInput('sourceFilename', 'alisa.webp');
    cropFixture.componentRef.setInput(
      'sourceDataUrl',
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    );
    cropFixture.detectChanges();

    const cropComp = cropFixture.componentInstance;
    const emitted: any[] = [];
    cropComp.confirmCrop.subscribe((p) => emitted.push(p));

    cropComp.onZoomChange(2.0);
    expect(cropComp.zoom()).toBe(2.0);

    cropComp.onConfirm();
    expect(emitted.length).toBe(1);
    expect(emitted[0].filename).toBe('alisa-cropped.webp');
    expect(emitted[0].mimeType).toBe('image/webp');
  });

  it('asks friendly delete confirmation and displays loading progress while deleting', () => {
    const deleteFixture = TestBed.createComponent(CharacterAssetDeleteModalComponent);
    deleteFixture.componentRef.setInput('asset', mockShowcaseData.assets[0]);
    deleteFixture.componentRef.setInput('deleting', false);
    deleteFixture.detectChanges();

    const el: HTMLElement = deleteFixture.nativeElement;
    expect(el.textContent).toContain('Удалить фото из витрины?');
    expect(el.textContent).toContain('Облачка на закате');

    const confirmed: any[] = [];
    deleteFixture.componentInstance.confirm.subscribe((a) => confirmed.push(a));
    deleteFixture.componentInstance.onConfirm();
    expect(confirmed.length).toBe(1);
    expect(confirmed[0].id).toBe('asset-1');

    deleteFixture.componentRef.setInput('deleting', true);
    deleteFixture.detectChanges();
    expect(el.textContent).toContain('Удаляем фото и обновляем витрину...');
    expect(el.textContent).toContain('Удаление...');

    deleteFixture.componentRef.setInput('deleting', false);
    deleteFixture.componentRef.setInput('isCurrentAvatar', true);
    deleteFixture.detectChanges();
    expect(el.querySelector('[data-testid="delete-active-avatar-warning"]')).toBeTruthy();
  });

  it('renders single + icon on Добавить скилл button without duplicate +', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Добавить скилл');
    expect(el.textContent).not.toContain('+ Добавить скилл');
  });

  it('edits showcase category (slot) and AI intent via CharacterAssetEditModalComponent', () => {
    const editFixture = TestBed.createComponent(CharacterAssetEditModalComponent);
    editFixture.componentRef.setInput('asset', mockShowcaseData.assets[0]);
    editFixture.componentRef.setInput('saving', false);
    editFixture.detectChanges();

    const comp = editFixture.componentInstance;
    expect(comp.slot).toBe('HERO_BANNER');
    expect(comp.intent).toBe('showcase');

    const saved: any[] = [];
    comp.save.subscribe((ev) => saved.push(ev));

    comp.slot = 'DECISION_CARD';
    comp.intent = 'support';
    comp.vectorTag = 'earth-acceptance';
    comp.onSubmit();

    expect(saved.length).toBe(1);
    expect(saved[0].assetId).toBe('asset-1');
    expect(saved[0].payload.slot).toBe('DECISION_CARD');
    expect(saved[0].payload.intent).toBe('support');
    expect(saved[0].payload.vectorTag).toBe('earth-acceptance');
  });

  it('opens avatar preview modal on click and closes on cross button, outside click, and Escape', () => {
    const trigger: HTMLButtonElement | null = fixture.nativeElement.querySelector(
      '[data-testid="avatar-preview-trigger"]'
    );
    expect(trigger).toBeTruthy();
    expect(trigger!.className).toContain('inline-flex');
    expect(trigger!.className).toContain('w-24');
    expect(trigger!.className).toContain('h-24');

    trigger!.focus();
    trigger!.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    fixture.detectChanges();
    expect(document.activeElement).not.toBe(trigger);

    expect(fixture.componentInstance.avatarPreviewOpen()).toBeTrue();
    const previewOverlay = fixture.nativeElement.querySelector(
      '[aria-labelledby="avatar-preview-modal-title"]'
    ) as HTMLElement | null;
    expect(previewOverlay).toBeTruthy();
    expect(previewOverlay!.textContent).toContain('Аватар · Алиса');

    // Close via cross button
    const closeBtn = previewOverlay!.querySelector(
      '[data-testid="avatar-preview-close"]'
    ) as HTMLButtonElement | null;
    expect(closeBtn).toBeTruthy();
    closeBtn!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.avatarPreviewOpen()).toBeFalse();

    // Reopen and close via backdrop outside click
    trigger!.click();
    fixture.detectChanges();
    const reopenedOverlay = fixture.nativeElement.querySelector(
      '[aria-labelledby="avatar-preview-modal-title"]'
    ) as HTMLElement;
    reopenedOverlay.dispatchEvent(new MouseEvent('mousedown', { clientX: 5, clientY: 5, bubbles: true }));
    reopenedOverlay.dispatchEvent(new MouseEvent('click', { clientX: 5, clientY: 5, bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.avatarPreviewOpen()).toBeFalse();

    // Reopen and close via Escape key
    const previewFixture = TestBed.createComponent(CharacterAvatarPreviewModalComponent);
    previewFixture.componentRef.setInput('isOpen', true);
    previewFixture.componentRef.setInput('actorName', 'Алиса');
    previewFixture.componentRef.setInput('avatarIcon', 'alisa');
    previewFixture.componentRef.setInput('imageUrl', '/avatars/alisa.png');
    previewFixture.detectChanges();

    let closedCount = 0;
    previewFixture.componentInstance.close.subscribe(() => {
      closedCount += 1;
    });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(closedCount).toBe(1);
  });

  it('opens timeline-style asset card preview modal on image click and supports inline pencil editing', () => {
    const imgTrigger = fixture.nativeElement.querySelector(
      '[data-testid="asset-image-preview-trigger"]'
    ) as HTMLButtonElement | null;
    expect(imgTrigger).toBeTruthy();

    imgTrigger!.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.assetBeingPreviewedId()).toBe('asset-1');
    const modalOverlay = fixture.nativeElement.querySelector(
      '[aria-labelledby="asset-preview-modal-title"]'
    ) as HTMLElement | null;
    expect(modalOverlay).toBeTruthy();
    expect(modalOverlay!.textContent).toContain('Облачка на закате');
    expect(modalOverlay!.textContent).toContain('intent:showcase');

    // Open inline edit via pencil icon
    const pencilBtn = modalOverlay!.querySelector(
      '[data-testid="asset-preview-edit-pencil"]'
    ) as HTMLButtonElement | null;
    expect(pencilBtn).toBeTruthy();
    pencilBtn!.click();
    fixture.detectChanges();
    expect(modalOverlay!.textContent).toContain('Редактирование карточки ассета');

    // Close via cross button
    const closeBtn = modalOverlay!.querySelector(
      '[data-testid="asset-preview-close"]'
    ) as HTMLButtonElement | null;
    closeBtn!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.assetBeingPreviewedId()).toBeNull();

    // Standalone check for inline saveEdit output & Esc close
    const previewModalFixture = TestBed.createComponent(CharacterAssetPreviewModalComponent);
    previewModalFixture.componentRef.setInput('asset', mockShowcaseData.assets[0]);
    previewModalFixture.componentRef.setInput('actorName', 'Алиса');
    previewModalFixture.componentRef.setInput('actorAvatar', 'alisa');
    previewModalFixture.detectChanges();

    const comp = previewModalFixture.componentInstance;
    const savedEvents: any[] = [];
    comp.saveEdit.subscribe((ev) => savedEvents.push(ev));

    comp.startEdit();
    comp.editTitle = 'Обновленный заголовок';
    comp.editCaption = 'Новое описание для ИИ и зрителей';
    comp.editSlot = 'ATTENTION_HOOK';
    comp.editIntent = 'support';
    comp.submitEdit();

    expect(savedEvents.length).toBe(1);
    expect(savedEvents[0].assetId).toBe('asset-1');
    expect(savedEvents[0].payload.title).toBe('Обновленный заголовок');
    expect(savedEvents[0].payload.caption).toBe('Новое описание для ИИ и зрителей');
    expect(savedEvents[0].payload.slot).toBe('ATTENTION_HOOK');
    expect(savedEvents[0].payload.intent).toBe('support');
  });

  it('allows setting both SHOWCASE_DB and MEDIA_HUB images as main avatar in gallery and preview modal', async () => {
    const mediaHubAsset = {
      ...mockShowcaseData.assets[0],
      id: 'hub-asset-99',
      title: 'Алиса из Media Hub',
      url: 'https://example.test/hub-alisa.png',
      thumbnailUrl: 'https://example.test/hub-alisa.png',
      source: 'MEDIA_HUB' as const,
    };

    const galleryFixture = TestBed.createComponent(CharacterShowcaseGalleryComponent);
    galleryFixture.componentRef.setInput('actorName', 'Алиса');
    galleryFixture.componentRef.setInput('folderPath', 'universe/characters/actor-alisa');
    galleryFixture.componentRef.setInput('assets', [mockShowcaseData.assets[0], mediaHubAsset]);
    galleryFixture.componentRef.setInput('currentAvatarUrl', mockShowcaseData.assets[0].url);
    galleryFixture.detectChanges();

    const avatarBtns = Array.from(
      galleryFixture.nativeElement.querySelectorAll('[data-testid="asset-set-avatar-btn"]'),
    ) as HTMLButtonElement[];
    expect(avatarBtns.length).toBe(2);
    expect(avatarBtns[0].disabled).toBeTrue();
    expect(avatarBtns[0].textContent).toContain('Главный аватар');
    expect(avatarBtns[1].disabled).toBeFalse();
    expect(avatarBtns[1].textContent).toContain('Сделать аватаром');

    const activeBadges = galleryFixture.nativeElement.querySelectorAll(
      '[data-testid="asset-active-avatar-badge"]',
    );
    expect(activeBadges.length).toBe(1);

    const emittedFromGallery: any[] = [];
    galleryFixture.componentInstance.setAsAvatar.subscribe((a) => emittedFromGallery.push(a));
    avatarBtns[1].click();
    expect(emittedFromGallery.length).toBe(1);
    expect(emittedFromGallery[0].id).toBe('hub-asset-99');

    // Preview modal also exposes "Сделать аватаром" for MEDIA_HUB assets
    const previewFixture = TestBed.createComponent(CharacterAssetPreviewModalComponent);
    previewFixture.componentRef.setInput('asset', mediaHubAsset);
    previewFixture.componentRef.setInput('actorName', 'Алиса');
    previewFixture.componentRef.setInput('actorAvatarUrl', '/avatars/alisa.png');
    previewFixture.detectChanges();

    const previewAvatarBtn = previewFixture.nativeElement.querySelector(
      '[data-testid="asset-preview-set-avatar-btn"]',
    ) as HTMLButtonElement | null;
    expect(previewAvatarBtn).toBeTruthy();
    expect(previewAvatarBtn!.disabled).toBeFalse();
    expect(previewAvatarBtn!.textContent).toContain('Сделать аватаром');

    const emittedFromModal: any[] = [];
    previewFixture.componentInstance.setAsAvatar.subscribe((a) => emittedFromModal.push(a));
    previewAvatarBtn!.click();
    expect(emittedFromModal.length).toBe(1);
    expect(emittedFromModal[0].id).toBe('hub-asset-99');

    // Page component delegates both SHOWCASE_DB and MEDIA_HUB assets cleanly
    const service = TestBed.inject(CharacterShowcaseService) as any;
    await fixture.componentInstance.handleSetAssetAsAvatar(mockShowcaseData.assets[0]);
    expect(service.setAvatar).toHaveBeenCalledWith('actor-alisa', {
      url: 'https://example.test/clouds.png',
      showcaseAssetId: 'asset-1',
    });

    await fixture.componentInstance.handleSetAssetAsAvatar(mediaHubAsset);
    expect(service.setAvatar).toHaveBeenCalledWith('actor-alisa', {
      url: 'https://example.test/hub-alisa.png',
      showcaseAssetId: undefined,
    });
  });

  it('renders profile insights, collectible cards shelf, relations panel, and filters views vs activity', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[data-testid="hero-profile-insights"]')?.textContent).toContain('Природа и уют');
    expect(el.querySelector('[data-testid="hero-profile-insights"]')?.textContent).toContain('Прогулка с фото');
    expect(el.querySelector('[data-testid="hero-cards-shelf"]')?.textContent).toContain('Алиса · Cyber City');
    expect(el.querySelector('[data-testid="hero-cards-shelf"]')?.textContent).toContain('Алиса · Lemon Team');
    expect(el.querySelector('[data-testid="hero-relations-panel"]')?.textContent).toContain('Юноша');

    // Voice tabs in CharacterProfileInsightsComponent
    const insightsFixture = TestBed.createComponent(CharacterProfileInsightsComponent);
    insightsFixture.componentRef.setInput('actorName', 'Алиса');
    insightsFixture.componentRef.setInput('sampleVoices', {
      support: 'Поддерживаю!',
      counter: 'Проверим факты!',
      paradox: 'Баланс света и уюта.',
    });
    insightsFixture.detectChanges();
    expect(insightsFixture.nativeElement.textContent).toContain('Баланс света и уюта.');
    const voiceTabs = Array.from(
      insightsFixture.nativeElement.querySelectorAll('[role="tab"]'),
    ) as HTMLButtonElement[];
    voiceTabs[1].click();
    insightsFixture.detectChanges();
    expect(insightsFixture.nativeElement.textContent).toContain('Проверим факты!');

    // Theme filter in CharacterCardsShelfComponent
    const shelfFixture = TestBed.createComponent(CharacterCardsShelfComponent);
    shelfFixture.componentRef.setInput('actorId', 'actor-alisa');
    shelfFixture.componentRef.setInput('actorName', 'Алиса');
    shelfFixture.componentRef.setInput('cards', mockShowcaseData.cards);
    shelfFixture.detectChanges();
    expect(shelfFixture.componentInstance.filteredCards().length).toBe(2);
    shelfFixture.componentInstance.selectedTheme.set('cyberpunk');
    expect(shelfFixture.componentInstance.filteredCards().length).toBe(1);
    expect(shelfFixture.componentInstance.filteredCards()[0].title).toContain('Cyber City');

    // Relations panel filter
    const relFixture = TestBed.createComponent(CharacterRelationsPanelComponent);
    relFixture.componentRef.setInput('actorId', 'actor-alisa');
    relFixture.componentRef.setInput('actorName', 'Алиса');
    relFixture.componentRef.setInput('activeHeroId', 'actor-alexey');
    relFixture.componentRef.setInput('relations', mockShowcaseData.relations);
    relFixture.detectChanges();
    expect(relFixture.componentInstance.filteredItems().length).toBe(1);
    relFixture.componentInstance.selectedType.set('RIVAL');
    expect(relFixture.componentInstance.filteredItems().length).toBe(0);

    // Views stream mode filter (views vs activity)
    const viewsFixture = TestBed.createComponent(CharacterViewsStreamComponent);
    viewsFixture.componentRef.setInput('actorName', 'Алиса');
    viewsFixture.componentRef.setInput('seasonsFeedSlug', 'character-actor-alisa');
    viewsFixture.componentRef.setInput('vectors', []);
    viewsFixture.componentRef.setInput('views', mockShowcaseData.views);
    viewsFixture.componentRef.setInput('assets', []);
    viewsFixture.detectChanges();
    expect(viewsFixture.componentInstance.filteredViews().length).toBe(2);
    viewsFixture.componentInstance.viewMode.set('views');
    expect(viewsFixture.componentInstance.filteredViews().length).toBe(1);
    expect(viewsFixture.componentInstance.filteredViews()[0].id).toBe('view-1');
    viewsFixture.componentInstance.viewMode.set('activity');
    expect(viewsFixture.componentInstance.filteredViews().length).toBe(1);
    expect(viewsFixture.componentInstance.filteredViews()[0].id).toBe('view-2-event');
  });
});

