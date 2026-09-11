import React, {useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import ListReveal from '../../components/ListReveal';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';

export default function MemberListScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const members = useFamilyStore(s => s.members);
  const elders = members.filter(m => m.role === 'elder');
  const [loading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Không có API/bảng nào lưu "tiến độ thiết lập" cho Ông/Bà — trước đây hiển thị số ngẫu nhiên
  // giả làm như dữ liệu thật. Bỏ hẳn thay vì bịa, tới khi có tính năng đó thật sự.
  const onRefresh = () => {
    setRefreshing(true);
    setRefreshing(false);
  };

  const navigateToSetup = (elderId: string, elderName: string) => {
    navigation.navigate('ElderSetup', {elderId, elderName});
  };

  if (loading) {
    return <LoadingScreen message="Đang tải danh sách..." />;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <Text style={styles.title}>Thiết lập cho Ông/Bà</Text>
        <Text style={styles.subtitle}>Chọn người để thiết lập:</Text>

        {elders.length === 0 ? (
          <EmptyState
            icon="person-outline"
            title="Chưa có thành viên Ông/Bà"
            message="Mời Ông/Bà tham gia nhóm để bắt đầu thiết lập"
          />
        ) : (
          elders.map((elder, index) => (
              <ListReveal key={elder.user_id} index={index}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => navigateToSetup(elder.user_id, elder.name)}>
                <Card style={styles.memberCard}>
                  <View style={styles.memberRow}>
                    <Avatar name={elder.name} size={48} />
                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>{elder.name}</Text>
                      <Text style={styles.memberRole}>Vai: Ông bà</Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </View>
                </Card>
              </TouchableOpacity>
              </ListReveal>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  memberCard: {
    marginBottom: Spacing.md,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  memberRole: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  chevron: {
    fontSize: 28,
    color: Colors.textLight,
    marginLeft: Spacing.sm,
  },
});
