import React from 'react';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '../../components/layout/AuthShell';
import { AuthCredentialsForm } from '../../components/auth/AuthCredentialsForm';

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <AuthShell title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <AuthCredentialsForm mode="login" />
    </AuthShell>
  );
};
