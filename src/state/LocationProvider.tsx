import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LOME, type LatLng } from '../data/geo';

type Status = 'idle' | 'locating' | 'granted' | 'denied' | 'unavailable';

interface LocationValue {
  /** Where distances are measured from: the user if known, else Lomé. */
  origin: LatLng;
  isUserLocation: boolean;
  status: Status;
  /** Asks for permission (only when the user taps "Use my location"). */
  request: () => Promise<void>;
}

const LocationContext = createContext<LocationValue | null>(null);

async function readPosition(): Promise<LatLng> {
  // A recent cached fix is instant and good enough for "12 km away".
  const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
  const fix = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return { lat: fix.coords.latitude, lng: fix.coords.longitude };
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [status, setStatus] = useState<Status>('idle');

  // If permission was granted in an earlier session, use it without prompting.
  useEffect(() => {
    let cancelled = false;
    Location.getForegroundPermissionsAsync()
      .then(async (perm) => {
        if (perm.granted) {
          const pos = await readPosition();
          if (!cancelled) {
            setUserLocation(pos);
            setStatus('granted');
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const request = useCallback(async () => {
    setStatus('locating');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setStatus('denied');
        return;
      }
      setUserLocation(await readPosition());
      setStatus('granted');
    } catch {
      setStatus('unavailable');
    }
  }, []);

  const value = useMemo<LocationValue>(
    () => ({ origin: userLocation ?? LOME, isUserLocation: !!userLocation, status, request }),
    [userLocation, status, request],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocation must be used inside <LocationProvider>');
  return ctx;
}
