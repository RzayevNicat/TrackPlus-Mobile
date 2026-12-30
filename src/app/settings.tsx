import { useRouter, type Href } from 'expo-router';
import { type ComponentProps, useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthContext';
import { BackHeader } from '@/components/manager/common';
import { SettingsRow, SettingsSection } from '@/components/SettingsRow';
import { ThemeSetting } from '@/components/ThemeSetting';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

/**
 * Hüquqi sənədlər. Məxfilik siyasəti və istifadəçi şərtləri hazır olanda ekranını `src/app/`-da yaradıb bura əlavə edin, məs.:
 *   { icon: 'shield-checkmark-outline', label: 'Məxfilik siyasəti', href: '/privacy-policy' },
 *   { icon: 'document-text-outline', label: 'İstifadəçi şərtləri', href: '/user-terms' },
 * Siyahı boşdursa bölmə görünmür. Ekran girişsiz də açılmalıdır, ona görə `_layout.tsx`-də Protected-dən kənarda qalmalıdır.
 */
const LEGAL_LINKS: { icon: ComponentProps<typeof SettingsRow>['icon']; label: string; href: Href }[] = [];

/** Ayarlar: həm profildən, həm də giriş ekranından (hesabsız) açılır */
export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { status } = useAuth();

  // Bu ekran qorunmur: açıq ikən sessiya bitsə, istifadəçi burada qalmasın, giriş qapısına qayıtsın
  const [openedWith] = useState(status);
  useEffect(() => {
    if (status !== openedWith) router.replace('/');
  }, [status, openedWith, router]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <BackHeader title="Ayarlar" fallback="/" />
      <ScrollView contentContainerStyle={styles.content}>
        <SettingsSection title="Görünüş">
          <SettingsRow icon="color-palette-outline" label="Tema" right={<ThemeSetting />} />
        </SettingsSection>

        {LEGAL_LINKS.length > 0 && (
          <SettingsSection title="Hüquqi məlumat">
            {LEGAL_LINKS.map((l, i) => (
              <SettingsRow
                key={l.label}
                divider={i > 0}
                icon={l.icon}
                label={l.label}
                onPress={() => router.push(l.href)}
              />
            ))}
          </SettingsSection>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.xl },
});
