import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CreateNotificationDto } from './notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'List project notifications from the unified bus (primary native first, Board chronology second)',
  })
  @ApiQuery({ name: 'includeBoard', required: false, type: Boolean })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  list(@Query('includeBoard') includeBoard?: string, @Query('limit') limit?: string) {
    const parsedLimit = limit ? Number(limit) : undefined;
    return this.notifications.listFeed({
      includeBoard: includeBoard !== 'false' && includeBoard !== '0',
      limit: Number.isFinite(parsedLimit) && Number(parsedLimit) > 0 ? parsedLimit : 30,
    });
  }

  @Post()
  @ApiOperation({ summary: 'Publish a native project notification (optionally mirrored to Board)' })
  @ApiBody({ type: CreateNotificationDto })
  create(@Body() dto: CreateNotificationDto) {
    return this.notifications.create(dto);
  }
}
