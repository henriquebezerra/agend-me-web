'use client';

import { useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordStrengthMeter } from '@/components/ui/PasswordStrengthMeter';
import authService from '@/services/auth.service';
import { createResetPasswordSchema, type ResetPasswordFormData } from '@/lib/validations';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  const token = searchParams.get('token');
  const [isLoading, setIsLoading] = useState(false);
  const [invalidLink, setInvalidLink] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const schema = useMemo(() => createResetPasswordSchema(t), [t]);
  const { register, handleSubmit, formState: { errors }, watch } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(schema),
  });
  const novaSenha = watch('novaSenha');

  const onSubmit = async (data: ResetPasswordFormData) => {
    if (!token) return;
    setIsLoading(true);
    try {
      await authService.resetPassword(token, data.novaSenha);
      toast.success(t('resetPassword.successToast'));
      router.push('/login');
    } catch {
      setInvalidLink(true);
    } finally {
      setIsLoading(false);
    }
  };

  const showErrorState = !token || invalidLink;

  return (
    <>
      <div className="flex flex-col items-center gap-2 text-center px-2 sm:px-0">
        <Calendar className="h-12 w-12 text-[#268596]" strokeWidth={1.5} />
        <h1 className="text-xl sm:text-2xl font-bold color-primary-details">
          {t('resetPassword.title')}
        </h1>
        {!showErrorState && (
          <p className="text-sm sm:text-base color-primary-details">
            {t('resetPassword.subtitle')}
          </p>
        )}
      </div>

      {showErrorState ? (
        <div className="flex flex-col items-center gap-4 px-2 sm:px-0 text-center">
          <div className="rounded-full bg-red-50 p-4 dark:bg-red-950/30">
            <AlertCircle className="h-8 w-8 text-red-500" />
          </div>
          <div className="flex flex-col gap-2">
            <p className="font-medium text-sm color-primary-details">
              {t('resetPassword.invalidLinkTitle')}
            </p>
            <p className="text-sm color-primary-details opacity-80">
              {t('resetPassword.invalidLinkMessage')}
            </p>
          </div>
          <Link
            href="/esqueci-senha"
            className="text-sm font-medium text-[#268596] hover:text-[var(--color-primary-hover)] hover:underline"
          >
            {t('resetPassword.requestNewLink')}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4 px-2 sm:px-0">
          <div className="flex flex-col gap-2">
            <Input
              label={t('resetPassword.newPasswordLabel')}
              type={showNew ? 'text' : 'password'}
              placeholder={t('resetPassword.newPasswordPlaceholder')}
              id="reset-new-password"
              autoComplete="new-password"
              {...register('novaSenha')}
              error={errors.novaSenha?.message}
              disabled={isLoading}
              rightAddon={
                <button
                  type="button"
                  onClick={() => setShowNew(v => !v)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  tabIndex={-1}
                  aria-label={showNew ? t('changePassword.hidePassword') : t('changePassword.showPassword')}
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
            <PasswordStrengthMeter password={novaSenha ?? ''} />
          </div>

          <Input
            label={t('resetPassword.confirmPasswordLabel')}
            type={showConfirm ? 'text' : 'password'}
            placeholder={t('resetPassword.confirmPasswordPlaceholder')}
            id="reset-confirm-password"
            autoComplete="new-password"
            {...register('confirmaNovaSenha')}
            error={errors.confirmaNovaSenha?.message}
            disabled={isLoading}
            rightAddon={
              <button
                type="button"
                onClick={() => setShowConfirm(v => !v)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                tabIndex={-1}
                aria-label={showConfirm ? t('changePassword.hidePassword') : t('changePassword.showPassword')}
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          <Button
            type="submit"
            size="lg"
            className="w-full mt-2"
            disabled={isLoading}
          >
            {isLoading ? t('resetPassword.loading') : t('resetPassword.submitButton')}
          </Button>
        </form>
      )}

      <p className="text-center text-sm color-primary-details">
        <Link
          href="/login"
          className="font-medium hover:text-[var(--color-primary-hover)] hover:underline"
        >
          {t('resetPassword.backToLogin')}
        </Link>
      </p>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Card className="w-full max-w-md mx-auto shadow-xl">
      <CardBody className="flex flex-col gap-6 p-6 sm:p-8">
        <Suspense>
          <ResetPasswordForm />
        </Suspense>
      </CardBody>
    </Card>
  );
}
