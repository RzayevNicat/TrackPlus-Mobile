import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/api/errors';
import { useGroupDetailQuery, useGroupQuestionsQuery } from '@/api/groupQueries';
import { QuestionState, groupByBatch, type MyGroupQuestionItemDTO, type QuestionStateDTO } from '@/api/questions';
import { AnswerForm } from '@/components/groups/AnswerForm';
import { CollapsibleCalendar } from '@/components/groups/CollapsibleCalendar';
import { GroupInfoCard } from '@/components/groups/GroupInfoCard';
import { QuestionRow } from '@/components/groups/QuestionRow';
import { Button, KeyboardScrollView } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateKey, toDateKey, todayKey } from '@/utils/format';

/**
 * Qrup detalı: yuxarıda qrup məlumatı, altında təqvim (qrupun başlanğıcından bu günə qədər),
 * seçilmiş günün sualları. Aktiv qrupda keçmiş buraxılmış suallara da cavab vermək olar; deaktiv qrup yalnız oxunur.
 */
export default function GroupDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const id = groupId ?? '';

  const header = useGroupDetailQuery(id);
  const questionsQuery = useGroupQuestionsQuery(id);
  const [picked, setPicked] = useState<string | null>(null);

  const info = header.data;
  const data = questionsQuery.data;
  const questions = useMemo(() => data?.questions ?? [], [data]);
  const name = info?.name ?? data?.groupName ?? 'Qrup';
  const loaded = !!(info ?? data);
  const status = info?.status ?? data?.status;
  const canAnswer = loaded && (info?.isCurrent ?? data?.isCurrent ?? false);

  const { byDate, marks } = useMemo(() => {
    const byDate: Record<string, MyGroupQuestionItemDTO[]> = {};
    const marks: Record<string, QuestionStateDTO[]> = {};
    for (const q of questions) {
      const key = toDateKey(q.dueDate);
      if (!key) continue;
      (byDate[key] ??= []).push(q);
      if (q.state) (marks[key] ??= []).push(q.state);
    }
    return { byDate, marks };
  }, [questions]);

  // Seçilə bilən aralıq: qrupun başlanğıcından bu günə (və ya qrup bitibsə bitmə gününə) qədər
  const today = todayKey();
  const earliestQuestion = Object.keys(byDate).sort()[0];
  const startKey = toDateKey(info?.activeFrom ?? data?.activeFrom) ?? earliestQuestion ?? today;
  const endKey = toDateKey(info?.activeTo ?? data?.activeTo);
  const maxKey = endKey && endKey < today ? endKey : today;
  const hasRange = startKey <= maxKey;
  // Daxil olanda avtomatik bu günün (qrup bitibsə son günün) sualları göstərilir
  const selected = picked ?? (hasRange ? maxKey : null);
  const dayQuestions = selected ? (byDate[selected] ?? []) : [];
  // Ezamiyyət boyu sualın sətri ezamiyyətin bitmə gününə düşür (gələcəkdə): təqvimdə seçilə bilmir, ayrıca göstərilir
  const tripQuestions = useMemo(
    () => questions.filter((q) => (toDateKey(q.dueDate) ?? '') > today),
    [questions, today],
  );

  const renderQuestion = (q: MyGroupQuestionItemDTO) => {
    const state = q.state?.value;
    // Cavab formu yalnız backend icazə verəndə (canAnswer) və aktiv qrupda; cavablanmış sətir bir dəfə cavablanır
    const showForm = canAnswer && q.canAnswer === true && state !== QuestionState.Answered;
    const tripOver = state === QuestionState.Missed && q.canAnswer === false;
    return (
      <QuestionRow
        key={q.occurrenceId}
        question={q}
        footer={
          showForm ? (
            <AnswerForm groupId={id} occurrenceId={q.occurrenceId} late={state === QuestionState.Missed} />
          ) : tripOver ? (
            <Text style={[styles.message, { color: theme.textMuted, textAlign: 'left' }]}>
              Ezamiyyət başa çatıb: bu suala cavab vermək mümkün deyil.
            </Text>
          ) : undefined
        }
      />
    );
  };

  const renderBatches = (list: MyGroupQuestionItemDTO[]) =>
    groupByBatch(list).map((batch) => (
      <View key={batch.name ?? ''} style={styles.batch}>
        {!!batch.name && (
          <View style={styles.batchHead}>
            <Ionicons name="albums-outline" size={15} color={theme.textMuted} />
            <Text style={[styles.batchName, { color: theme.textMuted }]}>{batch.name}</Text>
          </View>
        )}
        {batch.questions.map(renderQuestion)}
      </View>
    ));

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/user/groups'));
  const refetchAll = () => {
    void header.refetch();
    void questionsQuery.refetch();
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={styles.topBar}>
        <Pressable onPress={goBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Geri">
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </Pressable>
        <Text style={[styles.title, { color: theme.title }]} numberOfLines={1}>
          {name}
        </Text>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <KeyboardScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={questionsQuery.isRefetching}
              onRefresh={refetchAll}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
        >
          {header.isPending && questionsQuery.isPending ? (
            <ActivityIndicator size="large" color={theme.accent} style={styles.center} />
          ) : !loaded ? (
            <View style={styles.center}>
              <Text style={[styles.message, { color: theme.danger }]}>
                {getErrorMessage(questionsQuery.error ?? header.error)}
              </Text>
              <Button title="Yenidən cəhd et" onPress={refetchAll} />
            </View>
          ) : (
            <>
              {info && <GroupInfoCard group={info} />}

              {!canAnswer && (
                <View style={[styles.banner, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>
                  <Ionicons name="lock-closed-outline" size={16} color={theme.textMuted} />
                  <Text style={[styles.bannerText, { color: theme.textMuted }]}>
                    {status === 'Finished'
                      ? 'Bu qrup bitib'
                      : status === 'Activated'
                        ? 'Qrupun dövrü hazırda davam etmir'
                        : 'Bu qrup aktiv deyil'}
                    : suallara yalnız baxmaq olar, cavab vermək mümkün deyil.
                  </Text>
                </View>
              )}

              {hasRange ? (
                <CollapsibleCalendar
                  minKey={startKey}
                  maxKey={maxKey}
                  selected={selected}
                  onSelect={setPicked}
                  marks={marks}
                />
              ) : (
                <Text style={[styles.message, { color: theme.textMuted }]}>Qrup hələ başlamayıb</Text>
              )}

              {selected && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: theme.title }]}>
                    {formatDateKey(selected)}
                    {selected === today ? ' · Bu gün' : ''}
                  </Text>

                  {questionsQuery.isError && !data ? (
                    <View style={styles.center}>
                      <Text style={[styles.message, { color: theme.danger }]}>
                        {getErrorMessage(questionsQuery.error)}
                      </Text>
                      <Button title="Yenidən cəhd et" onPress={() => questionsQuery.refetch()} />
                    </View>
                  ) : questionsQuery.isPending ? (
                    <ActivityIndicator color={theme.accent} />
                  ) : dayQuestions.length === 0 ? (
                    <Text style={[styles.message, { color: theme.textMuted }]}>Bu tarix üçün sual yoxdur</Text>
                  ) : (
                    renderBatches(dayQuestions)
                  )}
                </View>
              )}

              {tripQuestions.length > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: theme.title }]}>
                    Ezamiyyət sualı (son tarix: {formatDateKey(toDateKey(tripQuestions[0].dueDate) ?? today)})
                  </Text>
                  {renderBatches(tripQuestions)}
                </View>
              )}
            </>
          )}
        </KeyboardScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  title: { flex: 1, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  content: { padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xxl, gap: spacing.lg },
  center: { marginTop: spacing.xl, gap: spacing.lg },
  message: { fontSize: 14.5, textAlign: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  bannerText: { flex: 1, fontSize: 13, lineHeight: 18 },
  section: { gap: spacing.md },
  batch: { gap: spacing.md },
  batchHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  batchName: { flex: 1, fontSize: 13.5, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
});
