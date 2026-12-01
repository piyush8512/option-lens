import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Body,
  Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedRequest } from '../auth/current-user.decorator';
import { ChainMetadataDto } from './chain.dto';
import { ChainsService } from './chains.service';

@ApiTags('chains')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('chains')
export class ChainsController {
  constructor(private readonly chains: ChainsService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  upload(
    @Req() request: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: ChainMetadataDto,
  ) {
    if (!file) throw new BadRequestException('A CSV file is required');
    return this.chains.upload(request.user.id, file, body);
  }

  @Get(':id')
  get(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.chains.getRows(request.user.id, id);
  }
}
