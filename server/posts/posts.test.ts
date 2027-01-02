import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  createPost,
  createReply,
  deletePost,
  deleteReply,
  extractHashtags,
  extractMentions,
  getGlobalTopics,
  getPollVoters,
  getTrendingData,
  listNotificationsForUser,
  listReplies,
  mutatePostsDb,
  queryFeed,
  setPostsDbFileForTests,
  setReaction,
  toggleBookmark,
  toggleLike,
  toggleRepost,
  updatePost,
  voteOnPoll,
} from './store.ts';

let tmpDir = '';
let tmpDbFile = '';

const ALICE = 'test-user-alice-1';
const BOB = 'test-user-bob-2';
const CHARLIE = 'test-user-charlie-3';

before(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tressle-posts-test-'));
  tmpDbFile = path.join(tmpDir, 'posts.test.json');
  setPostsDbFileForTests(tmpDbFile);
});

after(() => {
  setPostsDbFileForTests(null);
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup issues
  }
});

describe('Tressle Social Posts Backend Store', () => {
  it('extracts hashtags and mentions cleanly', () => {
    const tags = extractHashtags('Hello #Tressle world! Check #design and #tressle plus #web_dev');
    assert.deepEqual(tags, ['tressle', 'design', 'web_dev']);

    const mentions = extractMentions('Hey @Alice and @bob.dev! Email test@example.com ignored.');
    assert.deepEqual(mentions, ['alice', 'bob.dev']);
  });

  it('creates text post, enforces edit/delete ownership, and preserves interactions on edit', async () => {
    const created = await createPost({
      authorId: ALICE,
      text: 'Launching #Tressle social feed!',
      topic: 'Tech',
      visibility: 'public',
      allowRemix: true,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const postId = created.post.id;
    assert.deepEqual(created.post.hashtags, ['tressle']);

    // Like by Bob
    const likeRes = await toggleLike('post', postId, BOB);
    assert.equal(likeRes.ok, true);
    if (likeRes.ok) assert.equal(likeRes.likesCount, 1);

    // Non-owner cannot edit or delete
    const badEdit = await updatePost(postId, BOB, { text: 'Hijacked' });
    assert.equal(badEdit.ok, false);
    if (!badEdit.ok) assert.equal(badEdit.status, 403);

    const badDelete = await deletePost(postId, BOB);
    assert.equal(badDelete.ok, false);
    if (!badDelete.ok) assert.equal(badDelete.status, 403);

    // Owner edit preserves likesCount
    const goodEdit = await updatePost(postId, ALICE, { text: 'Updated #Tressle social feed!' });
    assert.equal(goodEdit.ok, true);
    if (goodEdit.ok) {
      assert.equal(goodEdit.post.likesCount, 1);
      assert.ok(goodEdit.post.editedAt);
    }
  });

  it('enforces single vote per user, author-only voter list, and expiration on polls', async () => {
    const pollRes = await createPost({
      authorId: ALICE,
      format: 'poll',
      pollQuestion: 'Best accent color?',
      pollOptions: ['Acid Lime', 'Hot Pink', 'Electric Blue'],
      pollDurationHours: 24,
      visibility: 'public',
    });
    assert.equal(pollRes.ok, true);
    if (!pollRes.ok || !pollRes.post.poll) return;

    const pollId = pollRes.post.id;
    const opt1 = pollRes.post.poll.options[0].id;
    const opt2 = pollRes.post.poll.options[1].id;

    // First vote succeeds
    const v1 = await voteOnPoll(pollId, opt1, BOB);
    assert.equal(v1.ok, true);
    if (v1.ok) {
      assert.equal(v1.poll.totalVotes, 1);
      assert.equal(v1.poll.options[0].percentage, 100);
    }

    // Duplicate vote rejected
    const vDup = await voteOnPoll(pollId, opt2, BOB);
    assert.equal(vDup.ok, false);
    if (!vDup.ok) assert.equal(vDup.status, 409);

    // Non-author cannot view poll voters
    const forbiddenVoters = getPollVoters(pollId, BOB);
    assert.equal(forbiddenVoters.ok, false);
    if (!forbiddenVoters.ok) assert.equal(forbiddenVoters.status, 403);

    // Author can view poll voters
    const authorVoters = getPollVoters(pollId, ALICE);
    assert.equal(authorVoters.ok, true);
    if (authorVoters.ok) {
      assert.equal(authorVoters.voters.length, 1);
      assert.equal(authorVoters.voters[0].optionLabel, 'Acid Lime');
    }

    // Expired poll rejects new votes
    await mutatePostsDb((db) => {
      const p = db.posts.find((x) => x.id === pollId);
      if (p) p.pollClosesAt = new Date(Date.now() - 60_000).toISOString();
    });
    const expiredVote = await voteOnPoll(pollId, opt2, CHARLIE);
    assert.equal(expiredVote.ok, false);
    if (!expiredVote.ok) assert.equal(expiredVote.status, 400);
  });

  it('keeps Saved bookmarks strictly private per user', async () => {
    const postRes = await createPost({
      authorId: ALICE,
      text: 'Private bookmark test post',
      visibility: 'public',
    });
    assert.equal(postRes.ok, true);
    if (!postRes.ok) return;

    const bm = await toggleBookmark(postRes.post.id, BOB);
    assert.equal(bm.ok, true);
    if (bm.ok) assert.equal(bm.bookmarked, true);

    const bobSaved = queryFeed(BOB, { tab: 'saved' });
    assert.ok(bobSaved.posts.some((p) => p.id === postRes.post.id));

    const charlieSaved = queryFeed(CHARLIE, { tab: 'saved' });
    assert.equal(charlieSaved.posts.some((p) => p.id === postRes.post.id), false);
  });

  it('handles Tressle Remix attribution and respects allowRemix and visibility', async () => {
    const publicRemixable = await createPost({
      authorId: ALICE,
      text: 'Original creative post',
      visibility: 'public',
      allowRemix: true,
    });
    assert.equal(publicRemixable.ok, true);
    if (!publicRemixable.ok) return;

    const remixRes = await createPost({
      authorId: BOB,
      text: 'My colorful remix take!',
      remixOfPostId: publicRemixable.post.id,
    });
    assert.equal(remixRes.ok, true);
    if (remixRes.ok) {
      assert.equal(remixRes.post.format, 'remix');
      assert.equal(remixRes.post.remixOf?.id, publicRemixable.post.id);
      assert.equal(remixRes.post.remixOf?.text, 'Original creative post');
    }

    // Disabling remixes blocks future remixes without altering existing post text
    await updatePost(publicRemixable.post.id, ALICE, { allowRemix: false });
    const blockedRemix = await createPost({
      authorId: CHARLIE,
      text: 'Should fail',
      remixOfPostId: publicRemixable.post.id,
    });
    assert.equal(blockedRemix.ok, false);
    if (!blockedRemix.ok) assert.equal(blockedRemix.status, 403);

    // Private posts cannot be remixed by others
    const privatePost = await createPost({
      authorId: ALICE,
      text: 'Secret thought',
      visibility: 'private',
    });
    assert.equal(privatePost.ok, true);
    if (!privatePost.ok) return;
    const privRemix = await createPost({
      authorId: BOB,
      text: 'Nope',
      remixOfPostId: privatePost.post.id,
    });
    assert.equal(privRemix.ok, false);
    if (!privRemix.ok) assert.equal(privRemix.status, 403);
  });

  it('supports 8 reactions (switch & toggle off), nested replies, and notification deduplication', async () => {
    const postRes = await createPost({
      authorId: ALICE,
      format: 'question',
      questionPrompt: 'What are you building today?',
      isGlobalDiscussion: true,
      topic: 'Design',
      visibility: 'public',
    });
    assert.equal(postRes.ok, true);
    if (!postRes.ok) return;
    const pid = postRes.post.id;

    // Reaction switch: fire -> genius -> toggle off genius
    const r1 = await setReaction('post', pid, BOB, 'fire');
    assert.equal(r1.ok, true);
    if (r1.ok) assert.equal(r1.myReaction, 'fire');

    const r2 = await setReaction('post', pid, BOB, 'genius');
    assert.equal(r2.ok, true);
    if (r2.ok) {
      assert.equal(r2.myReaction, 'genius');
      assert.equal(r2.total, 1);
    }

    const r3 = await setReaction('post', pid, BOB, 'genius');
    assert.equal(r3.ok, true);
    if (r3.ok) {
      assert.equal(r3.myReaction, null);
      assert.equal(r3.total, 0);
    }

    // Deduplicated reaction notifications for Alice from Bob on this post
    const aliceNotifs = listNotificationsForUser(ALICE);
    const bobReactionsOnPid = aliceNotifs.notifications.filter(
      (n) => n.type === 'reaction' && n.postId === pid && n.actor.userId === BOB
    );
    assert.equal(bobReactionsOnPid.length, 1);

    // Nested replies
    const parentReply = await createReply({
      postId: pid,
      authorId: BOB,
      text: 'Building a new layout!',
    });
    assert.equal(parentReply.ok, true);
    if (!parentReply.ok) return;

    const childReply = await createReply({
      postId: pid,
      authorId: CHARLIE,
      parentReplyId: parentReply.reply.id,
      text: 'Looks awesome!',
    });
    assert.equal(childReply.ok, true);
    if (!childReply.ok) return;

    const listed = listReplies(pid, ALICE, { sort: 'relevant' });
    assert.equal(listed.ok, true);
    if (listed.ok) {
      assert.equal(listed.total, 2);
      assert.equal(listed.replies.length, 1);
      assert.equal(listed.replies[0].children?.length, 1);
    }

    // Owner deletes child reply
    const badDel = await deleteReply(childReply.reply.id, BOB);
    assert.equal(badDel.ok, false);
    const goodDel = await deleteReply(childReply.reply.id, CHARLIE);
    assert.equal(goodDel.ok, true);
  });

  it('deduplicates reposts and builds real Trending and Global topics data', async () => {
    const p = await createPost({
      authorId: ALICE,
      text: 'Discussing #realtime updates',
      isGlobalDiscussion: true,
      topic: 'Engineering',
      visibility: 'public',
    });
    assert.equal(p.ok, true);
    if (!p.ok) return;

    const rp1 = await toggleRepost(p.post.id, BOB);
    assert.equal(rp1.ok, true);
    if (rp1.ok) assert.equal(rp1.repostsCount, 1);

    const feed = queryFeed(CHARLIE, { tab: 'for-you', limit: 50 });
    const matches = feed.posts.filter(
      (item) => item.id === p.post.id || item.repostOf?.id === p.post.id
    );
    assert.equal(matches.length, 1);

    const trending = getTrendingData(CHARLIE);
    assert.ok(trending.hashtags.some((h) => h.tag === 'realtime'));
    assert.ok(trending.popularPosts.length > 0);

    const topics = getGlobalTopics(CHARLIE);
    assert.ok(topics.some((t) => t.topic === 'Engineering'));
  });
});
