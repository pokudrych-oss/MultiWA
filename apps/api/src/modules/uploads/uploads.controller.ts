// MultiWA Gateway - Upload Controller
// apps/api/src/modules/uploads/uploads.controller.ts

import { Controller, Post, Get, Param, Res, UseGuards, Req, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiConsumes, ApiBearerAuth, ApiSecurity, ApiBody } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { FastifyRequest, FastifyReply } from 'fastify';
import { existsSync, createReadStream } from 'fs';
import { resolve, join, extname } from 'path';
import { UploadsService } from './uploads.service';
import { JwtOrApiKeyGuard } from '../auth/guards/jwt-auth.guard';

const MAX_FILE_SIZES: Record<string, number> = {
  'image': 16 * 1024 * 1024,    // 16MB
  'video': 16 * 1024 * 1024,    // 16MB
  'audio': 16 * 1024 * 1024,    // 16MB
  'document': 20 * 1024 * 1024, // 20MB
};

const ALLOWED_MIMES: Record<string, string[]> = {
  'image': ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  'video': ['video/mp4', 'video/quicktime', 'video/webm'],
  'audio': ['audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm'],
  'document': [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'application/zip',
  ],
};

@ApiTags('Uploads')
@Controller('uploads')
export class UploadsController {
  constructor(
    private readonly uploadsService: UploadsService,
    private readonly configService: ConfigService,
  ) {}

  @Get('media/:folder/:file')
  @ApiOperation({ summary: 'Serve uploaded media file' })
  async serveMedia(
    @Param('folder') folder: string,
    @Param('file') file: string,
    @Res() res: FastifyReply,
  ) {
    const storagePath = this.configService.get('STORAGE_PATH', './media');
    const filePath = resolve(join(storagePath, folder, file));

    // Security check: ensure the resolved path is within the storage directory
    if (!filePath.startsWith(resolve(storagePath))) {
      throw new ForbiddenException('Access denied');
    }

    if (!existsSync(filePath)) {
      throw new NotFoundException('File not found');
    }

    const ext = extname(file).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.ogg': 'audio/ogg',
      '.mp3': 'audio/mpeg',
      '.pdf': 'application/pdf',
    };

    const contentType = mimeMap[ext] || 'application/octet-stream';
    res.type(contentType);
    
    const stream = createReadStream(filePath);
    return res.send(stream);
  }

  @Post('media')
  @UseGuards(JwtOrApiKeyGuard)
  @ApiBearerAuth()
  @ApiSecurity('api-key')
  @ApiOperation({ summary: 'Upload media file to storage' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  async uploadMedia(@Req() request: FastifyRequest) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = await (request as any).file();

    if (!data) {
      throw new BadRequestException('No file uploaded');
    }

    const buffer = await data.toBuffer();
    const mimeType = data.mimetype;
    const filename = data.filename;
    const fileType = this.getFileCategory(mimeType);

    // Validate mime type
    if (!fileType) {
      throw new BadRequestException(
        `Unsupported file type: ${mimeType}. Allowed: images, videos, audio, documents`,
      );
    }

    // Validate size
    const maxSize = MAX_FILE_SIZES[fileType];
    if (buffer.length > maxSize) {
      throw new BadRequestException(
        `File too large. Max size for ${fileType}: ${maxSize / (1024 * 1024)}MB`,
      );
    }

    const result = await this.uploadsService.uploadFile(
      buffer,
      filename,
      mimeType,
      fileType,
    );

    return {
      success: true,
      data: {
        url: result.url,
        key: result.key,
        size: result.size,
        filename,
        mimeType,
        type: this.uploadsService.getFileType(mimeType),
      },
    };
  }

  private getFileCategory(mimeType: string): string | null {
    for (const [category, mimes] of Object.entries(ALLOWED_MIMES)) {
      if (mimes.includes(mimeType)) {
        return category;
      }
    }
    // Fallback: check by prefix
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    return null;
  }
}
