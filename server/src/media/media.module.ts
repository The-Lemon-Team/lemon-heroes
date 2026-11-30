import { Global, Module } from '@nestjs/common';
import { MediaController } from './media.controller';
import { MediaSeasonsService } from './media-seasons.service';

@Global()
@Module({
  controllers: [MediaController],
  providers: [MediaSeasonsService],
  exports: [MediaSeasonsService],
})
export class MediaModule {}
