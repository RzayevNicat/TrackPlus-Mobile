import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';

import { useAuth } from '@/auth/AuthContext';
import type { Permission } from '@/auth/permissions';
import { useTheme } from '@/theme/useTheme';

/** Permission verilməyibsə tab hər moderatora / direktora görünür */
const TABS: { name: string; title: string; icon: keyof typeof Ionicons.glyphMap; permission?: Permission }[] = [
  { name: 'home', title: 'Əsas', icon: 'home-outline' },
  { name: 'tracking', title: 'İzləmə', icon: 'location-outline', permission: 'view_locations' },
  { name: 'groups', title: 'Qruplar', icon: 'people-outline', permission: 'manage_tracking_groups' },
  { name: 'questions', title: 'Şablonlar', icon: 'help-circle-outline', permission: 'manage_questions' },
  { name: 'employees', title: 'İşçilər', icon: 'id-card-outline', permission: 'view_employee' },
  { name: 'profile', title: 'Profil', icon: 'person-outline' },
];

export default function ModeratorTabsLayout() {
  const theme = useTheme();
  const { hasPermission } = useAuth();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: theme.background },
      }}
    >
      {TABS.map(({ name, title, icon, permission }) => (
        <Tabs.Protected key={name} guard={!permission || hasPermission(permission)}>
          <Tabs.Screen
            name={name}
            options={{
              title,
              tabBarIcon: ({ focused, size }) => (
                <Ionicons name={icon} size={size} color={focused ? theme.primary : theme.textMuted} />
              ),
            }}
          />
        </Tabs.Protected>
      ))}
    </Tabs>
  );
}
