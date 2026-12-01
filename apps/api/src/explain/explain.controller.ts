import { Body, Controller, Inject, Post, Req, UseGuards } from '@nestjs/common';
import { IsMongoId } from 'class-validator';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { StrategiesService } from '../strategies/strategies.service';
import { EXPLAIN_SERVICE, ExplainService } from './explain.service';

class ExplainDto {
  @IsMongoId()
  id!: string;
}

@ApiTags('explain')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('explain')
export class ExplainController {
  constructor(
    @Inject(EXPLAIN_SERVICE) private readonly explainService: ExplainService,
    private readonly strategies: StrategiesService,
  ) {}

  @Post()
  async explain(@Req() request: AuthenticatedRequest, @Body() body: ExplainDto) {
    const analysis = await this.strategies.getAnalysis(request.user.id, body.id);
    return this.explainService.explain(analysis.result as Record<string, unknown>);
  }
}
