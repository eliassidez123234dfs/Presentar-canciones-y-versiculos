import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { LiveProjectionPayload } from '../types/worship';
import { DEFAULT_PROJECTION_STYLE, BACKGROUND_PRESETS } from '../data/seedLibrary';
import {
  createSyncChannel,
  publishSyncMessage,
  readStoredLiveState,
  subscribeSyncMessages,
} from '../utils/broadcastSync';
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

  useEffect(() => {
    document.title = 'Video Beam — LumenCulto';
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

  useEffect(() => {
    let timer: number | undefined;
    const handleMove = () => {
      setShowControls(true);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setShowControls(false), 2600);
    };
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    window.addEventListener('mousemove', handleMove);
    document.addEventListener('fullscreenchange', handleFsChange);
    timer = window.setTimeout(() => setShowControls(false), 3000);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('mousemove', handleMove);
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
      // Ignore if blocked by browser policy
    }
  };

  return (
    <div
      className="relative w-screen h-screen bg-black overflow-hidden"
      onDoubleClick={toggleFullscreen}
    >
      <SlideCanvas payload={payload} />

      <div
        className={`fixed bottom-5 right-5 flex items-center gap-2 transition-opacity duration-200 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={toggleFullscreen}
          className="flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-black/75 border border-white/20 text-white hover:bg-black/90 transition-colors cursor-pointer backdrop-blur-sm"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              Salir de pantalla completa
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              Pantalla completa para Video Beam
            </>
          )}
        </button>
      </div>
    </div>
  );
};
