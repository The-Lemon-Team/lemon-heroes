import type { ActorSkillDto } from './actors-skills.seed';
import type { ArenaActorCardDto } from './actors.seed';
import {
  HERO_SPECIALIZATION_META,
  HERO_WORK_MODE_META,
  normalizeHeroSpecialization,
  normalizeHeroWorkMode,
} from './specializations';
import type { ActorTaskMatchDto, ListHeroesQuery, MatchHeroesForTaskInput } from './types';

const TOWER_NEEDLES: Record<string, string[]> = {
  FIRE: ['fire', 'огонь', 'башня огня'],
  AIR: ['air', 'воздух', 'башня воздуха'],
  EARTH: ['earth', 'земля', 'башня земли'],
  WATER: ['water', 'вода', 'башня воды'],
};

export function filterHeroCards(
  cards: ArenaActorCardDto[],
  query: ListHeroesQuery = {},
): ArenaActorCardDto[] {
  const category = query.category?.trim().toUpperCase();
  const search = query.search?.trim().toLowerCase();
  const tower = query.tower?.trim().toUpperCase();
  const specialization =
    query.specialization && query.specialization.toString().trim().toUpperCase() !== 'ALL'
      ? normalizeHeroSpecialization(query.specialization)
      : null;
  const workMode =
    query.workMode && query.workMode.toString().trim().toUpperCase() !== 'ALL'
      ? normalizeHeroWorkMode(query.workMode)
      : null;
  const guildRank = query.guildRank?.trim().toUpperCase();
  const isLeadParam =
    typeof query.isLead === 'boolean'
      ? String(query.isLead)
      : query.isLead?.trim().toLowerCase();
  const skillNeedle = query.skill?.trim().toLowerCase();

  const filtered = cards.filter((actor) => {
    if (category && category !== 'ALL' && actor.category.toUpperCase() !== category) {
      return false;
    }
    const effectiveIsLead = Boolean(actor.isLead || actor.guildRank === 'MASTER');
    if (isLeadParam === 'true' && !effectiveIsLead) return false;
    if (isLeadParam === 'false' && effectiveIsLead) return false;
    if (guildRank && guildRank !== 'ALL' && actor.guildRank !== guildRank) return false;

    if (specialization) {
      const primary = actor.specialization ?? null;
      const secondary = actor.secondarySpecializations ?? [];
      if (primary !== specialization && !secondary.includes(specialization)) {
        return false;
      }
    }

    if (workMode && actor.workMode !== workMode) {
      return false;
    }

    if (tower && tower !== 'ALL') {
      if (actor.tower && actor.tower.toUpperCase() === tower) {
        // Explicit tower match
      } else {
        const needles = TOWER_NEEDLES[tower] ?? [tower.toLowerCase()];
        const haystack = `${actor.title} ${actor.categoryLabel} ${actor.affinities.join(' ')}`.toLowerCase();
        if (!needles.some((needle) => haystack.includes(needle))) {
          return false;
        }
      }
    }

    if (skillNeedle) {
      const skills = actor.skills ?? [];
      const matched = skills.some((s) => {
        const hay = `${s.id} ${s.name} ${s.category} ${s.description ?? ''} ${s.tags.join(' ')}`.toLowerCase();
        return hay.includes(skillNeedle);
      });
      if (!matched) return false;
    }

    if (search) {
      const specLabels = [
        actor.specialization ? HERO_SPECIALIZATION_META[actor.specialization]?.label : '',
        ...(actor.secondarySpecializations ?? []).map((s) => HERO_SPECIALIZATION_META[s]?.label ?? s),
        actor.workMode ? HERO_WORK_MODE_META[actor.workMode]?.label : '',
      ];
      const skillsHaystack = (actor.skills ?? []).flatMap((s) => [
        s.id,
        s.name,
        s.category,
        s.description ?? '',
        ...s.tags,
      ]);
      const haystack = [
        actor.id,
        actor.handle,
        actor.name,
        actor.title,
        actor.categoryLabel,
        actor.rankLabel,
        actor.quote,
        actor.favoriteDesire,
        actor.specialization ?? '',
        ...(actor.secondarySpecializations ?? []),
        actor.workMode ?? '',
        ...specLabels,
        actor.engineeringRole ?? '',
        actor.everydayRole ?? '',
        ...(actor.workConditions ?? []),
        ...actor.affinities,
        ...skillsHaystack,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    return true;
  });

  if (specialization) {
    // Primary specialization matches appear before secondary specialization matches
    return filtered.slice().sort((a, b) => {
      const aPrimary = a.specialization === specialization ? 1 : 0;
      const bPrimary = b.specialization === specialization ? 1 : 0;
      return bPrimary - aPrimary;
    });
  }

  return filtered;
}

export function matchHeroesForTask(
  actors: ArenaActorCardDto[],
  dto: MatchHeroesForTaskInput,
): ActorTaskMatchDto[] {
  const rawParts = [dto.task, ...(dto.requiredSkills ?? []), ...(dto.requiredConditions ?? [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const tokens = Array.from(
    new Set(rawParts.split(/[^a-zа-яё0-9_-]+/i).filter((t) => t.length >= 2)),
  );
  const explicitSkills = (dto.requiredSkills ?? [])
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const towerPref = dto.tower?.trim().toUpperCase();
  const limit = Math.min(24, Math.max(1, Number(dto.limit ?? 5)));

  const scored: ActorTaskMatchDto[] = actors.map((actor) => {
    const skills = actor.skills ?? [];
    let score = 0;
    const matchedSkills: ActorSkillDto[] = [];
    const matchedKeywords = new Set<string>();
    const reasons: string[] = [];

    for (const skill of skills) {
      const skillHaystack = `${skill.id} ${skill.name} ${skill.category} ${skill.description ?? ''} ${skill.tags.join(' ')}`.toLowerCase();
      let hits = 0;

      for (const req of explicitSkills) {
        if (skillHaystack.includes(req) || skill.category.toLowerCase() === req) {
          hits += 2;
          matchedKeywords.add(req);
        }
      }
      for (const tok of tokens) {
        if (tok.length >= 3 && skillHaystack.includes(tok)) {
          hits += 1;
          matchedKeywords.add(tok);
        }
      }

      if (hits > 0) {
        matchedSkills.push(skill);
        score += skill.level * 5 + (skill.isPrimary ? 5 : 0) + hits * 6;
        reasons.push(`Навык [${skill.level}/5]: ${skill.name}`);
      }
    }

    const roleAndCondHaystack = [
      actor.engineeringRole ?? '',
      actor.everydayRole ?? '',
      ...(actor.workConditions ?? []),
      ...actor.affinities,
      actor.title,
    ]
      .join(' ')
      .toLowerCase();

    for (const tok of tokens) {
      if (tok.length >= 3 && roleAndCondHaystack.includes(tok)) {
        score += 4;
        matchedKeywords.add(tok);
      }
    }

    for (const cond of actor.workConditions ?? []) {
      const condLower = cond.toLowerCase();
      if (tokens.some((tok) => tok.length >= 4 && condLower.includes(tok))) {
        reasons.push(`Условие: ${cond}`);
        break;
      }
    }

    if (towerPref && actor.tower?.toUpperCase() === towerPref) {
      score += 12;
      reasons.push(`Башня ${towerPref}`);
    }

    const reqSpecs = (dto.requiredSpecializations ?? [])
      .map((s) => normalizeHeroSpecialization(s))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    if (reqSpecs.length > 0) {
      if (actor.specialization && reqSpecs.includes(actor.specialization)) {
        score += 18;
        reasons.push(`Специализация: ${HERO_SPECIALIZATION_META[actor.specialization].label}`);
      } else if ((actor.secondarySpecializations ?? []).some((s) => reqSpecs.includes(s))) {
        const matchedSec = (actor.secondarySpecializations ?? []).find((s) => reqSpecs.includes(s))!;
        score += 9;
        reasons.push(`Смежная роль: ${HERO_SPECIALIZATION_META[matchedSec].label}`);
      }
    }

    const reqWorkMode = dto.workMode ? normalizeHeroWorkMode(dto.workMode) : null;
    if (reqWorkMode && actor.workMode === reqWorkMode) {
      score += 8;
      reasons.push(`Формат: ${HERO_WORK_MODE_META[reqWorkMode].label}`);
    }

    const topSkill = matchedSkills[0] ?? skills.find((s) => s.isPrimary) ?? skills[0];
    const suggestedRole = topSkill?.name || actor.engineeringRole || actor.title;

    return {
      actor: {
        id: actor.id,
        handle: actor.handle,
        name: actor.name,
        title: actor.title,
        avatarIcon: actor.avatarIcon,
        avatarImageUrl: actor.avatarImageUrl ?? null,
        accentColor: actor.accentColor,
        tower: actor.tower,
        specialization: actor.specialization,
        secondarySpecializations: actor.secondarySpecializations,
        workMode: actor.workMode,
        engineeringRole: actor.engineeringRole,
        workConditions: actor.workConditions,
      },
      score,
      fitPercent: Math.min(100, Math.round((score / 60) * 100)),
      matchedSkills,
      matchedKeywords: Array.from(matchedKeywords),
      suggestedRole,
      reasons: reasons.slice(0, 4),
    };
  });

  return scored
    .filter((item) => item.score > 0 || tokens.length === 0)
    .sort((a, b) => b.score - a.score || b.matchedSkills.length - a.matchedSkills.length)
    .slice(0, limit);
}
