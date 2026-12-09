import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { IMAGE_ASSETS } from '../data/initialMedicalData';
import { sanitizeAvatarUrlInput } from '../utils/imageUtils';

interface AgencyLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  logoUrl?: string;
  alt?: string;
}

const SIZE_CLASSES: Record<NonNullable<AgencyLogoProps['size']>, string> = {
  xs: 'w-7 h-7 p-0.5 rounded-lg',
  sm: 'w-9 h-9 p-0.5 rounded-xl',
  md: 'w-11 h-11 p-1 rounded-xl',
  lg: 'w-14 h-14 sm:w-16 sm:h-16 p-1 rounded-2xl',
};

export function AgencyLogo({
  size = 'sm',
  className = '',
  logoUrl,
  alt = 'โลโก้ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
}: AgencyLogoProps) {
  const safeSrc = sanitizeAvatarUrlInput(logoUrl) ?? IMAGE_ASSETS.agencyLogo;
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [safeSrc]);

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 bg-white/95 border border-[rgba(229,193,88,0.45)] shadow-[0_4px_14px_-2px_var(--portal-shadow-tint)] overflow-hidden ${SIZE_CLASSES[size]} ${className}`}
    >
      {hasError ? (
        <ShieldCheck className="w-2/3 h-2/3 med-text-primary" aria-hidden="true" />
      ) : (
        <img
          src={safeSrc}
          alt={alt}
          loading="eager"
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="w-full h-full object-contain"
        />
      )}
    </div>
  );
}

