import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Maximize2, Minimize2, Wifi } from 'lucide-react';
import { LiveProjectionPayload } from '../types/worship';
import { BACKGROUND_PRESETS, DEFAULT_PROJECTION_STYLE } from '../data/seedLibrary';
import { auth, signInWithGoogle } from '../lib/firebase';
import {
  createSyncChannel,
  publishSyncMessage,
  readStoredLiveState,
  subscribeSyncMessages,
} from '../utils/broadcastSync';
import { subscribeRemoteProjectorState } from '../utils/firestoreSync';
import { SlideCanvas } from './SlideCanvas';

const EMPTY_PAYLOAD: LiveProjectionPayload = {
  slide: null,
  itemTitle: '',
  itemReference: '',
  itemKind: 'song',
  style: DEFAULT_PROJECTION_STYLE,
  backgroundUrl: BACKGROUND_PRESETS[0].value,
  backgroundKind: BACKGROUND_PRESETS[0].kind,
  blackout: false,
  clearText: false,
  showLogo: true,
  logoText: 'LumenCulto',
  slideIndex: 0,
  totalSlides: 0,
  updatedAt: Date.now(),
};

export const ProjectorWindow: React.FC = () => {
  const [payload, setPayload] = useState<LiveProjectionPayload>(
    () => readStoredLiveState() ?? EMPTY_PAYLOAD
  );
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [remoteMode, setRemoteMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('remote') === 'true';
  });

  // Track Firebase auth for optional phone-to-PC remote sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => setUser(current));
    return unsub;
  }, []);

  // Local instant sync via BroadcastChannel (same PC, zero quota cost, supports PDF blob URLs)
  useEffect(() => {
    document.title = 'Proyector — LumenCulto';
    const channel = createSyncChannel();

    const unsubscribe = subscribeSyncMessages(channel, (message) => {
      if (message.type === 'STATE_UPDATE') {
        setPayload(message.payload);
      } else if (message.type === 'PROJECTOR_PING') {
        publishSyncMessage(channel, { type: 'PROJECTOR_PONG' });
      }
    });

    publishSyncMessage(channel, { type: 'PROJECTOR_READY' });
    publishSyncMessage(channel, { type: 'REQUEST_STATE' });

    const handleBeforeUnload = () => {
      publishSyncMessage(channel, { type: 'PROJECTOR_CLOSED' });
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      unsubscribe();
      window.removeEventListener('beforeunload', handleBeforeUnload);
      publishSyncMessage(channel, { type: 'PROJECTOR_CLOSED' });
      channel?.close();
    };
  }, []);

  // Optional remote real-time sync via Firestore `estado_proyector/{uid}`
  useEffect(() => {
    if (!remoteMode || !user || !user.emailVerified) return;
    const unsubscribe = subscribeRemoteProjectorState(user.uid, (remotePayload) => {
      setPayload(remotePayload);
    });
    return () => unsubscribe();
  }, [remoteMode, user]);

  useEffect(() => {
    let timer: number | undefined;
    const handleMove = () => {
      setShowControls(true);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setShowControls(false), 2800);
    };
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('touchstart', handleMove);
    document.addEventListener('fullscreenchange', handleFsChange);
    timer = window.setTimeout(() => setShowControls(false), 3600);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('touchstart', handleMove);
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if blocked
    }
  };

  const handleToggleRemote = async () => {
    if (!remoteMode && !user) {
      try {
        await signInWithGoogle();
        setRemoteMode(true);
      } catch {
        // Ignore cancelled popup
      }
      return;
    }
    setRemoteMode((prev) => !prev);
  };

  return (
    <div
      className="relative w-screen h-screen bg-black overflow-hidden"
      onDoubleClick={toggleFullscreen}
    >
      <SlideCanvas payload={payload} />

      {/* Quiet controls shown only on mouse move / touch */}
      <div
        className={`fixed bottom-5 right-5 flex flex-wrap items-center justify-end gap-2 transition-opacity duration-200 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={handleToggleRemote}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer backdrop-blur-sm ${
            remoteMode && user
              ? 'bg-[#1D3526]/90 border-[#2F6A44] text-[#B6F5C8]'
              : 'bg-black/75 border-white/20 text-white hover:bg-black/90'
          }`}
          title="Recibir control remoto desde el celular vía Firestore"
        >
          <Wifi className="w-3.5 h-3.5" />
          {remoteMode && user ? 'Remoto activo' : 'Control desde celular'}
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-black/75 border border-white/20 text-white hover:bg-black/90 transition-colors cursor-pointer backdrop-blur-sm"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              Salir
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              Pantalla completa
            </>
          )}
        </button>
      </div>
    </div>
  );
};
