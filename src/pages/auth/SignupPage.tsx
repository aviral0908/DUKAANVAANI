import React from 'react';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '../../components/layout/AuthShell';
import { AuthCredentialsForm } from '../../components/auth/AuthCredentialsForm';

export const SignupPage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <AuthShell title={t('auth.signupTitle')} subtitle={t('auth.signupSubtitle')}>
      <AuthCredentialsForm mode="signup" />
    </AuthShell>
  );
};
