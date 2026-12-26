import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VideoProvider } from '../../../generated/prisma/client';

export class LessonSubtitleDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ example: 'pt-BR' })
  language!: string;

  @ApiProperty({ example: 'vtt' })
  format!: string;

  @ApiPropertyOptional({ example: 'Portuguese (Brazil)' })
  label?: string | null;

  @ApiProperty({ enum: VideoProvider })
  source!: VideoProvider;

  @ApiProperty()
  syncedAt!: Date;

  @ApiProperty({ description: 'Conteúdo bruto da legenda (VTT/SRT/texto)' })
  content!: string;
}
