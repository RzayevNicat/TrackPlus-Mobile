import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getErrorMessage } from '@/api/errors';
import { managerKeys, useBatchQuery, useManagerMutation } from '@/api/manager/queries';
import { batchesApi } from '@/api/manager/service';
import type { BatchQuestion } from '@/api/manager/types';
import { Button, TextField, useToast } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

import { IconButton, Notice, QueryState, confirmAction } from './common';
import { Sheet } from './Sheet';

const QUESTION_PLACEHOLDER = 'Məs: Bu gün neçə müştəri ilə görüşdünüz?';

/** Şablonun sualları: nömrələnmiş siyahı */
export function BatchQuestionList({
  questions,
  renderActions,
  renderBody,
}: {
  questions: BatchQuestion[];
  /** Yoxdursa siyahı yalnız oxumaq üçündür */
  renderActions?: (question: BatchQuestion) => ReactNode;
  /** Sualın mətni yerinə göstəriləcək hissə (məs. redaktə sahəsi) */
  renderBody?: (question: BatchQuestion) => ReactNode;
}) {
  const theme = useTheme();
  if (!questions.length) return <Text style={[styles.empty, { color: theme.textMuted }]}>Sual yoxdur</Text>;
  return (
    <View style={[styles.list, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      {questions.map((q, i) => {
        const body = renderBody?.(q);
        return (
          <View key={q.id} style={[styles.item, i > 0 && { borderTopWidth: 1, borderColor: theme.border }]}>
            <View style={[styles.number, { backgroundColor: theme.brandSoft }]}>
              <Text style={[styles.numberText, { color: theme.title }]}>{i + 1}</Text>
            </View>
            <View style={styles.flex}>{body || <Text style={[styles.text, { color: theme.text }]}>{q.text}</Text>}</View>
            {!body && renderActions && <View style={styles.row}>{renderActions(q)}</View>}
          </View>
        );
      })}
    </View>
  );
}

/** Şablonun suallarına baxmaq (yalnız oxumaq üçün) */
export function BatchQuestionsSheet({ batchId, name, onClose }: { batchId: string; name: string; onClose: () => void }) {
  const query = useBatchQuery(batchId);
  return (
    <Sheet title={name} onClose={onClose}>
      {query.data ? (
        <BatchQuestionList questions={query.data.questions ?? []} />
      ) : (
        <QueryState
          pending={query.isPending}
          error={query.error}
          onRetry={query.refetch}
          emptyText="Sual yoxdur"
        />
      )}
    </Sheet>
  );
}

/** Yeni sual şablonu: ad və ən azı bir sual */
export function CreateBatchSheet({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const nextKey = useRef(1);
  const [name, setName] = useState('');
  const [questions, setQuestions] = useState([{ key: 0, text: '' }]);
  const [submitted, setSubmitted] = useState(false);
  const mutation = useManagerMutation(
    () => batchesApi.create({ name: name.trim(), questions: questions.map((q) => q.text.trim()) }),
    [managerKeys.batches],
  );
  const submit = () => {
    setSubmitted(true);
    if (!name.trim() || questions.some((q) => !q.text.trim())) return;
    mutation.mutate(undefined, {
      onSuccess: (message) => {
        onClose();
        toast.success(message || 'Şablon yaradıldı');
      },
    });
  };
  return (
    <Sheet
      title="Sual şablonu yarat"
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: 'Yarat', onPress: submit, loading: mutation.isPending }}
    >
      <TextField
        label="Şablonun adı"
        placeholder="Məs: Gündəlik hesabat"
        value={name}
        onChangeText={setName}
        autoCapitalize="sentences"
        error={submitted && !name.trim() ? 'Şablonun adını daxil edin' : null}
      />
      {questions.map((q, i) => (
        <View key={q.key} style={styles.row}>
          <View style={styles.flex}>
            <TextField
              label={`${i + 1}-ci sual`}
              placeholder={QUESTION_PLACEHOLDER}
              value={q.text}
              onChangeText={(text) => setQuestions((list) => list.map((x) => (x.key === q.key ? { ...x, text } : x)))}
              autoCapitalize="sentences"
              multiline
              error={submitted && !q.text.trim() ? 'Sualı daxil edin' : null}
            />
          </View>
          {questions.length > 1 && (
            <View style={styles.removeQuestion}>
              <IconButton
                icon="trash-outline"
                label="Sualı sil"
                danger
                onPress={() => setQuestions((list) => list.filter((x) => x.key !== q.key))}
              />
            </View>
          )}
        </View>
      ))}
      <Button
        title="+ Sual əlavə et"
        variant="secondary"
        onPress={() => {
          const key = nextKey.current++;
          setQuestions((list) => [...list, { key, text: '' }]);
        }}
      />
    </Sheet>
  );
}

/**
 * Şablonun detalı: adı dəyişmək (həmişə olar), sual əlavə etmək, dəyişmək, silmək.
 * isLocked olduqda (aktiv qrupa təyin olunub) suallar dəyişmir; son sual silinə bilməz.
 */
export function BatchDetailSheet({ batchId, onClose }: { batchId: string; onClose: () => void }) {
  const theme = useTheme();
  const toast = useToast();
  const query = useBatchQuery(batchId);
  const batch = query.data;
  // İstifadəçi yazmayıbsa serverdən gələn ad göstərilir
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [newText, setNewText] = useState('');
  const [editing, setEditing] = useState<BatchQuestion | null>(null);

  const changes = [managerKeys.batches];
  const rename = useManagerMutation((name: string) => batchesApi.rename(batchId, name), changes);
  const add = useManagerMutation((text: string) => batchesApi.addQuestion(batchId, text), changes);
  const update = useManagerMutation((q: BatchQuestion) => batchesApi.updateQuestion(batchId, q.id, q.text), changes);
  const remove = useManagerMutation((id: string) => batchesApi.removeQuestion(batchId, id), changes);
  const done = (after?: () => void) => ({
    onSuccess: (message: string) => {
      after?.();
      toast.success(message || 'Yadda saxlanıldı');
    },
  });

  if (!batch) {
    return (
      <Sheet title="Sual şablonu" onClose={onClose}>
        <QueryState
          pending={query.isPending}
          error={query.error}
          onRetry={query.refetch}
          emptyText="Şablon tapılmadı"
        />
      </Sheet>
    );
  }

  const name = nameDraft ?? batch.name;
  const locked = batch.isLocked;
  const questions = batch.questions ?? [];

  return (
    <Sheet title="Sual şablonu" onClose={onClose}>
      <TextField label="Şablonun adı" value={name} onChangeText={setNameDraft} autoCapitalize="sentences" />
      <Button
        title="Adı yadda saxla"
        disabled={!name.trim() || name.trim() === batch.name}
        loading={rename.isPending}
        onPress={() => rename.mutate(name.trim(), done(() => setNameDraft(null)))}
        style={styles.section}
      />

      {locked && (
        <Notice
          type="warning"
          text="Bu şablon aktiv qrupa təyin olunub. Qrup bitənə və ya təyinat silinənə qədər sualları əlavə etmək, dəyişmək və silmək olmaz. Şablonun adını dəyişmək olar."
        />
      )}

      <Text style={[styles.heading, { color: theme.text }]}>Suallar ({questions.length})</Text>
      <View style={styles.section}>
        <BatchQuestionList
          questions={questions}
          renderBody={(q) =>
            editing?.id === q.id && (
              <>
                <TextField
                  value={editing.text}
                  onChangeText={(text) => setEditing({ id: q.id, text })}
                  accessibilityLabel="Sual"
                  autoCapitalize="sentences"
                  multiline
                />
                <View style={styles.row}>
                  <Button title="Ləğv et" variant="secondary" onPress={() => setEditing(null)} style={styles.flex} />
                  <Button
                    title="Yadda saxla"
                    disabled={!editing.text.trim()}
                    loading={update.isPending}
                    onPress={() =>
                      update.mutate({ id: q.id, text: editing.text.trim() }, done(() => setEditing(null)))
                    }
                    style={styles.flex}
                  />
                </View>
              </>
            )
          }
          renderActions={(q) => (
            <>
              <IconButton icon="create-outline" label="Redaktə et" disabled={locked} onPress={() => setEditing(q)} />
              <IconButton
                icon="trash-outline"
                label={!locked && questions.length <= 1 ? 'Şablonun son sualı silinə bilməz' : 'Sil'}
                danger
                disabled={locked || questions.length <= 1 || remove.isPending}
                onPress={() =>
                  confirmAction('Sualı sil', 'Bu sual şablondan silinsin?', () => remove.mutate(q.id, done()))
                }
              />
            </>
          )}
        />
      </View>

      <TextField
        label="Yeni sual"
        placeholder={QUESTION_PLACEHOLDER}
        value={newText}
        onChangeText={setNewText}
        autoCapitalize="sentences"
        multiline
        editable={!locked}
      />
      <Button
        title="Əlavə et"
        disabled={locked || !newText.trim()}
        loading={add.isPending}
        onPress={() => add.mutate(newText.trim(), done(() => setNewText('')))}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  section: { marginBottom: spacing.lg },
  heading: { fontSize: 15, fontWeight: '700', marginBottom: spacing.sm },
  removeQuestion: { marginTop: 26 },
  empty: { fontSize: 15, textAlign: 'center', paddingVertical: spacing.xl },
  list: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.md },
  number: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontSize: 13, fontWeight: '700' },
  text: { fontSize: 14.5, lineHeight: 21, paddingTop: 3 },
});
