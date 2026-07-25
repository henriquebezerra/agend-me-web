'use client';

import { useState, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Building2, ImagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import establishmentService from '@/services/establishment.service';
import { createEstablishmentSchema, type EstablishmentFormData } from '@/lib/validations';
import type { EstablishmentForm } from '@/types/establishment';
import {ESTADOS_BR} from '@/constants';

export default function NewEstablishmentPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarErrorOpen, setAvatarErrorOpen] = useState(false);

  const schema = useMemo(() => createEstablishmentSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EstablishmentFormData>({ resolver: zodResolver(schema) });

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const onSubmit = async (data: EstablishmentFormData) => {
    setIsLoading(true);
    setApiError(null);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { avatar: _, complemento, numero, ...rest } = data;
    const payload: EstablishmentForm = {
      id: null,
      star: 0,
      avatar: null,
      uuidStorage: null,
      nome: rest.nome,
      endereco: {
        rua: rest.rua,
        bairro: rest.bairro,
        numero: parseInt(numero, 10),
        cidade: rest.cidade,
        estado: rest.estado,
        ...(complemento ? { complemento } : {}),
      },
    };

    try {
      const created = await establishmentService.create(payload);

      if (avatarFile) {
        try {
          await establishmentService.uploadAvatar(created.id, avatarFile);
        } catch {
          setAvatarErrorOpen(true);
          return;
        }
      }

      toast.success(t('establishment.successToast'));
      router.back();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : t('establishment.errorDefault'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label={t('layout.back')}
            className="flex items-center justify-center h-9 w-9 rounded-lg text-token-muted transition-colors hover:bg-token-surface-raised hover:text-token-primary"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-xl font-bold text-token-primary">{t('establishment.title')}</h1>
        </div>

        <Card>
          <CardBody className="flex flex-col gap-6 p-6 sm:p-8">
            {/* Avatar picker */}
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-slate-50 transition-colors hover:border-[#268596] hover:bg-[#268596]/5 dark:border-slate-600 dark:bg-slate-800 dark:hover:border-[#268596]"
              >
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="preview"
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-slate-400">
                    <Building2 className="h-8 w-8" strokeWidth={1.5} />
                    <ImagePlus className="h-4 w-4" />
                  </div>
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <p className="text-xs text-token-muted">{t('establishment.avatarLabel')}</p>
            </div>

            {/* API error */}
            {apiError && (
              <div className="rounded-xl border border-red-200 bg-red-50/90 p-3 text-sm text-red-700 shadow-sm dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-300">
                <div className="font-medium">{t('establishment.errorHeader')}</div>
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
                disabled={isLoading}
              />

              {/* Endereço */}
              <h3 className="text-sm font-semibold text-token-secondary pt-2 border-t border-slate-200 dark:border-slate-700">
                {t('establishment.addressSection')}
              </h3>

              <Input
                label={t('establishment.streetLabel')}
                type="text"
                placeholder={t('establishment.streetPlaceholder')}
                id="est-rua"
                {...register('rua')}
                error={errors.rua?.message}
                disabled={isLoading}
              />

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label={t('establishment.neighborhoodLabel')}
                  type="text"
                  placeholder={t('establishment.neighborhoodPlaceholder')}
                  id="est-bairro"
                  {...register('bairro')}
                  error={errors.bairro?.message}
                  disabled={isLoading}
                />
                <Input
                  label={t('establishment.numberLabel')}
                  type="number"
                  placeholder={t('establishment.numberPlaceholder')}
                  id="est-numero"
                  min="1"
                  {...register('numero')}
                  error={errors.numero?.message}
                  disabled={isLoading}
                />
              </div>

              <Input
                label={t('establishment.complementLabel')}
                type="text"
                placeholder={t('establishment.complementPlaceholder')}
                id="est-complemento"
                {...register('complemento')}
                error={errors.complemento?.message}
                disabled={isLoading}
              />

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label={t('establishment.cityLabel')}
                  type="text"
                  placeholder={t('establishment.cityPlaceholder')}
                  id="est-cidade"
                  {...register('cidade')}
                  error={errors.cidade?.message}
                  disabled={isLoading}
                />

                {/* Estado — select estilizado como Input */}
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
                    disabled={isLoading}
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
                className="w-full mt-2 bg-[#268596] hover:bg-[#1f6377] text-white border-0"
                disabled={isLoading}
              >
                {isLoading ? t('establishment.loading') : t('establishment.submitButton')}
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>

      <Dialog
        open={avatarErrorOpen}
        onClose={() => setAvatarErrorOpen(false)}
        title={t('establishment.avatarUploadErrorTitle')}
        description={t('establishment.avatarUploadErrorDesc')}
        confirmLabel={t('establishment.avatarUploadErrorConfirm')}
        onConfirm={() => router.back()}
      />
    </>
  );
}
