import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Fingerprint,
  History,
  Laptop,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { SecurityOverview } from '../../types/auth';
import { AuthInput, AuthNotice } from './AuthShell';

interface AccountSecurityPanelProps {
  onNotify?: (msg: string) => void;
}

export function AccountSecurityPanel({ onNotify }: AccountSecurityPanelProps) {
  const {
    authenticated,
    user,
    capabilities,
    openAuth,
    logout,
    logoutAll,
    apiFetch,
    startOAuthPopup,
    registerPasskey,
    setUser,
  } = useAuth();

  const [overview, setOverview] = useState<SecurityOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Passkey creation state
  const [passkeyName, setPasskeyName] = useState('');
  const [addingPasskey, setAddingPasskey] = useState(false);

  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const userRef = useRef(user);
  userRef.current = user;

  const loadOverview = useCallback(
    async (notifyDone = false) => {
      if (!authenticated) return;
      setLoading(true);
      try {
        const res = await apiFetch<SecurityOverview>('/api/auth/security', { method: 'GET' });
        if (res.ok) {
          setOverview(res.data);
          const prev = userRef.current;
          const next = res.data.user;
          const prevProviders = (prev?.linkedProviders ?? []).map((p) => `${p.provider}:${p.email}`).join('|');
          const nextProviders = (next.linkedProviders ?? []).map((p) => `${p.provider}:${p.email}`).join('|');
          const changed =
            !prev ||
            prev.id !== next.id ||
            prev.username !== next.username ||
            prev.fullName !== next.fullName ||
            prev.email !== next.email ||
            prev.avatarUrl !== next.avatarUrl ||
            prev.emailVerified !== next.emailVerified ||
            prev.twoFactorEnabled !== next.twoFactorEnabled ||
            prev.passkeysCount !== next.passkeysCount ||
            prev.recoveryCodesRemaining !== next.recoveryCodesRemaining ||
            prevProviders !== nextProviders;
          if (changed) {
            setUser(next);
          }
          if (notifyDone) onNotifyRef.current?.('Account overview refreshed.');
        } else if (notifyDone) {
          onNotifyRef.current?.(res.error || 'Could not refresh account security.');
        }
      } finally {
        setLoading(false);
      }
    },
    [authenticated, apiFetch, setUser]
  );

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  if (!authenticated || !user) {
    return (
      <section className="space-y-4 rounded-2xl border border-[#3462FF]/35 bg-[#0B0B0D] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-[500px]">
            <div className="flex items-center gap-2 text-[#7AA7FF]">
              <ShieldCheck className="h-4 w-4" />
              <span className="text-[12px] font-semibold uppercase tracking-[0.06em]">
                Account &amp; Security
              </span>
            </div>
            <h2 className="mt-2 text-[19px] font-semibold tracking-[-0.02em] text-white">
              Sign in to manage your Tressle account
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-white/60">
              Sign in with Google, GitHub, or a passkey to sync your workspace, manage active sessions, and add passkeys.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => openAuth('signin')}
              className="h-10 rounded-[10px] bg-[#1F5EFF] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#3271FF]"
            >
              Sign in
            </button>
          </div>
        </div>
      </section>
    );
  }

  const failAndNotify = (msg: string) => {
    setError(msg);
    onNotify?.(msg);
  };

  const succeedAndNotify = (msg: string) => {
    setNotice(msg);
    onNotify?.(msg);
  };

  const handleAddPasskey = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setAddingPasskey(true);
    const res = await registerPasskey(passkeyName.trim() || 'My Device');
    setAddingPasskey(false);
    if (!res.ok) return failAndNotify(res.error);
    setPasskeyName('');
    succeedAndNotify('Passkey registered successfully.');
    await loadOverview(false);
  };

  const handleDeletePasskey = async (id: string) => {
    const res = await apiFetch(`/api/auth/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return failAndNotify(res.error);
    succeedAndNotify('Passkey removed.');
    await loadOverview(false);
  };

  const handleLinkProvider = async (provider: 'google' | 'github') => {
    setError('');
    const res = await startOAuthPopup(provider, { mode: 'link' });
    if (!res.ok) return failAndNotify(res.error);
    succeedAndNotify(`Connected ${provider === 'google' ? 'Google' : 'GitHub'} account.`);
    await loadOverview(false);
  };

  const handleUnlinkProvider = async (provider: 'google' | 'github') => {
    setError('');
    const res = await apiFetch(`/api/auth/oauth/${provider}`, { method: 'DELETE' });
    if (!res.ok) return failAndNotify(res.error);
    succeedAndNotify(`Unlinked ${provider === 'google' ? 'Google' : 'GitHub'} account.`);
    await loadOverview(false);
  };

  const handleRevokeSession = async (id: string) => {
    const res = await apiFetch(`/api/auth/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return failAndNotify(res.error);
    succeedAndNotify('Session terminated.');
    await loadOverview(false);
  };

  const handleRevokeDevice = async (id: string) => {
    const res = await apiFetch(`/api/auth/trusted-devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return failAndNotify(res.error);
    succeedAndNotify('Trusted device removed.');
    await loadOverview(false);
  };

  return (
    <div className="space-y-5">
      {/* Signed-in Identity Summary */}
      <section className="rounded-2xl border border-[#3462FF]/35 bg-white/[0.03] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="h-12 w-12 rounded-full border border-white/20 object-cover"
              />
            ) : (
              <div className="bg-intec-avatar flex h-12 w-12 items-center justify-center rounded-full text-[16px] font-semibold text-white ring-1 ring-[#4A78FF]/45">
                {user.fullName[0]?.toUpperCase() ?? 'P'}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[16px] font-semibold text-white">{user.fullName}</h2>
                {user.emailVerified && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </span>
                )}
              </div>
              <div className="text-[12.5px] text-white/55">
                @{user.username} · {user.email}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadOverview(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.14] px-3 text-[12px] text-white/75 hover:bg-white/[0.06] hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                onNotify?.('Signed out.');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.14] px-3 text-[12px] font-medium text-white hover:bg-white/[0.08]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {error && <AuthNotice kind="error" message={error} />}
          {notice && <AuthNotice kind="success" message={notice} />}
        </div>
      </section>

      {/* Passkeys */}
      <section className="space-y-4 rounded-2xl border border-white/[0.16] bg-white/[0.03] p-5 sm:p-6">
        <div>
          <h3 className="flex items-center gap-2 text-[15px] font-semibold text-white">
            <Fingerprint className="h-4 w-4 text-[#70A0FF]" />
            <span>Passkeys (WebAuthn)</span>
          </h3>
          <p className="mt-0.5 text-[12.5px] text-white/55">
            Register biometrics or hardware keys to your account, then sign in anytime via &ldquo;Sign in with passkey&rdquo; on the login screen.
          </p>
        </div>

        <form onSubmit={handleAddPasskey} className="flex flex-wrap gap-2.5">
          <AuthInput
            placeholder="Label (e.g. MacBook Touch ID)"
            value={passkeyName}
            onChange={(e) => setPasskeyName(e.target.value)}
            className="h-9 max-w-[260px]"
          />
          <button
            type="submit"
            disabled={addingPasskey || !capabilities.passkeysSupported}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1F5EFF] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#3271FF] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{addingPasskey ? 'Registering...' : 'Add passkey'}</span>
          </button>
        </form>

        <div className="space-y-2">
          {(overview?.passkeys ?? []).length === 0 ? (
            <p className="text-[12.5px] text-white/45">No passkeys registered yet.</p>
          ) : (
            overview!.passkeys.map((pk) => (
              <div
                key={pk.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.12] bg-[#0a0c12] px-3.5 py-2.5 text-[12.5px]"
              >
                <div>
                  <div className="font-medium text-white">{pk.name}</div>
                  <div className="text-[11.5px] text-white/45">
                    {pk.backedUp ? 'Synced passkey' : 'Device-bound'} · Added{' '}
                    {new Date(pk.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeletePasskey(pk.id)}
                  aria-label={`Remove ${pk.name}`}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/30 px-2.5 text-[11.5px] text-red-200 hover:bg-red-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Connected OAuth Providers */}
      <section className="space-y-3 rounded-2xl border border-white/[0.16] bg-white/[0.03] p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-white">
          <Link2 className="h-4 w-4 text-[#70A0FF]" />
          <span>Connected Providers</span>
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(['google', 'github'] as const).map((provider) => {
            const linked = user.linkedProviders.find((p) => p.provider === provider);
            const label = provider === 'google' ? 'Google' : 'GitHub';
            return (
              <div
                key={provider}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.12] bg-[#0a0c12] px-3.5 py-3"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-white">{label}</div>
                  <div className="truncate text-[11.5px] text-white/50">
                    {linked ? linked.email : 'Not connected'}
                  </div>
                </div>
                {linked ? (
                  <button
                    type="button"
                    onClick={() => void handleUnlinkProvider(provider)}
                    className="h-8 shrink-0 rounded-lg border border-white/[0.16] px-2.5 text-[11.5px] text-white/80 hover:bg-white/[0.08]"
                  >
                    Unlink
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleLinkProvider(provider)}
                    className="h-8 shrink-0 rounded-lg bg-[#1F5EFF] px-3 text-[11.5px] font-medium text-white hover:bg-[#3271FF]"
                  >
                    Connect
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Sessions & Trusted Devices */}
      <section className="space-y-4 rounded-2xl border border-white/[0.16] bg-white/[0.03] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold text-white">
            <Laptop className="h-4 w-4 text-[#70A0FF]" />
            <span>Active Sessions &amp; Trusted Devices</span>
          </h3>
          <button
            type="button"
            onClick={async () => {
              await logoutAll();
              onNotify?.('Signed out from all devices.');
            }}
            className="h-8 rounded-lg border border-red-500/35 bg-red-500/10 px-3 text-[11.5px] font-medium text-red-200 hover:bg-red-500/20"
          >
            Sign out everywhere
          </button>
        </div>

        <div className="space-y-2">
          {(overview?.sessions ?? []).map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.12] bg-[#0a0c12] px-3.5 py-2.5 text-[12.5px]"
            >
              <div>
                <div className="flex items-center gap-2 font-medium text-white">
                  <span>{s.deviceLabel}</span>
                  {s.current && (
                    <span className="rounded bg-[#1F5EFF]/20 px-1.5 py-0.5 text-[10.5px] text-[#8EB5FF]">
                      This device
                    </span>
                  )}
                </div>
                <div className="text-[11.5px] text-white/45">
                  {s.ipAddress} · {s.authMethod} · Active {new Date(s.lastActiveAt).toLocaleString()}
                </div>
              </div>
              {!s.current && (
                <button
                  type="button"
                  onClick={() => void handleRevokeSession(s.id)}
                  className="h-8 rounded-lg border border-white/[0.14] px-2.5 text-[11.5px] text-white/75 hover:bg-white/[0.08]"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>

        {(overview?.trustedDevices ?? []).length > 0 && (
          <div className="space-y-2 pt-2">
            <div className="text-[12px] font-medium text-white/60">Trusted devices (30-day bypass)</div>
            {overview!.trustedDevices.map((td) => (
              <div
                key={td.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.1] bg-[#0a0c12] px-3.5 py-2 text-[12px]"
              >
                <span className="text-white/85">
                  {td.label} <span className="text-white/40">· {td.ipAddress}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleRevokeDevice(td.id)}
                  className="text-red-300 hover:text-red-200"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Login History & Security Events */}
      <section className="space-y-4 rounded-2xl border border-white/[0.16] bg-white/[0.03] p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-white">
          <History className="h-4 w-4 text-[#70A0FF]" />
          <span>Login History &amp; Security Events</span>
        </h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="text-[12px] font-medium text-white/60">Recent sign-ins</div>
            {(overview?.loginHistory ?? []).length === 0 ? (
              <p className="rounded-xl border border-white/[0.08] bg-[#0a0c12] px-3 py-2.5 text-[12px] text-white/45">
                {loading && !overview ? 'Loading sign-in history...' : 'No recent sign-ins recorded yet.'}
              </p>
            ) : (
              (overview?.loginHistory ?? []).slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.1] bg-[#0a0c12] px-3 py-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-medium text-white/90">
                      {item.suspicious && <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />}
                      <span className="truncate">{item.deviceLabel}</span>
                    </div>
                    <div className="text-[11px] text-white/45">
                      {item.method} · {item.ipAddress}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-medium ${
                      item.success ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {item.success ? 'OK' : 'Failed'}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2">
            <div className="text-[12px] font-medium text-white/60">Audit events</div>
            {(overview?.securityEvents ?? []).length === 0 ? (
              <p className="rounded-xl border border-white/[0.08] bg-[#0a0c12] px-3 py-2.5 text-[12px] text-white/45">
                {loading && !overview ? 'Loading security events...' : 'No security events recorded yet.'}
              </p>
            ) : (
              (overview?.securityEvents ?? []).slice(0, 8).map((evt) => (
                <div
                  key={evt.id}
                  className="rounded-xl border border-white/[0.1] bg-[#0a0c12] px-3 py-2 text-[12px]"
                >
                  <div className="text-white/90">{evt.message}</div>
                  <div className="mt-0.5 text-[11px] text-white/45">
                    {evt.ipAddress} · {new Date(evt.createdAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
