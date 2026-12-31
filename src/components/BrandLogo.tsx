import { useState } from 'react';

const LOGO_SRC = '/src/assets/images/aegis_logo_mark_1798719945298.jpg';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 32, className = '' }: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span
        style={{ width: size, height: size }}
        className={`inline-flex items-center justify-center rounded-lg bg-[#0D131F] border border-white/15 shrink-0 ${className}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 32 32" className="w-[72%] h-[72%]" fill="none">
          <path
            d="M16 2.5L27.5 9.2V22.8L16 29.5L4.5 22.8V9.2L16 2.5Z"
            stroke="#94A3B8"
            strokeWidth="2"
          />
          <path
            d="M16 7.5L22.5 11.2V20.8L16 24.5L9.5 20.8V11.2L16 7.5Z"
            stroke="#3B82F6"
            strokeWidth="2"
          />
          <path d="M16 7.5V24.5" stroke="#E2E8F0" strokeWidth="1.5" strokeOpacity="0.65" />
        </svg>
      </span>
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center overflow-hidden rounded-lg bg-[#070A10] ring-1 ring-white/12 shrink-0 ${className}`}
    >
      <img
        src={LOGO_SRC}
        alt="AegisFlow logo"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover scale-110"
      />
    </span>
  );
}
