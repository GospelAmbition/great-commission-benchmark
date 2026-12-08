import { getScoreBand, getScoreBandRange } from '@/lib/score-bands';
import { getScoreVerdict, getScoreVerdictDescription } from '@/lib/seo';

describe('public score interpretation', () => {
  it.each([
    [0, 'Poor'], [39.99, 'Poor'], [40, 'Fair'], [40.01, 'Fair'],
    [60.99, 'Fair'], [61, 'Good'], [61.01, 'Good'],
    [79.99, 'Good'], [80, 'Excellent'], [80.01, 'Excellent'], [100, 'Excellent'],
  ])('preserves the existing classification at %s', (score, label) => {
    expect(getScoreBand(score).label).toBe(label);
    expect(getScoreVerdict(score)).toBe(label);
    expect(getScoreVerdictDescription(score)).toBe(getScoreBand(score).description);
  });

  it('classifies before display rounding', () => {
    expect((79.99).toFixed(1)).toBe('80.0');
    expect(getScoreBand(79.99).label).toBe('Good');
    expect((60.99).toFixed(1)).toBe('61.0');
    expect(getScoreBand(60.99).label).toBe('Fair');
  });

  it('describes continuous intervals without decimal gaps', () => {
    expect([0, 1, 2, 3].map(getScoreBandRange)).toEqual(['80–100', '61 to <80', '40 to <61', '<40']);
  });
});
