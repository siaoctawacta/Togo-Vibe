import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { AuthButton, AuthField, AuthPage, ErrorText, authErrorMessage } from '../../components/auth/AuthUI';
import { useI18n } from '../../i18n/I18nProvider';
import { useCarriedName } from '../../sync/SyncProvider';

export const NAME_MAX = 40;

/** Last step of a first sign-in: the first name. There is no way back; the account exists now. */
export function NameScreen() {
  const { t } = useI18n();
  const n = t.auth.name;
  const { setName } = useAuth();
  // The name given on this phone before the account, when it could not be saved to it.
  const carried = useCarriedName();
  const [value, setValue] = useState(carried);
  const typed = useRef(false);
  useEffect(() => {
    if (carried && !typed.current) setValue(carried);
  }, [carried]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const name = value.trim();

  const submit = async () => {
    if (!name || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      // Once saved, the navigator moves on to the app.
      await setName(name);
    } catch (e) {
      setError(authErrorMessage(t, e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <AuthPage title={n.title} body={n.body} back={false}>
      <AuthField
        label={n.label}
        value={value}
        onChangeText={(text) => {
          typed.current = true;
          setValue(text);
          setError(null);
        }}
        placeholder={n.placeholder}
        maxLength={NAME_MAX}
        autoCapitalize="words"
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="done"
        onSubmitEditing={submit}
        autoFocus
      />
      <ErrorText message={error} />
      <View className="mt-6">
        <AuthButton label={n.continue} disabled={!name} busy={busy} onPress={submit} />
      </View>
    </AuthPage>
  );
}
