import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { isPlacesAvailable, placesApi, type PlaceSuggestion } from '@/api/manager/places';
import { Button, TextField } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

import { AppMap, isMapAvailable } from './AppMap';
import { useDebounced } from './common';

export interface AddressPoint {
  latitude: number;
  longitude: number;
}

const MIN_SEARCH = 3;
const newSession = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/**
 * Ünvan seçimi (portaldakı MapPicker): axtarış, xəritəyə toxunmaq və ya nişanı sürüşdürmək, "Sıfırla".
 * Koordinat seçiləndə ünvan mətni Google-dan gəlir; istifadəçi onu əl ilə də düzəldə bilər.
 */
export function AddressPicker({
  point,
  address,
  onChangePoint,
  onChangeAddress,
}: {
  point: AddressPoint | null;
  address: string;
  onChangePoint: (point: AddressPoint | null) => void;
  onChangeAddress: (address: string) => void;
}) {
  const theme = useTheme();
  const mapAvailable = isMapAvailable();
  // Yalnız istifadəçi yazanda axtarılır; seçimdən sonra siyahı bağlanır
  const [typed, setTyped] = useState('');
  const [failed, setFailed] = useState(false);
  const [session, setSession] = useState(newSession);
  // Gec gələn cavab daha yeni seçimin üstünə yazılmasın
  const requestId = useRef(0);

  const term = useDebounced(typed.trim());
  const searching = isPlacesAvailable && mapAvailable && term.length >= MIN_SEARCH && typed.trim() !== '';
  const search = useQuery({
    queryKey: ['manager', 'places', term],
    queryFn: () => placesApi.search(term, session),
    enabled: searching,
    retry: false,
    staleTime: Infinity,
    meta: { silentError: true },
  });

  const begin = () => {
    requestId.current += 1;
    setTyped('');
    setFailed(false);
    return requestId.current;
  };

  const pick = async (latitude: number, longitude: number) => {
    const id = begin();
    onChangePoint({ latitude, longitude });
    onChangeAddress('');
    if (!isPlacesAvailable) return;
    try {
      const found = await placesApi.addressOf(latitude, longitude);
      if (id === requestId.current) onChangeAddress(found);
    } catch {
      if (id === requestId.current) setFailed(true);
    }
  };

  const choose = async (place: PlaceSuggestion) => {
    Keyboard.dismiss();
    const id = begin();
    onChangeAddress(place.text);
    try {
      const found = await placesApi.details(place, session);
      if (id !== requestId.current) return;
      onChangePoint({ latitude: found.latitude, longitude: found.longitude });
      onChangeAddress(found.address);
    } catch {
      if (id === requestId.current) setFailed(true);
    } finally {
      setSession(newSession());
    }
  };

  const reset = () => {
    begin();
    onChangePoint(null);
    onChangeAddress('');
  };

  return (
    <>
      <TextField
        label="Faktiki ünvan"
        placeholder={mapAvailable && isPlacesAvailable ? 'Ünvanı axtarın' : undefined}
        value={address}
        onChangeText={(t) => {
          requestId.current += 1;
          setFailed(false);
          setTyped(t);
          onChangeAddress(t);
        }}
        autoCapitalize="sentences"
      />
      {searching && !!search.data?.length && (
        <View style={[styles.list, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {search.data.map((s) => (
            <Pressable
              key={s.placeId}
              onPress={() => choose(s)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.item, { borderColor: theme.border, opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.itemText, { color: theme.text }]}>{s.text}</Text>
            </Pressable>
          ))}
          <Text style={[styles.credit, { color: theme.textMuted }]}>Google Maps</Text>
        </View>
      )}
      {(failed || (searching && search.isError)) && (
        <Text style={[styles.hint, { color: theme.danger }]}>
          Google ünvan xidməti cavab vermədi. Yeri xəritədən seçib ünvanı özünüz yaza bilərsiniz.
        </Text>
      )}
      {mapAvailable ? (
        <>
          <Text style={[styles.hint, { color: theme.textMuted }]}>
            Yeri seçmək üçün xəritəyə toxunun və ya nişanı sürüşdürün.
          </Text>
          <AppMap
            points={point ? [{ id: `${point.latitude},${point.longitude}`, ...point }] : []}
            onPick={(latitude, longitude) => void pick(latitude, longitude)}
          />
          <Button title="Sıfırla" variant="secondary" onPress={reset} style={styles.reset} />
        </>
      ) : (
        <Text style={[styles.hint, { color: theme.textMuted }]}>
          Xəritə açarı əlavə olunmayıb, koordinatlar dəyişmir.
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 13, marginBottom: spacing.sm },
  list: { borderWidth: 1, borderRadius: radius.md, marginBottom: spacing.md, overflow: 'hidden' },
  item: { paddingHorizontal: spacing.md, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  itemText: { fontSize: 14.5 },
  credit: { fontSize: 11.5, textAlign: 'right', paddingHorizontal: spacing.md, paddingVertical: 6 },
  reset: { marginBottom: spacing.md },
});
