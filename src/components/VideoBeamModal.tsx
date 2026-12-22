import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  Copy,
  ExternalLink,
  LogOut,
  Maximize2,
  Monitor,
  Smartphone,
  UploadCloud,
  X,
} from 'lucide-react';

interface VideoBeamModalProps {
  isOpen: boolean;
  isConnected: boolean;
  remoteSyncEnabled: boolean;
  user: User | null;
  cloudSongsCount: number;
  logoText: string;
  onChangeLogoText: (value: string) => void;
  onToggleRemoteSync: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUploadLocalSongsToCloud: () => void;
  onClose: () => void;
  onEnterInAppFullscreen: () => void;
}

export const VideoBeamModal: React.FC<VideoBeamModalProps> = ({
  isOpen,
  isConnected,
  remoteSyncEnabled,
  user,
  cloudSongsCount,
  logoText,
  onChangeLogoText,
  onToggleRemoteSync,
  onSignIn,
  onSignOut,
  onUploadLocalSongsToCloud,
  onClose,
  onEnterInAppFullscreen,
}) => {
  const [copiedLocal, setCopiedLocal] = useState(false);
  const [copiedRemote, setCopiedRemote] = useState(false);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const projectorUrl = `${origin}/proyector`;
  const remoteProjectorUrl = `${origin}/proyector?remote=true`;

  const handleCopy = async (text: string, type: 'local' | 'remote') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'local') {
        setCopiedLocal(true);
        window.setTimeout(() => setCopiedLocal(false), 2000);
      } else {
        setCopiedRemote(true);
        window.setTimeout(() => setCopiedRemote(false), 2000);
      }
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl bg-[#12161E] border border-[#252E3F] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1F2633]">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-4.5 h-4.5 text-[#D9A441]" />
            <h3 className="text-base font-semibold text-[#F4F6F9]">
              Video Beam y Control Remoto
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md text-[#8D98AA] hover:text-[#F1F3F6] hover:bg-[#1D2432] transition-colors cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto studio-scroll">
          {/* Local Dual Screen (/proyector) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#E6EBF2]">
                1. Mismo computador (BroadcastChannel · Instantáneo)
              </p>
              <span
                className={`text-xs font-medium ${
                  isConnected ? 'text-[#4ADE80]' : 'text-[#8D98AA]'
                }`}
              >
                {isConnected ? 'Conectado' : 'Sin conectar'}
              </span>
            </div>
            <p className="text-xs text-[#8D98AA] leading-relaxed">
              Abre la ruta limpia <span className="font-mono text-[#CBD3DF]">/proyector</span> en otra ventana, arrástrala al video beam y haz doble clic para activar pantalla completa. Soporta canciones, Biblias y presentaciones PDF/imágenes locales.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={projectorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir /proyector
              </a>
              <button
                type="button"
                onClick={() => handleCopy(projectorUrl, 'local')}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-md bg-[#1A2230] border border-[#2B3548] text-[#E6EBF2] hover:bg-[#232D3F] transition-colors cursor-pointer"
              >
                {copiedLocal ? (
                  <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedLocal ? 'Copiado' : 'Copiar enlace'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEnterInAppFullscreen();
                }}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-md bg-[#1A2230] border border-[#2B3548] text-[#E6EBF2] hover:bg-[#232D3F] transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#D9A441]" />
                Pantalla completa aquí
              </button>
            </div>
          </div>

          {/* Firebase Cloud Sync & Phone Remote Control */}
          <div className="space-y-3 pt-4 border-t border-[#1F2633]">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#D9A441]" />
              <p className="text-xs font-semibold text-[#E6EBF2]">
                2. Nube Firebase y control desde celular
              </p>
            </div>

            {!user ? (
              <div className="p-4 rounded-lg bg-[#0D1016] border border-[#212938] space-y-3">
                <p className="text-xs text-[#9AA6B8] leading-relaxed">
                  Inicia sesión con la misma cuenta de Google en tu computador y en tu celular para respaldar tus canciones en Firestore (<span className="font-mono text-[#CBD3DF]">canciones</span>) y controlar el video beam a distancia sin gastar almacenamiento en imágenes ni PDFs.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-[#F1F3F6] text-[#0F131A] hover:bg-white transition-colors cursor-pointer"
                >
                  Iniciar sesión con Google
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-lg bg-[#0D1016] border border-[#212938]">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F4F6F9] truncate">
                      {user.displayName || user.email}
                    </p>
                    <p className="text-[11px] text-[#8D98AA] tabular-nums">
                      {cloudSongsCount} {cloudSongsCount === 1 ? 'canción' : 'canciones'} en Firestore
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onUploadLocalSongsToCloud}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1A2230] border border-[#2B3548] text-[#E6EBF2] hover:bg-[#232D3F] cursor-pointer"
                      title="Respaldar biblioteca local en Firestore"
                    >
                      <UploadCloud className="w-3.5 h-3.5 text-[#D9A441]" />
                      Sincronizar
                    </button>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="p-1.5 rounded-md text-[#8D98AA] hover:text-[#F07178] hover:bg-[#23191D] cursor-pointer"
                      title="Cerrar sesión"
                      aria-label="Cerrar sesión"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Toggle optional Firestore remote control */}
                <div className="flex items-start justify-between gap-4 px-4 py-3 rounded-lg bg-[#0D1016] border border-[#212938]">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#F1F3F6]">
                      <Smartphone className="w-3.5 h-3.5 text-[#D9A441]" />
                      Enviar cambios a Firestore (Control remoto)
                    </div>
                    <p className="text-[11px] text-[#8D98AA] leading-relaxed">
                      Sincroniza el texto y estado actual en <span className="font-mono text-[#CBD3DF]">estado_proyector</span> (~1 KB). En el PC conectado al proyector abre <span className="font-mono text-[#CBD3DF]">/proyector?remote=true</span>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleRemoteSync}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      remoteSyncEnabled
                        ? 'bg-[#1D3526] border border-[#2F6A44] text-[#A9F0BE]'
                        : 'bg-[#1A2230] border border-[#2B3548] text-[#CBD3DF]'
                    }`}
                  >
                    {remoteSyncEnabled ? 'Activo' : 'Activar'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(remoteProjectorUrl, 'remote')}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#1A2230] border border-[#2B3548] text-[#E6EBF2] hover:bg-[#232D3F] cursor-pointer"
                  >
                    {copiedRemote ? (
                      <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedRemote
                      ? 'Enlace remoto copiado'
                      : 'Copiar enlace /proyector?remote=true'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Welcome / Logo slide text */}
          <div className="space-y-1.5 pt-4 border-t border-[#1F2633]">
            <label className="text-xs font-medium text-[#AEB8C9] block">
              Nombre para la portada / bienvenida
            </label>
            <input
              type="text"
              value={logoText}
              onChange={(e) => onChangeLogoText(e.target.value)}
              placeholder="Ej. Iglesia Luz y Vida"
              className="w-full px-3 py-2.5 text-sm rounded-md bg-[#0B0E13] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
