import { Card, CardBody } from '@/components/ui/Card';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
}

export function EmptyState({ icon, title, subtitle }: EmptyStateProps) {
  return (
    <Card>
      <CardBody className="flex flex-col items-center gap-4 py-16 text-center">
        {icon}
        <div className="flex flex-col gap-1">
          <p className="font-medium text-token-secondary">{title}</p>
          {subtitle && (
            <p className="text-sm text-token-subtle">{subtitle}</p>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
