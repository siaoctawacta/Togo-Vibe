import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { eraseAll, KEYS, loadJSON } from '../state/storage';

// Signing out is two steps: end the session, then wipe the person's data from the phone.
// A mark is stored before the first and removed by the wipe, so an app killed in between
// finishes the job at its next launch instead of keeping someone's data.

export async function markSigningOut(): Promise<void> {
  await AsyncStorage.setItem(KEYS.signingOut, 'true');
}

export async function clearSigningOut(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.signingOut);
}

const readSigningOut = () => loadJSON<boolean>(KEYS.signingOut, false);

/**
 * False until a sign-out left unfinished by the last run has been finished (session ended,
 * phone wiped). App.tsx shows nothing of the app before, so no data is read or shown first.
 */
export function useFinishedSignOut(): boolean {
  const { status, signOut } = useAuth();
  const [finished, setFinished] = useState(false);
  const started = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // The session must be known first: whether there is one to end.
    if (status === 'loading' || started.current) return;
    started.current = true;
    void (async () => {
      if (await readSigningOut()) {
        // Its sign-out never got through, or never ran: end it now (nothing left to send).
        if (status === 'signedIn') await signOut().catch(() => {});
        // Nothing is mounted yet, so the stored copy is all there is to wipe.
        await eraseAll();
        await clearSigningOut().catch(() => {});
      }
      if (mounted.current) setFinished(true);
    })();
  }, [status, signOut]);

  return finished;
}
