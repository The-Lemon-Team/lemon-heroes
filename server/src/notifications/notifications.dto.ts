import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateNotificationDto {
  @ApiProperty({ description: 'Notification title', maxLength: 160 })
  title!: string;

  @ApiProperty({ description: 'Notification body message', maxLength: 2000 })
  message!: string;

  @ApiPropertyOptional({ description: 'Short badge label', maxLength: 64 })
  badge?: string;

  @ApiPropertyOptional({ description: 'Emoji accent', maxLength: 16 })
  emoji?: string;

  @ApiPropertyOptional({ description: 'Primary actor ID', maxLength: 80 })
  actorId?: string;

  @ApiPropertyOptional({ description: 'Primary actor display name', maxLength: 120 })
  actorName?: string;

  @ApiPropertyOptional({ description: 'Secondary co-actor ID', maxLength: 80 })
  coActorId?: string;

  @ApiPropertyOptional({ description: 'Secondary co-actor display name', maxLength: 120 })
  coActorName?: string;

  @ApiPropertyOptional({ description: 'CTA button label', maxLength: 80 })
  ctaLabel?: string;

  @ApiPropertyOptional({ description: 'CTA target route or URL', maxLength: 500 })
  ctaUrl?: string;

  @ApiPropertyOptional({ description: 'Pin notification to top', default: false })
  isPinned?: boolean;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ description: 'ISO-8601 expiration timestamp' })
  expiresAt?: string;

  @ApiPropertyOptional({
    description: 'Also mirror this notification into lemon-boards chronology',
    default: true,
  })
  mirrorToBoard?: boolean;
}
