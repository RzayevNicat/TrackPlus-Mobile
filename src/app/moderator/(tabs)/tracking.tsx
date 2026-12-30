import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCurrentLocationsQuery, useGroupOptionsQuery, useTripGroupsQuery } from '@/api/manager/queries';
import { AppMap } from '@/components/manager/AppMap';
import { IconButton, QueryState, TabHeader, usePullRefresh } from '@/components/manager/common';
import { LocationCard, toMapPoints } from '@/components/manager/locations';
import { SelectField } from '@/components/manager/Select';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

/** İzlənən işçilərin son lokasiyası: xəritə və siyahı, aktiv qrup üzrə filtr (?groupId=... ilə açıla bilər) */
export default function TrackingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const groups = useGroupOptionsQuery(true);
  // Qrup seçilibsə yalnız onun detalı yüklənir
  const trips = useTripGroupsQuery(groupId ? [groupId] : (groups.data?.map((g) => g.id) ?? []));
  const query = useCurrentLocationsQuery(groupId);
  const refreshControl = usePullRefresh(query.refetch);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <TabHeader
        title="İzləmə"
        right={
          <IconButton
            icon="refresh"
            label="Yenilə"
            loading={query.isFetching}
            onPress={() => void query.refetch()}
          />
        }
      />
      <FlatList
        data={query.data ?? []}
        keyExtractor={(l) => l.userId}
        renderItem={({ item }) => <LocationCard location={item} trip={trips.data?.get(item.userId)} showGroup />}
        contentContainerStyle={styles.content}
        refreshControl={refreshControl}
        ListHeaderComponent={
          <>
            {/* Qruplara icazəsi olmayan moderatorda siyahı gəlməyə bilər: onda filtr göstərilmir */}
            {!groups.isError && (
              <SelectField
                label="Aktiv qrup"
                placeholder="Aktiv qrupu seçin"
                options={groups.data?.map((g) => ({ value: g.id, label: g.name }))}
                source={groups}
                value={groupId}
                onChange={(id) => router.setParams({ groupId: id })}
                clearable
              />
            )}
            <AppMap points={toMapPoints(query.data)} />
          </>
        }
        ListEmptyComponent={
          <QueryState
            pending={query.isPending}
            error={query.error}
            onRetry={query.refetch}
            emptyText="Lokasiya məlumatı yoxdur"
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
});
