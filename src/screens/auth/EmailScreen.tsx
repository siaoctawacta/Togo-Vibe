import { useState } from 'react';
import { View } from 'react-native';
import { AuthButton, AuthField, AuthPage, ErrorText } from '../../components/auth/AuthUI';
import { useI18n } from '../../i18n/I18nProvider';
import { useSendCode } from './useSendCode';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The address the code goes to, or null while it cannot be one. */
export function cleanEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  return EMAIL.test(email) ? email : null;
}

/** E-mail address; a 6-digit code is sent to it. */
export function EmailScreen() {
  const { t } = useI18n();
  const e = t.auth.email;
  const [value, setValue] = useState('');
  const { send, busy, error, clearError } = useSendCode();
  const email = cleanEmail(value);
  const submit = () => {
    if (email) void send('email', email);
  };

  return (
    <AuthPage title={e.title} body={e.body}>
      <AuthField
        label={e.label}
        value={value}
        onChangeText={(text) => {
          setValue(text);
          clearError();
        }}
        placeholder={e.placeholder}
        keyboardType="email-address"
        inputMode="email"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="send"
        onSubmitEditing={submit}
        autoFocus
      />
      <ErrorText message={error} />
      <View className="mt-6">
        <AuthButton label={t.auth.send} disabled={!email} busy={busy} onPress={submit} />
      </View>
    </AuthPage>
  );
}
