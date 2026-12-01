import { INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { ChainsController } from './chains/chains.controller';
import { ChainsService } from './chains/chains.service';
import { StrategiesController } from './strategies/strategies.controller';
import { StrategiesService } from './strategies/strategies.service';

const TEST_SECRET = 'integration-test-secret';

@Module({
  imports: [JwtModule.register({ secret: TEST_SECRET })],
  controllers: [AuthController, ChainsController, StrategiesController],
  providers: [
    JwtAuthGuard,
    {
      provide: AuthService,
      useFactory: (jwt: JwtService) => ({
        signUp: async (email: string) => ({
          accessToken: await jwt.signAsync({ sub: 'user-1', email }),
          user: { id: 'user-1', email },
        }),
        signIn: async (email: string) => ({
          accessToken: await jwt.signAsync({ sub: 'user-1', email }),
          user: { id: 'user-1', email },
        }),
        signInDemo: async () => ({
          accessToken: await jwt.signAsync({ sub: 'user-1', email: 'demo@optionlens.local' }),
          user: { id: 'user-1', email: 'demo@optionlens.local' },
        }),
      }),
      inject: [JwtService],
    },
    {
      provide: ChainsService,
      useValue: {
        upload: jest.fn(async (userId: string, file: Express.Multer.File, metadata: unknown) => ({
          id: '507f1f77bcf86cd799439011',
          userId,
          fileName: file.originalname,
          metadata,
        })),
        getRows: jest.fn(async (userId: string, id: string) => ({
          id,
          userId,
          symbol: 'NIFTY',
          rows: [],
        })),
      },
    },
    {
      provide: StrategiesService,
      useValue: {
        analyze: jest.fn(async (userId: string, chainId: string, legs: unknown[]) => ({
          id: '507f1f77bcf86cd799439012',
          userId,
          chainId,
          legs,
        })),
        getAnalysis: jest.fn(async (userId: string, id: string) => ({
          _id: id,
          userId,
          chainId: '507f1f77bcf86cd799439011',
          input: { expiry: '2026-12-31' },
          result: { timeToExpiryYears: 0.1, todayCurve: [], legs: [] },
        })),
        save: jest.fn(),
        list: jest.fn(),
      },
    },
  ],
})
class IntegrationTestModule {}

describe('OptionLens HTTP integration', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [IntegrationTestModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port');
    baseUrl = `http://127.0.0.1:${address.port}/api`;
  });

  afterAll(async () => app.close());

  it('issues a token and protects chain access with the bearer guard', async () => {
    const signup = await fetch(`${baseUrl}/auth/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'demo@example.com', password: 'password123' }),
    });
    expect(signup.status).toBe(201);
    const { accessToken } = (await signup.json()) as { accessToken: string };

    const uploadForm = new FormData();
    uploadForm.set('file', new Blob(['symbol,expiry,strike,type,ltp,bid,ask,oi']), 'chain.csv');
    uploadForm.set('symbol', 'NIFTY');
    uploadForm.set('spot', '22000');
    uploadForm.set('lotSize', '50');
    uploadForm.set('snapshotTime', '2026-12-01T09:15:00+05:30');
    const upload = await fetch(`${baseUrl}/chains`, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}` },
      body: uploadForm,
    });
    expect(upload.status).toBe(201);
    expect(await upload.json()).toMatchObject({ userId: 'user-1', fileName: 'chain.csv' });

    const unauthorized = await fetch(`${baseUrl}/chains/507f1f77bcf86cd799439011`);
    expect(unauthorized.status).toBe(401);

    const chain = await fetch(`${baseUrl}/chains/507f1f77bcf86cd799439011`, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(chain.status).toBe(200);
    expect(await chain.json()).toMatchObject({ userId: 'user-1', symbol: 'NIFTY' });
  });

  it('supports one-click demo sign-in without sending credentials from the client', async () => {
    const response = await fetch(`${baseUrl}/auth/demo`, { method: 'POST' });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      user: { email: 'demo@optionlens.local' },
      accessToken: expect.any(String),
    });
  });

  it('validates strategy input and routes valid analysis requests', async () => {
    const token = await (async () => {
      const response = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'demo@example.com', password: 'password123' }),
      });
      return ((await response.json()) as { accessToken: string }).accessToken;
    })();
    const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
    const invalid = await fetch(`${baseUrl}/analysis`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ chainId: '507f1f77bcf86cd799439011', legs: [] }),
    });
    expect(invalid.status).toBe(400);

    const valid = await fetch(`${baseUrl}/analysis`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        chainId: '507f1f77bcf86cd799439011',
        legs: [{ side: 'BUY', type: 'CE', strike: 22000, lots: 1 }],
      }),
    });
    expect(valid.status).toBe(201);
    const created = (await valid.json()) as { id: string };
    expect(created).toMatchObject({ userId: 'user-1', chainId: '507f1f77bcf86cd799439011' });

    const saved = await fetch(`${baseUrl}/analysis/${created.id}`, { headers });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ userId: 'user-1', result: { timeToExpiryYears: 0.1 } });
  });
});
