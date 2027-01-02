import { useEffect, useRef } from 'react';
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useCall } from '../../contexts/CallContext';
import { TopToastBanner } from '../BottomRightPopups';
import { getInitials } from './formatters';

function formatCallDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CallOverlay() {
  const call = useCall();
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (remoteVideoRef.current && call.remoteStream) {
      remoteVideoRef.current.srcObject = call.remoteStream;
    }
    if (remoteAudioRef.current && call.remoteStream) {
      remoteAudioRef.current.srcObject = call.remoteStream;
    }
  }, [call.remoteStream]);

  useEffect(() => {
    if (localVideoRef.current && call.localStream) {
      localVideoRef.current.srcObject = call.localStream;
    }
  }, [call.localStream]);

  useEffect(() => {
    if (!call.error) return;
    const t = window.setTimeout(() => {
      call.clearError();
    }, 3800);
    return () => window.clearTimeout(t);
  }, [call.error, call.clearError]);

  if (call.phase === 'idle') {
    return (
      <div className="pointer-events-none fixed left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-[145] flex w-[calc(100vw-2rem)] max-w-[380px] -translate-x-1/2 flex-col sm:top-4">
        <AnimatePresence>
          {call.error && (
            <TopToastBanner
              key={call.error}
              message={call.error}
              durationMs={3800}
              variant="error"
              onDismiss={call.clearError}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  const isVideo = call.media === 'video';
  const statusLabel =
    call.phase === 'incoming'
      ? isVideo
        ? 'Incoming video call'
        : 'Incoming voice call'
      : call.phase === 'outgoing'
      ? 'Calling...'
      : call.phase === 'connecting'
      ? 'Connecting...'
      : formatCallDuration(call.durationSec);

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${isVideo ? 'Video' : 'Voice'} call with ${call.peerName}`}
    >
      <div className="relative flex w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/[0.14] bg-[#000000] text-white shadow-2xl">
        {/* Audio element ensures audio plays even when video element is hidden */}
        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

        {/* Stage */}
        <div className="relative flex min-h-[340px] flex-col items-center justify-center bg-[#000000] p-6">
          {isVideo && call.remoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-[340px] w-full rounded-2xl bg-[#000000] object-cover"
            />
          ) : (
            <div className="flex flex-col items-center text-center">
              {call.peerAvatarUrl ? (
                <img
                  src={call.peerAvatarUrl}
                  alt={call.peerName}
                  className="mb-4 h-24 w-24 rounded-full border border-white/[0.14] object-cover"
                />
              ) : (
                <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full border border-white/[0.14] bg-[#000000] text-2xl font-semibold text-white">
                  {getInitials(call.peerName)}
                </div>
              )}
              <h2 className="text-lg font-semibold text-white">{call.peerName}</h2>
              <p className="mt-1 text-sm text-[#BDBDBD]">{statusLabel}</p>
            </div>
          )}

          {isVideo && call.localStream && !call.cameraOff && (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="absolute bottom-4 right-4 h-28 w-20 rounded-xl border border-white/[0.18] bg-[#000000] object-cover shadow-xl"
            />
          )}

          {isVideo && call.remoteStream && (
            <div className="absolute left-4 top-4 rounded-xl border border-white/[0.14] bg-black/75 px-3 py-1.5 text-xs font-medium text-white">
              {call.peerName} · {statusLabel}
            </div>
          )}
        </div>

        {/* Honest STUN-only notice when no TURN relay is configured */}
        {!call.turnConfigured && call.phase !== 'incoming' && (
          <div className="border-t border-white/[0.08] bg-[#000000] px-4 py-2 text-center text-[11px] text-[#BDBDBD]">
            Direct peer-to-peer mode (STUN only). Add TURN relay credentials for strict mobile or firewall networks.
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center gap-4 border-t border-white/[0.1] bg-[#000000] px-6 py-5">
          {call.phase === 'incoming' ? (
            <>
              <button
                type="button"
                onClick={call.declineCall}
                aria-label="Decline call"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFFFFF] text-[#000000] transition hover:bg-[#BDBDBD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <PhoneOff className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => void call.acceptCall()}
                aria-label="Accept call"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFFFFF] text-[#000000] transition hover:bg-[#FFFFFF]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {isVideo ? <Video className="h-6 w-6" /> : <Phone className="h-6 w-6" />}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={call.toggleMic}
                aria-label={call.micMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`flex h-12 w-12 items-center justify-center rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  call.micMuted
                    ? 'border-white bg-white text-black'
                    : 'border-white/[0.16] bg-[#000000] text-white hover:bg-white/[0.08]'
                }`}
              >
                {call.micMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>
              {isVideo && (
                <button
                  type="button"
                  onClick={call.toggleCamera}
                  aria-label={call.cameraOff ? 'Turn camera on' : 'Turn camera off'}
                  className={`flex h-12 w-12 items-center justify-center rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    call.cameraOff
                      ? 'border-white bg-white text-black'
                      : 'border-white/[0.16] bg-[#000000] text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {call.cameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                </button>
              )}
              <button
                type="button"
                onClick={call.endCall}
                aria-label="End call"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFFFFF] text-[#000000] transition hover:bg-[#BDBDBD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <PhoneOff className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
