interface PackLightLogoProps {
  className?: string;
  iconSize?: string;
  textSize?: string;
  showText?: boolean;
}

export function PackLightLogo({
  className = '',
  iconSize = 'h-6 w-6',
  textSize = 'text-lg',
  showText = true,
}: PackLightLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        className={`${iconSize} text-emerald-500`}
        fill="none"
      >
        {/* Shield/circle */}
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.1" />
        {/* Checkmark */}
        <path
          d="M8 12.5l2.5 2.5L16 9.5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span className={`font-bold text-gray-900 dark:text-white ${textSize}`}>
          PackLight
        </span>
      )}
    </span>
  );
}
