import {useEffect, useState} from 'react';
import {AccessibilityInfo} from 'react-native';

/**
 * Đọc cờ "Giảm chuyển động" (Reduce Motion) người dùng bật ở cài đặt hệ điều
 * hành (iOS: Cài đặt > Trợ năng > Chuyển động > Giảm chuyển động; Android:
 * Cài đặt > Trợ năng > Xoá hoạt ảnh) — lắng nghe cả thay đổi trong lúc app
 * đang chạy (không cần khởi động lại app). Ông bà/người dễ chóng mặt do
 * chuyển động lớn thường bật cờ này; web đã tôn trọng qua CSS
 * `prefers-reduced-motion`, app di động trước đây CHƯA đọc cờ này ở đâu cả —
 * mọi hiệu ứng vào/ra (`FadeInView`, `ListReveal`...) phớt lờ hoàn toàn cài
 * đặt trợ năng của người dùng.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (mounted) {setReduced(enabled);}
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return reduced;
}
