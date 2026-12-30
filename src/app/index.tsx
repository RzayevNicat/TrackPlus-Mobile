import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/auth/AuthContext';

/**
 * Giriş qapısı: sessiyaya, SIMA təsdiqinə və permission-lara görə yönləndirir (yoxlanılana qədər LaunchScreen görünür).
 *
 * `<Redirect>` burada işləmir: login-dən sonra Stack.Protected login ekranını çıxarıb bu ekrana qayıdır,
 * amma qorunan ekranlar (user/moderator) həmin anda hələ açılmamış olur və yönləndirmə səssizcə
 * udulur, nəticədə boş ekran qalır. Ona görə yönləndirmə bir tick sonra edilir.
 */
export default function Index() {
  const { status, kind, user } = useAuth();
  const router = useRouter();

  const href: Href | null =
    status === 'loading'
      ? null
      : status !== 'authenticated'
        ? '/login'
        : !user?.simaVerified
          ? '/sima'
          : kind === 'moderator'
            ? '/moderator/home'
            : '/user/groups';

  useEffect(() => {
    if (!href) return;
    const timer = setTimeout(() => router.replace(href), 0);
    return () => clearTimeout(timer);
  }, [href, router]);

  return null;
}
