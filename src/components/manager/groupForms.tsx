import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getErrorMessage } from '@/api/errors';
import { groupDetailKey, managerKeys, useGroupCandidatesQuery, useManagerMutation } from '@/api/manager/queries';
import { groupsApi } from '@/api/manager/service';
import type { ShiftBody, TrackingGroup, TrackingGroupActivate, TrackingGroupPeriodUpdate } from '@/api/manager/types';
import { Button, FieldLabel, TextField, confirmAction, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { TIME_REGEX, addDays, bakuDateKey, toApiDateTime } from '@/utils/bakuTime';
import { formatDateTime, toMinuteKey } from '@/utils/format';
import { isGroupStarted } from '@/utils/groupStatus';
import { fullName, parseInterval, required, validateInterval } from '@/utils/person';
import { groupPendingShiftLabel, groupShiftLabel } from '@/utils/shift';

import { InfoRow, Notice } from './common';
import { DateTimeField } from './DateField';
import { MultiSelectField } from './Select';
import { Sheet } from './Sheet';
import { ShiftField, useShiftInput } from './ShiftField';

const GROUP_CHANGES = [managerKeys.groups, managerKeys.locations, managerKeys.batches];

/** Üzv seçimi; `exclude` artıq qrupda olanlardır */
const useMemberSelection = ({ exclude, enabled }: { exclude?: Set<string>; enabled?: boolean } = {}) => {
  const [selected, setSelected] = useState<string[]>([]);
  const source = useGroupCandidatesQuery(enabled);
  const options = source.data
    ?.filter((u) => !exclude?.has(u.id))
    .map((u) => ({ value: u.id, label: fullName(u) }));
  // Siyahı yenilənəndə artıq uyğun olmayan işçi görünməz şəkildə seçimdə qalıb göndərilməsin
  const values = options ? selected.filter((id) => options.some((o) => o.value === id)) : selected;
  return { values, field: { options, source, values, onChange: setSelected } };
};

const INTERVAL_HELP = 'Lokasiyanın neçə dəqiqədən bir göndəriləcəyi (1–1440 dəqiqə).';

function IntervalField({
  value,
  onChange,
  error,
  hint,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  hint?: string;
}) {
  return (
    <TextField
      label="İzləmə intervalı (dəqiqə)"
      help={hint ? `${INTERVAL_HELP} ${hint}.` : INTERVAL_HELP}
      value={value}
      onChangeText={(t) => onChange(t.replace(/\D/g, ''))}
      keyboardType="number-pad"
      maxLength={4}
      error={error}
    />
  );
}

/** Qrup yaratmaq və ya (group verilibsə) ad və açıqlamanı dəyişmək */
export function GroupFormSheet({ group, onClose }: { group?: TrackingGroup; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const { values: memberIds, field: membersField } = useMemberSelection({ enabled: !group });
  const [interval, setInterval] = useState('15');
  const { shift, error: shiftError, field: shiftField } = useShiftInput(null);
  const [submitted, setSubmitted] = useState(false);
  const mutation = useManagerMutation(
    () => {
      const base = { name: name.trim(), description: description.trim() || null };
      return group
        ? groupsApi.update(group.id, base)
        : groupsApi.create({ ...base, memberIds, intervalMinutes: parseInterval(interval), ...(shift && { shift }) });
    },
    GROUP_CHANGES,
    group && groupDetailKey(group.id),
  );

  const nameError = required(name);
  const intervalError = group ? null : validateInterval(interval, true);
  const submit = () => {
    setSubmitted(true);
    if (nameError || intervalError || shiftError) return;
    mutation.mutate(undefined, {
      onSuccess: (message) => {
        onClose();
        toast.success(message || (group ? 'Yadda saxlanıldı' : 'Qrup yaradıldı'));
      },
    });
  };

  return (
    <Sheet
      title={group ? 'Qrupu redaktə et' : 'Qrup yarat'}
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: group ? 'Yadda saxla' : 'Yarat', onPress: submit, loading: mutation.isPending }}
    >
      <TextField
        label="Qrupun adı"
        value={name}
        onChangeText={setName}
        autoCapitalize="sentences"
        error={submitted ? nameError : null}
      />
      <TextField
        label="Açıqlama"
        value={description}
        onChangeText={setDescription}
        autoCapitalize="sentences"
        multiline
      />
      {!group && (
        <>
          <MembersField field={membersField} />
          <IntervalField value={interval} onChange={setInterval} error={submitted ? intervalError : null} />
          <ShiftField
            {...shiftField}
            help="İstəyə bağlı — bütün üzvlərə tətbiq olunur. İzləmə yalnız bu saatlarda aparılır"
            error={submitted ? shiftError : null}
          />
        </>
      )}
    </Sheet>
  );
}

function MembersField({
  field,
  error,
}: {
  field: ReturnType<typeof useMemberSelection>['field'];
  error?: string | null;
}) {
  return <MultiSelectField label="Üzvlər" placeholder="İşçiləri seçin" {...field} error={error} />;
}

/** Qrupa üzv əlavə etmək */
export function AddMembersSheet({ group, onClose }: { group: TrackingGroup; onClose: () => void }) {
  const toast = useToast();
  const { values: userIds, field: membersField } = useMemberSelection({
    exclude: new Set(group.members?.map((m) => m.userId)),
  });
  const [interval, setInterval] = useState(group.intervalMinutes ? String(group.intervalMinutes) : '');
  const { shift, error: shiftError, field: shiftField } = useShiftInput(null);
  const [submitted, setSubmitted] = useState(false);
  const mutation = useManagerMutation(
    () =>
      groupsApi.addMembers(group.id, { userIds, intervalMinutes: parseInterval(interval), ...(shift && { shift }) }),
    GROUP_CHANGES,
  );
  const membersError = userIds.length ? null : 'Ən azı bir işçi seçin';
  const intervalError = validateInterval(interval, true);
  const submit = () => {
    setSubmitted(true);
    if (membersError || intervalError || shiftError) return;
    mutation.mutate(undefined, {
      onSuccess: (message) => {
        onClose();
        toast.success(message || 'Üzvlər əlavə edildi');
      },
    });
  };
  return (
    <Sheet
      title="Üzv əlavə et"
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: 'Əlavə et', onPress: submit, loading: mutation.isPending }}
    >
      <MembersField field={membersField} error={submitted ? membersError : null} />
      <IntervalField
        value={interval}
        onChange={setInterval}
        hint="Boş qalsa qrupun intervalı tətbiq olunur"
        error={submitted ? intervalError : null}
      />
      <ShiftField
        {...shiftField}
        help="İstəyə bağlı — boş qalsa və bütün üzvlərin iş saatı eynidirsə, qrupun iş saatı tətbiq olunur"
        error={submitted ? shiftError : null}
      />
    </Sheet>
  );
}

/**
 * Başlama və bitmə (Bakı vaxtı): backend-ə də yerli vaxtla gedir, UTC-yə çevrilmir.
 * Tarixlər ən tez sabahdan seçilə bilər (backend: 925).
 */
const usePeriod = (initial: { fromKey: string | null; fromTime: string; toKey: string | null; toTime: string }) => {
  const [tomorrow] = useState(() => addDays(bakuDateKey(), 1));
  const [fromKey, setFromKey] = useState(initial.fromKey);
  const [fromTime, setFromTime] = useState(initial.fromTime);
  const [toKey, setToKey] = useState(initial.toKey);
  const [toTime, setToTime] = useState(initial.toTime);

  const from = fromKey && TIME_REGEX.test(fromTime) ? toApiDateTime(fromKey, fromTime) : null;
  const to = toKey && TIME_REGEX.test(toTime) ? toApiDateTime(toKey, toTime) : null;
  return {
    from,
    to,
    fromError: from ? null : 'Başlama tarixini və saatını (HH:mm) daxil edin',
    toError: !to
      ? 'Bitmə tarixini və saatını (HH:mm) daxil edin'
      : from && to <= from
        ? 'Bitmə vaxtı başlamadan sonra olmalıdır'
        : null,
    fromField: { label: 'Başlama', value: fromKey, onChange: setFromKey, minKey: tomorrow, time: fromTime, onChangeTime: setFromTime },
    toField: {
      label: 'Bitmə',
      value: toKey,
      onChange: setToKey,
      minKey: fromKey && fromKey > tomorrow ? fromKey : tomorrow,
      time: toTime,
      onChangeTime: setToTime,
    },
  };
};

/** Qrupu tarix aralığında aktivləşdirmək: bu müddətdə üzvlər izlənir */
export function ActivateGroupSheet({ group, onClose }: { group: TrackingGroup; onClose: () => void }) {
  const theme = useTheme();
  const toast = useToast();
  const { from, to, fromError, toError, fromField, toField } = usePeriod({
    fromKey: null,
    fromTime: '09:00',
    toKey: null,
    toTime: '18:00',
  });
  const [interval, setInterval] = useState(group.intervalMinutes ? String(group.intervalMinutes) : '');
  const { shift, error: shiftError, field: shiftField } = useShiftInput(group.shift);
  const [submitted, setSubmitted] = useState(false);
  const mutation = useManagerMutation(
    (data: TrackingGroupActivate) => groupsApi.activate(group.id, data),
    GROUP_CHANGES,
    groupDetailKey(group.id),
  );
  const intervalError = validateInterval(interval, true);

  const submit = () => {
    setSubmitted(true);
    if (!from || !to || toError || intervalError || shiftError) return;
    mutation.mutate(
      { activeFrom: from, activeTo: to, intervalMinutes: parseInterval(interval), ...(shift && { shift }) },
      {
        onSuccess: (message) => {
          onClose();
          toast.success(message || 'Qrup aktivləşdirildi');
        },
      },
    );
  };

  return (
    <Sheet
      title="Qrupu aktivləşdir"
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: 'Aktivləşdir', onPress: submit, loading: mutation.isPending }}
    >
      <Text style={[styles.note, { backgroundColor: theme.brandSoft, color: theme.text }]}>
        Suallar yeni ezamiyyətə keçmir. Qrupu aktivləşdirdikdən sonra sualları yenidən təyin edin.
      </Text>
      <DateTimeField {...fromField} error={submitted ? fromError : null} />
      <DateTimeField {...toField} error={submitted ? toError : null} />
      <IntervalField
        value={interval}
        onChange={setInterval}
        hint="Boş qalsa mövcud interval qalır"
        error={submitted ? intervalError : null}
      />
      <ShiftField
        {...shiftField}
        help="İstəyə bağlı — seçilsə bütün üzvlərin iş saatını əvəz edir, boş qalsa əvvəlki iş saatı qalır"
        error={submitted ? shiftError : null}
      />
    </Sheet>
  );
}

/** Aktiv qrupun müddətini dəyişmək. Başlamış qrupda başlama saxlanılır, yalnız bitmə uzadılır və ya qısaldılır. */
export function ChangePeriodSheet({ group, onClose }: { group: TrackingGroup; onClose: () => void }) {
  const theme = useTheme();
  const toast = useToast();
  const [started] = useState(() => isGroupStarted(group.activeFrom));
  const [fromKey, fromTime] = toMinuteKey(group.activeFrom)?.split('T') ?? ['', '09:00'];
  const [toKey, toTime] = toMinuteKey(group.activeTo)?.split('T') ?? ['', '18:00'];
  const { from, to, fromError, toError, fromField, toField } = usePeriod({
    fromKey: fromKey || null,
    fromTime,
    toKey: toKey || null,
    toTime,
  });
  const [submitted, setSubmitted] = useState(false);
  const mutation = useManagerMutation(
    (data: TrackingGroupPeriodUpdate) => groupsApi.changePeriod(group.id, data),
    GROUP_CHANGES,
    groupDetailKey(group.id),
  );

  const submit = () => {
    setSubmitted(true);
    if (!from || !to || toError) return;
    mutation.mutate(
      { activeFrom: started ? null : from, activeTo: to },
      {
        onSuccess: (message) => {
          onClose();
          toast.success(message || 'Müddət dəyişdirildi');
        },
      },
    );
  };

  return (
    <Sheet
      title="Müddəti dəyiş"
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: 'Yadda saxla', onPress: submit, loading: mutation.isPending }}
    >
      {started ? (
        <View style={styles.fixed}>
          <FieldLabel label="Başlama" help="Qrup artıq başlayıb, başlama tarixini dəyişmək olmaz" />
          <Text style={[styles.fixedValue, { color: theme.text }]}>{formatDateTime(group.activeFrom)}</Text>
        </View>
      ) : (
        <DateTimeField
          {...fromField}
          help="Başlama tarixi ən tez sabahdan seçilə bilər"
          error={submitted ? fromError : null}
        />
      )}
      <DateTimeField {...toField} error={submitted ? toError : null} />
    </Sheet>
  );
}

/** Qrupun iş saatını dəyişmək və ya silmək. Başlamış qrupda dəyişiklik sabahdan qüvvəyə minir. */
export function ShiftSheet({ group, onClose }: { group: TrackingGroup; onClose: () => void }) {
  const toast = useToast();
  const [started] = useState(() => group.status === 'Activated' && isGroupStarted(group.activeFrom));
  const { shift, error: shiftError, field } = useShiftInput(group.shift, true);
  const [submitted, setSubmitted] = useState(false);
  const mutation = useManagerMutation(
    (value: ShiftBody | null) => groupsApi.setShift(group.id, value),
    GROUP_CHANGES,
    groupDetailKey(group.id),
  );
  const pending = groupPendingShiftLabel(group);

  const save = (value: ShiftBody | null) =>
    mutation.mutate(value, {
      onSuccess: (message) => {
        onClose();
        // Qüvvəyə minmə tarixi serverin mesajındadır
        toast.success(message || (value ? 'İş saatı dəyişdirildi' : 'İş saatı silindi'));
      },
    });
  const submit = () => {
    setSubmitted(true);
    if (shift) save(shift);
  };

  return (
    <Sheet
      title="İş saatını dəyiş"
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: 'Yadda saxla', onPress: submit, loading: mutation.isPending }}
    >
      <View style={styles.current}>
        <InfoRow label="Hazırkı iş saatı:" value={groupShiftLabel(group)} />
        {!!pending && <InfoRow label="Gözləyən dəyişiklik:" value={pending} />}
      </View>
      {started && <Notice type="info" text="Qrup aktiv olduğu üçün dəyişiklik sabahdan qüvvəyə minəcək." />}
      <ShiftField {...field} help="Bütün üzvlərə tətbiq olunur" error={submitted ? shiftError : null} />
      {group.hasShift === true && (
        <Button
          title="İş saatını sil"
          variant="danger"
          disabled={mutation.isPending}
          onPress={() => confirmAction('İş saatını sil', 'Qrupun iş saatı silinsin?', () => save(null))}
          style={styles.remove}
        />
      )}
    </Sheet>
  );
}

/** Qrupun və ya (userId verilibsə) bir üzvün izləmə intervalı */
export function IntervalSheet({
  groupId,
  userId,
  title,
  initial,
  onClose,
}: {
  groupId: string;
  userId?: string;
  title: string;
  initial?: number | null;
  onClose: () => void;
}) {
  const toast = useToast();
  const [interval, setInterval] = useState(initial ? String(initial) : '');
  const [submitted, setSubmitted] = useState(false);
  const mutation = useManagerMutation(
    () => groupsApi.setInterval(groupId, Number(interval), userId),
    GROUP_CHANGES,
    groupDetailKey(groupId),
  );
  const intervalError = validateInterval(interval);
  const submit = () => {
    setSubmitted(true);
    if (intervalError) return;
    mutation.mutate(undefined, {
      onSuccess: (message) => {
        onClose();
        toast.success(message || 'İnterval dəyişdirildi');
      },
    });
  };
  return (
    <Sheet
      title={title}
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: 'Yadda saxla', onPress: submit, loading: mutation.isPending }}
    >
      <IntervalField value={interval} onChange={setInterval} error={submitted ? intervalError : null} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fixed: { marginBottom: spacing.md },
  fixedValue: { fontSize: 15.5 },
  current: { gap: spacing.xs, marginBottom: spacing.md },
  remove: { marginTop: spacing.xs },
  note: {
    fontSize: 13.5,
    lineHeight: 19,
    borderRadius: 8,
    overflow: 'hidden',
    padding: spacing.md,
    marginBottom: spacing.md,
  },
});
