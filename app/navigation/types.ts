import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type AuthStackParamList = {
  SignIn: undefined;
  SignUp: undefined;
};

export type MainTabParamList = {
  MyTimeline: undefined;
  SharedWithMe: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Main: undefined;
  AddEntry: { timelineId: string; eventId?: string };
  EntryDetail: { entryId: string; timelineId: string };
  EventView: { eventId?: string; timelineId: string };
  SharingAccess: { timelineId: string };
  ViewTimeline: { timelineId: string; title: string };
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}

/** Props for a screen that lives inside the bottom tab navigator, but that
 * also needs to push screens (AddEntry, EntryDetail, ...) owned by the root
 * stack the tab navigator is nested in. */
export type MainTabScreenProps<T extends keyof MainTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;
