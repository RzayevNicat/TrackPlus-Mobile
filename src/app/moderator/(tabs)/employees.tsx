import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { managerKeys, useEmployeesQuery, useManagerMutation } from '@/api/manager/queries';
import { employeesApi } from '@/api/manager/service';
import type { CompanyUser } from '@/api/manager/types';
import { useAuth } from '@/auth/AuthContext';
import { AddEmployeeSheet } from '@/components/manager/AddEmployeeSheet';
import {
  ActionRow,
  Badge,
  Card,
  CardTitle,
  IconButton,
  InfoRow,
  QueryState,
  Segments,
  TabHeader,
  confirmAction,
  usePullRefresh,
} from '@/components/manager/common';
import { TextField, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { fullName } from '@/utils/person';

type Status = 'all' | 'active' | 'inactive';

const nameOf = (u: CompanyUser) => `${fullName(u)} ${u.fatherName ?? ''}`.trim();

/** Şirkətin işçiləri. Əlavə etmək: add_employee, statusu dəyişmək: manage_employee. */
export default function EmployeesScreen() {
  const theme = useTheme();
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('manage_employee');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<Status>('all');
  const [adding, setAdding] = useState(false);
  const query = useEmployeesQuery();
  const refreshControl = usePullRefresh(query.refetch);
  const setActive = useManagerMutation(
    (u: CompanyUser) => employeesApi.setActive(u.id, !u.isActive),
    [managerKeys.employees],
  );

  // Endpoint səhifələnmir: axtarış və filtr cihazda aparılır
  const { data } = query;
  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('az');
    return (data ?? []).filter(
      (u) =>
        (status === 'all' || u.isActive === (status === 'active')) &&
        (!q ||
          [nameOf(u), u.email, u.phoneNumber, u.personalIdentificationFinCode].some((v) =>
            v?.toLocaleLowerCase('az').includes(q),
          )),
    );
  }, [data, search, status]);

  const toggle = (u: CompanyUser) => {
    const run = () =>
      setActive.mutate(u, {
        onSuccess: (message) => toast.success(message || 'Status dəyişdirildi'),
      });
    if (u.isActive) confirmAction('Deaktiv et', `${fullName(u)} deaktiv edilsin?`, run);
    else run();
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <TabHeader
        title="İşçilər"
        right={
          hasPermission('add_employee') && (
            <IconButton icon="person-add-outline" label="İşçi əlavə et" onPress={() => setAdding(true)} />
          )
        }
      />
      <View style={styles.filters}>
        <TextField
          icon="search-outline"
          placeholder="Ad, email, telefon və ya FİN"
          value={search}
          onChangeText={setSearch}
        />
        <Segments
          items={[
            { value: 'all', label: 'Hamısı' },
            { value: 'active', label: 'Aktiv' },
            { value: 'inactive', label: 'Deaktiv' },
          ]}
          value={status}
          onChange={setStatus}
        />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(u) => u.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        renderItem={({ item: u }) => (
          <Card>
            <CardTitle
              right={
                <Badge label={u.isActive ? 'Aktiv' : 'Deaktiv'} color={u.isActive ? theme.success : theme.danger} />
              }
            >
              {nameOf(u)}
            </CardTitle>
            <InfoRow label="Rol" value={u.isDirector ? 'Direktor' : u.role} />
            <InfoRow label="Email" value={u.email} />
            <InfoRow label="Telefon" value={u.phoneNumber} />
            <InfoRow label="FİN" value={u.personalIdentificationFinCode} />
            {canManage && (
              <ActionRow
                actions={[
                  {
                    title: u.isActive ? 'Deaktiv et' : 'Aktiv et',
                    danger: u.isActive,
                    onPress: () => toggle(u),
                    loading: setActive.isPending && setActive.variables?.id === u.id,
                  },
                ]}
              />
            )}
          </Card>
        )}
        ListEmptyComponent={
          <QueryState pending={query.isPending} error={query.error} onRetry={query.refetch} emptyText="İşçi yoxdur" />
        }
        ListFooterComponent={
          filtered.length ? (
            <Text style={[styles.total, { color: theme.textMuted }]}>Cəmi {filtered.length} işçi</Text>
          ) : undefined
        }
      />
      {adding && <AddEmployeeSheet onClose={() => setAdding(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  filters: { paddingHorizontal: spacing.lg },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  total: { textAlign: 'center', fontSize: 13 },
});
