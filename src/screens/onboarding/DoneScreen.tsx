import React, {useCallback} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Colors} from '../../theme/colors';
import {Spacing, Radius} from '../../theme/spacing';
import Button from '../../components/Button';
import FadeInView from '../../components/FadeInView';
import Icon from '../../components/Icon';
import type {RootScreenNavigationProp} from '../../navigation/types';

/**
 * Màn "Done" — điểm dừng cuối cùng của luồng đăng ký, thêm mới theo Figma
 * (trước đây onboarding kết thúc đột ngột ngay sau bước thiết lập gia đình).
 */
export default function DoneScreen() {
  const navigation = useNavigation();

  const handleStart = useCallback(() => {
    // 'Main' nằm ở RootStack — reset trên navigator cha để xoá luồng Auth.
    navigation.getParent<RootScreenNavigationProp>()?.reset({
      index: 0,
      routes: [{name: 'Main'}],
    });
  }, [navigation]);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <FadeInView pop>
          <View style={styles.iconCircle}>
            <Icon name="checkmark" size={56} color={Colors.white} />
          </View>
        </FadeInView>
        <FadeInView delay={100}>
          <Text style={styles.title}>Xong rồi!</Text>
          <Text style={styles.subtitle}>
            Gia đình bạn đã sẵn sàng trên Golden Memories. Hãy bắt đầu lưu giữ những kỷ niệm đầu tiên nhé!
          </Text>
        </FadeInView>
      </View>
      <FadeInView delay={160} style={styles.footer}>
        <Button title="Bắt đầu ngay" onPress={handleStart} />
      </FadeInView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'space-between',
    paddingVertical: Spacing.xxl,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: Radius.pill,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
  },
});
