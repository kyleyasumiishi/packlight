import { describe, it, expect } from 'vitest';
import { convertWeight, formatWeight } from '../utils/weight.js';

describe('convertWeight', () => {
  it('g → g returns same value', () => {
    expect(convertWeight(100, 'g', 'g')).toBe(100);
  });

  it('lb → lb returns same value', () => {
    expect(convertWeight(1, 'lb', 'lb')).toBe(1);
  });

  it('g → lb converts correctly', () => {
    expect(convertWeight(453.592, 'g', 'lb')).toBeCloseTo(1, 3);
  });

  it('lb → g converts correctly', () => {
    expect(convertWeight(1, 'lb', 'g')).toBeCloseTo(453.592, 3);
  });

  it('0 converts to 0 regardless of units', () => {
    expect(convertWeight(0, 'g', 'lb')).toBe(0);
    expect(convertWeight(0, 'lb', 'g')).toBe(0);
  });

  it('handles small values (0.1 g → lb)', () => {
    expect(convertWeight(0.1, 'g', 'lb')).toBeCloseTo(0.0002205, 4);
  });

  it('handles very large values', () => {
    expect(convertWeight(100000, 'g', 'lb')).toBeCloseTo(220.462, 1);
  });
});

describe('formatWeight', () => {
  it('formats grams as rounded integer', () => {
    expect(formatWeight(340, 'g')).toBe('340 g');
  });

  it('rounds grams to nearest integer', () => {
    expect(formatWeight(340.7, 'g')).toBe('341 g');
  });

  it('formats small lb with 1 decimal', () => {
    expect(formatWeight(1.2, 'lb')).toBe('1.2 lb');
  });

  it('formats large lb as rounded integer', () => {
    expect(formatWeight(12.3, 'lb')).toBe('12 lb');
  });

  it('formats 0 g', () => {
    expect(formatWeight(0, 'g')).toBe('0 g');
  });

  it('formats 0 lb', () => {
    expect(formatWeight(0, 'lb')).toBe('0.0 lb');
  });
});
