import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { pluralizeRu } from '../../../core/utils/hero-ui.utils';
import type {
  HeroZonePresenceDto,
  HeroicPathPointDto,
  HeroicPathResponseDto,
  SpaceHeroPresenceSummaryDto,
  SpaceMapStationSummaryDto,
  SpacePresenceMapResponseDto,
} from '@lemon/space-sdk';

interface MapNodePoint {
  id: string;
  x: number;
  y: number;
  nx: number;
  ny: number;
  title: string;
  emoji: string;
  accent: string;
  kind: 'station' | 'zone' | 'waypoint';
  stage?: string;
  badge?: string;
  subtitle?: string;
  isHighlighted: boolean;
  heroCount?: number;
}

interface MapEdgeLine {
  id: string;
  d: string;
  stroke: string;
  dashed: boolean;
  opacity: number;
}

const STAGE_STYLES: Record<string, { label: string; icon: string; color: string }> = {
  idea: { label: 'Идея', icon: '💡', color: '#38bdf8' },
  active: { label: 'В работе', icon: '🔥', color: '#f59e0b' },
  review: { label: 'На проверке', icon: '🔎', color: '#a855f7' },
  done: { label: 'Завершено', icon: '✅', color: '#34d399' },
  rest: { label: 'Пауза', icon: '🌙', color: '#94a3b8' },
};

@Component({
  selector: 'app-character-space-map',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-space-map.component.html',
})
export class CharacterSpaceMapComponent {
  readonly actorId = input.required<string>();
  readonly actorName = input<string>('');
  protected readonly pluralizeRu = pluralizeRu;
  readonly spacePath = input<(HeroicPathResponseDto & { spaceConnected?: boolean }) | null>(null);
  readonly presenceMap = input<(SpacePresenceMapResponseDto & { spaceConnected?: boolean }) | null>(null);

  readonly mapScope = signal<'hero' | 'world'>('hero');
  readonly selectedZoneId = signal<string | null>(null);

  readonly activeZones = computed<HeroZonePresenceDto[]>(() => this.spacePath()?.activeZones ?? []);
  readonly heroPoints = computed<HeroicPathPointDto[]>(() => this.spacePath()?.points ?? []);
  readonly worldHeroes = computed<SpaceHeroPresenceSummaryDto[]>(() => this.presenceMap()?.heroes ?? []);
  readonly worldStations = computed<SpaceMapStationSummaryDto[]>(() => this.presenceMap()?.stations ?? []);

  readonly hasAnyMapData = computed(
    () =>
      this.activeZones().length > 0 ||
      this.heroPoints().length > 0 ||
      this.worldStations().length > 0 ||
      this.worldHeroes().length > 0,
  );

  private readonly bounds = computed(() => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const st of this.worldStations()) {
      xs.push(st.x);
      ys.push(st.y);
    }
    for (const z of this.activeZones()) {
      xs.push(z.x);
      ys.push(z.y);
    }
    for (const pt of this.heroPoints()) {
      xs.push(pt.x);
      ys.push(pt.y);
    }
    for (const wp of this.presenceMap()?.waypoints ?? []) {
      xs.push(wp.x);
      ys.push(wp.y);
    }
    if (xs.length === 0) {
      return { minX: -400, maxX: 400, minY: -220, maxY: 220 };
    }
    const minX = Math.min(...xs) - 70;
    const maxX = Math.max(...xs) + 70;
    const minY = Math.min(...ys) - 55;
    const maxY = Math.max(...ys) + 55;
    return {
      minX,
      maxX: maxX === minX ? minX + 200 : maxX,
      minY,
      maxY: maxY === minY ? minY + 140 : maxY,
    };
  });

  private project(x: number, y: number): { nx: number; ny: number } {
    const b = this.bounds();
    const nx = 44 + ((x - b.minX) / (b.maxX - b.minX)) * (712);
    const ny = 38 + ((y - b.minY) / (b.maxY - b.minY)) * (264);
    return { nx: Math.round(nx), ny: Math.round(ny) };
  }

  private curve(x1: number, y1: number, x2: number, y2: number): string {
    const mx = Math.round((x1 + x2) / 2);
    const my = Math.round((y1 + y2) / 2) - 18;
    return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
  }

  readonly stationNodes = computed<MapNodePoint[]>(() => {
    const activeSet = new Set(this.activeZones().map((z) => z.zoneId));
    const isWorld = this.mapScope() === 'world';
    return this.worldStations().map((st) => {
      const p = this.project(st.x, st.y);
      const isHeroHere = activeSet.has(st.id);
      return {
        id: st.id,
        x: st.x,
        y: st.y,
        nx: p.nx,
        ny: p.ny,
        title: st.title,
        emoji: st.emoji,
        accent: isHeroHere ? '#34d399' : st.accent || '#64748b',
        kind: 'station',
        badge: isWorld && st.activeHeroesCount > 0 ? `👥 ${st.activeHeroesCount}` : isHeroHere ? '📍 Здесь' : undefined,
        subtitle: st.subtitle,
        isHighlighted: isWorld ? st.activeHeroesCount > 0 : isHeroHere,
        heroCount: st.activeHeroesCount,
      };
    });
  });

  /** Hero active zones that are NOT represented by a station node */
  readonly customZoneNodes = computed<MapNodePoint[]>(() => {
    const stationIds = new Set(this.worldStations().map((s) => s.id));
    const raw = this.activeZones()
      .filter((z) => !stationIds.has(z.zoneId))
      .map((z) => {
        const p = this.project(z.x, z.y);
        return {
          id: z.zoneId,
          x: z.x,
          y: z.y,
          nx: p.nx,
          ny: p.ny,
          title: z.title,
          emoji: z.emoji,
          accent: '#34d399',
          kind: 'zone' as const,
          badge: `${z.workPoints} PP`,
          subtitle: z.currentWorkSummary ?? z.role ?? undefined,
          isHighlighted: true,
        };
      });

    // HPB-29: spread overlapping zone markers that share identical/close coordinates so labels never collide
    const placed: MapNodePoint[] = [];
    for (const node of raw) {
      let nx = node.nx;
      let ny = node.ny;
      const nearby = placed.filter((other) => Math.hypot(other.nx - nx, other.ny - ny) < 64);
      if (nearby.length > 0) {
        const idx = placed.length;
        const angle = (idx * 137.5 * Math.PI) / 180;
        const dist = 74 + Math.floor(idx / 4) * 32;
        nx = Math.max(70, Math.min(730, Math.round(nx + Math.cos(angle) * dist)));
        ny = Math.max(46, Math.min(294, Math.round(ny + Math.sin(angle) * (dist * 0.65))));
      }
      placed.push({ ...node, nx, ny });
    }
    return placed;
  });

  readonly waypointNodes = computed<MapNodePoint[]>(() => {
    const isWorld = this.mapScope() === 'world';
    const heroPtMap = new Map(this.heroPoints().map((pt) => [pt.id, pt]));

    if (!isWorld) {
      return this.heroPoints().map((pt) => {
        const p = this.project(pt.x, pt.y);
        const st = this.stageInfo(pt.stage);
        return {
          id: pt.id,
          x: pt.x,
          y: pt.y,
          nx: p.nx,
          ny: p.ny,
          title: pt.title,
          emoji: pt.emoji,
          accent: st.color,
          kind: 'waypoint',
          stage: pt.stage,
          badge: pt.heroWorkPoints > 0 ? `+${pt.heroWorkPoints} PP` : st.label,
          subtitle: pt.subtitle,
          isHighlighted: true,
        };
      });
    }

    return (this.presenceMap()?.waypoints ?? []).map((wp) => {
      const p = this.project(wp.x, wp.y);
      const st = this.stageInfo(wp.stage);
      const isHeroPt = heroPtMap.has(wp.id);
      return {
        id: wp.id,
        x: wp.x,
        y: wp.y,
        nx: p.nx,
        ny: p.ny,
        title: wp.title,
        emoji: wp.emoji,
        accent: isHeroPt ? '#facc15' : st.color,
        kind: 'waypoint',
        stage: wp.stage,
        badge: isHeroPt ? '⭐ Путь героя' : st.label,
        subtitle: wp.subtitle,
        isHighlighted: isHeroPt,
      };
    });
  });

  readonly mapEdges = computed<MapEdgeLine[]>(() => {
    const edges: MapEdgeLine[] = [];
    const nodeById = new Map<string, MapNodePoint>();
    for (const n of [...this.stationNodes(), ...this.customZoneNodes(), ...this.waypointNodes()]) {
      nodeById.set(n.id, n);
    }

    if (this.mapScope() === 'hero') {
      const heroZoneNodes = this.activeZones()
        .map((z) => nodeById.get(z.zoneId))
        .filter((n): n is MapNodePoint => Boolean(n));

      for (let i = 0; i < heroZoneNodes.length - 1; i++) {
        edges.push({
          id: `hz-${heroZoneNodes[i].id}-${heroZoneNodes[i + 1].id}`,
          d: this.curve(heroZoneNodes[i].nx, heroZoneNodes[i].ny, heroZoneNodes[i + 1].nx, heroZoneNodes[i + 1].ny),
          stroke: '#34d399',
          dashed: true,
          opacity: 0.8,
        });
      }

      for (const pt of this.heroPoints()) {
        const ptNode = nodeById.get(pt.id);
        if (!ptNode) continue;
        const parentNode = pt.parentId ? nodeById.get(pt.parentId) : null;
        const zoneNode = pt.zoneId ? nodeById.get(pt.zoneId) : null;
        const anchor = parentNode ?? zoneNode ?? heroZoneNodes[0] ?? null;
        if (anchor && anchor.id !== ptNode.id) {
          edges.push({
            id: `hp-${anchor.id}-${ptNode.id}`,
            d: this.curve(anchor.nx, anchor.ny, ptNode.nx, ptNode.ny),
            stroke: '#facc15',
            dashed: false,
            opacity: 0.85,
          });
        }
      }
    } else {
      for (const wp of this.presenceMap()?.waypoints ?? []) {
        const wpNode = nodeById.get(wp.id);
        if (!wpNode) continue;
        const anchor = (wp.parentId && nodeById.get(wp.parentId)) || (wp.originStationId && nodeById.get(wp.originStationId));
        if (anchor && anchor.id !== wpNode.id) {
          edges.push({
            id: `ww-${anchor.id}-${wpNode.id}`,
            d: this.curve(anchor.nx, anchor.ny, wpNode.nx, wpNode.ny),
            stroke: this.stageInfo(wp.stage).color,
            dashed: !wp.parentId,
            opacity: 0.55,
          });
        }
      }
    }

    return edges;
  });

  readonly filteredWorldHeroes = computed(() => {
    const zId = this.selectedZoneId();
    const list = this.worldHeroes();
    if (!zId) return list;
    return list.filter((h) => h.activeZones.some((z) => z.zoneId === zId));
  });

  stageInfo(stage?: string) {
    return STAGE_STYLES[stage ?? 'idea'] ?? STAGE_STYLES['idea'];
  }

  heroLabel(hero: SpaceHeroPresenceSummaryDto): string {
    return hero.displayName?.trim() || hero.actorId.replace(/^actor-/, '');
  }

  toggleStationFilter(stationId: string): void {
    if (this.mapScope() !== 'world') return;
    this.selectedZoneId.update((cur) => (cur === stationId ? null : stationId));
  }
}
