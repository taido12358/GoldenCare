import React, {useEffect, useRef} from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import type {NavigatorScreenParams} from '@react-navigation/native';
import {Animated} from 'react-native';
import {useAuthStore} from '../store/useAuthStore';
import {Colors} from '../theme/colors';
import Icon from '../components/Icon';

// Onboarding screens
import SplashScreen from '../screens/SplashScreen';
import RoleSelectionScreen from '../screens/onboarding/RoleSelectionScreen';
import PhoneInputScreen from '../screens/onboarding/PhoneInputScreen';
import OTPVerifyScreen from '../screens/onboarding/OTPVerifyScreen';
import EmailInputScreen from '../screens/onboarding/EmailInputScreen';
import EmailOTPVerifyScreen from '../screens/onboarding/EmailOTPVerifyScreen';
import CompleteProfileScreen from '../screens/onboarding/CompleteProfileScreen';
import CreateFamilyScreen from '../screens/onboarding/CreateFamilyScreen';
import JoinFamilyScreen from '../screens/onboarding/JoinFamilyScreen';
import DoneScreen from '../screens/onboarding/DoneScreen';

// Home screens
import GrandchildHomeScreen from '../screens/home/GrandchildHomeScreen';
import ElderHomeScreen from '../screens/home/ElderHomeScreen';
import ElderUpcomingEventsScreen from '../screens/home/ElderUpcomingEventsScreen';
import NotificationsScreen from '../screens/notifications/NotificationsScreen';
import GlobalSearchScreen from '../screens/search/GlobalSearchScreen';

// Timeline screens
import TimelineScreen from '../screens/timeline/TimelineScreen';
import CreateMemoryScreen from '../screens/timeline/CreateMemoryScreen';
import UploadPhotosScreen from '../screens/timeline/UploadPhotosScreen';
import PhotoViewerScreen from '../screens/timeline/PhotoViewerScreen';
import MemoryDetailScreen from '../screens/timeline/MemoryDetailScreen';
import YearInReviewScreen from '../screens/timeline/YearInReviewScreen';

// Calendar screens
import CalendarScreen from '../screens/calendar/CalendarScreen';
import AddEventScreen from '../screens/calendar/AddEventScreen';
import UpcomingEventsScreen from '../screens/calendar/UpcomingEventsScreen';
import EventDetailScreen from '../screens/calendar/EventDetailScreen';
import SearchEventsScreen from '../screens/calendar/SearchEventsScreen';

// Greeting screens
import TemplateBrowserScreen from '../screens/greetings/TemplateBrowserScreen';
import ComposeGreetingScreen from '../screens/greetings/ComposeGreetingScreen';
import ElderGreetingsScreen from '../screens/greetings/ElderGreetingsScreen';
import SendHeartScreen from '../screens/greetings/SendHeartScreen';

// Health screens
import HealthDashboardScreen from '../screens/health/HealthDashboardScreen';
import StepCounterScreen from '../screens/health/StepCounterScreen';
import BMITDEEScreen from '../screens/health/BMITDEEScreen';
import WaterTrackerScreen from '../screens/health/WaterTrackerScreen';
import MedicationManagerScreen from '../screens/health/MedicationManagerScreen';
import ElderMedicationReminderScreen from '../screens/health/ElderMedicationReminderScreen';
import MedicationLogScreen from '../screens/health/MedicationLogScreen';
import PrescriptionScanScreen from '../screens/health/PrescriptionScanScreen';
import PrescriptionReviewScreen from '../screens/health/PrescriptionReviewScreen';
import type {PrescriptionMedicationCandidate} from '../services/healthService';
import type {PickedPhoto} from '../services/photoService';

// Setup screens
import MemberListScreen from '../screens/setup/MemberListScreen';
import ElderSetupScreen from '../screens/setup/ElderSetupScreen';
import PermissionScreen from '../screens/setup/PermissionScreen';

// Subscription screens
import PlansScreen from '../screens/subscription/PlansScreen';
import PaymentMethodScreen from '../screens/subscription/PaymentMethodScreen';
import PaymentResultScreen from '../screens/subscription/PaymentResultScreen';
import TransactionHistoryScreen from '../screens/subscription/TransactionHistoryScreen';
import TransactionDetailScreen from '../screens/subscription/TransactionDetailScreen';
import type {PaymentTransaction} from '../services/subscriptionService';

// Settings screens
import ProfileScreen from '../screens/settings/ProfileScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import MemberManagementScreen from '../screens/settings/MemberManagementScreen';
import FamilyGroupScreen from '../screens/settings/FamilyGroupScreen';
import CreateFamilyInGroupScreen from '../screens/settings/CreateFamilyInGroupScreen';
import GroupStatsScreen from '../screens/settings/GroupStatsScreen';
import HealthSharingScreen from '../screens/settings/HealthSharingScreen';
import EldersTodayScreen from '../screens/settings/EldersTodayScreen';
import PrivacyPolicyScreen from '../screens/settings/PrivacyPolicyScreen';

// ─── TYPE DEFINITIONS ────────────────────────────────────────

export type RootStackParamList = {
  Splash: undefined;
  Auth: undefined;
  Main: undefined;
  // Shared modal screens
  PhotoViewer: {
    photos: Array<{id: string; uri: string; uploadedByName?: string; takenAt?: string; eventDate?: string}>;
    initialIndex?: number;
    memoryId: string;
    initialReaction: 'heart' | 'smile' | 'wow' | null;
    initialReactionCount: number;
  };
  PermissionScreen: {permission: 'camera' | 'notification' | 'health'; fromSetup?: boolean};
};

export type AuthStackParamList = {
  RoleSelection: undefined;
  PhoneInput: undefined;
  OTPVerify: {phone: string; expiresInSeconds?: number};
  EmailInput: undefined;
  EmailOTPVerify: {email: string; expiresInSeconds?: number};
  CompleteProfile: {role: 'grandchild' | 'elder'; fontSize: string};
  CreateFamily: {pendingAvatar?: PickedPhoto} | undefined;
  JoinFamily: {pendingAvatar?: PickedPhoto} | undefined;
  NotificationPermission: {permission: 'notification'};
  Done: undefined;
};

export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList> | undefined;
  TimelineTab: NavigatorScreenParams<TimelineStackParamList> | undefined;
  CalendarTab: NavigatorScreenParams<CalendarStackParamList> | undefined;
  HealthTab: NavigatorScreenParams<HealthStackParamList> | undefined;
  SettingsTab: NavigatorScreenParams<SettingsStackParamList> | undefined;
};

export type HomeStackParamList = {
  GrandchildHome: undefined;
  ElderHome: undefined;
  ElderGreetings: undefined;
  SendHeart: {
    elderId: string;
    elderName: string;
    steps?: number;
    stepGoal?: number;
    goalType?: string;
  };
  TemplateBrowser: {initialOccasion?: string} | undefined;
  ComposeGreeting: {prefillContent?: string; prefillOccasion?: string; prefillReceiverId?: string} | undefined;
  ElderUpcomingEvents: undefined;
  Notifications: undefined;
  GlobalSearch: undefined;
};

export type TimelineStackParamList = {
  Timeline: undefined;
  CreateMemory: undefined;
  UploadPhotos: {memoryId: string; memoryTitle: string};
  MemoryDetail: {memoryId: string};
  YearInReview: undefined;
};

export type CalendarStackParamList = {
  Calendar: undefined;
  AddEvent: undefined;
  UpcomingEvents: {days?: number};
  EventDetail: {eventId: string; title?: string};
  SearchEvents: undefined;
};

export type HealthStackParamList = {
  HealthDashboard: undefined;
  StepCounter: undefined;
  BMITDEE: undefined;
  WaterTracker: undefined;
  MedicationManager: {elderId?: string};
  ElderMedicationReminder: {
    logId: string;
    medicationName: string;
    dosage: string | null;
    scheduledTime: string;
    notes?: string | null;
    photoUrl?: string | null;
  };
  MedicationLog: {userId: string; date: string};
  PrescriptionScan: {elderId: string; elderName: string};
  PrescriptionReview: {
    scanId: string;
    rawText: string;
    medications: PrescriptionMedicationCandidate[];
    elderName: string;
  };
};

export type SettingsStackParamList = {
  Settings: undefined;
  Profile: undefined;
  MemberManagement: undefined;
  FamilyGroup: undefined;
  CreateFamilyInGroup: {groupId: string};
  GroupStats: {groupId: string};
  HealthSharing: undefined;
  EldersToday: undefined;
  MemberSetupList: undefined;
  ElderSetup: {elderId: string; elderName: string};
  Plans: undefined;
  PaymentMethod: {plan: string; planName?: string; planPrice?: number};
  PaymentResult: {success: boolean; plan?: string; amount?: number; transactionId?: string};
  TransactionHistory: undefined;
  TransactionDetail: {transaction: PaymentTransaction};
  PrivacyPolicy: undefined;
};

// ─── NAVIGATORS ──────────────────────────────────────────────

const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainTab = createBottomTabNavigator<MainTabParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const TimelineStack = createNativeStackNavigator<TimelineStackParamList>();
const CalendarStack = createNativeStackNavigator<CalendarStackParamList>();
const HealthStack = createNativeStackNavigator<HealthStackParamList>();
const SettingsStack = createNativeStackNavigator<SettingsStackParamList>();

// ─── AUTH NAVIGATOR ──────────────────────────────────────────

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{headerShown: false, animation: 'slide_from_right'}}>
      <AuthStack.Screen name="RoleSelection" component={RoleSelectionScreen} />
      <AuthStack.Screen name="PhoneInput" component={PhoneInputScreen} />
      <AuthStack.Screen name="OTPVerify" component={OTPVerifyScreen} />
      <AuthStack.Screen name="EmailInput" component={EmailInputScreen} />
      <AuthStack.Screen name="EmailOTPVerify" component={EmailOTPVerifyScreen} />
      <AuthStack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
      <AuthStack.Screen name="CreateFamily" component={CreateFamilyScreen} />
      <AuthStack.Screen name="JoinFamily" component={JoinFamilyScreen} />
      <AuthStack.Screen
        name="NotificationPermission"
        component={PermissionScreen}
        initialParams={{permission: 'notification'}}
      />
      <AuthStack.Screen name="Done" component={DoneScreen} />
    </AuthStack.Navigator>
  );
}

// ─── HOME STACK ──────────────────────────────────────────────

function HomeStackNavigator() {
  const user = useAuthStore(state => state.user);
  const isElder = user?.role === 'elder';

  return (
    <HomeStack.Navigator screenOptions={{headerShown: false, animation: 'slide_from_right'}}>
      {isElder ? (
        <>
          <HomeStack.Screen name="ElderHome" component={ElderHomeScreen} />
          <HomeStack.Screen
            name="ElderGreetings"
            component={ElderGreetingsScreen}
            options={{animation: 'slide_from_bottom'}}
          />
          <HomeStack.Screen
            name="SendHeart"
            component={SendHeartScreen}
            options={{animation: 'slide_from_bottom'}}
          />
          <HomeStack.Screen name="ElderUpcomingEvents" component={ElderUpcomingEventsScreen} />
        </>
      ) : (
        <>
          <HomeStack.Screen name="GrandchildHome" component={GrandchildHomeScreen} />
          <HomeStack.Screen name="Notifications" component={NotificationsScreen} />
          <HomeStack.Screen name="GlobalSearch" component={GlobalSearchScreen} />
          <HomeStack.Screen
            name="SendHeart"
            component={SendHeartScreen}
            options={{animation: 'slide_from_bottom'}}
          />
          <HomeStack.Screen name="TemplateBrowser" component={TemplateBrowserScreen} />
          <HomeStack.Screen
            name="ComposeGreeting"
            component={ComposeGreetingScreen}
            options={{animation: 'slide_from_bottom'}}
          />
        </>
      )}
    </HomeStack.Navigator>
  );
}

// ─── TIMELINE STACK ──────────────────────────────────────────

function TimelineStackNavigator() {
  return (
    <TimelineStack.Navigator screenOptions={{headerShown: false, animation: 'slide_from_right'}}>
      <TimelineStack.Screen name="Timeline" component={TimelineScreen} />
      <TimelineStack.Screen
        name="CreateMemory"
        component={CreateMemoryScreen}
        options={{animation: 'slide_from_bottom'}}
      />
      <TimelineStack.Screen name="UploadPhotos" component={UploadPhotosScreen} />
      <TimelineStack.Screen name="MemoryDetail" component={MemoryDetailScreen} />
      <TimelineStack.Screen name="YearInReview" component={YearInReviewScreen} />
    </TimelineStack.Navigator>
  );
}

// ─── CALENDAR STACK ──────────────────────────────────────────

function CalendarStackNavigator() {
  return (
    <CalendarStack.Navigator screenOptions={{headerShown: false, animation: 'slide_from_right'}}>
      <CalendarStack.Screen name="Calendar" component={CalendarScreen} />
      <CalendarStack.Screen
        name="AddEvent"
        component={AddEventScreen}
        options={{animation: 'slide_from_bottom'}}
      />
      <CalendarStack.Screen name="UpcomingEvents" component={UpcomingEventsScreen} />
      <CalendarStack.Screen name="EventDetail" component={EventDetailScreen} />
      <CalendarStack.Screen name="SearchEvents" component={SearchEventsScreen} />
    </CalendarStack.Navigator>
  );
}

// ─── HEALTH STACK ────────────────────────────────────────────

function HealthStackNavigator() {
  return (
    <HealthStack.Navigator screenOptions={{headerShown: false, animation: 'slide_from_right'}}>
      <HealthStack.Screen name="HealthDashboard" component={HealthDashboardScreen} />
      <HealthStack.Screen name="StepCounter" component={StepCounterScreen} />
      <HealthStack.Screen name="BMITDEE" component={BMITDEEScreen} />
      <HealthStack.Screen name="WaterTracker" component={WaterTrackerScreen} />
      <HealthStack.Screen name="MedicationManager" component={MedicationManagerScreen} />
      <HealthStack.Screen
        name="ElderMedicationReminder"
        component={ElderMedicationReminderScreen}
        options={{animation: 'slide_from_bottom'}}
      />
      <HealthStack.Screen name="MedicationLog" component={MedicationLogScreen} />
      <HealthStack.Screen
        name="PrescriptionScan"
        component={PrescriptionScanScreen}
        options={{animation: 'slide_from_bottom'}}
      />
      <HealthStack.Screen name="PrescriptionReview" component={PrescriptionReviewScreen} />
    </HealthStack.Navigator>
  );
}

// ─── SETTINGS STACK ──────────────────────────────────────────

function SettingsStackNavigator() {
  return (
    <SettingsStack.Navigator screenOptions={{headerShown: false, animation: 'slide_from_right'}}>
      <SettingsStack.Screen name="Settings" component={SettingsScreen} />
      <SettingsStack.Screen name="Profile" component={ProfileScreen} />
      <SettingsStack.Screen name="MemberManagement" component={MemberManagementScreen} />
      <SettingsStack.Screen name="FamilyGroup" component={FamilyGroupScreen} />
      <SettingsStack.Screen name="CreateFamilyInGroup" component={CreateFamilyInGroupScreen} />
      <SettingsStack.Screen name="GroupStats" component={GroupStatsScreen} />
      <SettingsStack.Screen name="HealthSharing" component={HealthSharingScreen} />
      <SettingsStack.Screen name="EldersToday" component={EldersTodayScreen} />
      <SettingsStack.Screen name="MemberSetupList" component={MemberListScreen} />
      <SettingsStack.Screen name="ElderSetup" component={ElderSetupScreen} />
      <SettingsStack.Screen name="Plans" component={PlansScreen} />
      <SettingsStack.Screen
        name="PaymentMethod"
        component={PaymentMethodScreen}
        options={{animation: 'slide_from_bottom'}}
      />
      <SettingsStack.Screen
        name="PaymentResult"
        component={PaymentResultScreen}
        options={{animation: 'fade'}}
      />
      <SettingsStack.Screen name="TransactionHistory" component={TransactionHistoryScreen} />
      <SettingsStack.Screen name="TransactionDetail" component={TransactionDetailScreen} />
      <SettingsStack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
    </SettingsStack.Navigator>
  );
}

// ─── TAB ICON ────────────────────────────────────────────────

function TabIcon({icon, focused, isElder}: {icon: string; focused: boolean; isElder: boolean}) {
  const size = isElder ? (focused ? 30 : 26) : (focused ? 25 : 22);
  // Nhún nhẹ khi tab được chọn — native driver, không tốn hiệu năng.
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (focused) {
      Animated.sequence([
        Animated.spring(scale, {toValue: 1.15, speed: 40, bounciness: 12, useNativeDriver: true}),
        Animated.spring(scale, {toValue: 1, speed: 30, bounciness: 6, useNativeDriver: true}),
      ]).start();
    }
  }, [focused, scale]);
  return (
    <Animated.View style={{
      alignItems: 'center', justifyContent: 'center',
      width: isElder ? 56 : 48, height: isElder ? 40 : 34,
      borderRadius: isElder ? 16 : 13,
      backgroundColor: focused ? Colors.primarySoft : 'transparent',
      transform: [{scale}],
    }}>
      <Icon
        name={focused ? icon : `${icon}-outline`}
        size={size}
        color={focused ? Colors.primary : Colors.textLight}
      />
    </Animated.View>
  );
}

// ─── MAIN TAB NAVIGATOR ──────────────────────────────────────

function MainTabNavigator() {
  const user = useAuthStore(state => state.user);
  const isElder = user?.role === 'elder';

  return (
    <MainTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarStyle: {
          backgroundColor: Colors.white,
          borderTopWidth: 1,
          borderTopColor: Colors.borderLight,
          height: isElder ? 84 : 70,
          paddingBottom: isElder ? 14 : 10,
          paddingTop: 8,
          shadowColor: Colors.shadowMd,
          shadowOffset: {width: 0, height: -4},
          shadowOpacity: 1,
          shadowRadius: 16,
          elevation: 16,
        },
        tabBarItemStyle: {
          paddingTop: 4,
        },
        tabBarLabelStyle: {
          fontSize: isElder ? 14 : 11,
          fontWeight: '700' as const,
          letterSpacing: 0.2,
          marginTop: 3,
        },
      }}>
      <MainTab.Screen
        name="HomeTab"
        component={HomeStackNavigator}
        options={{
          tabBarLabel: isElder ? 'Nhà mình' : 'Trang chủ',
          tabBarIcon: ({focused}) => <TabIcon icon="home" focused={focused} isElder={isElder} />,
        }}
      />
      {!isElder && (
        <MainTab.Screen
          name="CalendarTab"
          component={CalendarStackNavigator}
          options={{
            tabBarLabel: 'Lịch',
            tabBarIcon: ({focused}) => <TabIcon icon="calendar" focused={focused} isElder={isElder} />,
          }}
        />
      )}
      <MainTab.Screen
        name="TimelineTab"
        component={TimelineStackNavigator}
        options={{
          tabBarLabel: isElder ? 'Ảnh' : 'Kỷ niệm',
          tabBarIcon: ({focused}) => <TabIcon icon="camera" focused={focused} isElder={isElder} />,
        }}
      />
      <MainTab.Screen
        name="HealthTab"
        component={HealthStackNavigator}
        options={{
          tabBarLabel: isElder ? 'Sức khoẻ' : 'Chăm sóc',
          tabBarIcon: ({focused}) => <TabIcon icon="heart" focused={focused} isElder={isElder} />,
        }}
      />
      {!isElder && (
        <MainTab.Screen
          name="SettingsTab"
          component={SettingsStackNavigator}
          options={{
            tabBarLabel: 'Cài đặt',
            tabBarIcon: ({focused}) => <TabIcon icon="settings" focused={focused} isElder={isElder} />,
          }}
        />
      )}
    </MainTab.Navigator>
  );
}

// ─── ROOT NAVIGATOR ──────────────────────────────────────────

export default function AppNavigator() {
  return (
    <RootStack.Navigator screenOptions={{headerShown: false, animation: 'fade'}}>
      <RootStack.Screen name="Splash" component={SplashScreen} />
      <RootStack.Screen name="Auth" component={AuthNavigator} />
      <RootStack.Screen name="Main" component={MainTabNavigator} />
      <RootStack.Screen
        name="PhotoViewer"
        component={PhotoViewerScreen}
        options={{animation: 'fade', presentation: 'fullScreenModal'}}
      />
      <RootStack.Screen
        name="PermissionScreen"
        component={PermissionScreen}
        options={{animation: 'fade', presentation: 'fullScreenModal'}}
      />
    </RootStack.Navigator>
  );
}
