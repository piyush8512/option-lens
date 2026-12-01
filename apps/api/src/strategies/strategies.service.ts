import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PrismaService } from '../database/prisma.service';
import { analyzeStrategy } from '../engine/engine';
import { AnalysisSnapshot } from '../chains/analysis.schema';
import { ChainsService } from '../chains/chains.service';
import { LegSelectionDto, SaveStrategyDto } from './strategy.dto';

@Injectable()
export class StrategiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chains: ChainsService,
    @InjectModel(AnalysisSnapshot.name) private readonly analyses: Model<AnalysisSnapshot>,
  ) {}

  async analyze(userId: string, chainId: string, legs: LegSelectionDto[]) {
    const input = await this.chains.toEngineInput(userId, chainId, legs);
    const result = analyzeStrategy({ ...input, riskFreeRate: Number(process.env.RISK_FREE_RATE ?? 0.065) });
    const snapshot = await this.analyses.create({ userId, chainId, input, result });
    return { id: snapshot.id, ...result };
  }

  async save(userId: string, body: SaveStrategyDto) {
    const name = body.name.trim();
    if (!name || name.length > 80) throw new BadRequestException('Strategy name must be 1 to 80 characters');
    const input = await this.chains.toEngineInput(userId, body.chainId, body.legs);
    const strategy = await this.prisma.strategy.create({
      data: {
        userId,
        name,
        chainId: body.chainId,
        legs: {
          create: input.legs.map((leg) => ({
            side: leg.side,
            type: leg.type,
            strike: leg.strike,
            lots: leg.lots,
            premium: leg.premium,
            expiry: input.expiry,
            symbol: leg.symbol ?? '',
          })),
        },
      },
      include: { legs: true },
    });
    return strategy;
  }

  list(userId: string) {
    return this.prisma.strategy.findMany({
      where: { userId },
      include: { legs: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getAnalysis(userId: string, id: string) {
    const analysis = await this.analyses.findOne({ _id: id, userId }).lean();
    if (!analysis) throw new NotFoundException('Analysis result was not found');
    return analysis;
  }
}
