import { useState } from 'react';

interface CoverImageProps {
  url: string | null | undefined;
  alt: string;
  fallbackLetter?: string;
  className?: string;
}

export function CoverImage({ url, alt, fallbackLetter, className = '' }: CoverImageProps) {
  const [failed, setFailed] = useState(false);

  if (!url || failed) {
    return (
      <div
        className={`bg-gradient-to-br from-emerald-600 to-emerald-800 flex items-center justify-center ${className}`}
      >
        <span className="text-4xl font-bold text-white/60">
          {fallbackLetter || alt.charAt(0).toUpperCase()}
        </span>
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      className={`object-cover ${className}`}
      onError={() => setFailed(true)}
    />
  );
}
