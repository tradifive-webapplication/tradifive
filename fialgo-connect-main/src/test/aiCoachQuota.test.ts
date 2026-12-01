// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import {
  buildQuotaLimitMarkdown,
  createQuotaAwareChatFetch,
  parseQuotaLimitText,
} from '@/lib/aiCoachQuotaStream';

describe('aiCoachQuotaStream', () => {
  it('embeds and parses quota limit markers cleanly', () => {
    const md = buildQuotaLimitMarkdown(50);
    const parsed = parseQuotaLimitText(md);
    expect(parsed).toEqual({ isQuotaReply: true, limit: 50 });

    expect(parseQuotaLimitText('Regular AI Coach message')).toEqual({
      isQuotaReply: false,
      limit: 5,
    });
  });

  it('intercepts requests cleanly before network call when creditsLeft <= 0', async () => {
    const onQuotaBlocked = vi.fn();
    const wrappedFetch = createQuotaAwareChatFetch(
      () => ({ creditsLeft: 0, maxCredits: 5 }),
      onQuotaBlocked
    );

    const response = await wrappedFetch('/api/chat', { method: 'POST' });
    expect(response.status).toBe(200);
    expect(onQuotaBlocked).toHaveBeenCalledWith(5);

    const bodyText = await response.text();
    expect(bodyText).toContain('Daily AI Coach Credits Finished (5/5 used)');
    expect(bodyText).toContain('uses **1 daily AI credit**');
    expect(bodyText).toContain('<!--TRADIFIVE_QUOTA_LIMIT:5-->');
  });
});
