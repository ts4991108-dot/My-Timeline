import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import type { MainTabParamList } from './types';
import MyTimelineScreen from '../screens/MyTimeline/MyTimelineScreen';
import SharedWithMeScreen from '../screens/SharedWithMe/SharedWithMeScreen';
import SettingsScreen from '../screens/Settings/SettingsScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();

const ICONS: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
  MyTimeline: 'time-outline',
  SharedWithMe: 'people-circle-outline',
  Settings: 'settings-outline',
};

export default function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={ICONS[route.name as keyof MainTabParamList]} size={size} color={color} />
        ),
        tabBarActiveTintColor: '#1a1a2e',
      })}
    >
      <Tab.Screen name="MyTimeline" component={MyTimelineScreen} options={{ title: 'My Timeline' }} />
      <Tab.Screen name="SharedWithMe" component={SharedWithMeScreen} options={{ title: 'Shared' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
    </Tab.Navigator>
  );
}
