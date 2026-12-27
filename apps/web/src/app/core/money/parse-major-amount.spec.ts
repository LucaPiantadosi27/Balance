import { parseMajorAmountToCents } from './parse-major-amount';

describe('parseMajorAmountToCents', () => {
  it('converts Italian comma amounts to integer cents without float math', () => {
    expect(parseMajorAmountToCents('12,50')).toBe(1250);
    expect(parseMajorAmountToCents('12.5')).toBe(1250);
    expect(parseMajorAmountToCents('0,01')).toBe(1);
  });
});
