import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { AuthError, type CodeChannel } from '../../auth/backend';
import { formatPhone } from '../../auth/phone';
import { AuthButton, AuthPage, ErrorText, authErrorMessage } from '../../components/auth/AuthUI';
import { CODE_LENGTH, CodeInput } from '../../components/auth/CodeInput';
import { useI18n } from '../../i18n/I18nProvider';
import type { AuthStackParamList } from '../../navigation/types';

/** A new code can be asked for this long after the last one was sent. */
export const RESEND_MS = 30_000;

/** "+228 90 •• •• 56" / "a•••@b.co": enough to recognise, not enough to read over a shoulder. */
export function maskTarget(channel: CodeChannel, target: string): string {
  if (channel === 'email') {
    const at = target.indexOf('@');
    return at > 0 ? `${target[0]}•••${target.slice(at)}` : target;
  }
  const formatted = formatPhone(target);
  const space = formatted.indexOf(' ');
  if (space < 0) return formatted;
  const national = formatted.slice(space + 1);
  const count = national.replace(/\D/g, '').length;
  let seen = 0;
  const masked = national.replace(/\d/g, (d) => {
    seen += 1;
    return seen <= 2 || seen > count - 2 ? d : '•';
  });
  return `${formatted.slice(0, space)} ${masked}`;
}

/** The 6-digit code: verifies by itself once complete; resend after a countdown. */
export function CodeScreen() {
  const { channel, target } = useRoute<RouteProp<AuthStackParamList, 'Code'>>().params;
  const navigation = useNavigation();
  const { t } = useI18n();
  const c = t.auth.code;
  const { verifyCode, sendCode } = useAuth();

  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlight = useRef(false);

  // Resend countdown, from when this screen opened (the code was sent just before).
  const [deadline, setDeadline] = useState(() => Date.now() + RESEND_MS);
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((deadline - now) / 1000));
  const waiting = secondsLeft > 0;
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [waiting, deadline]);

  const verify = async (value: string) => {
    if (inFlight.current || value.length !== CODE_LENGTH) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      // On success the navigator swaps this screen for Name or the app.
      await verifyCode(channel, target, value);
    } catch (e) {
      setError(authErrorMessage(t, e));
      // A wrong or expired code is useless: empty the boxes for the next try.
      if (e instanceof AuthError && (e.code === 'invalid_code' || e.code === 'expired_code')) setCode('');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const resend = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      await sendCode(channel, target);
      setCode('');
      setNotice(c.resent);
      setDeadline(Date.now() + RESEND_MS);
      setNow(Date.now());
    } catch (e) {
      setError(authErrorMessage(t, e));
    } finally {
      inFlight.current = false;
      setResending(false);
    }
  };

  const body = (
    <View className="mt-2">
      <Text className="font-sans text-[15px] leading-[22px] text-ink-600">{c.sentBy.replace('{channel}', c.channels[channel])}</Text>
      <Text className="mt-0.5 font-sans-bold text-[16px] text-ink">{maskTarget(channel, target)}</Text>
    </View>
  );

  return (
    <AuthPage title={c.title} body={body}>
      <CodeInput
        value={code}
        onChange={(next) => {
          setCode(next);
          setError(null);
        }}
        onComplete={verify}
        autoFocus
        invalid={!!error && code === ''}
      />
      <ErrorText message={error} />
      {notice ? (
        <Text accessibilityLiveRegion="polite" className="mt-3 font-sans-semibold text-[14px] text-forest">
          {notice}
        </Text>
      ) : null}

      <View className="mt-6">
        <AuthButton label={c.verify} disabled={code.length !== CODE_LENGTH || resending} busy={busy} onPress={() => verify(code)} />
      </View>

      <View className="mt-5 flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {waiting ? (
          <Text className="py-2 font-sans-medium text-[14px] text-ink-500">{c.resendIn.replace('{s}', String(secondsLeft))}</Text>
        ) : (
          <Pressable onPress={resend} disabled={busy || resending} accessibilityRole="button" accessibilityLabel={c.resend} hitSlop={6} className="py-2">
            <Text className="font-sans-bold text-[14px] text-forest underline">{c.resend}</Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={channel === 'email' ? c.changeEmail : c.changePhone}
          hitSlop={6}
          className="py-2"
        >
          <Text className="font-sans-bold text-[14px] text-ink-600 underline">{channel === 'email' ? c.changeEmail : c.changePhone}</Text>
        </Pressable>
      </View>
    </AuthPage>
  );
}
