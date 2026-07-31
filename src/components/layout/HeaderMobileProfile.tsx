import { useState } from 'react';
import { ArrowLeft, MapPin, Pencil, Phone, Star, Building2 } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { useTranslation } from 'react-i18next';

interface HeaderMobileProfileProps {
  avatarUrl?: string | null;
  name: string;
  rating: number;
  addressLines: string[];
  contactInfo?: string | null;
  onBack: () => void;
  onEdit: () => void;
}

export function HeaderMobileProfile({
  avatarUrl,
  name,
  rating,
  addressLines,
  contactInfo,
  onBack,
  onEdit,
}: HeaderMobileProfileProps) {
  const { t } = useTranslation();
  const [imgLoaded, setImgLoaded] = useState(false);

  return (
    <div className="flex flex-col relative bg-token-surface w-full overflow-hidden rounded-2xl card-floating">
      {/* Banner / Cover */}
      <div className="h-32 w-full relative">
        <div className="absolute top-4 left-4 z-10 bg-black/20 rounded-full backdrop-blur-sm">
          <IconButton
            icon={<ArrowLeft className="h-5 w-5 text-white" />}
            type="button"
            onClick={onBack}
            className="hover:bg-black/30"
            aria-label={t('layout.back')}
          />
        </div>
        
        <div className="absolute top-4 right-4 z-10 bg-black/20 rounded-full backdrop-blur-sm">
          <IconButton
            icon={<Pencil className="h-5 w-5 text-white" />}
            type="button"
            onClick={onEdit}
            className="hover:bg-black/30"
            aria-label={t('profile.editEstablishment')}
          />
        </div>
      </div>

      {/* Profile Info Area */}
      <div className="px-4 pb-4 -mt-12 flex flex-col">
        <div className="flex items-end justify-between">
          <div className="flex items-end gap-3 relative z-10">
            {/* Avatar */}
            <div className="relative h-24 w-24 flex-shrink-0 rounded-full">
              {avatarUrl ? (
                <>
                  {!imgLoaded && (
                    <div className="absolute inset-1 rounded-full bg-token-surface-raised animate-pulse" />
                  )}
                  <img
                    src={avatarUrl}
                    alt={name}
                    onLoad={() => setImgLoaded(true)}
                    className={`h-full w-full rounded-full object-cover transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                  />
                </>
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-full bg-[var(--color-primary)]/10">
                  <Building2 className="h-12 w-12 text-[var(--color-primary)]" strokeWidth={1.5} />
                </div>
              )}
            </div>

            {/* Info */}
            <div className="pb-2">
              <h1 className="text-xl font-bold text-token-primary leading-tight">{name}</h1>
              <div className="flex items-center gap-1 mt-1">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="text-sm font-medium text-token-muted">{rating.toFixed(1)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Address and Contact */}
        <div className="mt-4 flex flex-col gap-2">
          <div className="flex items-start gap-2 text-left">
            <MapPin className="h-4 w-4 flex-shrink-0 mt-0.5 text-[var(--color-primary)]" />
            <div className="flex flex-col text-sm text-token-muted">
              {addressLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </div>
          </div>

          {contactInfo && (
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 flex-shrink-0 text-[var(--color-primary)]" />
              <span className="text-sm text-token-muted">{contactInfo}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
