import React, {useEffect, useRef} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {Colors} from '../theme/colors';
import {notificationService} from '../services/notificationService';
import {useNotificationStore} from '../store/useNotificationStore';
import {logger} from '../utils/logger';
import Icon from './Icon';

const POLL_MS = 60_000;

interface Props {
  onPress: () => void;
}

/**
 * Chuông thông báo + badge số chưa đọc — Trung tâm thông báo trong app (Giai đoạn B,
 * mục 5). Chỉ dùng ở màn hình Con cháu (gắn trong `GrandchildHomeScreen`) — không
 * gắn vào Ông bà, xem docs/project/ui-ux-upgrade-plan.md mục 3.3. Không có push
 * thật (FCM/APNs chưa nối) nên poll nhẹ mỗi 60s thay vì chờ đẩy.
 *
 * Bug thật: trước đây `unread` là state cục bộ riêng của component này — đọc/đánh dấu tất cả đã
 * đọc ở NotificationsScreen (màn danh sách) không hề báo cho chuông biết, badge vẫn hiện số cũ tới
 * tận lượt poll 60s kế tiếp. Đọc từ useNotificationStore (dùng chung với NotificationsScreen) thay
 * vì state cục bộ — cả 2 nơi tự khớp nhau ngay lập tức.
 */
export default function NotificationBell({onPress}: Props) {
  const unread = useNotificationStore(s => s.unread);
  const setUnread = useNotificationStore(s => s.setUnread);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const load = () => {
      notificationService.unreadCount()
        .then(res => { if (mountedRef.current) {setUnread(res.data?.data?.unread_count ?? 0);} })
        .catch(err => logger.warn('NotificationBell: tải số chưa đọc thất bại', err));
    };
    load();
    const timer = setInterval(load, POLL_MS);
    return () => { mountedRef.current = false; clearInterval(timer); };
  }, [setUnread]);

  return (
    <TouchableOpacity style={styles.btn} activeOpacity={0.7} onPress={onPress} accessibilityLabel="Thông báo">
      <Icon name="notifications-outline" size={19} color={Colors.white} />
      {unread > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.overlayOnDark,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 3,
    backgroundColor: Colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.white,
  },
  badgeText: {color: Colors.white, fontSize: 9, fontWeight: '800'},
});
