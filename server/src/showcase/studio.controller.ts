import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ShowcaseService } from './showcase.service';

@ApiTags('studio')
@Controller('studio')
export class StudioController {
  constructor(private readonly showcaseService: ShowcaseService) {}

  @Get('prompts')
  @ApiOperation({ summary: 'List Studio prompt + result pairs from live assets, hero cards, and canonical prompt library' })
  @ApiQuery({ name: 'heroId', required: false })
  @ApiQuery({ name: 'featuredOnly', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false })
  listPrompts(
    @Query('heroId') heroId?: string,
    @Query('featuredOnly') featuredOnly?: string,
    @Query('search') search?: string,
  ) {
    return this.showcaseService.listStudioPrompts({
      heroId,
      featuredOnly: featuredOnly === 'true',
      search,
    });
  }
}
