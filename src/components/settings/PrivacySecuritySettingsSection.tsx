import { useEffect, useState } from 'react';
import { Loader2, Lock, ShieldBan, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useMessaging } from '../../contexts/MessagingContext';
import { useProfiles } from '../../contexts/ProfileContext';
import type { DirectMessagePolicy } from '../../types/messaging';
import type { FriendRequestScope, PermissionScope } from '../../types/profile';

interface PrivacySecuritySettingsSectionProps {
  section?: 'all' | 'social' | 'privacy';
  onNotify?: (msg: string) => void;
}

const FRIEND_SCOPE_OPTIONS: Array<{ value: FriendRequestScope; label: string }> = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'followers', label: 'Followers only' },
  { value: 'friends-of-friends', label: 'Friends of friends' },
  { value: 'none', label: 'No one' },
];

const DM_SCOPE_OPTIONS: Array<{ value: DirectMessagePolicy; label: string }> = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'followers', label: 'Followers only' },
  { value: 'none', label: 'No one' },
];

export function PrivacySecuritySettingsSection({
  section = 'all',
  onNotify,
}: PrivacySecuritySettingsSectionProps) {
  const auth = useAuth();
  const profiles = useProfiles();
  const messaging = useMessaging();
  const signedIn = auth.authenticated && Boolean(auth.user?.id);

  const profilePrivacy = profiles.ownerBundle?.privacy;
  const blockedUsers = profiles.ownerBundle?.blockedUsers ?? [];
  const msgPrefs = messaging.preferences;

  const [profileVisibility, setProfileVisibility] = useState<'public' | 'private'>(
    profilePrivacy?.profileVisibility ?? 'public'
  );
  const [friendScope, setFriendScope] = useState<FriendRequestScope>(
    profilePrivacy?.allowFriendRequests ?? 'everyone'
  );
  const [showFriendsList, setShowFriendsList] = useState<boolean>(
    profilePrivacy?.showFriendsList !== false
  );
  const [autoAcceptMutual, setAutoAcceptMutual] = useState<boolean>(
    Boolean(profilePrivacy?.autoAcceptMutualFriendRequests)
  );
  const [showFollowersList, setShowFollowersList] = useState<boolean>(
    profilePrivacy?.showFollowersList !== false
  );
  const [showFollowingList, setShowFollowingList] = useState<boolean>(
    profilePrivacy?.showFollowingList !== false
  );
  const [dmScope, setDmScope] = useState<DirectMessagePolicy>(
    msgPrefs?.allowDirectMessagesFrom ??
      (profilePrivacy?.allowDirectMessages as DirectMessagePolicy | undefined) ??
      'everyone'
  );
  const [readReceipts, setReadReceipts] = useState<boolean>(
    msgPrefs?.readReceiptsEnabled ?? true
  );
  const [typingAndPresence, setTypingAndPresence] = useState<boolean>(
    msgPrefs?.presenceEnabled ?? true
  );
  const [notifPreviews, setNotifPreviews] = useState<boolean>(
    msgPrefs?.previewEnabled ?? true
  );

  const [saving, setSaving] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profilePrivacy) return;
    setProfileVisibility(profilePrivacy.profileVisibility ?? 'public');
    setFriendScope(profilePrivacy.allowFriendRequests ?? 'everyone');
    setShowFriendsList(profilePrivacy.showFriendsList !== false);
    setAutoAcceptMutual(Boolean(profilePrivacy.autoAcceptMutualFriendRequests));
    setShowFollowersList(profilePrivacy.showFollowersList !== false);
    setShowFollowingList(profilePrivacy.showFollowingList !== false);
    if (!msgPrefs?.allowDirectMessagesFrom && profilePrivacy.allowDirectMessages) {
      setDmScope(profilePrivacy.allowDirectMessages as DirectMessagePolicy);
    }
  }, [profilePrivacy, msgPrefs?.allowDirectMessagesFrom]);

  useEffect(() => {
    if (!msgPrefs) return;
    setDmScope(msgPrefs.allowDirectMessagesFrom ?? 'everyone');
    setReadReceipts(msgPrefs.readReceiptsEnabled ?? true);
    setTypingAndPresence(msgPrefs.presenceEnabled ?? true);
    setNotifPreviews(msgPrefs.previewEnabled ?? true);
  }, [msgPrefs]);

  const showSocial = section === 'all' || section === 'social';
  const showPrivacy = section === 'all' || section === 'privacy';

  const handleSave = async () => {
    if (!signedIn || saving) return;
    setSaving(true);
    setError(null);

    let profileOk = true;
    let msgOk = true;
    let errMsg: string | undefined;

    if (showSocial || showPrivacy) {
      const profileRes = await profiles.updatePrivacyAndStats({
        privacy: {
          ...(showSocial
            ? {
                profileVisibility,
                allowFriendRequests: friendScope,
                showFriendsList,
                autoAcceptMutualFriendRequests: autoAcceptMutual,
                showFollowersList,
                showFollowingList,
              }
            : {}),
          ...(showPrivacy
            ? {
                allowDirectMessages: dmScope as PermissionScope,
              }
            : {}),
        },
      });
      profileOk = profileRes.ok;
      if (!profileRes.ok) errMsg = profileRes.error;
    }

    if (showPrivacy) {
      const msgRes = await messaging.updatePreferences({
        allowDirectMessagesFrom: dmScope,
        readReceiptsEnabled: readReceipts,
        presenceEnabled: typingAndPresence,
        previewEnabled: notifPreviews,
      });
      msgOk = msgRes.ok;
      if (!msgRes.ok && !errMsg) errMsg = msgRes.error;
    }

    setSaving(false);

    if (!profileOk && !msgOk) {
      setError(errMsg || 'Could not save settings.');
      return;
    }

    onNotify?.(
      section === 'social'
        ? 'Friends & social settings saved.'
        : section === 'privacy'
          ? 'Privacy settings saved.'
          : 'Privacy & security settings saved.'
    );
  };

  const handleUnblock = async (userId: string, displayName: string) => {
    setUnblockingId(userId);
    try {
      await profiles.unblockUser(userId);
      onNotify?.(`Unblocked ${displayName}.`);
    } finally {
      setUnblockingId(null);
    }
  };

  const title =
    section === 'social'
      ? 'Content & Social'
      : section === 'privacy'
        ? 'Data & Privacy'
        : 'Privacy & Security';
  const subtitle =
    section === 'social'
      ? 'Control friend requests, mutual auto-accept, and who can see your profile lists.'
      : section === 'privacy'
        ? 'Manage direct messages, typing indicators, read receipts, and blocked accounts.'
        : 'Control who can add you as a friend, view your profile lists, message you, and see typing or read receipts.';

  const HeaderIcon = section === 'social' ? Users : Lock;

  return (
    <div id="privacy-security-settings" className="space-y-6">
      <div className="flex items-start gap-3">
        <HeaderIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#BDBDBD]" />
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-white">{title}</h2>
          <p className="mt-0.5 text-[13px] text-white/60">{subtitle}</p>
        </div>
      </div>

      {!signedIn ? (
        <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#151515] px-5 py-4 text-[13.5px] text-white/70">
          <p>Sign in to manage your friend requests, profile visibility, and privacy settings.</p>
          <button
            type="button"
            onClick={() => auth.openAuth('signin')}
            className="inline-flex min-h-[40px] items-center rounded-xl bg-[#BDBDBD] px-4 py-2 text-[13px] font-semibold text-[#000000] transition hover:bg-[#BDBDBD]/90"
          >
            Sign in
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {error && (
            <div className="rounded-xl border border-[#BDBDBD]/30 bg-[#BDBDBD]/10 px-4 py-2.5 text-[13px] text-[#BDBDBD]">
              {error}
            </div>
          )}

          {showSocial && (
            <div className="space-y-3">
              <div className="px-1 text-[12.5px] font-medium text-white/50">
                Friends &amp; Profile Visibility
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-[13px] font-medium text-white/90">
                    Who can add me as friend
                  </span>
                  <select
                    value={friendScope}
                    onChange={(e) => setFriendScope(e.target.value as FriendRequestScope)}
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#151515] px-3.5 text-[13.5px] text-white focus:border-[#BDBDBD] focus:outline-none"
                  >
                    {FRIEND_SCOPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[13px] font-medium text-white/90">
                    Profile visibility
                  </span>
                  <select
                    value={profileVisibility}
                    onChange={(e) => setProfileVisibility(e.target.value as 'public' | 'private')}
                    className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#151515] px-3.5 text-[13.5px] text-white focus:border-[#BDBDBD] focus:outline-none"
                  >
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                  </select>
                </label>
              </div>

              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151515]">
                {[
                  {
                    checked: autoAcceptMutual,
                    onChange: setAutoAcceptMutual,
                    title: 'Auto-accept mutual followers as friends',
                    desc: 'Automatically confirm friend requests when you already follow each other.',
                  },
                  {
                    checked: showFriendsList,
                    onChange: setShowFriendsList,
                    title: 'Show friends list on profile',
                    desc: 'Allow visitors to see who you are friends with.',
                  },
                  {
                    checked: showFollowersList,
                    onChange: setShowFollowersList,
                    title: 'Show followers list',
                    desc: 'Display your followers list publicly on your profile.',
                  },
                  {
                    checked: showFollowingList,
                    onChange: setShowFollowingList,
                    title: 'Show following list',
                    desc: 'Display accounts you follow on your profile.',
                  },
                ].map((item) => (
                  <label
                    key={item.title}
                    className="flex min-h-[60px] cursor-pointer items-center justify-between gap-4 px-4 py-3 transition hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-white">{item.title}</div>
                      <div className="text-[12px] text-white/55">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.onChange(e.target.checked)}
                      className="h-4.5 w-4.5 shrink-0 accent-[#BDBDBD]"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {showPrivacy && (
            <div className="space-y-3">
              <div className="px-1 text-[12.5px] font-medium text-white/50">
                Messaging Privacy
              </div>

              <label className="block max-w-sm space-y-1.5">
                <span className="text-[13px] font-medium text-white/90">
                  Who can message me directly
                </span>
                <select
                  value={dmScope}
                  onChange={(e) => setDmScope(e.target.value as DirectMessagePolicy)}
                  className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#151515] px-3.5 text-[13.5px] text-white focus:border-[#BDBDBD] focus:outline-none"
                >
                  {DM_SCOPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151515]">
                {[
                  {
                    checked: typingAndPresence,
                    onChange: setTypingAndPresence,
                    title: 'Typing indicators & online status',
                    desc: 'Show when you are typing or online in chats.',
                  },
                  {
                    checked: readReceipts,
                    onChange: setReadReceipts,
                    title: 'Read receipts',
                    desc: 'Let people see when you have read their messages.',
                  },
                  {
                    checked: notifPreviews,
                    onChange: setNotifPreviews,
                    title: 'Notification previews',
                    desc: 'Include message snippets inside notifications.',
                  },
                ].map((item) => (
                  <label
                    key={item.title}
                    className="flex min-h-[60px] cursor-pointer items-center justify-between gap-4 px-4 py-3 transition hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-white">{item.title}</div>
                      <div className="text-[12px] text-white/55">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.onChange(e.target.checked)}
                      className="h-4.5 w-4.5 shrink-0 accent-[#BDBDBD]"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FFFFFF] px-5 py-2.5 text-[13.5px] font-semibold text-[#000000] transition hover:bg-[#BDBDBD]/90 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{saving ? 'Saving…' : 'Save changes'}</span>
            </button>
          </div>

          {showPrivacy && (
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center gap-2 px-1 text-[12.5px] font-medium text-white/50">
                <ShieldBan className="h-3.5 w-3.5" />
                <span>Blocked Accounts ({blockedUsers.length})</span>
              </div>
              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151515]">
                {blockedUsers.length === 0 ? (
                  <div className="px-4 py-4 text-[13px] text-white/50">
                    You have not blocked anyone.
                  </div>
                ) : (
                  blockedUsers.map((entry) => (
                    <div
                      key={entry.userId}
                      className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[14px] font-medium text-white">
                          {entry.displayName || entry.username}
                        </div>
                        <div className="truncate text-[12px] text-white/50">
                          @{entry.username}
                          {entry.restrictedOnly ? ' · Restricted' : ' · Blocked'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={unblockingId === entry.userId}
                        onClick={() =>
                          void handleUnblock(entry.userId, entry.displayName || entry.username)
                        }
                        className="min-h-[36px] shrink-0 rounded-lg border border-white/[0.12] bg-white/[0.05] px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-white/[0.1] disabled:opacity-60"
                      >
                        {unblockingId === entry.userId ? 'Unblocking…' : 'Unblock'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
