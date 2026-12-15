import { Clock, Briefcase } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/Card';
import type { PublicService } from '@/features/scheduling/types';

interface PublicServiceCardProps {
  service: PublicService;
  onClick: (service: PublicService) => void;
}

export function PublicServiceCard({ service, onClick }: PublicServiceCardProps) {
  const formattedPrice = service.valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

  return (
    <Card onClick={() => onClick(service)} className="cursor-pointer">
      <CardBody className="flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-token-surface-raised">
          <Briefcase className="h-5 w-5 text-token-muted" strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-token-primary">{service.titulo}</p>
          <div className="mt-1 flex items-center gap-3">
            <span className="text-sm font-medium text-[#268596]">{formattedPrice}</span>
            <span className="flex items-center gap-1 text-xs text-token-muted">
              <Clock className="h-3 w-3" strokeWidth={1.5} />
              {service.duracaoMinutos} min
            </span>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
