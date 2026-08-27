'use client';

import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { createServiceSchema, type ServiceFormData } from '@/lib/validations';

interface ServiceFormProps {
  onSubmit: (data: ServiceFormData) => Promise<void>;
  isLoading: boolean;
  editMode?: boolean;
  initialData?: Partial<ServiceFormData>;
}

export function ServiceForm({ onSubmit, isLoading, editMode = false, initialData }: ServiceFormProps) {
  const { t } = useTranslation();
  const schema = useMemo(() => createServiceSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ServiceFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      duracaoMinutos: 30,
      ...initialData,
    },
  });

  const submitLabel = editMode
    ? t(isLoading ? 'serviceForm.loading' : 'serviceForm.updateSubmit')
    : t(isLoading ? 'serviceForm.loading' : 'serviceForm.submit');

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <Input
        label={t('serviceForm.titleLabel')}
        placeholder={t('serviceForm.titlePlaceholder')}
        {...register('titulo')}
        error={errors.titulo?.message}
        disabled={isLoading}
      />
      <Textarea
        label={t('serviceForm.descriptionLabel')}
        placeholder={t('serviceForm.descriptionPlaceholder')}
        {...register('descricao')}
        error={errors.descricao?.message}
        disabled={isLoading}
      />
      <Input
        label={t('serviceForm.priceLabel')}
        type="number"
        step="0.01"
        min="0.01"
        placeholder={t('serviceForm.pricePlaceholder')}
        {...register('valor', { valueAsNumber: true })}
        error={errors.valor?.message}
        disabled={isLoading}
      />
      <Input
        label={t('serviceForm.durationLabel')}
        type="number"
        step="1"
        min="1"
        placeholder={t('serviceForm.durationPlaceholder')}
        {...register('duracaoMinutos', { valueAsNumber: true })}
        error={errors.duracaoMinutos?.message}
        disabled={isLoading}
      />
      <Button type="submit" size="lg" className="w-full mt-2" isLoading={isLoading}>
        {submitLabel}
      </Button>
    </form>
  );
}
