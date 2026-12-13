// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  filterTradesByCutoff,
  getIstDateKey,
  getSystemSettingId,
  SYSTEM_SETTING_IDS,
} from '@/lib/systemSettings';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('systemSettings UUID determinism', () => {
  it('produces valid deterministic UUIDs for arbitrary dynamic keys like risk_guard_rules', () => {
    const idA = getSystemSettingId('risk_guard_rules_user-123');
    const idA2 = getSystemSettingId('risk_guard_rules_user-123');
    const idB = getSystemSettingId('risk_guard_rules_user-456');

    expect(idA).toMatch(UUID_REGEX);
    expect(idA).toBe(idA2);
    expect(idA).not.toBe(idB);
  });

  it('preserves static setting UUID mappings and already-valid UUIDs', () => {
    expect(getSystemSettingId('promo_codes')).toBe(SYSTEM_SETTING_IDS.promo_codes);
    const explicit = '12345678-1234-4123-8123-1234567890ab';
    expect(getSystemSettingId(explicit)).toBe(explicit);
  });

  it('filters trades after maxDateIst in IST cleanly for scoped users', () => {
    expect(getIstDateKey('2026-12-12T18:29:00Z')).toBe('2026-12-12'); // 23:59 IST Dec 12
    expect(getIstDateKey('2026-12-12T18:31:00Z')).toBe('2026-12-13'); // 00:01 IST Dec 13

    const trades = [
      { id: 'dec12', profit: 100, closed_at: '2026-12-12T18:20:00Z' },
      { id: 'dec13', profit: -40, closed_at: '2026-12-12T19:00:00Z' },
    ];
    const cfg = { enabled: true, userId: 'u1', maxDateIst: '2026-12-12' };

    const scoped = filterTradesByCutoff(trades, 'u1', cfg);
    expect(scoped.kept.map((t) => t.id)).toEqual(['dec12']);
    expect(scoped.excludedNetProfit).toBe(-40);

    const otherUser = filterTradesByCutoff(trades, 'u2', cfg);
    expect(otherUser.kept).toHaveLength(2);
    expect(otherUser.excludedNetProfit).toBe(0);
  });
});
