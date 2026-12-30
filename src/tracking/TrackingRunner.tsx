import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getTrackingPhase } from './trackingPhase';
import { refreshTracking } from './trackingService';

const POLL_MS = 5 * 60_000;

/**
 * Daxil olandan sonra izləməni idarə edir: my-config açılışda, icazələr veriləndə, tətbiq ön plana qayıdanda və
 * 5 dəqiqədən bir yenilənir. Başlama / bitmə anlarını trackingService özü planlaşdırır. Heç nə göstərmir.
 * @param ready lokasiya icazələri verilib
 */
export default function TrackingRunner({ ready }: { ready: boolean }) {
  useEffect(() => {
    void refreshTracking();
  }, [ready]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refreshTracking();
    });
    const timer = setInterval(() => {
      // İş saatı xaricində vaxtaşırı sorğu yoxdur: növbəti başlama anında bir oyanma planlaşdırılıb
      if (getTrackingPhase() !== 'offShift') void refreshTracking();
    }, POLL_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  return null;
}
