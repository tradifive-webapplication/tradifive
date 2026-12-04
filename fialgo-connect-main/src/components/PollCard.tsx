import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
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
            className={`relative w-full px-4 py-3 rounded-xl border transition-all duration-300 overflow-hidden select-none flex items-center justify-between ${
              isSelected
                ? "border-blue-500/40 bg-blue-50/50 dark:bg-blue-500/10"
                : "border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03]"
            }`}
          >
            <div
              className={`absolute inset-y-0 left-0 transition-all duration-700 ease-out ${
                isSelected
                  ? "bg-blue-500/15 dark:bg-blue-500/20"
                  : isWinner
                  ? "bg-slate-200/75 dark:bg-white/[0.09]"
                  : "bg-slate-200/45 dark:bg-white/[0.05]"
              }`}
              style={{ width: `${percentage}%` }}
            />
            <span
              className={`relative z-10 flex items-center gap-2 text-[13.5px] ${
                isSelected
                  ? "font-bold text-blue-700 dark:text-blue-300"
                  : isWinner
                  ? "font-bold text-slate-900 dark:text-white"
                  : "font-medium text-slate-700 dark:text-slate-200"
              }`}
            >
              <span>{opt}</span>
              {isSelected && <CheckCircle2 size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />}
            </span>
            <div className="relative z-10 flex items-center gap-2 shrink-0 tabular-nums">
              <span
                className={`text-[12.5px] font-bold ${
                  isSelected
                    ? "text-blue-700 dark:text-blue-300"
                    : isWinner
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-neutral-400"
                }`}
              >
                {percentage}%
              </span>
            </div>
          </div>
        ) : (
          <button
            key={`${idx}-${opt}`}
            type="button"
            disabled={submitting}
            onClick={(e) => handleVote(e, idx)}
            className="w-full text-left px-4 py-3 rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-white/[0.02] hover:border-blue-500/60 hover:bg-blue-50/50 dark:hover:bg-blue-500/10 transition-all flex items-center justify-between group cursor-pointer active:scale-[0.995] disabled:opacity-60"
          >
            <span className="font-semibold text-[13.5px] text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {opt}
            </span>
            <div className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600 group-hover:border-blue-500 transition-colors shrink-0" />
          </button>
        );
      })}

      <div className="text-[11.5px] font-medium text-slate-500 dark:text-neutral-400 px-0.5 pt-1 flex items-center justify-between gap-2">
        <span>
          {totalVotes} vote{totalVotes !== 1 ? "s" : ""} · {hasVoted ? "Results" : "Tap an option to vote"}
        </span>
        {isOwner && (
          <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2.5 py-0.5 rounded-full">
            Your Poll
          </span>
        )}
      </div>
    </div>
  );
};

export default PollCard;
