'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Building2, ChevronRight, Pencil, Phone, Star, Trash2 } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { getEstablishmentAvatarUrl } from '@/lib/utils';
import establishmentService from '@/services/establishment.service';
import { ROUTES } from '@/constants';
import type { Establishment } from '@/types/establishment';

interface EstablishmentCardProps {
  establishment: Establishment;
  onDelete?: () => void;
}

export function EstablishmentCard({ establishment, onDelete }: EstablishmentCardProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const { nome, star, avatar, uuidStorage, endereco, codigoInternacional, telefone } = establishment;
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await establishmentService.delete(establishment.id);
      onDelete?.();
    } finally {
      setIsDeleting(false);
      setDeleteOpen(false);
    }
  };

  const address = [
    `${endereco.rua}, ${endereco.numero}`,
    endereco.complemento,
    `${endereco.bairro}, ${endereco.cidade}/${endereco.estado}`,
  ]
    .filter(Boolean)
    .join(' — ');

  const hasPhone = codigoInternacional || telefone;

  return (
    <>
      <Card className="relative cursor-pointer">
        <CardBody className="flex items-center gap-4 pr-14">
          {avatar && uuidStorage ? (
            <div className="relative h-14 w-14 flex-shrink-0">
              {!imgLoaded && (
                <div className="absolute inset-0 rounded-full bg-token-surface-raised animate-pulse" />
              )}
              <img
                src={getEstablishmentAvatarUrl(uuidStorage, avatar)}
                alt={nome}
                onLoad={() => setImgLoaded(true)}
                className={`h-14 w-14 rounded-full object-cover transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
              />
            </div>
          ) : (
            <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-token-surface-raised">
              <Building2 className="h-7 w-7 text-token-muted" />
            </div>
          )}

          <div className="flex flex-1 flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-token-primary truncate">
                {nome}
              </span>
              <div className="flex items-center gap-0.5 flex-shrink-0">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span className="text-xs text-token-muted">{star.toFixed(1)}</span>
              </div>
            </div>
            <span className="text-sm text-token-muted break-words">
              {address}
            </span>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mt-0.5">
              {hasPhone && (
                <div className="flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 flex-shrink-0 text-token-muted" />
                  <span className="text-sm text-token-muted">
                    {[codigoInternacional, telefone].filter(Boolean).join(' ')}
                  </span>
                </div>
              )}
              <span className="flex items-center gap-0.5 text-sm font-semibold text-[var(--color-brand)] flex-shrink-0 select-none self-end sm:self-auto sm:ml-auto">
                {t('profile.viewServices')}
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </CardBody>

        {/*
         * Stretched link — sits at z-[1], after CardBody (so above it in stacking order).
         * Covers the entire card, making it keyboard-reachable and semantic.
         * Action buttons column lives at z-[10], above the link.
         */}
        <Link
          href={ROUTES.ESTABLISHMENT_DETAIL(establishment.id)}
          className="absolute inset-0 z-[1] rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-brand)]"
          aria-label={t('profile.viewServicesOf', { nome })}
        />

        <div className="absolute top-0 right-0 bottom-0 flex flex-col z-[10]">
          <IconButton
            icon={<Trash2 className="h-4 w-4" />}
            aria-label={t('profile.deleteEstablishment')}
            tooltip={t('profile.deleteEstablishment')}
            className="h-full w-12 rounded-none rounded-tr-2xl"
            containerClassName="flex-1"
            onClick={(e) => { e.stopPropagation(); setDeleteOpen(true); }}
          />

          <div className="h-px bg-[#1f6377]" />

          <IconButton
            icon={<Pencil className="h-4 w-4" />}
            aria-label={t('profile.editEstablishment')}
            tooltip={t('profile.editEstablishment')}
            className="h-full w-12 rounded-none"
            containerClassName="flex-1"
            onClick={(e) => { e.stopPropagation(); router.push(ROUTES.EDIT_ESTABLISHMENT(establishment.id)); }}
          />
        </div>
      </Card>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title={t('profile.deleteDialogTitle')}
        description={t('profile.deleteDialogDesc', { nome })}
        confirmLabel={t('profile.deleteDialogConfirm')}
        cancelLabel={t('profile.deleteDialogCancel')}
        confirmVariant="danger"
        isLoading={isDeleting}
      />
    </>
  );
}
