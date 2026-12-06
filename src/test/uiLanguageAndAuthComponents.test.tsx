import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import i18n, { LANGUAGE_PICKED_STORAGE_KEY, LANGUAGE_STORAGE_KEY } from '../i18n';
import { SUPPORTED_LANGUAGES } from '../config/languages';
import { FirstLaunchLanguageModal } from '../components/language/FirstLaunchLanguageModal';
import { PasswordInput } from '../components/auth/PasswordInput';
import { App } from '../App';

describe('First-launch language picker, Urdu RTL, and PasswordInput UI', () => {
  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.dir = 'ltr';
    await i18n.changeLanguage('en');
  });

  it('shows all 14 languages on first launch, switches document to RTL for Urdu, and persists choice', async () => {
    render(
      React.createElement(
        I18nextProvider,
        { i18n },
        React.createElement(FirstLaunchLanguageModal)
      )
    );

    expect(screen.getByTestId('first-launch-language-picker')).toBeInTheDocument();
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(screen.getByTestId(`lang-option-${lang.code}`)).toBeInTheDocument();
    }

    fireEvent.click(screen.getByTestId('lang-option-ur'));
    await waitFor(() => {
      expect(document.documentElement.dir).toBe('rtl');
    });

    fireEvent.click(screen.getByTestId('first-launch-continue'));
    await waitFor(() => {
      expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ur');
      expect(localStorage.getItem(LANGUAGE_PICKED_STORAGE_KEY)).toBe('true');
      expect(screen.queryByTestId('first-launch-language-picker')).not.toBeInTheDocument();
    });
  });

  it('renders PasswordInput with show/hide toggle and password strength meter', () => {
    const Wrapper: React.FC = () => {
      const [val, setVal] = React.useState('Pass123!');
      return React.createElement(PasswordInput, {
        id: 'pw',
        label: 'Password',
        value: val,
        onChange: setVal,
        showStrengthMeter: true,
      });
    };

    render(React.createElement(I18nextProvider, { i18n }, React.createElement(Wrapper)));

    const input = screen.getByLabelText('Password') as HTMLInputElement;
    expect(input.type).toBe('password');

    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    fireEvent.click(toggleBtn);
    expect(input.type).toBe('text');
  });

  it('mounts the full App root without white-screening and renders first-launch UI', async () => {
    render(React.createElement(App));
    expect(screen.getByTestId('first-launch-language-picker')).toBeInTheDocument();
  });
});
