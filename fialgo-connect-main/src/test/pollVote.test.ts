import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { applyPollVote, parsePollPayload } from "../../api/_pollVoteHelper";

describe("Social Poll Voting Helper", () => {
  it("allows any authenticated user including poll creator to cast a single persistent vote", () => {
    const initial = parsePollPayload(
      JSON.stringify({ options: ["one", "two"], votes: [0, 0] })
    );
    expect(initial).not.toBeNull();

    // User 1 votes for option 0
    const res1 = applyPollVote(initial!, "author-uid", 0);
    expect(res1.alreadyVoted).toBe(false);
    expect(res1.selectedOption).toBe(0);
    expect(res1.nextPoll.votes).toEqual([1, 0]);
    expect(res1.nextPoll.voters["author-uid"]).toBe(0);

    // User 2 votes for option 1
    const res2 = applyPollVote(res1.nextPoll, "other-user-uid", 1);
    expect(res2.alreadyVoted).toBe(false);
    expect(res2.selectedOption).toBe(1);
    expect(res2.nextPoll.votes).toEqual([1, 1]);
    expect(res2.nextPoll.voters["other-user-uid"]).toBe(1);

    // User 2 cannot double-vote even if attempting option 0
    const dup = applyPollVote(res2.nextPoll, "other-user-uid", 0);
    expect(dup.alreadyVoted).toBe(true);
    expect(dup.selectedOption).toBe(1);
    expect(dup.nextPoll.votes).toEqual([1, 1]);
  });

  it("rejects out-of-range poll options", () => {
    const poll = parsePollPayload(JSON.stringify({ options: ["Buy", "Sell"], votes: [2, 3] }))!;
    expect(() => applyPollVote(poll, "user-1", 2)).toThrow("Invalid poll option.");
    expect(() => applyPollVote(poll, "user-1", -1)).toThrow("Invalid poll option.");
  });

  it("uses crisp monochrome neutral styling without blue/indigo classes in PollCard", () => {
    const pollCardSrc = fs.readFileSync(path.resolve(process.cwd(), "src/components/PollCard.tsx"), "utf8");
    expect(pollCardSrc).not.toMatch(/blue-|indigo-/);
  });

  it("opens comment section inside Home right sidebar on desktop and CommentModal fallback on mobile", () => {
    const feedCardSrc = fs.readFileSync(path.resolve(process.cwd(), "src/components/FeedCard.tsx"), "utf8");
    expect(feedCardSrc).toContain("onCommentClick={() => {");
    expect(feedCardSrc).toContain("onOpenComments(feed)");
    expect(feedCardSrc).toContain("setShowComments(true)");

    const commentModalSrc = fs.readFileSync(path.resolve(process.cwd(), "src/components/CommentModal.tsx"), "utf8");
    expect(commentModalSrc).toContain("embedded = false");
    expect(commentModalSrc).toContain("flex justify-end");
    expect(commentModalSrc).toContain("setIsComposerOpen(true)");

    const homeSrc = fs.readFileSync(path.resolve(process.cwd(), "src/pages/Home.tsx"), "utf8");
    expect(homeSrc).toContain("activeCommentPost");
    expect(homeSrc).toContain("CommentModal");

    // Ensure no React hooks exist after Home's early loading return (Rules of Hooks)
    const afterEarlyReturn = homeSrc.split("if (!authChecked || loading)")[1] || "";
    expect(afterEarlyReturn).not.toMatch(/\buse(State|Effect|Memo|Callback|Ref)\s*\(/);
  });
});
