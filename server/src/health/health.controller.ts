import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service';
import { MediaSeasonsService } from '../media/media-seasons.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediaSeasons: MediaSeasonsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Service health and connectivity status' })
  async getHealth() {
    let heroesCount = 0;
    let cardsCount = 0;
    let postsCount = 0;
    try {
      const [h, c, p] = await Promise.all([
        this.db.query<{ count: number }>('SELECT count(*)::int AS count FROM heroes'),
        this.db.query<{ count: number }>('SELECT count(*)::int AS count FROM hero_cards'),
        this.db.query<{ count: number }>('SELECT count(*)::int AS count FROM hero_posts'),
      ]);
      heroesCount = h.rows[0]?.count ?? 0;
      cardsCount = c.rows[0]?.count ?? 0;
      postsCount = p.rows[0]?.count ?? 0;
    } catch {
      // DB offline
    }

    const seasonsConnected = await this.mediaSeasons.checkSeasonsHealth();
    return {
      status: 'ok',
      project: 'lemon-heroes',
      backend: 'nestjs',
      database: this.db.databaseName,
      heroesCount,
      cardsCount,
      postsCount,
      seasonsUrl: this.mediaSeasons.seasonsUrl,
      mediaHubUrl: this.mediaSeasons.mediaHubUrl,
      seasonsConnected,
    };
  }
}
