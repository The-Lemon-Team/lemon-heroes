export type {
  ActorSkillCategory,
  ActorSkillDto as ActorSkill,
  ActorSkillLevel,
  CharacterDevelopmentVectorDto as CharacterDevelopmentVector,
  CharacterShowcaseAssetDto as CharacterShowcaseAsset,
  CharacterViewNoteDto as CharacterViewNote,
  ShowcaseAssetIntent,
  ShowcaseAssetSlot,
} from '@lemon/heroes-sdk';

export type {
  CreateShowcaseAssetRequest,
  UpdateShowcaseAssetRequest,
} from '../services/character-showcase.service';

export interface CreateCharacterViewRequest {
  title?: string;
  text: string;
  type?: 'thought' | 'action' | 'proposal';
  moodEmoji?: string;
  vectorTag?: string;
  tags?: string[];
  mediaAssetIds?: string[];
  todoList?: Array<{ id?: string; title: string; completed?: boolean; priority?: 'LOW' | 'MEDIUM' | 'HIGH' }>;
  pinToHero?: boolean;
}

export interface UpsertActorSkillRequest {
  id?: string;
  name: string;
  category?: import('@lemon/heroes-sdk').ActorSkillCategory;
  level?: import('@lemon/heroes-sdk').ActorSkillLevel;
  description?: string;
  tags?: string[];
  isPrimary?: boolean;
  source?: 'CANONICAL' | 'CUSTOM' | 'AGENT';
}
