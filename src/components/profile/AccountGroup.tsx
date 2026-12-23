import { LogOut, Mail, Smartphone, UserRound, UserRoundX } from 'lucide-react-native';
import { useLayoutEffect, useRef, useState } from 'react';
import { useAfiwa } from '../../afiwa/AfiwaProvider';
import { useAuth } from '../../auth/AuthProvider';
import type { AuthUser } from '../../auth/backend';
import { formatPhone } from '../../auth/phone';
import { useI18n } from '../../i18n/I18nProvider';
import { useSync } from '../../sync/SyncProvider';
import { authErrorMessage } from '../auth/AuthUI';
import { Group, Row, notify, useConfirm } from './SettingsUI';

/** How the person signed in: an icon and what identifies them. */
function identity(user: AuthUser) {
  if (user.method === 'google') return { Icon: UserRound, label: 'Google' };
  if (user.method === 'apple') return { Icon: UserRound, label: 'Apple' };
  if (user.method === 'phone') return { Icon: Smartphone, label: formatPhone(user.phone ?? '') };
  return { Icon: Mail, label: user.email ?? '' };
}

/** Settings › Account: who is signed in, sign out, delete the account. */
export function AccountGroup() {
  const { t } = useI18n();
  const s = t.account.settings;
  const { user, deleteAccount } = useAuth();
  const { pending, signOutAndWipe } = useSync();
  const afiwa = useAfiwa();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  /** The count as it is now, not as it was when the row was pressed. */
  const unsent = useRef(pending);
  useLayoutEffect(() => {
    unsent.current = pending;
  }, [pending]);

  /** One account action at a time; anything it throws is shown. */
  const run = async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      notify(authErrorMessage(t, error));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  // Both go on after the screen is gone (signing out leaves it): nothing here needs it.
  const wipe = async (force: boolean) => {
    const result = await signOutAndWipe(force);
    // The next person starts a new conversation.
    if (result === 'done') afiwa.reset();
    return result;
  };

  const signOut = async () => {
    let ask = 0;
    await run(async () => {
      if ((await wipe(false)) === 'done') return;
      ask = unsent.current;
      // The account could not be reached, but nothing is waiting to go: nothing to lose.
      if (!ask) await wipe(true);
    });
    // Asked outside run(), so the rows work again if the person says no.
    if (!ask) return;
    const message = ask === 1 ? s.signOutUnsavedOne : s.signOutUnsaved.replace('{n}', String(ask));
    confirm(s.signOut, message, () => void run(async () => void (await wipe(true))));
  };

  const remove = () =>
    confirm(s.deleteAccount, s.deleteAccountBody, () =>
      void run(async () => {
        // Throws, with nothing changed here, when the account could not be deleted.
        await deleteAccount();
        // The session is gone already: this only empties the phone.
        await wipe(true);
      }),
    );

  if (!user) return null;
  const { Icon, label } = identity(user);
  return (
    <Group title={s.sections.account}>
      <Row Icon={Icon} label={label} />
      <Row Icon={LogOut} tone="ink" label={s.signOut} onPress={() => void signOut()} disabled={busy} chevron={false} />
      <Row Icon={UserRoundX} label={s.deleteAccount} onPress={remove} disabled={busy} danger chevron={false} />
    </Group>
  );
}
