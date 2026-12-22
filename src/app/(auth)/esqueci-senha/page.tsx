'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar, Mail } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import authService from '@/services/auth.service';
import { createForgotPasswordSchema, type ForgotPasswordFormData } from '@/lib/validations';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const schema = useMemo(() => createForgotPasswordSchema(t), [t]);
  const { register, handleSubmit, formState: { errors } } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: ForgotPasswordFormData) => {
    setIsLoading(true);
    try {
      await authService.forgotPassword(data.email);
    } catch {
      // Always show success to prevent email enumeration
    } finally {
      setIsLoading(false);
      setSent(true);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto shadow-xl">
      <CardBody className="flex flex-col gap-6 p-6 sm:p-8">
        <div className="flex flex-col items-center gap-2 text-center px-2 sm:px-0">
          <Calendar className="h-12 w-12 text-[#268596]" strokeWidth={1.5} />
          <h1 className="text-xl sm:text-2xl font-bold color-primary-details">
            {t('forgotPassword.title')}
          </h1>
          {!sent && (
            <p className="text-sm sm:text-base color-primary-details">
              {t('forgotPassword.subtitle')}
            </p>
          )}
        </div>

        {sent ? (
          <div className="flex flex-col items-center gap-4 px-2 sm:px-0 text-center">
            <div className="rounded-full bg-teal-50 p-4 dark:bg-teal-950/30">
              <Mail className="h-8 w-8 text-[#268596]" />
            </div>
            <div className="flex flex-col gap-2">
              <p className="font-medium text-sm color-primary-details">
                {t('forgotPassword.sentTitle')}
              </p>
              <p className="text-sm color-primary-details opacity-80">
                {t('forgotPassword.sentMessage')}
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4 px-2 sm:px-0">
            <Input
              label={t('forgotPassword.emailLabel')}
              type="email"
              placeholder={t('forgotPassword.emailPlaceholder')}
              id="forgot-email"
              autoComplete="email"
              {...register('email')}
              error={errors.email?.message}
              disabled={isLoading}
            />
            <Button
              type="submit"
              size="lg"
              className="w-full mt-2"
              disabled={isLoading}
            >
              {isLoading ? t('forgotPassword.loading') : t('forgotPassword.submitButton')}
            </Button>
          </form>
        )}

        <p className="text-center text-sm color-primary-details">
          <Link
            href="/login"
            className="font-medium hover:text-[var(--color-primary-hover)] hover:underline"
          >
            {t('forgotPassword.backToLogin')}
          </Link>
        </p>
      </CardBody>
    </Card>
  );
}
