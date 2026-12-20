'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Pencil, Briefcase, Trash2 } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import type { Service } from '@/types/service';

interface ServiceCardProps {
  service: Service;
  onDelete?: (id: number) => Promise<void>;
  onEdit?: (service: Service) => void;
}

export function ServiceCard({ service, onDelete, onEdit }: ServiceCardProps) {
  const { t } = useTranslation();
  const { titulo, descricao, valor, duracaoMinutos } = service;
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const formattedValor = valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

  const handleDelete = async () => {
    if (!onDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(service.id);
      setDeleteOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <Card className="relative">
        <CardBody className="flex items-center gap-4 pr-14">
          <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-token-surface-raised">
            <Briefcase className="h-6 w-6 text-token-muted" />
          </div>

          <div className="flex flex-1 flex-col gap-0.5 min-w-0">
            <span className="font-semibold text-token-primary truncate">{titulo}</span>
            {descricao && (
              <span className="text-sm text-token-muted truncate">{descricao}</span>
            )}
            <div className="flex items-center gap-3 mt-0.5">
              <span className="text-sm font-medium text-token-brand">{formattedValor}</span>
              <div className="flex items-center gap-1 text-token-muted">
                <Clock className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="text-xs">{duracaoMinutos} min</span>
              </div>
            </div>
          </div>
        </CardBody>

        <div className="absolute top-0 right-0 bottom-0 flex flex-col">
          <IconButton
            icon={<Trash2 className="h-4 w-4" />}
            tooltip={t('establishmentDetail.deleteServiceDialogTitle')}
            aria-label={t('establishmentDetail.deleteServiceDialogTitle')}
            className="h-full w-12 rounded-none rounded-tr-2xl"
            containerClassName="flex-1"
            onClick={() => setDeleteOpen(true)}
          />

          <div className="h-px bg-[#1f6377]" />

          <IconButton
            icon={<Pencil className="h-4 w-4" />}
            tooltip={t('establishmentDetail.editService')}
            aria-label={t('establishmentDetail.editService')}
            className="h-full w-12 rounded-none rounded-br-2xl"
            containerClassName="flex-1"
            onClick={() => onEdit?.(service)}
          />
        </div>
      </Card>

      <Dialog
        open={deleteOpen}
        onClose={() => !isDeleting && setDeleteOpen(false)}
        onConfirm={handleDelete}
        title={t('establishmentDetail.deleteServiceDialogTitle')}
        description={t('establishmentDetail.deleteServiceDialogDesc', { titulo })}
        confirmLabel={t('establishmentDetail.deleteServiceDialogConfirm')}
        cancelLabel={t('establishmentDetail.deleteServiceDialogCancel')}
        confirmVariant="danger"
        isLoading={isDeleting}
      />
    </>
  );
}
