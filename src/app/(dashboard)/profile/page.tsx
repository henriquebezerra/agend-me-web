'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar, Camera, ChevronDown, Eye, EyeOff, KeyRound, Pencil, Plus, Save, UserCircle2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/auth.store';
import { ROUTES } from '@/constants';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Input } from '@/components/ui/Input';
import { EstablishmentCard } from '@/components/ui/EstablishmentCard';
import { PasswordStrengthMeter } from '@/components/ui/PasswordStrengthMeter';
import establishmentService from '@/services/establishment.service';
import usuarioService from '@/services/usuario.service';
import { getUserAvatarUrl } from '@/lib/utils';
import {
  isValidEmailFormat,
  createChangePasswordSchema,
  type ChangePasswordFormData,
} from '@/lib/validations';
import type { Establishment } from '@/types/establishment';

export default function ProfilePage() {
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const login = useAuthStore((s) => s.login);

  const [establishments, setEstablishments] = useState<Establishment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isEditMode, setIsEditMode] = useState(false);
  const [editNome, setEditNome] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [isPasswordSectionOpen, setIsPasswordSectionOpen] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  const emailInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const changePasswordSchema = useMemo(() => createChangePasswordSchema(t), [t]);
  const {
    register: registerPwd,
    handleSubmit: handleSubmitPwd,
    formState: { errors: pwdErrors },
    watch: watchPwd,
    reset: resetPwd,
  } = useForm<ChangePasswordFormData>({
    resolver: zodResolver(changePasswordSchema),
  });
  const novaSenha = watchPwd('novaSenha');

  useEffect(() => {
    establishmentService.getMyEstablishments()
      .then(setEstablishments)
      .catch((err: Error) => setError(err.message ?? t('profile.errorLoading')))
      .finally(() => setIsLoading(false));
  }, [t]);

  const handleCancelEdit = () => {
    setIsEditMode(false);
    setAvatarFile(null);
    setAvatarPreview(null);
  };

  const handleEnterEdit = () => {
    setEditNome(user?.nome ?? '');
    setEditEmail(user?.email ?? '');
    setAvatarFile(null);
    setAvatarPreview(null);
    setIsEditMode(true);
    setTimeout(() => emailInputRef.current?.focus(), 0);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    if (!user) return;
    setIsSaving(true);
    if (!isValidEmailFormat(editEmail)) {
      toast.error(t('validation.emailInvalid'));
      setIsSaving(false);
      return;
    }
    try {
      const updated = await usuarioService.update({ nome: editNome, email: editEmail.trim() });
      let merged = { ...user, ...updated };
      login(merged);

      if (avatarFile) {
        try {
          const avatarUpdated = await usuarioService.uploadAvatar(avatarFile);
          merged = { ...merged, avatar: avatarUpdated.avatar };
          setUser(merged);
        } catch {
          toast.error(t('profile.errorUploadingAvatar'));
          return;
        }
      }

      setIsEditMode(false);
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : t('profile.errorSavingProfile'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePasswordSection = () => {
    if (isPasswordSectionOpen) {
      resetPwd();
      setShowCurrentPwd(false);
      setShowNewPwd(false);
      setShowConfirmPwd(false);
    }
    setIsPasswordSectionOpen((prev) => !prev);
  };

  const handleChangePassword = async (data: ChangePasswordFormData) => {
    setIsChangingPassword(true);
    try {
      await usuarioService.changePassword({
        senhaAtual: data.senhaAtual,
        novaSenha: data.novaSenha,
      });
      toast.success(t('changePassword.successToast'));
      resetPwd();
      setIsPasswordSectionOpen(false);
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : t('changePassword.errorDefault'));
    } finally {
      setIsChangingPassword(false);
    }
  };

  const currentAvatarUrl = user?.avatar ? getUserAvatarUrl(user.avatar) : null;
  const displayAvatar = avatarPreview ?? currentAvatarUrl;

  return (
    <div className="flex flex-col gap-6 max-w-2xl mx-auto">
      <Card className="relative">
        {/* Botão editar/cancelar — canto inferior esquerdo */}
        <div className="absolute bottom-0 left-0">
          <IconButton
            icon={isEditMode ? <X className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
            tooltip={t(isEditMode ? 'profile.cancelEditProfile' : 'profile.editProfile')}
            tooltipSide="right"
            className="h-12 w-12 rounded-none rounded-bl-2xl"
            onClick={isEditMode ? handleCancelEdit : handleEnterEdit}
          />
        </div>

        {/* Botão salvar — canto inferior direito */}
        <div className="absolute bottom-0 right-0">
          <IconButton
            icon={
              isSaving
                ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                : <Save className="h-4 w-4" />
            }
            tooltip={t('profile.saveProfile')}
            tooltipSide="left"
            className="h-12 w-12 rounded-none rounded-br-2xl"
            disabled={!isEditMode || isSaving}
            onClick={handleSave}
          />
        </div>

        <CardBody className="flex flex-col items-center gap-4 py-8 pb-16 text-center">
          {/* Avatar */}
          {isEditMode ? (
            <div className="relative h-24 w-24">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="relative flex h-24 w-24 items-center justify-center rounded-full ring-4 ring-[#268596]/20 overflow-hidden border-2 border-dashed border-[#268596]/40 hover:border-[#268596] transition-colors"
              >
                {displayAvatar ? (
                  <>
                    <img src={displayAvatar} alt={user?.nome} className="h-full w-full object-cover" />
                    <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/30 opacity-0 hover:opacity-100 transition-opacity">
                      <Camera className="h-6 w-6 text-white" />
                    </div>
                  </>
                ) : (
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-[#268596]/10">
                    <Camera className="h-10 w-10 text-[#268596]" strokeWidth={1.5} />
                  </div>
                )}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>
          ) : displayAvatar ? (
            <img
              src={displayAvatar}
              alt={user?.nome}
              className="h-24 w-24 rounded-full object-cover ring-4 ring-[#268596]/20"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#268596]/10 ring-4 ring-[#268596]/20">
              <UserCircle2 className="h-14 w-14 text-[#268596]" strokeWidth={1.5} />
            </div>
          )}

          {/* Nome e email */}
          {isEditMode ? (
            <div className="flex flex-col gap-2 w-full max-w-xs">
              <input
                value={editNome}
                onChange={(e) => setEditNome(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-1 text-center text-2xl font-bold text-token-primary focus:outline-none focus:ring-2 focus:ring-[#268596] focus:border-transparent dark:border-slate-600"
              />
              <input
                ref={emailInputRef}
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                type="email"
                className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-1 text-center text-sm text-token-muted focus:outline-none focus:ring-2 focus:ring-[#268596] focus:border-transparent dark:border-slate-600"
              />
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-bold text-token-primary">
                {user?.nome ?? '—'}
              </h1>
              <p className="text-sm text-token-muted">
                {user?.email ?? '—'}
              </p>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Seção Trocar senha */}
      <Card>
        <CardBody className="flex flex-col gap-4 py-4">
          <button
            type="button"
            onClick={handleTogglePasswordSection}
            aria-expanded={isPasswordSectionOpen}
            aria-controls="change-password-form"
            className="flex min-h-11 w-full items-center justify-between text-left"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-token-brand" strokeWidth={1.5} />
              <div className="flex flex-col">
                <span className="text-base font-semibold text-token-primary">
                  {t('changePassword.title')}
                </span>
                {!isPasswordSectionOpen && (
                  <span className="text-xs text-token-muted">
                    {t('changePassword.subtitle')}
                  </span>
                )}
              </div>
            </div>
            <ChevronDown
              className={`h-5 w-5 text-token-muted transition-transform duration-200 ${
                isPasswordSectionOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isPasswordSectionOpen && (
            <form
              id="change-password-form"
              onSubmit={handleSubmitPwd(handleChangePassword)}
              noValidate
              className="flex flex-col gap-4"
            >
              <Input
                label={t('changePassword.currentPasswordLabel')}
                type={showCurrentPwd ? 'text' : 'password'}
                placeholder={t('changePassword.currentPasswordPlaceholder')}
                id="change-password-current"
                autoComplete="current-password"
                {...registerPwd('senhaAtual')}
                error={pwdErrors.senhaAtual?.message}
                disabled={isChangingPassword}
                rightAddon={
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={t(showCurrentPwd ? 'changePassword.hidePassword' : 'changePassword.showPassword')}
                    onClick={() => setShowCurrentPwd((v) => !v)}
                    className="flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    {showCurrentPwd
                      ? <EyeOff className="h-4 w-4" />
                      : <Eye className="h-4 w-4" />
                    }
                  </button>
                }
              />

              <Input
                label={t('changePassword.newPasswordLabel')}
                type={showNewPwd ? 'text' : 'password'}
                placeholder={t('changePassword.newPasswordPlaceholder')}
                id="change-password-new"
                autoComplete="new-password"
                {...registerPwd('novaSenha')}
                error={pwdErrors.novaSenha?.message}
                disabled={isChangingPassword}
                rightAddon={
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={t(showNewPwd ? 'changePassword.hidePassword' : 'changePassword.showPassword')}
                    onClick={() => setShowNewPwd((v) => !v)}
                    className="flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    {showNewPwd
                      ? <EyeOff className="h-4 w-4" />
                      : <Eye className="h-4 w-4" />
                    }
                  </button>
                }
              />

              <PasswordStrengthMeter password={novaSenha ?? ''} />

              <Input
                label={t('changePassword.confirmNewPasswordLabel')}
                type={showConfirmPwd ? 'text' : 'password'}
                placeholder={t('changePassword.confirmNewPasswordPlaceholder')}
                id="change-password-confirm"
                autoComplete="new-password"
                {...registerPwd('confirmaNovaSenha')}
                error={pwdErrors.confirmaNovaSenha?.message}
                disabled={isChangingPassword}
                rightAddon={
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={t(showConfirmPwd ? 'changePassword.hidePassword' : 'changePassword.showPassword')}
                    onClick={() => setShowConfirmPwd((v) => !v)}
                    className="flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    {showConfirmPwd
                      ? <EyeOff className="h-4 w-4" />
                      : <Eye className="h-4 w-4" />
                    }
                  </button>
                }
              />

              <p className="text-xs text-token-muted">
                {t('changePassword.otherSessionsWarning')}
              </p>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  className="flex-1"
                  onClick={handleTogglePasswordSection}
                  disabled={isChangingPassword}
                >
                  {t('changePassword.cancel')}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="flex-1"
                  disabled={isChangingPassword}
                >
                  {isChangingPassword
                    ? t('changePassword.loading')
                    : t('changePassword.submitButton')}
                </Button>
              </div>
            </form>
          )}
        </CardBody>
      </Card>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-token-primary">
            {t('profile.myEstablishments')}
          </h2>
          <div className="group/add relative">
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              className="cursor-pointer"
              tooltip={t('profile.addEstablishmentTooltip')}
              tooltipSide="top"
              onClick={() => router.push(ROUTES.NEW_ESTABLISHMENT)}
            >
              {t('profile.addEstablishment')}
            </Button>
          </div>
        </div>

        {isLoading && (
          <div className="flex justify-center py-16">
            <Calendar className="h-8 w-8 text-token-brand animate-spin" strokeWidth={1.5} />
          </div>
        )}

        {!isLoading && error && (
          <div className="rounded-xl border border-red-200 bg-red-50/90 p-3 text-sm text-red-700 dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}

        {!isLoading && !error && establishments.length === 0 && (
          <EmptyState
            icon={<Calendar className="h-12 w-12 text-token-brand color-primary-details" strokeWidth={1.5} />}
            title={t('profile.emptyEstablishmentsTitle')}
            subtitle={t('profile.emptyEstablishmentsSubtitle')}
          />
        )}

        {!isLoading && !error && establishments.map((establishment) => (
          <EstablishmentCard
            key={establishment.id}
            establishment={establishment}
            onDelete={() => setEstablishments((prev) => prev.filter((e) => e.id !== establishment.id))}
          />
        ))}
      </div>
    </div>
  );
}
