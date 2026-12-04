export interface SocialPollData {
  options: string[];
  votes: number[];
  voters: Record<string, number>;
}

export function parsePollPayload(raw: string | null | undefined): SocialPollData | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.options) || parsed.options.length < 2) {
      return null;
    }
    const options = parsed.options.map((o: unknown) => String(o || '').trim()).filter(Boolean);
    if (options.length < 2) return null;

    const votes = options.map((_: string, idx: number) => {
      const v = Array.isArray(parsed.votes) ? Number(parsed.votes[idx]) : 0;
      return Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
    });

    const voters: Record<string, number> = {};
    if (parsed.voters && typeof parsed.voters === 'object' && !Array.isArray(parsed.voters)) {
      for (const [uid, optIdx] of Object.entries(parsed.voters)) {
        const n = Number(optIdx);
        if (uid && Number.isInteger(n) && n >= 0 && n < options.length) {
          voters[uid] = n;
        }
      }
    }

    return { options, votes, voters };
  } catch {
    return null;
  }
}

export function applyPollVote(
  poll: SocialPollData,
  userId: string,
  optionIndex: number
): { nextPoll: SocialPollData; alreadyVoted: boolean; selectedOption: number } {
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= poll.options.length) {
    throw new Error('Invalid poll option.');
  }

  const existingChoice = poll.voters[userId];
  if (typeof existingChoice === 'number' && existingChoice >= 0 && existingChoice < poll.options.length) {
    return {
      nextPoll: poll,
      alreadyVoted: true,
      selectedOption: existingChoice,
    };
  }

  const nextVotes = [...poll.votes];
  nextVotes[optionIndex] = (nextVotes[optionIndex] || 0) + 1;

  const nextVoters = {
    ...poll.voters,
    [userId]: optionIndex,
  };

  return {
    nextPoll: {
      options: poll.options,
      votes: nextVotes,
      voters: nextVoters,
    },
    alreadyVoted: false,
    selectedOption: optionIndex,
  };
}

export async function handlePollVoteRequest(admin: any, userId: string, body: any) {
  const postId = typeof body?.postId === 'string' ? body.postId.trim() : '';
  const optionIndex = Number(body?.optionIndex);

  if (!postId) {
    return { status: 400, payload: { error: 'Post ID is required.' } };
  }

  if (!Number.isInteger(optionIndex) || optionIndex < 0) {
    return { status: 400, payload: { error: 'Invalid poll option index.' } };
  }

  const { data: post, error: fetchErr } = await admin
    .from('social_posts')
    .select('id, post_type, media_url')
    .eq('id', postId)
    .maybeSingle();

  if (fetchErr) {
    return { status: 500, payload: { error: fetchErr.message || 'Failed to load poll.' } };
  }

  if (!post || post.post_type !== 'poll') {
    return { status: 404, payload: { error: 'Poll post not found.' } };
  }

  const parsedPoll = parsePollPayload(post.media_url);
  if (!parsedPoll) {
    return { status: 400, payload: { error: 'Poll data is malformed.' } };
  }

  if (optionIndex >= parsedPoll.options.length) {
    return { status: 400, payload: { error: 'Selected poll option does not exist.' } };
  }

  const { nextPoll, alreadyVoted, selectedOption } = applyPollVote(parsedPoll, userId, optionIndex);

  if (!alreadyVoted) {
    const serialized = JSON.stringify(nextPoll);
    const { error: updateErr } = await admin
      .from('social_posts')
      .update({ media_url: serialized })
      .eq('id', postId);

    if (updateErr) {
      return { status: 500, payload: { error: updateErr.message || 'Failed to save vote.' } };
    }
  }

  return {
    status: 200,
    payload: {
      success: true,
      alreadyVoted,
      selectedOption,
      poll: nextPoll,
      serializedPoll: JSON.stringify(nextPoll),
    },
  };
}
