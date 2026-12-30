import { useLocalSearchParams } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  useAssignmentsQuery,
  useQuestionDaysQuery,
  useTrackingGroupQuery,
} from '@/api/manager/queries';
import { QuestionDayState, type QuestionAssignment, type QuestionDay } from '@/api/manager/types';
import { useAuth } from '@/auth/AuthContext';
import { BatchQuestionsSheet } from '@/components/manager/batchForms';
import {
  ActionRow,
  BackHeader,
  Card,
  CardTitle,
  GroupStatusBadge,
  IconButton,
  InfoRow,
  PagedList,
  QueryState,
  Segments,
} from '@/components/manager/common';
import { Sheet } from '@/components/manager/Sheet';
import { spacing, type Theme } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateTime } from '@/utils/format';
import { NO_SHIFT, pendingShiftLabel, shiftLabel } from '@/utils/shift';

/** Bu uzunluqdan böyük sual və cavab qısaldılır, "Daha çox" ilə tam mətn açılır */
const TEXT_PREVIEW_LENGTH = 60;
const ANSWER_PREVIEW_LENGTH = 15;

const shorten = (text: string | null | undefined, max: number) =>
  text && text.length > max ? `${text.slice(0, max).trimEnd()}…` : text || '—';

/** Rəng status dəyərinə görədir (ad backend-in label-idir) */
const stateColor = (value: number, theme: Theme): string => {
  switch (value) {
    case QuestionDayState.Answered:
      return theme.success;
    case QuestionDayState.Late:
      return theme.warning;
    case QuestionDayState.Missed:
      return theme.danger;
    default:
      return theme.status.neutral;
  }
};

type Tab = 'assignments' | 'answers';
interface ListProps {
  filter: { TrackingGroupId: string; UserId: string };
  header: ReactElement;
}

/** Qrup üzvünün detalı: işçi məlumatı, qrupun vaxtı, ona verilən sual şablonları və cavabları */
export default function GroupMemberScreen() {
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const { groupId = '', userId = '' } = useLocalSearchParams<{ groupId: string; userId: string }>();
  const [tab, setTab] = useState<Tab>('assignments');
  const query = useTrackingGroupQuery(groupId);
  const group = query.data;
  const member = group?.members?.find((m) => m.userId === userId);
  const canQuestions = hasPermission('manage_questions');
  const interval = member?.locationUpdateIntervalMinutes;
  const filter = { TrackingGroupId: groupId, UserId: userId };

  const info = group && (
    <Card>
      <CardTitle right={<GroupStatusBadge status={group.status} />}>{group.name}</CardTitle>
      <InfoRow label="Email" value={member?.email} />
      <InfoRow label="Telefon" value={member?.phoneNumber} />
      <InfoRow label="İnterval" value={interval != null ? `Hər ${interval} dəqiqə` : null} />
      <InfoRow
        label="İş saatı"
        value={shiftLabel(member?.shift) ?? NO_SHIFT}
        note={pendingShiftLabel(member?.pendingShift)}
      />
      <InfoRow label="Qrupa əlavə edilib" value={formatDateTime(member?.addedAt)} />
      <InfoRow label="Başlama" value={formatDateTime(group.activeFrom)} />
      <InfoRow label="Bitmə" value={formatDateTime(group.activeTo)} />
    </Card>
  );
  const header = (
    <>
      {info}
      <Segments<Tab>
        items={[
          { value: 'assignments', label: 'Verilən sual şablonları' },
          { value: 'answers', label: 'Cavablar' },
        ]}
        value={tab}
        onChange={setTab}
      />
    </>
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.flex, { backgroundColor: theme.background }]}>
      <BackHeader title={member?.fullName ?? 'İşçi'} />
      {!group ? (
        <QueryState pending={query.isPending} error={query.error} onRetry={query.refetch} emptyText="Qrup tapılmadı" />
      ) : !canQuestions ? (
        <ScrollView contentContainerStyle={styles.content}>{info}</ScrollView>
      ) : tab === 'assignments' ? (
        <MemberAssignments filter={filter} header={header} />
      ) : (
        <MemberAnswers filter={filter} header={header} />
      )}
    </SafeAreaView>
  );
}

function MemberAssignments({ filter, header }: ListProps) {
  const query = useAssignmentsQuery(filter);
  const [viewing, setViewing] = useState<QuestionAssignment | null>(null);
  return (
    <>
      <PagedList
        query={query}
        header={header}
        emptyText="Sual şablonu yoxdur"
        countLabel="şablon"
        renderItem={(a) => (
          <Card>
            <CardTitle
              right={<IconButton icon="eye-outline" label="Şablonun suallarına bax" onPress={() => setViewing(a)} />}
            >
              {a.questionBatchName}
            </CardTitle>
            <InfoRow label="Kimə" value={a.fullName ?? 'Bütün qrup'} />
            <InfoRow label="Tezlik" value={a.frequency?.label} />
            <InfoRow label="Təyin edilib" value={formatDateTime(a.createdAt ?? a.assignedAt)} />
          </Card>
        )}
      />
      {viewing && (
        <BatchQuestionsSheet
          batchId={viewing.questionBatchId}
          name={viewing.questionBatchName}
          onClose={() => setViewing(null)}
        />
      )}
    </>
  );
}

/** Bütün sual günləri: cavablanan, gec cavablanan, buraxılan və gözləyən */
function MemberAnswers({ filter, header }: ListProps) {
  const theme = useTheme();
  const query = useQuestionDaysQuery(filter.TrackingGroupId, filter.UserId);
  const [open, setOpen] = useState<QuestionDay | null>(null);
  return (
    <>
      <PagedList
        query={query}
        header={header}
        emptyText="Cavab yoxdur"
        countLabel="gün"
        renderItem={(a) => (
          <Card>
            <CardTitle>{shorten(a.questionText, TEXT_PREVIEW_LENGTH)}</CardTitle>
            <InfoRow label="Cavab" value={shorten(a.answerText, ANSWER_PREVIEW_LENGTH)} />
            <InfoRow label="Sual şablonu" value={a.questionBatchName} />
            <InfoRow label="Cavab gözlənildiyi gün" value={formatDateTime(a.dueDate).slice(0, 10)} />
            <InfoRow label="Cavab verildiyi vaxt" value={formatDateTime(a.answeredAt)} />
            <InfoRow
              label="Status"
              badge
              value={a.state?.label}
              color={stateColor(a.state?.value, theme)}
              note={a.daysLate && a.daysLate > 0 ? `${a.daysLate} gün gec` : null}
            />
            {((a.answerText?.length ?? 0) > ANSWER_PREVIEW_LENGTH ||
              (a.questionText?.length ?? 0) > TEXT_PREVIEW_LENGTH) && (
              <ActionRow actions={[{ title: 'Daha çox', onPress: () => setOpen(a) }]} />
            )}
          </Card>
        )}
      />
      {open && (
        <Sheet title={open.answerText ? 'Sual və cavab' : 'Sual'} onClose={() => setOpen(null)}>
          {!!open.answeredAt && (
            <Text style={[styles.meta, { color: theme.textMuted }]}>{formatDateTime(open.answeredAt)}</Text>
          )}
          <Text style={[styles.question, { color: theme.text }]}>{open.questionText}</Text>
          {!!open.answerText && <Text style={[styles.answer, { color: theme.text }]}>{open.answerText}</Text>}
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  meta: { fontSize: 13, marginBottom: spacing.sm },
  question: { fontSize: 15.5, fontWeight: '700', lineHeight: 22, marginBottom: spacing.md },
  answer: { fontSize: 15, lineHeight: 22 },
});
