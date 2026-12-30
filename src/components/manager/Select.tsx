import { Ionicons } from '@expo/vector-icons';
import { type Ref, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { getErrorMessage } from '@/api/errors';
import { Button, FieldLabel, TextField } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

import { type Anchor, Dropdown, type ViewRef, useAnchor } from './Dropdown';

export interface Option<V> {
  value: V;
  label: string;
}

/** Seçim siyahısının mənbəyi (TanStack Query nəticəsi) */
interface Source {
  isPending: boolean;
  error: unknown;
}

interface BaseProps<V> {
  label: string;
  /** Adın yanındakı sual işarəsinə toxunanda açılan izah */
  help?: string;
  placeholder: string;
  options: Option<V>[] | undefined;
  source?: Source;
  disabled?: boolean;
  error?: string | null;
}

interface SingleProps<V> extends BaseProps<V> {
  value: V | undefined;
  onChange: (value: V | undefined) => void;
  clearable?: boolean;
}

interface MultiProps<V> extends BaseProps<V> {
  values: V[];
  onChange: (values: V[]) => void;
}

/** Bu qədərdən çox seçim olanda axtarış göstərilir */
const SEARCH_FROM = 8;
/** Siyahının hündürlüyünü təxmin etmək üçün */
const OPTION_HEIGHT = 48;
const EXTRA_HEIGHT = 72;

function Trigger({
  ref,
  label,
  help,
  text,
  filled,
  error,
  disabled,
  onPress,
  onClear,
}: {
  /** Seçim siyahısı bu sahəyə bağlanır */
  ref: Ref<ViewRef>;
  label: string;
  help?: string;
  text: string;
  filled: boolean;
  error?: string | null;
  disabled?: boolean;
  onPress: () => void;
  onClear?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.wrapper}>
      <FieldLabel label={label} help={help} />
      <Pressable
        ref={ref}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${text}`}
        style={[
          styles.field,
          {
            backgroundColor: theme.surfaceAlt,
            borderColor: error ? theme.danger : theme.border,
            opacity: disabled ? 0.55 : 1,
          },
        ]}
      >
        <Text style={[styles.value, { color: filled ? theme.text : theme.placeholder }]} numberOfLines={1}>
          {text}
        </Text>
        {onClear ? (
          <Pressable onPress={onClear} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${label}: təmizlə`}>
            <Ionicons name="close-circle" size={20} color={theme.textMuted} />
          </Pressable>
        ) : (
          <Ionicons name="chevron-down" size={18} color={theme.textMuted} />
        )}
      </Pressable>
      {!!error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
    </View>
  );
}

function OptionsMenu<V extends string | number | boolean>({
  anchor,
  label,
  options,
  source,
  selected,
  onToggle,
  onClose,
  multiple,
}: {
  anchor: Anchor;
  label: string;
  options: Option<V>[] | undefined;
  source?: Source;
  selected: V[];
  onToggle: (value: V) => void;
  onClose: () => void;
  multiple?: boolean;
}) {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('az');
    return q ? (options ?? []).filter((o) => o.label.toLocaleLowerCase('az').includes(q)) : (options ?? []);
  }, [options, search]);
  const loading = !options && !!source?.isPending;
  const failed = !options && !!source?.error;

  const count = options?.length ?? 0;
  const searchable = count >= SEARCH_FROM;

  return (
    <Dropdown
      anchor={anchor}
      label={label}
      contentHeight={
        Math.max(count, 1) * OPTION_HEIGHT + (searchable ? EXTRA_HEIGHT : 0) + (multiple ? EXTRA_HEIGHT : 0)
      }
      onClose={onClose}
    >
      {searchable && (
        <View style={styles.search}>
          <TextField icon="search-outline" placeholder="Axtar" value={search} onChangeText={setSearch} />
        </View>
      )}
      {loading ? (
        <ActivityIndicator color={theme.accent} style={styles.state} />
      ) : (
        <FlatList
          style={styles.options}
          data={filtered}
          keyExtractor={(o) => String(o.value)}
          keyboardShouldPersistTaps="handled"
          extraData={selected}
          ListEmptyComponent={
            <Text style={[styles.state, { color: failed ? theme.danger : theme.textMuted }]}>
              {failed ? getErrorMessage(source?.error) : 'Məlumat yoxdur'}
            </Text>
          }
          renderItem={({ item }) => {
            const isSelected = selected.includes(item.value);
            const icon = multiple ? (isSelected ? 'checkbox' : 'square-outline') : isSelected ? 'checkmark' : null;
            return (
              <Pressable
                onPress={() => onToggle(item.value)}
                accessibilityRole={multiple ? 'checkbox' : 'button'}
                accessibilityState={multiple ? { checked: isSelected } : { selected: isSelected }}
                style={({ pressed }) => [styles.option, { borderColor: theme.border, opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.optionText, { color: isSelected ? theme.link : theme.text }]}>{item.label}</Text>
                {icon && <Ionicons name={icon} size={22} color={isSelected ? theme.primary : theme.textMuted} />}
              </Pressable>
            );
          }}
        />
      )}
      {multiple && (
        <Button
          title={selected.length ? `Hazırdır (${selected.length})` : 'Hazırdır'}
          onPress={onClose}
          style={styles.done}
        />
      )}
    </Dropdown>
  );
}

export function SelectField<V extends string | number | boolean>(props: SingleProps<V>) {
  const { label, help, placeholder, options, source, value, onChange, clearable, disabled, error } = props;
  const field = useRef<ViewRef>(null);
  const { anchor, open, close } = useAnchor(field);
  const current = options?.find((o) => o.value === value);
  return (
    <>
      <Trigger
        ref={field}
        label={label}
        help={help}
        text={current?.label ?? placeholder}
        filled={!!current}
        error={error}
        disabled={disabled}
        onPress={open}
        onClear={clearable && value !== undefined ? () => onChange(undefined) : undefined}
      />
      {anchor && (
        <OptionsMenu
          anchor={anchor}
          label={label}
          options={options}
          source={source}
          selected={value === undefined ? [] : [value]}
          onToggle={(v) => {
            onChange(v);
            close();
          }}
          onClose={close}
        />
      )}
    </>
  );
}

export function MultiSelectField<V extends string | number | boolean>(props: MultiProps<V>) {
  const { label, help, placeholder, options, source, values, onChange, disabled, error } = props;
  const field = useRef<ViewRef>(null);
  const { anchor, open, close } = useAnchor(field);
  const names = (options ?? []).filter((o) => values.includes(o.value)).map((o) => o.label);
  return (
    <>
      <Trigger
        ref={field}
        help={help}
        label={values.length ? `${label} (${values.length})` : label}
        text={names.join(', ') || placeholder}
        filled={names.length > 0}
        error={error}
        disabled={disabled}
        onPress={open}
      />
      {anchor && (
        <OptionsMenu
          multiple
          anchor={anchor}
          label={label}
          options={options}
          source={source}
          selected={values}
          onToggle={(v) => onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v])}
          onClose={close}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 50,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  value: { flex: 1, fontSize: 15.5 },
  error: { fontSize: 12.5, marginTop: 6, marginLeft: 2 },
  state: { textAlign: 'center', fontSize: 15, paddingVertical: spacing.xl },
  search: { paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  options: { flexGrow: 0, flexShrink: 1 },
  done: { margin: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: OPTION_HEIGHT,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionText: { flex: 1, fontSize: 15.5 },
});
