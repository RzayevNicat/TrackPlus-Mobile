import { StyleSheet, Switch, Text, View } from 'react-native';

import { SettingsRow, SettingsSection } from '@/components/SettingsRow';
import { confirmAction } from '@/components/ui';
import { usePermissions } from '@/permissions/permissionContext';
import { STEPS, STEP_TITLES, type PermissionStep } from '@/permissions/permissions';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

const ICONS = {
  gps: 'navigate-outline',
  foreground: 'location-outline',
  background: 'moon-outline',
  battery: 'battery-half-outline',
  notifications: 'notifications-outline',
} as const satisfies Record<PermissionStep, string>;

const isLocation = (step: PermissionStep) => step === 'foreground' || step === 'background';

const disableMessage = (step: PermissionStep) =>
  step === 'battery'
    ? 'Telefonun ayarları açılacaq. Məhdudiyyət qayıtsa, tətbiq arxa fonda dayana və lokasiyanız gecikə bilər.'
    : isLocation(step)
      ? 'Telefonun ayarları açılacaq, oradan söndürün. Bunsuz lokasiya izləmə düzgün işləməyəcək.'
      : 'Telefonun ayarları açılacaq, oradan söndürün. İş saatında bunsuz tətbiq açılmır və icazələr səhifəsi göstərilir.';

/** Profildə: istifadəçinin verdiyi icazələr və vəziyyəti. Dəyişiklik telefonun öz pəncərəsində / ayarında edilir. */
export function PermissionList() {
  const theme = useTheme();
  const permissions = usePermissions();
  if (!permissions?.status) return null;
  const { status, busy, request, askLocation, openDisable } = permissions;

  const onToggle = (step: PermissionStep, on: boolean) => {
    // Lokasiya icazəsi yalnız izahatdan sonra istənilir
    if (on && isLocation(step)) askLocation();
    else if (on) void request(step);
    else
      confirmAction(`${STEP_TITLES[step]}: söndürülsün?`, disableMessage(step), () => void openDisable(step), {
        cancel: 'Ləğv et',
        confirm: 'Ayarları aç',
      });
  };

  return (
    <SettingsSection title="İcazələr">
      {STEPS.map((step, i) => {
        const { granted, skipped } = status[step];
        // Arxa fon icazəsi yalnız ön plan icazəsindən sonra soruşula bilər
        const blocked = step === 'background' && !granted && !status.foreground.granted;
        const label = skipped ? 'Yoxlanmır' : granted ? 'Aktiv' : step === 'battery' ? 'Könüllü' : 'Söndürülüb';
        return (
          <SettingsRow
            key={step}
            divider={i > 0}
            icon={ICONS[step]}
            label={STEP_TITLES[step]}
            right={
              <View style={styles.right}>
                <Text style={[styles.state, { color: theme.textMuted }]}>{label}</Text>
                <Switch
                  value={granted && !skipped}
                  disabled={busy || skipped || blocked}
                  onValueChange={(on) => onToggle(step, on)}
                  trackColor={{ true: theme.primary, false: theme.border }}
                  accessibilityLabel={STEP_TITLES[step]}
                />
              </View>
            }
          />
        );
      })}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  state: { fontSize: 13 },
});
