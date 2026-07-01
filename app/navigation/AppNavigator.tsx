import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import MainTabs from './MainTabs';
import AddEntryScreen from '../screens/AddEntry/AddEntryScreen';
import EntryDetailScreen from '../screens/EntryDetail/EntryDetailScreen';
import EventViewScreen from '../screens/EventView/EventViewScreen';
import SharingAccessScreen from '../screens/SharingAccess/SharingAccessScreen';
import ViewTimelineScreen from '../screens/MyTimeline/ViewTimelineScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="AddEntry" component={AddEntryScreen} options={{ title: 'Add Entry', presentation: 'modal' }} />
      <Stack.Screen name="EntryDetail" component={EntryDetailScreen} options={{ title: '' }} />
      <Stack.Screen name="EventView" component={EventViewScreen} options={{ title: 'Events' }} />
      <Stack.Screen name="SharingAccess" component={SharingAccessScreen} options={{ title: 'Sharing & Access' }} />
      <Stack.Screen name="ViewTimeline" component={ViewTimelineScreen} options={{ title: 'Timeline' }} />
    </Stack.Navigator>
  );
}
