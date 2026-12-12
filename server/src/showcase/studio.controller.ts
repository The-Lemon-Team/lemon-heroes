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
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  listPrompts(
    @Query('heroId') heroId?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.showcaseService.listStudioPrompts({
      heroId,
      search,
      limit: limit !== undefined ? Number(limit) : undefined,
      offset: offset !== undefined ? Number(offset) : undefined,
    });
  }

  @Get('prompts/page')
  @ApiOperation({ summary: 'List paginated Studio prompt + result pairs with total count' })
  @ApiQuery({ name: 'heroId', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  listPromptsPage(
    @Query('heroId') heroId?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.showcaseService.listStudioPromptsPage({
      heroId,
      search,
      limit: limit !== undefined ? Number(limit) : undefined,
      offset: offset !== undefined ? Number(offset) : undefined,
    });
  }
}
