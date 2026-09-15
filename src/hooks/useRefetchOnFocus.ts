import {useCallback, useRef} from 'react';
import {useFocusEffect} from '@react-navigation/native';

/**
 * Gọi `onFocus` mỗi khi màn hình được focus lại — TRỪ lần focus đầu tiên, vì đó là lúc
 * màn vừa mount và `useEffect` tải dữ liệu ban đầu đã chạy rồi; gọi lại ở đây sẽ thành
 * double-fetch (2 request giống hệt nhau bay ra cùng lúc mỗi khi mở màn).
 *
 * Trích từ pattern `isFirstFocus` đã làm đúng ở TimelineScreen.tsx — dùng chung thay vì
 * mỗi màn tự chép lại logic này (ElderHomeScreen.tsx/MedicationManagerScreen.tsx trước
 * đây thiếu bước bỏ qua lần đầu nên gọi trùng khi mở màn).
 */
export function useRefetchOnFocus(onFocus: () => void): void {
  const isFirstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      onFocus();
    }, [onFocus]),
  );
}
