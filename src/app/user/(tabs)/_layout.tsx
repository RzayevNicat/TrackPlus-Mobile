import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';

import { useTheme } from '@/theme/useTheme';

// İcazələr verilibsə alt naviqasiya (bottom tabs): Qruplar və Profil. Giriş edəndə ilk tab Qruplardır.
export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        sceneStyle: { backgroundColor: theme.background },
      }}
    >
      <Tabs.Screen
        name="groups"
        options={{
          title: 'Qruplar',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="people-outline" size={size} color={focused ? theme.primary : theme.textMuted} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="person-outline" size={size} color={focused ? theme.primary : theme.textMuted} />
          ),
        }}
      />
    </Tabs>
  );
}
