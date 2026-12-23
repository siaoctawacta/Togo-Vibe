import { useNavigation } from '@react-navigation/native';
import { useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import type { CodeChannel } from '../../auth/backend';
import { authErrorMessage } from '../../components/auth/AuthUI';
import { useI18n } from '../../i18n/I18nProvider';

/**
 * Sends a sign-in code and opens the Code screen. A second tap while a send is in flight does
 * nothing (the ref is set before any re-render could disable the button).
 */
export function useSendCode() {
  const { sendCode } = useAuth();
  const { t } = useI18n();
  const navigation = useNavigation();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (channel: CodeChannel, target: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await sendCode(channel, target);
      navigation.navigate('Code', { channel, target });
    } catch (e) {
      setError(authErrorMessage(t, e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return { send, busy, error, clearError: () => setError(null) };
}
