import { useState } from 'react';
import { Feather } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F1F5F9] via-[#F8FAFC] to-[#EEF2FF] text-[#64748B] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Feather className="w-6 h-6 text-[#4F46E5]/50 mb-2" strokeWidth={1.5} />
        {fallbackLabel && <span className="text-xs font-medium tracking-tight">{fallbackLabel}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}
