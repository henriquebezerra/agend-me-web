'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Building2, CalendarCheck2, MapPin, Pencil, Phone, Plus, Briefcase, Star, Link, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { ServiceForm } from '@/components/ui/ServiceForm';
import type { ServiceFormData } from '@/lib/validations';
import type { Service } from '@/types/service';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScrollableList } from '@/components/ui/ScrollableList';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { ServiceCard } from '@/components/ui/ServiceCard';
import { getEstablishmentAvatarUrl } from '@/lib/utils';
import establishmentService from '@/services/establishment.service';
import servicoService from '@/services/servico.service';
import { ROUTES, APP_URL } from '@/constants';
import { AppointmentList } from '@/components/ui/AppointmentList';
import type { AppointmentCounters } from '@/features/appointments/types';
import type { Establishment } from '@/types/establishment';
import { HeaderMobileProfile } from '@/components/layout/HeaderMobileProfile';
import NextLink from 'next/link';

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
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [isUpdatingService, setIsUpdatingService] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [appointmentCounters, setAppointmentCounters] = useState<AppointmentCounters | undefined>();
  const pendingCount = appointmentCounters?.PENDING ?? 0;

  const sortByTitle = (list: Service[]) =>
    [...list].sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR', { sensitivity: 'base' }));

  const onSubmitService = async (data: ServiceFormData) => {
    setIsCreatingService(true);
    try {
      const novo = await servicoService.create(numericId, data);
      setServices((prev) => sortByTitle([...prev, novo]));
      toast.success(t('serviceForm.successToast'));
      setServiceDialogOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('serviceForm.errorDefault'));
    } finally {
      setIsCreatingService(false);
    }
  };

  const onDeleteService = async (id: number) => {
    await servicoService.delete(numericId, id).then(() => {
      setServices((prev) => prev.filter((s) => s.id !== id));
      toast.success(t('serviceForm.deleteSuccess'));
    }).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : t('serviceForm.deleteError'));
      throw error;
    });
  };

  const onSubmitUpdate = async (data: ServiceFormData) => {
    if (!editingService) return;
    setIsUpdatingService(true);
    try {
      const updated = await servicoService.update(numericId, editingService.id, data);
      setServices((prev) => sortByTitle(prev.map((s) => (s.id === editingService.id ? updated : s))));
      toast.success(t('serviceForm.updateSuccess'));
      setEditingService(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('serviceForm.updateError'));
    } finally {
      setIsUpdatingService(false);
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
      .then((data) => setServices(sortByTitle(data)))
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

  const { nome, star, avatar, uuidStorage, endereco, codigoInternacional, telefone, slug } = establishment;

  const bookingUrl = slug ? `${APP_URL}/agendar/${slug}` : null;

  const handleCopyLink = () => {
    if (!bookingUrl) return;
    navigator.clipboard.writeText(bookingUrl).then(() => {
      setLinkCopied(true);
      toast.success(t('establishment.slugCopied'));
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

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

      {/* Booking link */}
      {bookingUrl && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Link className="h-4 w-4 text-[var(--color-primary)]" />
            <span className="text-sm font-semibold text-token-primary">
              {t('establishment.slugPreviewLabel')}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/50">
            <span className="flex-1 truncate font-mono text-xs text-[#268596]">{bookingUrl}</span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex-shrink-0 rounded p-1 transition-colors hover:bg-slate-200 dark:hover:bg-slate-700"
              aria-label={t('establishment.slugCopied')}
            >
              {linkCopied ? (
                <Check className="h-4 w-4 text-green-500" />
              ) : (
                <Copy className="h-4 w-4 text-slate-500" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                const message = t('appointments.whatsappMessage', {
                  nome: establishment.nome,
                  url: bookingUrl,
                });
                window.open(
                  `https://wa.me/?text=${encodeURIComponent(message)}`,
                  '_blank',
                  'noopener,noreferrer',
                );
              }}
              aria-label={t('appointments.shareWhatsApp')}
              title={t('appointments.shareWhatsApp')}
              className="flex-shrink-0 rounded p-1 transition-colors hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="#25D366"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
            </button>
          </div>
        </div>
      )}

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
                  onDelete={onDeleteService}
                  onEdit={setEditingService}
                />
              ))}
            </div>
          </ScrollableList>
        )}
      </div>

      {/* Dialog: cadastrar serviço */}
      <Dialog
        open={serviceDialogOpen}
        onClose={() => setServiceDialogOpen(false)}
        title={t('serviceForm.title')}
      >
        <ServiceForm
          key={String(serviceDialogOpen)}
          onSubmit={onSubmitService}
          isLoading={isCreatingService}
        />
      </Dialog>

      {/* Dialog: editar serviço */}
      <Dialog
        open={!!editingService}
        onClose={() => !isUpdatingService && setEditingService(null)}
        title={t('serviceForm.editTitle')}
      >
        {editingService && (
          <ServiceForm
            key={editingService.id}
            onSubmit={onSubmitUpdate}
            isLoading={isUpdatingService}
            editMode
            initialData={{
              titulo: editingService.titulo,
              descricao: editingService.descricao ?? '',
              valor: editingService.valor,
              duracaoMinutos: editingService.duracaoMinutos,
            }}
          />
        )}
      </Dialog>

      {/* Appointments section */}
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-token-primary">
            {t('establishmentDetail.appointments')}
            {pendingCount > 0 && (
              <span className="ml-2 text-sm font-normal text-slate-500 dark:text-slate-400">
                {t('appointments.simplePendingCounter', { count: pendingCount })}
              </span>
            )}
          </h2>
          <NextLink
            href={ROUTES.DASHBOARD}
            className="shrink-0 text-sm font-medium text-[#268596] hover:underline"
          >
            {t('appointments.manageDashboard')}
          </NextLink>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <AppointmentList
            estabelecimentoId={numericId}
            showShareCta={false}
            mode="simple"
            onCountersChange={setAppointmentCounters}
          />
        </div>
      </div>
    </div>
  );
}
