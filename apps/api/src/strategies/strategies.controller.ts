import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AnalyzeStrategyDto, SaveStrategyDto } from './strategy.dto';
import { StrategiesService } from './strategies.service';

@ApiTags('strategies')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class StrategiesController {
  constructor(private readonly strategies: StrategiesService) {}

  @Post('analysis')
  analyze(@Req() request: AuthenticatedRequest, @Body() body: AnalyzeStrategyDto) {
    return this.strategies.analyze(request.user.id, body.chainId, body.legs);
  }

  @Get('analysis/:id')
  getAnalysis(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.strategies.getAnalysis(request.user.id, id);
  }

  @Post('strategies')
  save(@Req() request: AuthenticatedRequest, @Body() body: SaveStrategyDto) {
    return this.strategies.save(request.user.id, body);
  }

  @Get('strategies')
  list(@Req() request: AuthenticatedRequest) {
    return this.strategies.list(request.user.id);
  }
}
