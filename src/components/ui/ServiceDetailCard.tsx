'use client';

import { Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardBody } from '@/components/ui/Card';
import type { PublicService } from '@/features/scheduling/types';

interface ServiceDetailCardProps {
  service: PublicService;
}

export function ServiceDetailCard({ service }: ServiceDetailCardProps) {
  const { t } = useTranslation();
  const { titulo, descricao, valor, duracaoMinutos } = service;

  return (
    <Card>
      <CardBody className="flex flex-col gap-3 p-5">
        <h1 className="text-xl font-bold text-token-primary">{titulo}</h1>

        {descricao && (
          <p className="text-sm text-token-secondary leading-relaxed">{descricao}</p>
        )}

        <div className="flex items-center gap-4 pt-1">
          <span className="text-lg font-semibold text-[#268596]">
            {valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </span>
          <span className="flex items-center gap-1 text-sm text-token-muted">
            <Clock className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            {t('bookingPage.duration', { minutes: duracaoMinutos })}
          </span>
        </div>
      </CardBody>
    </Card>
  );
}
