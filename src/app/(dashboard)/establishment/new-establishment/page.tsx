'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Building2, ImagePlus, Check, Loader2, Trash2, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody } from '@/components/ui/Card';
import { BusinessHoursCard } from '@/components/ui/BusinessHoursCard';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { InputFile } from '@/components/ui/InputFile';
import { Dialog } from '@/components/ui/Dialog';
import establishmentService from '@/services/establishment.service';
import businessHoursService from '@/services/businessHours.service';
import { getExistingSubscription, registerEstablishments, hashEndpoint, updateMarkerLocales, normalizePushLocale } from '@/services/push.service';
import { useAuthStore } from '@/store/auth.store';
import { createEstablishmentSchema, SLUG_RESERVED_WORDS, type EstablishmentFormData } from '@/lib/validations';
import type { EstablishmentRequest } from '@/types/establishment';
import type { BusinessDay, BusinessHours, Shift, ShiftError } from '@/types/businessHours';
import { ESTADOS_BR, APP_URL } from '@/constants';
import { IconButton } from '@/components/ui/IconButton';
import { DIAL_CODES, applyPhoneMask, getEstablishmentAvatarUrl, DEFAULT_BUSINESS_HOURS, validateBusinessHours, generateSlug, normalizeTimeValue } from '@/lib/utils';
import { Tabs, TabList, Tab, TabPanel } from '@/components/ui/Tabs';

type SlugStatus = 'idle' | 'checking' | 'available' | 'unavailable';

const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export default function NewEstablishmentPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('id') ? Number(searchParams.get('id')) : null;
  const isEdit = editId !== null;
  const activeTab = searchParams.get('tab') ?? 'dados';
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const statusAssinatura = useAuthStore((s) => s.user?.statusAssinatura);
  const isReadOnly = statusAssinatura === 'BLOQUEADA';

  const navigateToTab = (tab: string, id?: number) => {
    const targetId = id ?? editId;
    const params = new URLSearchParams(searchParams.toString());
    if (targetId !== null) params.set('id', String(targetId));
    params.set('tab', tab);
    router.replace(`?${params.toString()}`);
  };

  const [isLoading, setIsLoading] = useState(false);
  const [isSavingHorarios, setIsSavingHorarios] = useState(false);
  const [isFetching, setIsFetching] = useState(isEdit);
  const [apiError, setApiError] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarErrorOpen, setAvatarErrorOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [codeDisabled, setCodeDisabled] = useState(false);
  const [horarios, setHorarios] = useState<BusinessDay[]>(DEFAULT_BUSINESS_HOURS);
  const [horariosExistentes, setHorariosExistentes] = useState(false);
  const [horariosErrors, setHorariosErrors] = useState<ShiftError[][]>([]);
  const [slugStatus, setSlugStatus] = useState<SlugStatus>('idle');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const slugDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [savedCapacidade, setSavedCapacidade] = useState<number | null>(null);

  const schema = useMemo(() => createEstablishmentSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<EstablishmentFormData>({ resolver: zodResolver(schema) });

  const telefone = watch('telefone', '');
  const codigoInternacional = watch('codigoInternacional', '+');
  const nomeValue = watch('nome', '');
  const slugValue = watch('slug', '');
  const capacidade = watch('capacidadeSimultanea');

  // Auto-gera slug a partir do nome (apenas se o usuário não editou manualmente)
  useEffect(() => {
    if (slugManuallyEdited || !nomeValue) return;
    setValue('slug', generateSlug(nomeValue), { shouldValidate: slugValue.length > 0 });
  }, [nomeValue]);

  // Debounce para verificar unicidade do slug na API
  useEffect(() => {
    if (slugDebounceRef.current) clearTimeout(slugDebounceRef.current);

    const isValid =
      slugValue.length >= 3 &&
      slugValue.length <= 50 &&
      /^[a-z0-9-]+$/.test(slugValue) &&
      !/-{2,}/.test(slugValue) &&
      !slugValue.startsWith('-') &&
      !slugValue.endsWith('-') &&
      !SLUG_RESERVED_WORDS.includes(slugValue);
    if (!isValid) {
      setSlugStatus('idle');
      return;
    }

    setSlugStatus('checking');
    slugDebounceRef.current = setTimeout(async () => {
      try {
        const { available } = await establishmentService.checkSlug(
          slugValue,
          editId ?? undefined,
        );
        setSlugStatus(available ? 'available' : 'unavailable');
      } catch {
        setSlugStatus('idle');
      }
    }, 600);

    return () => {
      if (slugDebounceRef.current) clearTimeout(slugDebounceRef.current);
    };
  }, [slugValue, editId]);

  useEffect(() => {
    if (isEdit) return;
    try {
      const locale = navigator.language || '';
      const region = locale.includes('-') ? new Intl.Locale(locale).region : undefined;
      const code = region ? DIAL_CODES[region] : undefined;
      if (code) {
        setValue('codigoInternacional', code);
        setCodeDisabled(true);
      } else {
        setValue('codigoInternacional', '+');
      }
    } catch {
      setValue('codigoInternacional', '+');
    }
    setValue('capacidadeSimultanea', 1);
  }, [isEdit, setValue]);

  useEffect(() => {
    if (!isEdit || editId === null) return;
    Promise.all([
      establishmentService.getById(editId),
      businessHoursService.getByEstabelecimento(editId),
    ])
      .then(([est, horariosSalvos]) => {
        setValue('nome', est.nome);
        setValue('codigoInternacional', est.codigoInternacional ?? '+');
        setValue('telefone', applyPhoneMask(est.telefone ?? ''));
        setValue('logradouro', est.endereco.rua);
        setValue('bairro', est.endereco.bairro);
        setValue('numero', String(est.endereco.numero));
        setValue('cidade', est.endereco.cidade);
        setValue('estado', est.endereco.estado);
        setValue('complemento', est.endereco.complemento ?? '');
        if (est.slug) {
          setValue('slug', est.slug);
          setSlugManuallyEdited(true);
        }
        const cap = est.capacidadeSimultanea ?? 1;
        setValue('capacidadeSimultanea', cap);
        setSavedCapacidade(cap);
        if (est.avatar && est.uuidStorage) {
          setAvatarPreview(getEstablishmentAvatarUrl(est.uuidStorage, est.avatar));
        }
        if (horariosSalvos.length > 0) {
          setHorarios(horariosSalvos.map(({ diaSemana, ativo, turnos }) => ({
            diaSemana,
            ativo,
            turnos: turnos.map((t) => ({
              id: t.id,
              horaInicio: normalizeTimeValue(t.horaInicio),
              horaFim: normalizeTimeValue(t.horaFim),
            })),
          })));
          setHorariosExistentes(true);
        }
      })
      .catch(() => setApiError(t('establishment.errorLoadEdit')))
      .finally(() => setIsFetching(false));
  }, [isEdit, editId, setValue, t]);

  useEffect(() => {
    if (horariosErrors.length === 0) return;
    setHorariosErrors(validateBusinessHours(horarios));
  }, [horarios]);

  const handleAvatarChange = (file: File) => {
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError(t('validation.avatarType'));
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError(t('validation.avatarSize'));
      return;
    }
    setAvatarError(null);
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleDelete = async () => {
    if (!editId) return;
    setIsDeleting(true);
    try {
      await establishmentService.delete(editId);
      toast.success(t('establishment.deleteSuccess'));
      router.back();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('establishment.errorDefault'));
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  const onSubmit = async (data: EstablishmentFormData) => {
    if (slugStatus === 'unavailable') return;

    setIsLoading(true);
    setApiError(null);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { avatar: _, complemento, numero, ...rest } = data;
    const payload: EstablishmentRequest = {
      nome: rest.nome,
      slug: rest.slug,
      codigoInternacional: rest.codigoInternacional,
      telefone: rest.telefone,
      capacidadeSimultanea: rest.capacidadeSimultanea,
      endereco: {
        rua: rest.logradouro,
        bairro: rest.bairro,
        numero: parseInt(numero, 10),
        cidade: rest.cidade,
        estado: rest.estado,
        ...(complemento ? { complemento } : {}),
      },
    };

    try {
      let targetId: number;
      if (isEdit && editId !== null) {
        await establishmentService.update(editId, payload);
        targetId = editId;
      } else {
        const created = await establishmentService.create(payload);
        targetId = created.id;
        // Registro silencioso de push para o novo estabelecimento
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          void (async () => {
            try {
              const sub = await Promise.race([
                getExistingSubscription(),
                new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
              ]);
              if (!sub || !user?.id) return;
              const json = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } };
              if (!json.keys?.p256dh || !json.keys?.auth) return;
              const locale = normalizePushLocale(i18n.language);
              const { confirmedLocale } = await registerEstablishments(
                { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth }, userAgent: navigator.userAgent },
                [created.id],
                locale,
              );
              if (Object.keys(confirmedLocale).length > 0) {
                const hash = await hashEndpoint(json.endpoint);
                updateMarkerLocales(String(user.id), hash, confirmedLocale);
              }
            } catch {
              // Best-effort — Dashboard will cover on next open
            }
          })();
        }
      }

      if (avatarFile) {
        try {
          await establishmentService.uploadAvatar(targetId, avatarFile);
        } catch {
          setAvatarErrorOpen(true);
          return;
        }
      }

      toast.success(t(isEdit ? 'establishment.successToastEdit' : 'establishment.successToast'));
      if (!isEdit) navigateToTab('horarios', targetId);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : t('establishment.errorDefault'));
    } finally {
      setIsLoading(false);
    }
  };

  const toggleDia = (index: number) => {
    setHorarios((prev) =>
      prev.map((dia, i) => {
        if (i !== index) return dia;
        const abrindo = !dia.ativo;
        if (!abrindo) {
          return { ...dia, ativo: false };
        }
        return {
          ...dia,
          ativo: true,
          turnos: dia.turnos.map((t, j) => ({
            ...t,
            horaInicio: t.horaInicio ?? (j === 0 ? '08:00' : '13:00'),
            horaFim: t.horaFim ?? (j === 0 ? '12:00' : '18:00'),
          })),
        };
      }),
    );
  };

  const updateTurno = (
    diaIndex: number,
    turnoIndex: number,
    field: keyof Shift,
    value: string,
  ) => {
    setHorarios((prev) =>
      prev.map((dia, i) => {
        if (i !== diaIndex) return dia;
        const turnos = dia.turnos.map((turno, j) =>
          j === turnoIndex ? { ...turno, [field]: value } : turno,
        );
        return { ...dia, turnos };
      }),
    );
  };

  const addTurno = (diaIndex: number) => {
    setHorarios((prev) =>
      prev.map((dia, i) => {
        if (i !== diaIndex) return dia;
        return { ...dia, turnos: [...dia.turnos, { id: null, horaInicio: null, horaFim: null }] };
      }),
    );
  };

  const handleSaveHorarios = async () => {
    if (editId === null) return;

    const errors = validateBusinessHours(horarios);
    setHorariosErrors(errors);
    if (errors.some((day) => day.some((e) => e.horaInicio || e.horaFim || e.overlap))) return;

    setIsSavingHorarios(true);
    try {
      const payload: BusinessHours[] = horarios.map((dia) => ({
        idEstabelecimento: editId,
        diaSemana: dia.diaSemana,
        ativo: dia.ativo,
        turnos: dia.ativo
          ? dia.turnos.map((t) => ({
              id: t.id,
              horaInicio: normalizeTimeValue(t.horaInicio),
              horaFim: normalizeTimeValue(t.horaFim),
            }))
          : dia.turnos.map((t) => ({ id: t.id, horaInicio: null, horaFim: null })),
      }));
      if (horariosExistentes) {
        const updatedHorarios = await businessHoursService.update(editId, payload);
        setHorarios((prev) =>
          prev.map((dia) => {
            const updated = updatedHorarios.find((h) => h.diaSemana === dia.diaSemana);
            if (!updated) return dia;
            return {
              ...dia,
              turnos: updated.turnos.map((t) => ({
                id: t.id,
                horaInicio: normalizeTimeValue(t.horaInicio),
                horaFim: normalizeTimeValue(t.horaFim),
              })),
            };
          }),
        );
      } else {
        const savedHorarios = await businessHoursService.save(editId, payload);
        setHorariosExistentes(true);
        setHorarios((prev) =>
          prev.map((dia) => {
            const saved = savedHorarios.find((h) => h.diaSemana === dia.diaSemana);
            if (!saved) return dia;
            return {
              ...dia,
              turnos: saved.turnos.map((t) => ({
                id: t.id,
                horaInicio: normalizeTimeValue(t.horaInicio),
                horaFim: normalizeTimeValue(t.horaFim),
              })),
            };
          }),
        );
      }

      setHorariosErrors([]);
      toast.success(t('establishment.successToastHours'));
      if(!isEdit)
        router.back();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('establishment.errorDefault'));
    } finally {
      setIsSavingHorarios(false);
    }
  };

  const replicarSegunda = () => {
    const segunda = horarios.find((d) => d.diaSemana === 1);
    if (!segunda || !segunda.ativo) return;
    setHorarios((prev) =>
      prev.map((dia) => {
        if (dia.diaSemana === 1 || !dia.ativo) return dia;
        const turnosReplicados = segunda.turnos.map((t, i) => ({
          id: dia.turnos[i]?.id ?? null,
          horaInicio: t.horaInicio,
          horaFim: t.horaFim,
        }));
        return { ...dia, turnos: turnosReplicados };
      }),
    );
  };

  const removeTurno = (diaIndex: number, turnoIndex: number) => {
    setHorarios((prev) =>
      prev.map((dia, i) => {
        if (i !== diaIndex) return dia;
        return { ...dia, turnos: dia.turnos.filter((_, j) => j !== turnoIndex) };
      }),
    );
  };

  const bookingUrl = `${APP_URL}/agendar/${slugValue}`;
  const isSubmitDisabled = isLoading || isFetching || slugStatus === 'checking' || slugStatus === 'unavailable';

  return (
    <>
      <div className="flex flex-col gap-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3">
          <IconButton
            icon={<ArrowLeft className="h-5 w-5" />}
            type="button"
            onClick={() => router.back()}
            aria-label={t('layout.back')}
          />
          <h1 className="text-xl font-bold text-token-primary">
            {t(isEdit ? 'establishment.editTitle' : 'establishment.title')}
          </h1>
        </div>

        <Tabs activeTab={activeTab} onTabChange={navigateToTab}>
          <TabList>
            <Tab id="dados">{t('establishment.tabData')}</Tab>
            <Tab id="horarios" disabled={editId === null}>{t('establishment.tabHours')}</Tab>
          </TabList>

          {/* Aba: Dados */}
          <TabPanel id="dados">
          <Card>
            <CardBody className="flex flex-col gap-6 p-6 sm:p-8">
              {/* Avatar picker */}
              <div className="flex flex-col items-center gap-1">
                <InputFile
                  preview={avatarPreview}
                  onChange={handleAvatarChange}
                  label={t('establishment.avatarLabel')}
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isLoading || isFetching}
                  placeholder={
                    <div className="flex flex-col items-center gap-1 text-slate-400">
                      <Building2 className="h-8 w-8" strokeWidth={1.5} />
                      <ImagePlus className="h-4 w-4" />
                    </div>
                  }
                />
                {avatarError && (
                  <p className="text-xs text-red-500 dark:text-red-400">{avatarError}</p>
                )}
              </div>

              {/* API error */}
              {apiError && (
                <div className="rounded-xl border border-red-200 bg-red-50/90 p-3 text-sm text-red-700 shadow-sm dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-300">
                  <div className="font-medium">
                    {t(isEdit ? 'establishment.errorHeaderEdit' : 'establishment.errorHeader')}
                  </div>
                  <div className="mt-1">{apiError}</div>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
                {/* Nome */}
                <Input
                  label={t('establishment.nameLabel')}
                  type="text"
                  placeholder={t('establishment.namePlaceholder')}
                  id="est-nome"
                  autoComplete="organization"
                  {...register('nome')}
                  error={errors.nome?.message}
                  disabled={isLoading || isFetching}
                />

                {/* Slug */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-slate-700 color-primary-details">
                    {t('establishment.slugLabel')}
                  </label>
                  <div className="relative">
                    <input
                      {...register('slug')}
                      id="est-slug"
                      placeholder={t('establishment.slugPlaceholder')}
                      disabled={isLoading || isFetching}
                      onChange={(e) => {
                        if(!e.target.value)
                          setSlugManuallyEdited(false);
                        else
                          setSlugManuallyEdited(true);
                        register('slug').onChange(e);
                      }}
                      className={`flex h-10 w-full rounded-lg border bg-white px-3 pr-10 py-2 text-sm text-slate-900 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#268596] focus:border-transparent disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 ${
                        errors.slug || slugStatus === 'unavailable'
                          ? 'border-red-400 focus:ring-red-400 dark:border-red-500'
                          : slugStatus === 'available'
                          ? 'border-green-400 focus:ring-green-400 dark:border-green-500'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {slugStatus === 'checking' && (
                        <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                      )}
                      {slugStatus === 'available' && (
                        <Check className="h-4 w-4 text-green-500" />
                      )}
                    </div>
                  </div>

                  {/* Mensagens de status */}
                  {errors.slug && (
                    <p className="text-xs text-red-500 dark:text-red-400">{errors.slug.message}</p>
                  )}
                  {!errors.slug && slugStatus === 'unavailable' && (
                    <p className="text-xs text-red-500 dark:text-red-400">
                      {t('establishment.slugUnavailable')}
                    </p>
                  )}
                  {!errors.slug && slugStatus === 'available' && (
                    <p className="text-xs text-green-600 dark:text-green-400">
                      {t('establishment.slugAvailable')}
                    </p>
                  )}
                  {!errors.slug && slugStatus === 'checking' && (
                    <p className="text-xs text-slate-400">
                      {t('establishment.slugChecking')}
                    </p>
                  )}

                  {/* Preview do link */}
                  {slugValue.length >= 3 && !errors.slug && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t('establishment.slugPreviewLabel')}{' '}
                      <span className="font-mono text-[#268596]">{bookingUrl}</span>
                    </p>
                  )}
                </div>

                {/* Telefone */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-slate-700 color-primary-details dark:text-slate-200">
                    {t('establishment.phoneLabel')}
                  </label>
                  <div className={`flex h-10 rounded-lg border overflow-hidden transition-colors duration-150 focus-within:ring-2 focus-within:ring-[#268596] focus-within:border-transparent ${
                    errors.codigoInternacional || errors.telefone
                      ? 'border-red-400 dark:border-red-500'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}>
                    <input
                      {...register('codigoInternacional')}
                      value={codigoInternacional}
                      onChange={(e) => {
                        let val = e.target.value;
                        val = '+' + val.replace(/[^0-9]/g, '');
                        setValue('codigoInternacional', val.slice(0, 4), { shouldValidate: true });
                      }}
                      disabled={codeDisabled || isLoading || isFetching}
                      maxLength={4}
                      className="w-14 border-0 bg-white dark:bg-slate-800 px-2 text-sm text-slate-900 dark:text-slate-100 text-center focus:outline-none disabled:bg-slate-50 dark:disabled:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    <div className="w-px bg-slate-300 dark:bg-slate-600 my-1.5" />
                    <input
                      {...register('telefone')}
                      value={telefone}
                      onChange={(e) => setValue('telefone', applyPhoneMask(e.target.value), { shouldValidate: true })}
                      disabled={isLoading || isFetching}
                      maxLength={15}
                      placeholder={t('establishment.phonePlaceholder')}
                      className="flex-1 border-0 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none disabled:bg-slate-50 dark:disabled:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                  </div>
                  {(errors.codigoInternacional || errors.telefone) && (
                    <p className="text-xs text-red-500 dark:text-red-400">
                      {errors.codigoInternacional?.message ?? errors.telefone?.message}
                    </p>
                  )}
                </div>

                {/* Capacidade simultânea */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="est-capacidade" className="text-sm font-medium text-slate-700 color-primary-details dark:text-slate-200">
                    {t('establishment.capacidadeLabel')}
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      aria-label={t('establishment.capacidadeDecrementAriaLabel')}
                      onClick={() => setValue('capacidadeSimultanea', (capacidade ?? 1) - 1, { shouldValidate: true })}
                      disabled={!capacidade || capacidade <= 1 || isLoading || isFetching || isReadOnly}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      {...register('capacidadeSimultanea', { valueAsNumber: true })}
                      id="est-capacidade"
                      role="spinbutton"
                      aria-label={t('establishment.capacidadeLabel')}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={20}
                      disabled={isLoading || isFetching || isReadOnly}
                      className={`h-10 w-16 rounded-lg border bg-white px-2 text-center text-sm font-semibold text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-[#268596] focus:border-transparent disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-700 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
                        errors.capacidadeSimultanea
                          ? 'border-red-400 dark:border-red-500'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    />
                    <button
                      type="button"
                      aria-label={t('establishment.capacidadeIncrementAriaLabel')}
                      onClick={() => setValue('capacidadeSimultanea', (capacidade ?? 1) + 1, { shouldValidate: true })}
                      disabled={capacidade >= 20 || isLoading || isFetching || isReadOnly}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  {errors.capacidadeSimultanea && (
                    <p className="text-xs text-red-500 dark:text-red-400">
                      {errors.capacidadeSimultanea.message}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t(isEdit ? 'establishment.capacidadeHintEdit' : 'establishment.capacidadeHintCreate')}
                  </p>
                  {isEdit && savedCapacidade !== null && capacidade < savedCapacidade && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3 dark:border-amber-800/60 dark:bg-amber-950/30">
                      <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                        {t('establishment.capacidadeReductionWarning', { from: savedCapacidade, to: capacidade })}
                      </p>
                      <p className="mt-1 text-xs text-amber-600 dark:text-amber-500">
                        {t('establishment.capacidadeReductionDetail')}
                      </p>
                    </div>
                  )}
                </div>

                {/* Endereço */}
                <h3 className="text-sm font-semibold text-token-secondary pt-2 border-t border-slate-200 dark:border-slate-700">
                  {t('establishment.addressSection')}
                </h3>

                <Input
                  label={t('establishment.streetLabel')}
                  type="text"
                  placeholder={t('establishment.streetPlaceholder')}
                  id="est-logradouro"
                  {...register('logradouro')}
                  error={errors.logradouro?.message}
                  disabled={isLoading || isFetching}
                />

                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label={t('establishment.neighborhoodLabel')}
                    type="text"
                    placeholder={t('establishment.neighborhoodPlaceholder')}
                    id="est-bairro"
                    {...register('bairro')}
                    error={errors.bairro?.message}
                    disabled={isLoading || isFetching}
                  />
                  <Input
                    label={t('establishment.numberLabel')}
                    type="number"
                    placeholder={t('establishment.numberPlaceholder')}
                    id="est-numero"
                    min="1"
                    {...register('numero')}
                    error={errors.numero?.message}
                    disabled={isLoading || isFetching}
                  />
                </div>

                <Input
                  label={t('establishment.complementLabel')}
                  type="text"
                  placeholder={t('establishment.complementPlaceholder')}
                  id="est-complemento"
                  {...register('complemento')}
                  error={errors.complemento?.message}
                  disabled={isLoading || isFetching}
                />

                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label={t('establishment.cityLabel')}
                    type="text"
                    placeholder={t('establishment.cityPlaceholder')}
                    id="est-cidade"
                    {...register('cidade')}
                    error={errors.cidade?.message}
                    disabled={isLoading || isFetching}
                  />

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="est-estado"
                      className="text-sm font-medium text-slate-700 color-primary-details dark:text-slate-200"
                    >
                      {t('establishment.stateLabel')}
                    </label>
                    <select
                      id="est-estado"
                      {...register('estado')}
                      disabled={isLoading || isFetching}
                      className={`flex h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#268596] focus:border-transparent disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 ${
                        errors.estado
                          ? 'border-red-400 focus:ring-red-400 dark:border-red-500'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      <option value="">{t('establishment.statePlaceholder')}</option>
                      {ESTADOS_BR.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.value} — {s.label}
                        </option>
                      ))}
                    </select>
                    {errors.estado && (
                      <p className="text-xs text-red-500 dark:text-red-400">
                        {errors.estado.message}
                      </p>
                    )}
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full mt-2"
                  disabled={isSubmitDisabled}
                >
                  {isLoading
                    ? t(isEdit ? 'establishment.loadingEdit' : 'establishment.loading')
                    : t(isEdit ? 'establishment.submitButtonEdit' : 'establishment.submitButton')}
                </Button>

                {isEdit && (
                  <Button
                    type="button"
                    variant="danger"
                    size="lg"
                    className="w-full"
                    leftIcon={<Trash2 className="h-4 w-4" />}
                    onClick={() => setDeleteDialogOpen(true)}
                    disabled={isLoading || isFetching || isDeleting}
                  >
                    {t('establishment.deleteButton')}
                  </Button>
                )}
              </form>
            </CardBody>
          </Card>
          </TabPanel>

          {/* Aba: Horários de funcionamento */}
          <TabPanel id="horarios">
          <div className="flex flex-col gap-4">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t('establishment.hoursSubtitle')}
            </p>

            {horarios.map((dia, diaIndex) => (
              <BusinessHoursCard
                key={dia.diaSemana}
                day={dia}
                onToggle={() => toggleDia(diaIndex)}
                onAddTurno={() => addTurno(diaIndex)}
                onRemoveTurno={(turnoIndex) => removeTurno(diaIndex, turnoIndex)}
                onUpdateTurno={(turnoIndex, field, value) => updateTurno(diaIndex, turnoIndex, field as keyof Shift, value)}
                shiftErrors={horariosErrors[diaIndex]}
                onReplicate={dia.diaSemana === 1 ? replicarSegunda : undefined}
              />
            ))}

            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={isSavingHorarios}
              onClick={handleSaveHorarios}
            >
              {t(isSavingHorarios ? 'establishment.loadingHours' : 'establishment.saveHours')}
            </Button>
          </div>
          </TabPanel>
        </Tabs>
      </div>

      <Dialog
        open={avatarErrorOpen}
        onClose={() => setAvatarErrorOpen(false)}
        title={t('establishment.avatarUploadErrorTitle')}
        description={t('establishment.avatarUploadErrorDesc')}
        confirmLabel={t('establishment.avatarUploadErrorConfirm')}
        onConfirm={() => router.back()}
      />

      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        title={t('establishment.deleteDialogTitle')}
        description={t('establishment.deleteDialogDesc', { nome: nomeValue })}
        confirmLabel={t('establishment.deleteDialogConfirm')}
        onConfirm={handleDelete}
      />
    </>
  );
}
