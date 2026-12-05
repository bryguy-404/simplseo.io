import { describe, expect, it } from 'vitest';
import { isFarBackPage } from '../app/lib/farBackPage';

describe('far-back page note', () => {
  it('is shown only with enough appearances at a far-back weighted position', () => {
    expect(isFarBackPage([{ impressions: 70, position: 42 }, { impressions: 61, position: 44.5 }])).toBe(true);
    expect(isFarBackPage([{ impressions: 200, position: 6 }, { impressions: 20, position: 80 }])).toBe(false);
    expect(isFarBackPage([{ impressions: 10, position: 60 }])).toBe(false);
    expect(isFarBackPage([{ impressions: 100, position: null }])).toBe(false);
    expect(isFarBackPage(null)).toBe(false);
  });
});
