'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { PasswordStrengthMeter } from '@/components/ui/PasswordStrengthMeter';
import usuarioService from '@/services/usuario.service';
import { APP_NAME } from '@/constants';
import { createRegisterSchema, type RegisterFormData } from '@/lib/validations';

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);
  const registerSchema = useMemo(() => createRegisterSchema(t), [t]);
  const { register, handleSubmit, formState: { errors }, watch } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });
  const password = watch('password');

  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true);
    setApiError(null);

    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { confirmPassword: _, ...payload } = data;
      await usuarioService.create(payload);
      setSuccessOpen(true);
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : t('register.errorDefault'),
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Trial value proposition */}
      <div className="w-full max-w-md mx-auto mb-4 rounded-xl border border-[#268596]/30 bg-[#268596]/5 px-5 py-4 dark:border-[#268596]/40 dark:bg-[#268596]/10">
        <p className="text-base font-bold text-[#268596] dark:text-[#60c8d8]">
          {t('register.trialBannerTitle')}
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {(['trialBannerLine1', 'trialBannerLine2', 'trialBannerLine3'] as const).map((key) => (
            <li key={key} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <span className="text-[#268596]">✓</span>
              {t(`register.${key}`)}
            </li>
          ))}
        </ul>
      </div>

      <Card className="w-full max-w-md mx-auto shadow-xl">
        <CardBody className="flex flex-col gap-6 p-6 sm:p-8">
          {/* Brand */}
          <div className="flex flex-col items-center gap-2 text-center px-2 sm:px-0">
            <Calendar className="h-12 w-12 text-[#268596]" strokeWidth={1.5} />
            <h1 className="text-xl sm:text-2xl font-bold color-primary-details">
              {t('register.title')}
            </h1>
            <p className="text-sm sm:text-base color-primary-details">
              {t('register.subtitle')} {APP_NAME}
            </p>
          </div>

          {/* Error */}
          {apiError && (
            <div className="rounded-xl border border-red-200 bg-red-50/90 p-3 text-sm text-red-700 shadow-sm dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-300">
              <div className="font-medium">{t('register.errorHeader')}</div>
              <div className="mt-1">{apiError}</div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4 px-2 sm:px-0">
            <Input
              label={t('register.nameLabel')}
              type="text"
              placeholder={t('register.namePlaceholder')}
              id="register-name"
              autoComplete="name"
              {...register('nome')}
              error={errors.nome?.message}
              disabled={isLoading}
            />

            <Input
              label={t('register.emailLabel')}
              type="email"
              placeholder={t('register.emailPlaceholder')}
              id="register-email"
              autoComplete="email"
              {...register('email')}
              error={errors.email?.message}
              disabled={isLoading}
            />

            <Input
              label={t('register.passwordLabel')}
              type="password"
              placeholder={t('register.passwordPlaceholder')}
              id="register-password"
              autoComplete="new-password"
              {...register('password')}
              error={errors.password?.message}
              disabled={isLoading}
            />

            <PasswordStrengthMeter password={password ?? ''} />

            <Input
              label={t('register.confirmPasswordLabel')}
              type="password"
              placeholder={t('register.confirmPasswordPlaceholder')}
              id="register-confirm-password"
              autoComplete="new-password"
              {...register('confirmPassword')}
              error={errors.confirmPassword?.message}
              disabled={isLoading}
            />

            <Button
              type="submit"
              size="lg"
              className="w-full mt-2"
              disabled={isLoading}
            >
              {isLoading ? t('register.loading') : t('register.submitButtonTrial')}
            </Button>
          </form>

          {/* Footer */}
          <p className="text-center text-sm color-primary-details">
            {t('register.haveAccount')}{' '}
            <Link
              href="/login"
              className="font-medium hover:text-[var(--color-primary-hover)] hover:underline"
            >
              {t('register.loginHere')}
            </Link>
          </p>
        </CardBody>
      </Card>

      <Dialog
        open={successOpen}
        onClose={() => setSuccessOpen(false)}
        title={t('register.successTitle')}
        description={t('register.successSubtitle', { APP_NAME })}
        confirmLabel={t('register.goToLogin')}
        onConfirm={() => router.push('/login')}
      />
    </>
  );
}
