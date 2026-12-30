import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBuildingTypesQuery, useCompanyQuery, useMeQuery } from '@/api/manager/queries';
import { useLogoutMutation } from '@/api/queries';
import { AppMap } from '@/components/manager/AppMap';
import {
  Badge,
  Card,
  CardTitle,
  InfoRow,
  QueryState,
  TabHeader,
  confirmAction,
  openInMaps,
  usePullRefresh,
} from '@/components/manager/common';
import { EditCompanySheet, EditProfileSheet } from '@/components/manager/profileForms';
import { SettingsRow, SettingsSection } from '@/components/SettingsRow';
import { Button, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateTime } from '@/utils/format';
import { fullName } from '@/utils/person';

/** Hesab və şirkət məlumatı. Şirkəti yalnız direktor redaktə edir. */
export default function ManagerProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const toast = useToast();
  const me = useMeQuery();
  const company = useCompanyQuery();
  const buildingTypes = useBuildingTypesQuery();
  const logout = useLogoutMutation();
  const [editing, setEditing] = useState<'me' | 'company' | null>(null);
  const refreshControl = usePullRefresh(() => Promise.all([me.refetch(), company.refetch()]));

  const confirmLogout = () =>
    confirmAction('Çıxış', 'Hesabdan çıxmaq istədiyinizə əminsiniz?', () =>
      logout.mutate(undefined, {
        onSuccess: () => toast.info('Hesabdan çıxıldı'),
      }),
    );

  const m = me.data;
  const c = company.data;
  const address = c?.actualAddress;

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <TabHeader title="Profil" />
      <ScrollView contentContainerStyle={styles.content} refreshControl={refreshControl}>
        {m ? (
          <Card>
            <CardTitle right={<Badge label={m.isDirector ? 'Direktor' : 'Moderator'} color={theme.info} />}>
              {fullName(m)}
            </CardTitle>
            <InfoRow label="Ata adı" value={m.fatherName} />
            <InfoRow label="Email" value={m.email} />
            <InfoRow label="Telefon" value={m.phoneNumber} />
            <InfoRow label="ŞV" value={m.identityCardSeriesNumber} />
            <InfoRow label="FİN" value={m.personalIdentificationFinCode} />
            <Button title="Redaktə et" variant="secondary" onPress={() => setEditing('me')} style={styles.edit} />
          </Card>
        ) : (
          <View style={styles.state}>
            <QueryState pending={me.isPending} error={me.error} onRetry={me.refetch} emptyText="Məlumat yoxdur" />
          </View>
        )}

        {c ? (
          <Card>
            <CardTitle>{c.companyName}</CardTitle>
            <InfoRow label="VÖEN" value={c.voen} />
            <InfoRow label="Qeydiyyat tarixi" value={formatDateTime(c.registrationDate).slice(0, 10)} />
            <InfoRow label="Fəaliyyət sahəsi" value={c.businessActivity?.activityName} />
            <InfoRow label="Hüquqi ünvan" value={c.legalAddress} />
            <InfoRow label="Faktiki ünvan" value={address?.addressInformation} />
            <InfoRow
              label="Bina növü"
              value={buildingTypes.data?.find((b) => b.value === address?.buildingType)?.label}
            />
            <InfoRow label="Telefon" value={c.phoneNumber} />
            {address?.latitude != null && (
              <>
                <View style={styles.map}>
                  <AppMap
                    points={[
                      { id: 'company', latitude: address.latitude, longitude: address.longitude, title: c.companyName },
                    ]}
                    height={180}
                  />
                </View>
                <Button
                  title="Google Maps-də aç"
                  variant="ghost"
                  onPress={() => openInMaps(address.latitude, address.longitude)}
                />
              </>
            )}
            {m?.isDirector && (
              <Button title="Şirkəti redaktə et" variant="secondary" onPress={() => setEditing('company')} />
            )}
          </Card>
        ) : (
          !company.isPending &&
          !me.isError && (
            <View style={styles.state}>
              <QueryState
                pending={false}
                error={company.error}
                onRetry={company.refetch}
                emptyText="Şirkət məlumatı yoxdur"
              />
            </View>
          )
        )}

        <SettingsSection>
          <SettingsRow icon="settings-outline" label="Ayarlar" onPress={() => router.push('/settings')} />
        </SettingsSection>

        <View style={styles.actions}>
          <Button title="Şifrəni dəyiş" variant="secondary" onPress={() => router.push('/change-password')} />
          <Button title="Çıxış" variant="danger" onPress={confirmLogout} loading={logout.isPending} />
        </View>
      </ScrollView>
      {editing === 'me' && m && <EditProfileSheet me={m} onClose={() => setEditing(null)} />}
      {editing === 'company' && c && <EditCompanySheet company={c} onClose={() => setEditing(null)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  edit: { marginTop: spacing.xs },
  state: { marginBottom: spacing.xl },
  map: { marginTop: spacing.sm },
  actions: { gap: spacing.md, marginTop: spacing.lg },
});
