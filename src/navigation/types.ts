import type {CompositeNavigationProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList, AuthStackParamList} from './AppNavigator';

/**
 * Navigation prop cho các màn trong AuthStack mà vẫn cần điều hướng
 * sang các route gốc (Main, PhotoViewer...). Dùng thay cho `any`.
 */
export type AuthScreenNavigationProp = CompositeNavigationProp<
  NativeStackNavigationProp<AuthStackParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

/** Navigation prop cho các màn nằm trực tiếp trên RootStack. */
export type RootScreenNavigationProp =
  NativeStackNavigationProp<RootStackParamList>;
