import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, RefreshControl} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {CompositeNavigationProp} from '@react-navigation/native';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {Colors} from '../../theme/colors';
import {Spacing, Radius} from '../../theme/spacing';
import {notificationService, AppNotification, NotificationType} from '../../services/notificationService';
import {useNotificationStore} from '../../store/useNotificationStore';
import {logger} from '../../utils/logger';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import LoadingScreen from '../../components/LoadingScreen';
import Icon from '../../components/Icon';
import ListReveal from '../../components/ListReveal';
import type {HomeStackParamList, MainTabParamList} from '../../navigation/AppNavigator';

type NavProp = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'Notifications'>,
  BottomTabNavigationProp<MainTabParamList>
>;

const TYPE_ICON: Record<NotificationType, string> = {
  greeting: 'mail-outline',
  heart: 'heart',
  memory: 'camera-outline',
  comment: 'chatbubble-outline',
  subscription_expired: 'cube-outline',
};

export default function NotificationsScreen() {
  const navigation = useNavigation<NavProp>();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unread, setUnread] = useState(0);
  // Bug thật: trước đây unread ở đây và ở NotificationBell.tsx (chuông, hiện ở
  // GrandchildHomeScreen) là 2 state cục bộ độc lập — đọc/đánh dấu đã đọc ở màn này không hề báo
  // cho chuông, badge vẫn hiện số cũ tới tận lượt poll 60s kế tiếp. Đồng bộ qua
  // useNotificationStore dùng chung.
  const setSharedUnread = useNotificationStore(s => s.setUnread);
  const decrementSharedUnread = useNotificationStore(s => s.decrementUnread);

  const load = useCallback(async () => {
    try {
      const res = await notificationService.list(1, 50);
      setItems(res.data?.data?.notifications ?? []);
      const count = res.data?.data?.unread_count ?? 0;
      setUnread(count);
      setSharedUnread(count);
    } catch (err: unknown) {
      logger.warn('NotificationsScreen: tải thông báo thất bại', err);
    }
  }, [setSharedUnread]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const openItem = useCallback((n: AppNotification) => {
    if (!n.is_read) {
      setItems(prev => prev.map(i => (i.id === n.id ? {...i, is_read: true} : i)));
      setUnread(u => Math.max(0, u - 1));
      decrementSharedUnread();
      notificationService.markRead(n.id).catch(err => logger.warn('NotificationsScreen: đánh dấu đã đọc thất bại', err));
    }
    // memory_id có mặt ở cả type 'memory', 'comment' và 'heart' (khi thả cảm xúc cho kỷ
    // niệm) — chỉ 'heart' từ SendHeartScreen mới không có memory_id (có greeting_id).
    const memoryId = n.data?.memory_id;
    if (typeof memoryId === 'string') {
      navigation.navigate('TimelineTab', {screen: 'MemoryDetail', params: {memoryId}});
    } else if (n.type === 'greeting' || n.type === 'heart') {
      // Chưa có màn hộp thư lời chúc riêng ở app (lời chúc gần đây hiện ngay ở Trang chủ) —
      // đưa về Trang chủ là đúng ngữ cảnh nhất hiện tại.
      navigation.navigate('HomeTab', {screen: 'GrandchildHome'});
    } else if (n.type === 'subscription_expired') {
      navigation.navigate('SettingsTab', {screen: 'Plans'});
    }
  }, [navigation, decrementSharedUnread]);

  const markAllRead = useCallback(() => {
    setItems(prev => prev.map(i => ({...i, is_read: true})));
    setUnread(0);
    setSharedUnread(0);
    notificationService.markAllRead().catch(err => logger.warn('NotificationsScreen: đánh dấu tất cả thất bại', err));
  }, [setSharedUnread]);

  if (loading) {
    return <LoadingScreen message="Đang tải thông báo..." />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Thông báo</Text>
        {unread > 0 ? (
          <TouchableOpacity onPress={markAllRead} hitSlop={8}>
            <Text style={styles.markAllText}>Đọc hết</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      <FlashList
        data={items}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <EmptyState icon="notifications-outline" title="Chưa có thông báo nào" message="Lời chúc, trái tim và kỷ niệm mới của gia đình sẽ hiện ở đây." />
        }
        renderItem={({item, index}) => (
          <ListReveal index={index}>
            <Card
              style={item.is_read ? styles.row : {...styles.row, ...styles.rowUnread}}
              elevation="low"
              onPress={() => openItem(item)}>
              <View style={styles.rowContent}>
                <View style={styles.iconCircle}>
                  <Icon name={TYPE_ICON[item.type]} size={19} color={Colors.primary} />
                </View>
                <View style={styles.textBlock}>
                  <Text style={item.is_read ? styles.title : {...styles.title, ...styles.titleUnread}}>{item.title}</Text>
                  {item.body ? <Text style={styles.body} numberOfLines={2}>{item.body}</Text> : null}
                  {/* Bỏ giây — toLocaleString('vi-VN') mặc định in cả giây (vd "14:30:00"), rối
                      mắt và không cần thiết cho 1 thông báo (cùng fix đã áp dụng ở web
                      NotificationsPage.tsx theo góp ý Gemini UI/UX). */}
                  <Text style={styles.time}>
                    {new Date(item.created_at).toLocaleString('vi-VN', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'})}
                  </Text>
                </View>
                {!item.is_read && <View style={styles.dot} />}
              </View>
            </Card>
          </ListReveal>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backText: {fontSize: 30, color: Colors.textPrimary, fontWeight: '300', lineHeight: 30},
  headerTitle: {fontSize: 18, fontWeight: '800', color: Colors.textPrimary},
  headerSpacer: {width: 24},
  markAllText: {fontSize: 13, fontWeight: '700', color: Colors.primary},
  listContent: {paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl, flexGrow: 1},
  row: {marginBottom: Spacing.sm},
  // Dấu hiệu "chưa đọc" trước đây chỉ có chấm tròn nhỏ ở bên phải xa — mắt đọc trái→phải dễ bỏ
  // qua. Thêm viền trái đậm màu primary — tín hiệu đầu tiên mắt chạm vào khi lướt danh sách (cùng
  // fix đã áp dụng ở web NotificationsPage.tsx theo góp ý Gemini UI/UX).
  rowUnread: {backgroundColor: Colors.primarySoft, borderWidth: 1, borderColor: Colors.primaryLight, borderLeftWidth: 4, borderLeftColor: Colors.primary},
  rowContent: {flexDirection: 'row', alignItems: 'flex-start'},
  iconCircle: {
    width: 42, height: 42, borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center', justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  textBlock: {flex: 1},
  title: {fontSize: 14, fontWeight: '700', color: Colors.textSecondary},
  titleUnread: {fontWeight: '800', color: Colors.textPrimary},
  body: {fontSize: 13, color: Colors.textSecondary, marginTop: 2},
  time: {fontSize: 11, color: Colors.textMuted, marginTop: 6, fontWeight: '600'},
  dot: {width: 9, height: 9, borderRadius: 5, backgroundColor: Colors.primary, marginTop: 5, marginLeft: 6},
});
