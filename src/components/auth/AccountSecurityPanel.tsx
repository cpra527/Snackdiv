import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Copy,
  Fingerprint,
  History,
  KeyRound,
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
import { AuthField, AuthInput, AuthNotice, AuthPasswordInput, AuthPrimaryButton } from './AuthShell';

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

  // TOTP enrollment state
  const [totpSetup, setTotpSetup] = useState<{
    qrCodeDataUrl: string;
    manualSecret: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpDisableCode, setTotpDisableCode] = useState('');
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState<string[] | null>(null);

  // Passkey creation state
  const [passkeyName, setPasskeyName] = useState('');
  const [addingPasskey, setAddingPasskey] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!authenticated) return;
    setLoading(true);
    const res = await apiFetch<SecurityOverview>('/api/auth/security', { method: 'GET' });
    setLoading(false);
    if (res.ok) {
      setOverview(res.data);
      setUser(res.data.user);
    }
  }, [authenticated, apiFetch, setUser]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (!authenticated || !user) {
    return (
      <section className="space-y-4 rounded-2xl border border-[#3462FF]/35 bg-gradient-to-br from-[#0b1535]/70 via-[#070a14] to-[#07080B] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-[500px]">
            <div className="flex items-center gap-2 text-[#7AA7FF]">
              <ShieldCheck className="h-4 w-4" />
              <span className="text-[12px] font-semibold uppercase tracking-[0.06em]">
                Account &amp; Security
              </span>
            </div>
            <h2 className="mt-2 text-[19px] font-semibold tracking-[-0.02em] text-white">
              Sign in to manage your Pendiv account
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-white/60">
              Protect your workspace with Argon2id passwords, Google and GitHub sign-in, authenticator 2FA, recovery codes, and active session monitoring.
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
            <button
              type="button"
              onClick={() => openAuth('signup')}
              className="h-10 rounded-[10px] border border-white/[0.18] bg-white/[0.04] px-4 text-[13px] font-medium text-white transition-colors hover:bg-white/[0.1]"
            >
              Create account
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleStartTotp = async () => {
    setError('');
    setNotice('');
    const res = await apiFetch<{ qrCodeDataUrl: string; manualSecret: string }>(
      '/api/auth/totp/setup',
      { method: 'POST' }
    );
    if (!res.ok) return setError(res.error);
    setTotpSetup(res.data);
    setTotpCode('');
  };

  const handleConfirmTotp = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await apiFetch<{ recoveryCodes: string[] }>('/api/auth/totp/confirm', {
      method: 'POST',
      body: JSON.stringify({ code: totpCode.trim() }),
    });
    if (!res.ok) return setError(res.error);
    setTotpSetup(null);
    setTotpCode('');
    setFreshRecoveryCodes(res.data.recoveryCodes);
    setNotice('Two-factor authentication enabled. Save these recovery codes in a safe place.');
    await loadOverview();
  };

  const handleDisableTotp = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await apiFetch('/api/auth/totp/disable', {
      method: 'POST',
      body: JSON.stringify({ code: totpDisableCode.trim() }),
    });
    if (!res.ok) return setError(res.error);
    setTotpDisableCode('');
    setNotice('Two-factor authentication disabled.');
    await loadOverview();
  };

  const handleRegenerateCodes = async () => {
    setError('');
    const res = await apiFetch<{ recoveryCodes: string[] }>('/api/auth/recovery-codes/regenerate', {
      method: 'POST',
      body: JSON.stringify({ code: totpDisableCode.trim() }),
    });
    if (!res.ok) return setError(res.error);
    setFreshRecoveryCodes(res.data.recoveryCodes);
    setTotpDisableCode('');
    setNotice('Generated a new set of 10 recovery codes. Old codes no longer work.');
    await loadOverview();
  };

  const handleAddPasskey = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setAddingPasskey(true);
    const res = await registerPasskey(passkeyName.trim() || 'My Device');
    setAddingPasskey(false);
    if (!res.ok) return setError(res.error);
    setPasskeyName('');
    setNotice('Passkey registered successfully.');
    await loadOverview();
  };

  const handleDeletePasskey = async (id: string) => {
    const res = await apiFetch(`/api/auth/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return setError(res.error);
    setNotice('Passkey removed.');
    await loadOverview();
  };

  const handleLinkProvider = async (provider: 'google' | 'github') => {
    setError('');
    const res = await startOAuthPopup(provider, { mode: 'link' });
    if (!res.ok) return setError(res.error);
    setNotice(`Connected ${provider === 'google' ? 'Google' : 'GitHub'} account.`);
    await loadOverview();
  };

  const handleUnlinkProvider = async (provider: 'google' | 'github') => {
    setError('');
    const res = await apiFetch(`/api/auth/oauth/${provider}`, { method: 'DELETE' });
    if (!res.ok) return setError(res.error);
    setNotice(`Unlinked ${provider === 'google' ? 'Google' : 'GitHub'} account.`);
    await loadOverview();
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setChangingPassword(true);
    const res = await apiFetch<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
    });
    setChangingPassword(false);
    if (!res.ok) return setError(res.error);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setNotice(res.data.message);
    await loadOverview();
  };

  const handleRevokeSession = async (id: string) => {
    const res = await apiFetch(`/api/auth/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return setError(res.error);
    setNotice('Session terminated.');
    await loadOverview();
  };

  const handleRevokeDevice = async (id: string) => {
    const res = await apiFetch(`/api/auth/trusted-devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return setError(res.error);
    setNotice('Trusted device removed.');
    await loadOverview();
  };

  const copyCodes = async (codes: string[]) => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      onNotify?.('Copied recovery codes');
    } catch {
      onNotify?.('Copy unavailable');
    }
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
              onClick={() => void loadOverview()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.14] px-3 text-[12px] text-white/75 hover:bg-white/[0.06] hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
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

      {/* Two-Factor Authentication & Recovery Codes */}
      <section className="space-y-4 rounded-2xl border border-white/[0.16] bg-white/[0.03] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-[#70A0FF]" />
              <span>Two-Factor Authentication (TOTP)</span>
            </h3>
            <p className="mt-0.5 text-[12.5px] text-white/55">
              {user.twoFactorEnabled
                ? `Enabled · ${user.recoveryCodesRemaining} unused recovery codes remaining.`
                : 'Add an authenticator app alongside email verification codes for stronger protection.'}
            </p>
          </div>
          {!user.twoFactorEnabled && !totpSetup && (
            <button
              type="button"
              onClick={() => void handleStartTotp()}
              className="h-9 rounded-lg bg-[#1F5EFF] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#3271FF]"
            >
              Enable 2FA
            </button>
          )}
        </div>

        {totpSetup && (
          <form onSubmit={handleConfirmTotp} className="grid grid-cols-1 gap-5 rounded-xl border border-white/[0.12] bg-[#0a0c12] p-4 sm:grid-cols-[180px_1fr]">
            <div className="flex flex-col items-center gap-2">
              <img
                src={totpSetup.qrCodeDataUrl}
                alt="Authenticator QR code"
                className="h-40 w-40 rounded-xl border border-white/20 bg-white p-1.5"
              />
              <code className="break-all text-center font-mono text-[10.5px] text-blue-200">
                {totpSetup.manualSecret}
              </code>
            </div>
            <div className="space-y-3">
              <p className="text-[12.5px] text-white/70">
                Scan this QR code with 1Password, Authy, or Google Authenticator, then enter the 6-digit code shown.
              </p>
              <AuthField label="6-digit code" htmlFor="totp-confirm">
                <AuthInput
                  id="totp-confirm"
                  inputMode="numeric"
                  placeholder="123456"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="font-mono tracking-[0.25em]"
                />
              </AuthField>
              <div className="flex flex-wrap gap-2">
                <AuthPrimaryButton type="submit" className="w-auto px-5">
                  Verify &amp; activate
                </AuthPrimaryButton>
                <button
                  type="button"
                  onClick={() => setTotpSetup(null)}
                  className="h-11 rounded-[10px] border border-white/[0.14] px-4 text-[13px] text-white/70 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </div>
          </form>
        )}

        {user.twoFactorEnabled && (
          <form onSubmit={handleDisableTotp} className="flex flex-wrap items-end gap-2.5">
            <div className="w-44">
              <AuthField label="Current TOTP code" htmlFor="totp-manage">
                <AuthInput
                  id="totp-manage"
                  inputMode="numeric"
                  placeholder="123456"
                  value={totpDisableCode}
                  onChange={(e) => setTotpDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="h-9 font-mono tracking-widest"
                />
              </AuthField>
            </div>
            <button
              type="button"
              onClick={() => void handleRegenerateCodes()}
              className="h-9 rounded-lg border border-white/[0.14] bg-white/[0.04] px-3 text-[12px] font-medium text-white hover:bg-white/[0.09]"
            >
              Regenerate recovery codes
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg border border-red-500/35 bg-red-500/10 px-3 text-[12px] font-medium text-red-200 hover:bg-red-500/20"
            >
              Disable 2FA
            </button>
          </form>
        )}

        {freshRecoveryCodes && (
          <div className="space-y-3 rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-amber-200">
                <KeyRound className="h-4 w-4" />
                <span>Save your recovery codes (shown once)</span>
              </div>
              <button
                type="button"
                onClick={() => void copyCodes(freshRecoveryCodes)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/30 px-2.5 py-1 text-[11.5px] font-medium text-amber-100 hover:bg-amber-300/15"
              >
                <Copy className="h-3.5 w-3.5" /> Copy all
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-[12.5px] tabular-nums text-white sm:grid-cols-5">
              {freshRecoveryCodes.map((c) => (
                <div key={c} className="rounded-lg border border-white/[0.12] bg-[#07080B] px-2.5 py-1.5 text-center">
                  {c}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Passkeys */}
      <section className="space-y-4 rounded-2xl border border-white/[0.16] bg-white/[0.03] p-5 sm:p-6">
        <div>
          <h3 className="flex items-center gap-2 text-[15px] font-semibold text-white">
            <Fingerprint className="h-4 w-4 text-[#70A0FF]" />
            <span>Passkeys (WebAuthn)</span>
          </h3>
          <p className="mt-0.5 text-[12.5px] text-white/55">
            Register biometrics or hardware keys for fast passwordless sign-in.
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

      {/* Password Change */}
      <section className="space-y-4 rounded-2xl border border-white/[0.16] bg-white/[0.03] p-5 sm:p-6">
        <h3 className="text-[15px] font-semibold text-white">
          {user.hasPassword ? 'Change password' : 'Set a password'}
        </h3>
        <form onSubmit={handleChangePassword} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {user.hasPassword && (
            <AuthField label="Current password" htmlFor="cp-cur">
              <AuthPasswordInput
                id="cp-cur"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />
            </AuthField>
          )}
          <AuthField label="New password" htmlFor="cp-new">
            <AuthPasswordInput
              id="cp-new"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </AuthField>
          <AuthField label="Confirm new" htmlFor="cp-con">
            <AuthPasswordInput
              id="cp-con"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </AuthField>
          <div className="sm:col-span-3">
            <AuthPrimaryButton type="submit" loading={changingPassword} className="sm:w-auto sm:px-6">
              Update password
            </AuthPrimaryButton>
          </div>
        </form>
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
            onClick={() => void logoutAll()}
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
            {(overview?.loginHistory ?? []).slice(0, 8).map((item) => (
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
            ))}
          </div>

          <div className="space-y-2">
            <div className="text-[12px] font-medium text-white/60">Audit events</div>
            {(overview?.securityEvents ?? []).slice(0, 8).map((evt) => (
              <div
                key={evt.id}
                className="rounded-xl border border-white/[0.1] bg-[#0a0c12] px-3 py-2 text-[12px]"
              >
                <div className="text-white/90">{evt.message}</div>
                <div className="mt-0.5 text-[11px] text-white/45">
                  {evt.ipAddress} · {new Date(evt.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
