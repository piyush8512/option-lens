import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { parse } from 'csv-parse/sync';
import { Model } from 'mongoose';
import { EngineInput, OptionType, StrategyLegInput } from '../engine/engine.types';
import { timeToExpiryYears } from '../engine/engine';
import { ChainSnapshot } from './chain.schema';

interface ParsedRow {
  symbol: string;
  expiry: string;
  strike: number;
  type: OptionType;
  ltp: number;
  bid: number;
  ask: number;
  oi: number;
}

@Injectable()
export class ChainsService {
  constructor(@InjectModel(ChainSnapshot.name) private readonly snapshots: Model<ChainSnapshot>) {}

  async upload(
    userId: string,
    file: Express.Multer.File,
    metadata: { symbol: string; spot: number; lotSize: number; snapshotTime: string },
  ) {
    if (!file || file.size === 0) throw new BadRequestException('Choose a non-empty CSV file');
    let records: Array<Record<string, string>>;
    try {
      records = parse(file.buffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true,
        relax_column_count: false,
      });
    } catch (error) {
      throw new BadRequestException(
        `CSV could not be parsed: ${error instanceof Error ? error.message : 'invalid format'}`,
      );
    }
    const required = ['symbol', 'expiry', 'strike', 'type', 'ltp', 'bid', 'ask', 'oi'];
    const headers = Object.keys(records[0] ?? {});
    const missing = required.filter((column) => !headers.includes(column));
    if (missing.length) throw new BadRequestException(`Missing CSV columns: ${missing.join(', ')}`);
    if (!records.length) throw new BadRequestException('CSV contains no option rows');

    const errors: string[] = [];
    const seen = new Set<string>();
    const rows: ParsedRow[] = [];
    for (const [index, record] of records.entries()) {
      const rowNumber = index + 2;
      const parsed = {
        symbol: record.symbol,
        expiry: record.expiry,
        strike: Number(record.strike),
        type: record.type as OptionType,
        ltp: Number(record.ltp),
        bid: Number(record.bid),
        ask: Number(record.ask),
        oi: Number(record.oi),
      };
      const bad: string[] = [];
      if (!parsed.symbol || !/^\d{4}-\d{2}-\d{2}$/.test(parsed.expiry))
        bad.push('symbol or expiry is invalid');
      if (!Number.isFinite(parsed.strike) || parsed.strike <= 0) bad.push('strike must be positive');
      if (!['CE', 'PE'].includes(parsed.type)) bad.push('type must be CE or PE');
      if (
        [parsed.ltp, parsed.bid, parsed.ask, parsed.oi].some((value) => !Number.isFinite(value) || value < 0)
      )
        bad.push('ltp, bid, ask and oi must be non-negative numbers');
      if (parsed.bid > parsed.ask) bad.push('bid must not be above ask');
      const key = `${parsed.strike}:${parsed.type}`;
      if (seen.has(key)) bad.push(`duplicate strike and type (${key})`);
      seen.add(key);
      if (bad.length) errors.push(`Row ${rowNumber}: ${bad.join('; ')}`);
      else rows.push(parsed);
    }
    if (errors.length) throw new BadRequestException({ message: 'CSV validation failed', rows: errors });

    const expiries = [...new Set(rows.map((row) => row.expiry))];
    if (expiries.length !== 1) throw new BadRequestException('Upload one expiry per option chain snapshot');
    const lotSize = Number(metadata.lotSize);
    const spot = Number(metadata.spot);
    if (
      !metadata.symbol?.trim() ||
      !Number.isFinite(spot) ||
      spot <= 0 ||
      !Number.isInteger(lotSize) ||
      lotSize <= 0
    ) {
      throw new BadRequestException('Symbol, positive spot and positive integer lot size are required');
    }
    try {
      timeToExpiryYears(metadata.snapshotTime, expiries[0]);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : 'Snapshot time is invalid');
    }

    const snapshot = await this.snapshots.create({
      userId,
      symbol: metadata.symbol.trim().toUpperCase(),
      expiry: expiries[0],
      spot,
      lotSize,
      snapshotTime: new Date(metadata.snapshotTime).toISOString(),
      rows,
    });
    return {
      id: snapshot.id,
      symbol: snapshot.symbol,
      expiry: snapshot.expiry,
      rowCount: rows.length,
      createdAt: snapshot.createdAt,
    };
  }

  async getOwnedSnapshot(userId: string, id: string) {
    const snapshot = await this.snapshots.findOne({ _id: id, userId }).lean();
    if (!snapshot) throw new NotFoundException('Option chain snapshot was not found');
    return snapshot;
  }

  async getRows(userId: string, id: string) {
    const snapshot = await this.getOwnedSnapshot(userId, id);
    return {
      id: snapshot._id.toString(),
      symbol: snapshot.symbol,
      expiry: snapshot.expiry,
      spot: snapshot.spot,
      lotSize: snapshot.lotSize,
      snapshotTime: snapshot.snapshotTime,
      rows: snapshot.rows,
    };
  }

  async toEngineInput(
    userId: string,
    id: string,
    legs: Array<Omit<StrategyLegInput, 'premium' | 'symbol'> & { premium?: number }>,
  ): Promise<EngineInput> {
    const snapshot = await this.getOwnedSnapshot(userId, id);
    const resolved: StrategyLegInput[] = legs.map((leg, index) => {
      const row = snapshot.rows.find((item) => item.strike === Number(leg.strike) && item.type === leg.type);
      if (!row)
        throw new BadRequestException(
          `Leg ${index + 1}: strike ${leg.strike} ${leg.type} is not in the uploaded chain`,
        );
      return {
        side: leg.side,
        type: leg.type,
        strike: Number(leg.strike),
        lots: Number(leg.lots),
        premium: row.ltp,
        symbol: row.symbol,
      };
    });
    return {
      spot: snapshot.spot,
      lotSize: snapshot.lotSize,
      snapshotTime: snapshot.snapshotTime,
      expiry: snapshot.expiry,
      legs: resolved,
    };
  }
}
