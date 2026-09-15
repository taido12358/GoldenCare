import {useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {flushQueue} from '../services/uploadQueueService';

function isOnlineState(state: {isConnected: boolean | null; isInternetReachable: boolean | null}): boolean {
  return !!state.isConnected && state.isInternetReachable !== false;
}

/**
 * Theo dõi trạng thái mạng toàn app + tự động gửi lại hàng đợi offline (uploadQueueService) khi
 * mạng vừa có lại, hoặc khi app được mở lại (AppState 'active') — phòng trường hợp NetInfo bỏ lỡ
 * sự kiện lúc app ở nền. Mount 1 lần ở gốc app (App.tsx), theo đúng cách ToastHost được mount.
 */
export function useNetworkStatus(): boolean {
  const [isOnline, setIsOnline] = useState(true);
  const wasOnlineRef = useRef(true);

  useEffect(() => {
    const unsubscribeNetInfo = NetInfo.addEventListener(state => {
      const online = isOnlineState(state);
      setIsOnline(online);
      if (online && !wasOnlineRef.current) {
        flushQueue();
      }
      wasOnlineRef.current = online;
    });

    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        flushQueue();
      }
    });

    return () => {
      unsubscribeNetInfo();
      appStateSub.remove();
    };
  }, []);

  return isOnline;
}

/** Kiểm tra nhanh 1 lần — dùng ở màn hình để quyết định gọi API trực tiếp hay đưa vào hàng đợi. */
export async function checkIsOnline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return isOnlineState(state);
}
