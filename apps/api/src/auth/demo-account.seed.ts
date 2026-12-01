import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class DemoAccountSeed implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const email = this.config.get<string>('DEMO_EMAIL', 'demo@optionlens.local').trim().toLowerCase();
    const password = this.config.get<string>('DEMO_PASSWORD', 'OptionLensDemo2026!');
    if (password.length < 8) throw new Error('DEMO_PASSWORD must contain at least eight characters');

    await this.prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, passwordHash: await bcrypt.hash(password, 12) },
    });
  }
}
