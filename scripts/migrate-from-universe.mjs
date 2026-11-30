#!/usr/bin/env node
/**
 * Idempotent migration script copying live rows from lemon_universe_db
 * (arena_actors, character_showcase_assets) into lemon_heroes_db (heroes, hero_showcase_assets).
 *
 * Usage:
 *   UNIVERSE_DATABASE_URL="postgresql://..." HEROES_DATABASE_URL="postgresql://..." node scripts/migrate-from-universe.mjs
 */
import { Pool } from 'pg';

const universeUrl =
  process.env.UNIVERSE_DATABASE_URL ||
  'postgresql://lemon:secret@127.0.0.1:5435/lemon_universe_db';
const heroesUrl =
  process.env.HEROES_DATABASE_URL ||
  'postgresql://lemon:lemon_dev_password@127.0.0.1:5445/lemon_heroes_db';

async function main() {
  const src = new Pool({ connectionString: universeUrl });
  const dst = new Pool({ connectionString: heroesUrl });

  try {
    const actorsRes = await src.query(`
      SELECT
        id, handle, flow_id, owner_profile_id, name, title, category, category_label,
        avatar_icon, avatar_image_url, accent_color, rank_label, quote, paradox_philosophy,
        favorite_desire, affinities, skills, traits, sample_voices,
        voice_pitch, voice_rate, voices_count, is_lead, created_at
      FROM arena_actors
    `);

    let heroesMigrated = 0;
    for (const a of actorsRes.rows) {
      await dst.query(
        `
          INSERT INTO heroes (
            id, handle, flow_id, owner_profile_id, name, title, category, category_label,
            avatar_icon, avatar_image_url, accent_color, rank_label, quote, paradox_philosophy,
            favorite_desire, affinities, skills, traits, sample_voices,
            voice_pitch, voice_rate, voices_count, is_lead, created_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13, $14,
            $15, $16, $17::jsonb, $18::jsonb, $19::jsonb,
            $20, $21, $22, $23, $24
          )
          ON CONFLICT (id) DO UPDATE SET
            avatar_image_url = COALESCE(EXCLUDED.avatar_image_url, heroes.avatar_image_url),
            skills = CASE
              WHEN jsonb_array_length(COALESCE(EXCLUDED.skills, '[]'::jsonb)) > 0
              THEN EXCLUDED.skills
              ELSE heroes.skills
            END,
            updated_at = NOW()
        `,
        [
          a.id,
          a.handle,
          a.flow_id,
          a.owner_profile_id,
          a.name,
          a.title,
          a.category,
          a.category_label,
          a.avatar_icon,
          a.avatar_image_url,
          a.accent_color,
          a.rank_label,
          a.quote,
          a.paradox_philosophy,
          a.favorite_desire,
          a.affinities || [],
          JSON.stringify(a.skills || []),
          JSON.stringify(a.traits || {}),
          JSON.stringify(a.sample_voices || {}),
          a.voice_pitch ?? 1.0,
          a.voice_rate ?? 1.0,
          a.voices_count ?? 0,
          Boolean(a.is_lead),
          a.created_at || new Date(),
        ],
      );
      heroesMigrated += 1;
    }

    const assetsRes = await src.query(`
      SELECT
        id, actor_id, media_asset_id, slot, intent, vector_tag,
        title, caption, url, thumbnail_url, filename, mime_type,
        source_asset_id, style, prompt, tags, visibility, is_featured,
        sort_order, usage_count, created_at
      FROM character_showcase_assets
    `);

    let assetsMigrated = 0;
    for (const s of assetsRes.rows) {
      await dst.query(
        `
          INSERT INTO hero_showcase_assets (
            id, hero_id, media_asset_id, slot, intent, vector_tag,
            title, caption, url, thumbnail_url, filename, mime_type,
            source_asset_id, style, prompt, tags, visibility, is_featured,
            sort_order, usage_count, created_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11, $12,
            $13, $14, $15, $16, $17, $18,
            $19, $20, $21
          )
          ON CONFLICT (id) DO NOTHING
        `,
        [
          s.id,
          s.actor_id,
          s.media_asset_id,
          s.slot,
          s.intent,
          s.vector_tag,
          s.title,
          s.caption,
          s.url,
          s.thumbnail_url,
          s.filename,
          s.mime_type,
          s.source_asset_id,
          s.style,
          s.prompt,
          s.tags || [],
          s.visibility || 'PUBLIC',
          Boolean(s.is_featured),
          s.sort_order ?? 0,
          s.usage_count ?? 0,
          s.created_at || new Date(),
        ],
      );
      assetsMigrated += 1;
    }

    console.log(`Migrated ${heroesMigrated} heroes and ${assetsMigrated} showcase assets.`);
  } finally {
    await src.end();
    await dst.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
