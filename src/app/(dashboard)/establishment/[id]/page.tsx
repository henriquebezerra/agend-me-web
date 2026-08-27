'use client';

import { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Building2, CalendarCheck2, MapPin, Pencil, Phone, Plus, Briefcase, Star } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Card, CardBody } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { createServiceSchema, type ServiceFormData } from '@/lib/validations';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScrollableList } from '@/components/ui/ScrollableList';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { ServiceCard } from '@/components/ui/ServiceCard';
import { getEstablishmentAvatarUrl } from '@/lib/utils';
import establishmentService from '@/services/establishment.service';
import servicoService from '@/services/servico.service';
import { ROUTES } from '@/constants';
import type { Establishment } from '@/types/establishment';
import type { Service } from '@/types/service';
import { HeaderMobileProfile } from '@/components/layout/HeaderMobileProfile';

export default function EstablishmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const numericId = Number(id);
  const [establishment, setEstablishment] = useState<Establishment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [services, setServices] = useState<Service[]>([]);
  const [isLoadingServices, setIsLoadingServices] = useState(true);
  const [errorServices, setErrorServices] = useState<string | null>(null);
  const [serviceDialogOpen, setServiceDialogOpen] = useState(false);
  const [isCreatingService, setIsCreatingService] = useState(false);

  const serviceSchema = useMemo(() => createServiceSchema(t), [t]);
  const {
    register: registerService,
    handleSubmit: handleSubmitService,
    formState: { errors: serviceErrors },
    reset: resetService,
  } = useForm<ServiceFormData>({
    resolver: zodResolver(serviceSchema),
    defaultValues: { duracaoMinutos: 30 },
  });

  const onSubmitService = async (data: ServiceFormData) => {
    setIsCreatingService(true);
    try {
      const novo = await servicoService.create(numericId, data);
      setServices((prev) => [...prev, novo]);
      toast.success(t('serviceForm.successToast'));
      setServiceDialogOpen(false);
      resetService();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('serviceForm.errorDefault'));
    } finally {
      setIsCreatingService(false);
    }
  };

  useEffect(() => {
    if (!id) return;

    establishmentService
      .getById(numericId)
      .then(setEstablishment)
      .catch((err: Error) => setError(err.message ?? t('establishmentDetail.errorLoading')))
      .finally(() => setIsLoading(false));

    servicoService
      .getByEstabelecimento(numericId)
      .then(setServices)
      .catch((err: Error) => setErrorServices(err.message ?? t('establishmentDetail.errorLoadingServices')))
      .finally(() => setIsLoadingServices(false));
  }, [id, t]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <CalendarCheck2 className="h-8 w-8 text-token-brand animate-spin" strokeWidth={1.5} />
      </div>
    );
  }

  if (error || !establishment) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-700 dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-300">
        {error ?? t('establishmentDetail.errorLoading')}
      </div>
    );
  }

  const { nome, star, avatar, uuidStorage, endereco, codigoInternacional, telefone } = establishment;

  const addressLines = [
    `${endereco.rua}, ${endereco.numero} — ${endereco.cidade}/${endereco.estado}`,
    [endereco.bairro, endereco.complemento].filter(Boolean).join(', '),
  ].filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-6 max-w-2xl mx-auto">
      {/* Mobile Header */}
      <div className="block md:hidden">
        <HeaderMobileProfile
          avatarUrl={avatar && uuidStorage ? getEstablishmentAvatarUrl(uuidStorage, avatar) : null}
          name={nome}
          rating={star}
          addressLines={addressLines}
          contactInfo={[codigoInternacional, telefone].filter(Boolean).join(' ')}
          onBack={() => router.back()}
          onEdit={() => router.push(ROUTES.EDIT_ESTABLISHMENT(Number(id)))}
        />
      </div>

      {/* Desktop Header */}
      <div className="hidden md:flex flex-col gap-6">
        {/* Back button */}
        <div className="flex items-center gap-3">
          <IconButton
            icon={<ArrowLeft className="h-5 w-5" />}
            type="button"
            onClick={() => router.back()}
            aria-label={t('layout.back')}
          />
        </div>

        {/* Header card */}
        <Card className="relative">
          <div className="absolute bottom-0 left-0">
            <IconButton
              icon={<Pencil className="h-4 w-4" />}
              tooltip={t('profile.editEstablishment')}
              tooltipSide="right"
              className="h-12 w-12 rounded-none rounded-bl-2xl"
              onClick={() => router.push(ROUTES.EDIT_ESTABLISHMENT(Number(id)))}
            />
          </div>
          <CardBody className="flex flex-col items-center gap-4 pt-8 pb-14 text-center">
            {avatar && uuidStorage ? (
              <div className="relative h-24 w-24 flex-shrink-0">
                {!imgLoaded && (
                  <div className="absolute inset-0 rounded-full bg-token-surface-raised animate-pulse" />
                )}
                <img
                  src={getEstablishmentAvatarUrl(uuidStorage, avatar)}
                  alt={nome}
                  onLoad={() => setImgLoaded(true)}
                  className={`h-24 w-24 rounded-full object-cover ring-4 ring-[var(--color-primary)]/20 transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
                />
              </div>
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[var(--color-primary)]/10 ring-4 ring-[var(--color-primary)]/20">
                <Building2 className="h-14 w-14 text-[var(--color-primary)]" strokeWidth={1.5} />
              </div>
            )}

            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-bold text-token-primary">{nome}</h1>
              <div className="flex items-center justify-center gap-1">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="text-sm text-token-muted">{star.toFixed(1)}</span>
              </div>
            </div>

            <div className="w-full flex flex-col gap-2 mt-1">
              <div className="flex items-start gap-2 text-left">
                <MapPin className="h-4 w-4 flex-shrink-0 mt-0.5 text-[var(--color-primary)]" />
                <div className="flex flex-col text-sm text-token-muted">
                  {addressLines.map((line, i) => (
                    <span key={i}>{line}</span>
                  ))}
                </div>
              </div>

              {(codigoInternacional || telefone) && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 flex-shrink-0 text-[var(--color-primary)]" />
                  <span className="text-sm text-token-muted">
                    {[codigoInternacional, telefone].filter(Boolean).join(' ')}
                  </span>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Services section */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-token-primary">
            {t('establishmentDetail.services')}
          </h2>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            className="cursor-pointer"
            onClick={() => setServiceDialogOpen(true)}
          >
            {t('establishmentDetail.addService')}
          </Button>
        </div>

        {isLoadingServices && (
          <div className="flex justify-center py-8">
            <Briefcase className="h-6 w-6 text-token-brand animate-spin" strokeWidth={1.5} />
          </div>
        )}

        {!isLoadingServices && errorServices && (
          <div className="rounded-xl border border-red-200 bg-red-50/90 p-3 text-sm text-red-700 dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-300">
            {errorServices}
          </div>
        )}

        {!isLoadingServices && !errorServices && services.length === 0 && (
          <EmptyState
            icon={<Briefcase className="h-12 w-12 text-[var(--color-primary)]" strokeWidth={1.5} />}
            title={t('establishmentDetail.emptyServicesTitle')}
            subtitle={t('establishmentDetail.emptyServicesSubtitle')}
          />
        )}

        {!isLoadingServices && !errorServices && services.length > 0 && (
          <ScrollableList maxHeight="360px">
            <div className="flex flex-col gap-3">
              {services.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  onDelete={() => setServices((prev) => prev.filter((s) => s.id !== service.id))}
                />
              ))}
            </div>
          </ScrollableList>
        )}
      </div>

      {/* Dialog: cadastrar serviço */}
      <Dialog
        open={serviceDialogOpen}
        onClose={() => { setServiceDialogOpen(false); resetService(); }}
        title={t('serviceForm.title')}
      >
        <form onSubmit={handleSubmitService(onSubmitService)} className="flex flex-col gap-4">
          <Input
            label={t('serviceForm.titleLabel')}
            placeholder={t('serviceForm.titlePlaceholder')}
            {...registerService('titulo')}
            error={serviceErrors.titulo?.message}
            disabled={isCreatingService}
          />
          <Textarea
            label={t('serviceForm.descriptionLabel')}
            placeholder={t('serviceForm.descriptionPlaceholder')}
            {...registerService('descricao')}
            error={serviceErrors.descricao?.message}
            disabled={isCreatingService}
          />
          <Input
            label={t('serviceForm.priceLabel')}
            type="number"
            step="0.01"
            min="0.01"
            placeholder={t('serviceForm.pricePlaceholder')}
            {...registerService('valor', { valueAsNumber: true })}
            error={serviceErrors.valor?.message}
            disabled={isCreatingService}
          />
          <Input
            label={t('serviceForm.durationLabel')}
            type="number"
            step="1"
            min="1"
            placeholder={t('serviceForm.durationPlaceholder')}
            {...registerService('duracaoMinutos', { valueAsNumber: true })}
            error={serviceErrors.duracaoMinutos?.message}
            disabled={isCreatingService}
          />
          <Button type="submit" size="lg" className="w-full mt-2" isLoading={isCreatingService}>
            {t(isCreatingService ? 'serviceForm.loading' : 'serviceForm.submit')}
          </Button>
        </form>
      </Dialog>

      {/* Appointments section */}
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-token-primary">
          {t('establishmentDetail.appointments')}
        </h2>

        <EmptyState
          icon={<CalendarCheck2 className="h-12 w-12 text-[var(--color-primary)]" strokeWidth={1.5} />}
          title={t('establishmentDetail.emptyAppointmentsTitle')}
          subtitle={t('establishmentDetail.emptyAppointmentsSubtitle')}
        />
      </div>
    </div>
  );
}
