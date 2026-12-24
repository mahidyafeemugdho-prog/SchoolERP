import React, { useMemo } from 'react';
import { buildQrSvgDataUrl } from '../../utils/qrSvgHelper';

interface DocumentQrCodeProps {
  payload: string;
  size?: number;
  label?: string;
  className?: string;
}

export const DocumentQrCode: React.FC<DocumentQrCodeProps> = ({
  payload,
  size = 56,
  label,
  className = '',
}) => {
  const src = useMemo(() => buildQrSvgDataUrl(payload, size), [payload, size]);

  return (
    <div className={`inline-flex flex-col items-center shrink-0 ${className}`}>
      <div className="bg-white border border-slate-300 rounded p-0.5 print:border-slate-700 leading-none">
        <img
          src={src}
          alt={label || 'Verification QR Code'}
          width={size}
          height={size}
          style={{ width: size, height: size, imageRendering: 'pixelated' }}
          className="block"
        />
      </div>
      {label && (
        <span className="mt-0.5 text-[7.5px] font-bold uppercase tracking-wider text-slate-600 print:text-black leading-none text-center whitespace-nowrap">
          {label}
        </span>
      )}
    </div>
  );
};
