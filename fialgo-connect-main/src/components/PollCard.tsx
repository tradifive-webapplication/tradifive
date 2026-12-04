import React, { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { triggerHaptic } from "@/utils/haptics";

export interface PollData {
  options: string[];
  votes: number[];
  voters?: Record<string, number>;
}

interface PollCardProps {
  postId: string;
  mediaUrl: string | null | undefined;
  authorId?: string | null;
  currentUserId?: string | null;
  onVotePersisted?: (postId: string, updatedMediaUrl: string) => void;
  compact?: boolean;
}

function parsePoll(raw: string | null | undefined): PollData | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.options) || parsed.options.length < 2) {
      return null;
    }
    const options = parsed.options.map((o: unknown) => String(o || "").trim()).filter(Boolean);
    if (options.length < 2) return null;

    const votes = options.map((_: string, idx: number) => {
      const v = Array.isArray(parsed.votes) ? Number(parsed.votes[idx]) : 0;
      return Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
    });

    const voters: Record<string, number> =
      parsed.voters && typeof parsed.voters === "object" && !Array.isArray(parsed.voters)
        ? parsed.voters
        : {};

    return { options, votes, voters };
  } catch {
    return null;
  }
}

export const PollCard: React.FC<PollCardProps> = ({
  postId,
  mediaUrl,
  authorId,
  currentUserId,
  onVotePersisted,
  compact = false,
}) => {
  const storageKey = `tradifive_voted_poll_${postId}`;
  const [poll, setPoll] = useState<PollData | null>(() => parsePoll(mediaUrl));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPoll(parsePoll(mediaUrl));
  }, [mediaUrl]);

  const [localVotedOption, setLocalVotedOption] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw === null) return null;
      const n = Number(raw);
      return Number.isInteger(n) && n >= 0 ? n : null;
    } catch {
      return null;
    }
  });

  const serverVotedOption = useMemo(() => {
    if (!poll?.voters || !currentUserId) return null;
    const v = poll.voters[currentUserId];
    return typeof v === "number" && Number.isInteger(v) && v >= 0 && v < poll.options.length
      ? v
      : null;
  }, [poll, currentUserId]);

  const votedOption = serverVotedOption !== null ? serverVotedOption : localVotedOption;

  useEffect(() => {
    if (serverVotedOption !== null) {
      try {
        localStorage.setItem(storageKey, String(serverVotedOption));
      } catch {
        // ignore
      }
    }
  }, [serverVotedOption, storageKey]);

  if (!poll) return null;

  const isOwner = Boolean(currentUserId && authorId && String(authorId) === String(currentUserId));
  const totalVotes = poll.votes.reduce((sum, v) => sum + v, 0);
  const maxVotes = Math.max(0, ...poll.votes);

  const handleVote = async (e: React.MouseEvent, optionIndex: number) => {
    e.preventDefault();
    e.stopPropagation();

    if (submitting || votedOption !== null) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token || !session?.user?.id) {
      toast.error("Please sign in to vote on this poll.");
      return;
    }

    triggerHaptic("selection");

    const previousPoll = poll;
    const optimisticVotes = [...poll.votes];
    optimisticVotes[optionIndex] = (optimisticVotes[optionIndex] || 0) + 1;
    const optimisticPoll: PollData = {
      options: poll.options,
      votes: optimisticVotes,
      voters: { ...(poll.voters || {}), [session.user.id]: optionIndex },
    };

    setPoll(optimisticPoll);
    setLocalVotedOption(optionIndex);
    try {
      localStorage.setItem(storageKey, String(optionIndex));
    } catch {
      // ignore
    }

    if (String(postId).startsWith("local-")) {
      onVotePersisted?.(postId, JSON.stringify(optimisticPoll));
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch("/api/alerts?action=vote-poll", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ postId, optionIndex }),
      });

      const result = await resp.json().catch(() => null);
      if (!resp.ok || !result?.poll) {
        throw new Error(result?.error || "Could not record your vote.");
      }

      const authoritativePoll = parsePoll(result.serializedPoll || JSON.stringify(result.poll));
      if (authoritativePoll) {
        setPoll(authoritativePoll);
        const chosen =
          typeof result.selectedOption === "number" ? result.selectedOption : optionIndex;
        setLocalVotedOption(chosen);
        try {
          localStorage.setItem(storageKey, String(chosen));
        } catch {
          // ignore
        }
        onVotePersisted?.(postId, JSON.stringify(authoritativePoll));
      }
    } catch (err: any) {
      setPoll(previousPoll);
      setLocalVotedOption(null);
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
      toast.error(err?.message || "Failed to save vote. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const hasVoted = votedOption !== null;

  return (
    <div
      className={`${compact ? "mb-3 mt-1.5" : "mb-4 mt-2"} space-y-2`}
      onClick={(e) => e.stopPropagation()}
    >
      {poll.options.map((opt, idx) => {
        const count = poll.votes[idx] || 0;
        const percentage = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        const isSelected = votedOption === idx;
        const isWinner = totalVotes > 0 && count === maxVotes;

        return hasVoted ? (
          <div
            key={`${idx}-${opt}`}
            className={`relative w-full px-3.5 py-2.5 rounded-xl border transition-all duration-300 overflow-hidden select-none flex items-center justify-between gap-3 ${
              isSelected
                ? "border-slate-900/25 dark:border-white/25 bg-slate-50/40 dark:bg-white/[0.02]"
                : "border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-white/[0.015]"
            }`}
          >
            <div
              className={`absolute inset-y-0 left-0 transition-all duration-500 ease-out ${
                isSelected
                  ? "bg-slate-900/[0.08] dark:bg-white/[0.14]"
                  : isWinner
                  ? "bg-slate-200/70 dark:bg-white/[0.08]"
                  : "bg-slate-200/45 dark:bg-white/[0.04]"
              }`}
              style={{ width: `${percentage}%` }}
            />
            <span
              className={`relative z-10 flex items-center gap-2 text-[13.5px] min-w-0 ${
                isSelected || isWinner
                  ? "font-semibold text-slate-900 dark:text-white"
                  : "font-medium text-slate-600 dark:text-neutral-300"
              }`}
            >
              <span className="truncate">{opt}</span>
              {isSelected && (
                <Check
                  size={14}
                  strokeWidth={2.25}
                  className="text-slate-900 dark:text-white shrink-0"
                />
              )}
            </span>
            <span
              className={`relative z-10 shrink-0 tabular-nums text-[12.5px] ${
                isSelected || isWinner
                  ? "font-semibold text-slate-900 dark:text-white"
                  : "font-medium text-slate-500 dark:text-neutral-400"
              }`}
            >
              {percentage}%
            </span>
          </div>
        ) : (
          <button
            key={`${idx}-${opt}`}
            type="button"
            disabled={submitting}
            onClick={(e) => handleVote(e, idx)}
            className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-white/[0.02] hover:border-slate-400 dark:hover:border-white/25 hover:bg-slate-50/90 dark:hover:bg-white/[0.05] transition-colors flex items-center justify-between gap-3 group cursor-pointer active:scale-[0.995] disabled:opacity-60"
          >
            <span className="font-medium text-[13.5px] text-slate-800 dark:text-slate-100 group-hover:text-slate-950 dark:group-hover:text-white transition-colors truncate">
              {opt}
            </span>
            <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-neutral-600 group-hover:border-slate-900 dark:group-hover:border-white transition-colors shrink-0" />
          </button>
        );
      })}

      <div className="text-[12px] font-normal text-slate-500 dark:text-neutral-400 px-0.5 pt-1 flex items-center gap-1.5 tabular-nums">
        <span>
          {totalVotes} {totalVotes === 1 ? "vote" : "votes"}
        </span>
        {!hasVoted && <span>· Tap an option</span>}
        {isOwner && <span>· Your poll</span>}
      </div>
    </div>
  );
};

export default PollCard;
