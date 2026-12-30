import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Button } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

import { Dropdown, useAnchor, type ViewRef } from './Dropdown';

export interface MenuAction {
  title: string;
  onPress: () => void;
  danger?: boolean;
  /** Bənddən əvvəl ayırıcı xətt */
  divided?: boolean;
}

const ITEM_HEIGHT = 48;

/** Açılan əməliyyatlar menyusu olan düymə */
export function ActionsMenu({
  title,
  actions,
  loading,
  style,
}: {
  title: string;
  actions: MenuAction[];
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const trigger = useRef<ViewRef>(null);
  const { anchor, open, close } = useAnchor(trigger);
  return (
    <View ref={trigger} collapsable={false} style={style}>
      <Button title={`${title} ▾`} variant="secondary" onPress={open} loading={loading} style={styles.button} />
      {anchor && (
        <Dropdown anchor={anchor} label={title} contentHeight={actions.length * ITEM_HEIGHT} onClose={close}>
          <ScrollView style={styles.list}>
            {actions.map((a) => (
              <Pressable
                key={a.title}
                onPress={() => {
                  close();
                  a.onPress();
                }}
                accessibilityRole="menuitem"
                style={({ pressed }) => [
                  styles.item,
                  a.divided && { borderTopWidth: 1, borderColor: theme.border },
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[styles.text, { color: a.danger ? theme.danger : theme.text }]}>{a.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Dropdown>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { height: 42, paddingHorizontal: spacing.sm },
  list: { flexGrow: 0, flexShrink: 1 },
  item: { minHeight: ITEM_HEIGHT, justifyContent: 'center', paddingHorizontal: spacing.lg },
  text: { fontSize: 15.5 },
});
