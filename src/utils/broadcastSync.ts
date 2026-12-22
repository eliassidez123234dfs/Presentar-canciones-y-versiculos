import { LiveProjectionPayload, SyncMessage } from '../types/worship';

const CHANNEL_NAME = 'lumenculto_videobeam_v1';
const STORAGE_STATE_KEY = 'lumenculto_live_state_v1';
const STORAGE_EVENT_KEY = 'lumenculto_sync_event_v1';

export function createSyncChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) {
    return null;
  }
  try {
    return new BroadcastChannel(CHANNEL_NAME);
  } catch {
    return null;
  }
}

export function publishSyncMessage(channel: BroadcastChannel | null, message: SyncMessage) {
  if (message.type === 'STATE_UPDATE') {
    try {
      let storagePayload: LiveProjectionPayload = message.payload;
      if (storagePayload.mediaImageUrl?.startsWith('blob:')) {
        storagePayload = { ...storagePayload, mediaImageUrl: undefined };
      }
      if (storagePayload.mediaVideoUrl?.startsWith('blob:')) {
        storagePayload = { ...storagePayload, mediaVideoUrl: undefined, videoPlaying: false };
      }
      localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(storagePayload));
    } catch {
      // Ignore storage quota errors
    }
  }

  if (channel) {
    try {
      channel.postMessage(message);
    } catch {
      // Fallback handled below
    }
  }

  try {
    localStorage.setItem(
      STORAGE_EVENT_KEY,
      JSON.stringify({ message, nonce: `${Date.now()}-${Math.random()}` })
    );
  } catch {
    // Ignore storage errors
  }
}

export function readStoredLiveState(): LiveProjectionPayload | null {
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LiveProjectionPayload;
  } catch {
    return null;
  }
}

export function subscribeSyncMessages(
  channel: BroadcastChannel | null,
  onMessage: (message: SyncMessage) => void
): () => void {
  const handleChannel = (event: MessageEvent<SyncMessage>) => {
    if (event.data && typeof event.data === 'object' && 'type' in event.data) {
      onMessage(event.data);
    }
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_EVENT_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as { message?: SyncMessage };
      if (parsed.message && typeof parsed.message === 'object' && 'type' in parsed.message) {
        onMessage(parsed.message);
      }
    } catch {
      // Ignore malformed storage payload
    }
  };

  if (channel) {
    channel.addEventListener('message', handleChannel);
  }
  window.addEventListener('storage', handleStorage);

  return () => {
    if (channel) {
      channel.removeEventListener('message', handleChannel);
    }
    window.removeEventListener('storage', handleStorage);
  };
}
