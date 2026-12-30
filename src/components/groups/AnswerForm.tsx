import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApiError, getErrorMessage } from '@/api/errors';
import { groupKeys, useAnswerMutation } from '@/api/groupQueries';
import { Button, TextField, useToast } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';

/** Backend xəta kodları */
const GROUP_NOT_ACTIVE = 917;
const ANSWER_ALREADY_EXISTS = 919;
const ANSWER_NOT_ALLOWED = 920;
/** Bu xətalarda ekrandakı vəziyyət köhnəlib: sualları yenidən yükləmək lazımdır */
const isStale = (e: unknown): boolean =>
  e instanceof ApiError &&
  (e.is(GROUP_NOT_ACTIVE) || e.is(ANSWER_ALREADY_EXISTS) || e.is(ANSWER_NOT_ALLOWED) || e.status === 404 || e.is(404));

const answerErrorMessage = (e: unknown): string => {
  if (e instanceof ApiError) {
    if (e.is(ANSWER_ALREADY_EXISTS)) return 'Bu gün üçün artıq cavab verilib';
    if (e.is(GROUP_NOT_ACTIVE)) return 'Qrup aktiv deyil, cavab vermək mümkün deyil';
    if (e.is(ANSWER_NOT_ALLOWED)) {
      return 'Bu sual üçün hələ cavab vermək olmaz (günü gəlməyib) və ya əvvəlki ezamiyyətə aiddir';
    }
    if (e.status === 404 || e.is(404)) return 'Bu sual sizə aid deyil';
  }
  return getErrorMessage(e);
};

export function AnswerForm({
  groupId,
  occurrenceId,
  late,
}: {
  groupId: string;
  occurrenceId: string;
  late?: boolean;
}) {
  const toast = useToast();
  const theme = useTheme();
  const queryClient = useQueryClient();
  const answer = useAnswerMutation(groupId);
  const [text, setText] = useState('');
  // Cavab göndərildikdən (və ya 919 "artıq cavab var" xətasından) sonra sual kilidlənir: yenidən cavab verilmir
  const [locked, setLocked] = useState(false);

  const submit = async () => {
    const answerText = text.trim();
    if (!answerText) {
      toast.warning('Cavabı daxil edin');
      return;
    }
    try {
      const message = await answer.mutateAsync({ occurrenceId, answerText });
      toast.success(message || 'Cavab göndərildi');
      setText('');
      setLocked(true);
    } catch (e) {
      toast.error(answerErrorMessage(e));
      // Artıq cavab verilibsə, ekrandakı vəziyyət köhnədir: sualları yenilə
      if (isStale(e)) {
        if (e instanceof ApiError && e.is(ANSWER_ALREADY_EXISTS)) setLocked(true);
        void queryClient.invalidateQueries({ queryKey: groupKeys.questions(groupId) });
      }
    }
  };

  if (locked) {
    return <Text style={[styles.locked, { color: theme.textMuted }]}>Cavab qeydə alındı, sual yenilənir…</Text>;
  }

  return (
    <View style={styles.wrap}>
      {late && (
        <Text style={[styles.locked, { color: theme.warning }]}>
          Bu sualın vaxtı keçib: cavab gec cavab kimi qeydə alınacaq.
        </Text>
      )}
      <TextField
        placeholder={late ? 'Gecikmiş cavabınızı yazın' : 'Cavabınızı yazın'}
        value={text}
        onChangeText={setText}
        multiline
        autoCapitalize="sentences"
        autoCorrect
        editable={!answer.isPending}
        style={styles.input}
      />
      <Button title="Cavabla" onPress={submit} loading={answer.isPending} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 4 },
  locked: { fontSize: 13, marginTop: 4 },
  input: { minHeight: 80, textAlignVertical: 'top' },
});
