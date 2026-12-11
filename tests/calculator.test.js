import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateStayPrice } from '../lib/calculator.js';

describe('calculateStayPrice', () => {
  it('calculates a typical mid-season standard stay without extra bed', () => {
    const res = calculateStayPrice({
      nightlyRate: 20000,
      checkIn: '2026-07-01',
      checkOut: '2026-07-05',
      guests: 2,
      extraBed: 'no',
      season: 'mid',
    });

    assert.deepEqual(res, {
      nights: 4,
      subtotal: 80000,
      discounts: 0,
      fees: 1600,
      total: 81600,
      category: 'standard',
    });
  });

  it('calculates a typical high-season long stay with extra bed', () => {
    const res = calculateStayPrice({
      nightlyRate: 15000,
      checkIn: '2026-08-01',
      checkOut: '2026-08-11',
      guests: 3,
      extraBed: 'yes',
      season: 'high',
    });

    assert.deepEqual(res, {
      nights: 10,
      subtotal: 245000,
      discounts: 24500,
      fees: 4900,
      total: 225400,
      category: 'long_stay',
    });
  });

  it('calculates a 1-night low-season stay in short category', () => {
    const res = calculateStayPrice({
      nightlyRate: 10000,
      checkIn: '2026-11-01',
      checkOut: '2026-11-02',
      guests: 1,
      extraBed: 'no',
      season: 'low',
    });

    assert.deepEqual(res, {
      nights: 1,
      subtotal: 8000,
      discounts: 0,
      fees: 160,
      total: 8160,
      category: 'short',
    });
  });

  it('boundary: exactly 2 nights stays in short category', () => {
    const res = calculateStayPrice({
      nightlyRate: 12000,
      checkIn: '2026-05-01',
      checkOut: '2026-05-03',
      guests: 2,
      extraBed: 'yes',
      season: 'mid',
    });

    assert.deepEqual(res, {
      nights: 2,
      subtotal: 34000,
      discounts: 0,
      fees: 680,
      total: 34680,
      category: 'short',
    });
  });

  it('boundary: exactly 3 nights switches to standard category', () => {
    const res = calculateStayPrice({
      nightlyRate: 12000,
      checkIn: '2026-05-01',
      checkOut: '2026-05-04',
      guests: 2,
      extraBed: 'no',
      season: 'mid',
    });

    assert.deepEqual(res, {
      nights: 3,
      subtotal: 36000,
      discounts: 0,
      fees: 720,
      total: 36720,
      category: 'standard',
    });
  });

  it('boundary: 6 nights gets no long-stay discount', () => {
    const res = calculateStayPrice({
      nightlyRate: 10000,
      checkIn: '2026-06-01',
      checkOut: '2026-06-07',
      guests: 2,
      extraBed: 'no',
      season: 'mid',
    });

    assert.deepEqual(res, {
      nights: 6,
      subtotal: 60000,
      discounts: 0,
      fees: 1200,
      total: 61200,
      category: 'standard',
    });
  });

  it('boundary: 7 nights triggers 10% discount and long_stay category', () => {
    const res = calculateStayPrice({
      nightlyRate: 20000,
      checkIn: '2026-07-10',
      checkOut: '2026-07-17',
      guests: 2,
      extraBed: 'yes',
      season: 'high',
    });

    assert.deepEqual(res, {
      nights: 7,
      subtotal: 217000,
      discounts: 21700,
      fees: 4340,
      total: 199640,
      category: 'long_stay',
    });
  });
});