// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { getSystemSettingId, SYSTEM_SETTING_IDS } from '@/lib/systemSettings';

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
});
