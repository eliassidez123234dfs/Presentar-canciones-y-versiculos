import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  Monitor,
  X,
} from 'lucide-react';

interface VideoBeamModalProps {
  isOpen: boolean;
  isConnected: boolean;
  logoText: string;
  onChangeLogoText: (value: string) => void;
  onClose: () => void;
  onEnterInAppFullscreen: () => void;
}

export const VideoBeamModal: React.FC<VideoBeamModalProps> = ({
  isOpen,
  isConnected,
  logoText,
  onChangeLogoText,
  onClose,
  onEnterInAppFullscreen,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const projectorUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?projector=true`
      : '?projector=true';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(projectorUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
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
        className="w-full max-w-lg rounded-xl bg-[#12161E] border border-[#252E3F] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1F2633]">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-4.5 h-4.5 text-[#D9A441]" />
            <h3 className="text-base font-semibold text-[#F4F6F9]">
              Conectar al Video Beam
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#8D98AA] hover:text-[#F1F3F6] hover:bg-[#1D2432] transition-colors cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-[#0D1016] border border-[#212938]">
            <div>
              <p className="text-xs text-[#8D98AA]">Estado de segunda pantalla</p>
              <p className="text-sm font-medium text-[#F4F6F9] mt-0.5">
                {isConnected
                  ? 'Ventana de Video Beam sincronizada'
                  : 'Esperando conexión de ventana externa'}
              </p>
            </div>
            <span
              className={`text-xs font-medium ${
                isConnected ? 'text-[#4ADE80]' : 'text-[#94A0B4]'
              }`}
            >
              {isConnected ? 'Conectado' : 'Sin conectar'}
            </span>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[#CBD3DF]">
              Opción 1 · Segunda pantalla por HDMI o VGA (recomendado)
            </p>
            <p className="text-xs text-[#8D98AA] leading-relaxed">
              Abre la salida de proyección en una nueva pestaña, arrástrala a la pantalla del video beam y haz doble clic para activar pantalla completa. Cada diapositiva que elijas se actualizará al instante.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={projectorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#D9A441] text-[#111317] hover:bg-[#E5B454] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir salida para Video Beam
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#1A2230] border border-[#2B3548] text-[#E6EBF2] hover:bg-[#232D3F] transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Enlace copiado' : 'Copiar enlace'}
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t border-[#1F2633]">
            <p className="text-xs font-medium text-[#CBD3DF]">
              Opción 2 · Proyectar en esta misma pantalla
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEnterInAppFullscreen();
              }}
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[#1A2230] border border-[#2B3548] text-[#F1F3F6] hover:bg-[#232D3F] transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#D9A441]" />
              Iniciar pantalla completa aquí
            </button>
          </div>

          <div className="space-y-1.5 pt-4 border-t border-[#1F2633]">
            <label className="text-xs font-medium text-[#AEB8C9] block">
              Nombre para la portada / bienvenida
            </label>
            <input
              type="text"
              value={logoText}
              onChange={(e) => onChangeLogoText(e.target.value)}
              placeholder="Ej. Iglesia Luz y Vida"
              className="w-full px-3 py-2 text-sm rounded-md bg-[#0B0E13] border border-[#232B3A] text-[#F1F3F6] focus:outline-none focus:border-[#D9A441]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
