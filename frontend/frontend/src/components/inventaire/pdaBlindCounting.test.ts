import { describe, expect, it } from 'vitest';
import { initialCountQuantity } from '../../../../../pda-inventaire/src/utils/countingMode';

describe('PDA initial counting quantities', () => {
    it.each([0, 17, -3])('leaves blind quantities empty regardless of theoretical stock %s', theoretical => {
        expect(initialCountQuantity({ blindCounting: true, theoretical })).toBe('');
    });

    it('does not expose the stock through rapid mode', () => {
        expect(initialCountQuantity({ blindCounting: true, theoretical: 42, rapid: true })).toBe('');
    });

    it('keeps standard counting behavior', () => {
        expect(initialCountQuantity({ theoretical: 42 })).toBe('42');
        expect(initialCountQuantity({ theoretical: 42, rapid: true })).toBe('1');
    });

    it('leaves preloaded uncounted lots and new lot quantities empty', () => {
        expect(initialCountQuantity({ theoretical: 42, leaveBlank: true })).toBe('');
    });
});
