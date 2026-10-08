import React, {useMemo, useState} from 'react';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const MAX_SCALE = 4;
const DISMISS_THRESHOLD = 120;
const DISMISS_VELOCITY = 800;

interface Props {
  uri: string;
  width: number;
  height: number;
  /** Bấm 1 lần — bật/tắt header. */
  onSingleTap?: () => void;
  /** Bấm 2 lần liên tiếp — thả tim (giống Instagram), KHÔNG phải zoom. */
  onDoubleTap?: () => void;
  /** Vuốt xuống đủ xa/đủ nhanh khi chưa zoom — đóng trình xem ảnh. */
  onDismiss?: () => void;
  /** Báo cho màn cha biết đang zoom hay không, để tự tắt `scrollEnabled` của FlashList. */
  onZoomChange?: (zoomed: boolean) => void;
}

/**
 * Ảnh xem toàn màn có pinch-to-zoom + pan khi đã zoom + vuốt xuống để đóng
 * (ảnh thu nhỏ dần theo khoảng vuốt — hiệu ứng "parallax" nhẹ). Dùng
 * `react-native-gesture-handler` + `react-native-reanimated` đã có sẵn trong
 * dự án (không thêm dependency mới) — xem docs/project/ui-ux-upgrade-plan.md
 * mục 4.2 "Nâng cấp photo viewer (gesture, shared element)".
 */
export default function ZoomableImage({uri, width, height, onSingleTap, onDoubleTap, onDismiss, onZoomChange}: Props) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const dismissY = useSharedValue(0);

  // Mirror trạng thái zoom sang React state để build lại Pan gesture với offset
  // phù hợp (xem comment ở `pan` bên dưới) — animation vẫn chạy hoàn toàn trên
  // UI thread qua shared value, state này chỉ quyết định CẤU HÌNH gesture.
  const [isZoomed, setIsZoomed] = useState(false);

  const reportZoom = (zoomed: boolean) => {
    setIsZoomed(zoomed);
    onZoomChange?.(zoomed);
  };

  const pinch = Gesture.Pinch()
    .onUpdate(e => {
      scale.value = Math.min(MAX_SCALE, Math.max(1, savedScale.value * e.scale));
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      const zoomed = scale.value > 1.02;
      if (!zoomed) {
        scale.value = withSpring(1);
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
        savedScale.value = 1;
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      }
      runOnJS(reportZoom)(zoomed);
    });

  // Cấu hình khác nhau tuỳ trạng thái zoom: chưa zoom → chỉ nhận vuốt DỌC (vuốt
  // ngang nhường cho FlashList lật ảnh, tránh giật/giành gesture); đã zoom → nhận
  // mọi hướng (FlashList lúc này đã bị khoá `scrollEnabled=false` ở màn cha, hết
  // tranh chấp). Rebuild lại mỗi khi `isZoomed` đổi — GestureDetector nhận
  // gesture object mới ở mỗi lần render bình thường.
  const pan = useMemo(() => {
    const g = Gesture.Pan().maxPointers(1);
    if (!isZoomed) {
      g.activeOffsetY([-10, 10]).failOffsetX([-15, 15]);
    }
    return g
      .onStart(() => {
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      })
      .onUpdate(e => {
        if (scale.value > 1.02) {
          translateX.value = savedTranslateX.value + e.translationX;
          translateY.value = savedTranslateY.value + e.translationY;
        } else {
          // Luôn cập nhật (kể cả kéo ngược lên) để theo sát ngón tay — trước đây chỉ
          // cập nhật khi translationY > 0 nên vuốt xuống rồi kéo ngược lên bị "kẹt"
          // ở giá trị cũ thay vì thu về 0 mượt theo cử chỉ.
          dismissY.value = Math.max(0, e.translationY);
        }
      })
      .onEnd(e => {
        if (scale.value > 1.02) {
          return;
        }
        if (dismissY.value > DISMISS_THRESHOLD || e.velocityY > DISMISS_VELOCITY) {
          if (onDismiss) {
            runOnJS(onDismiss)();
          }
        } else {
          dismissY.value = withSpring(0);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isZoomed]);

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (onDoubleTap) {
        runOnJS(onDoubleTap)();
      }
    });

  const singleTap = Gesture.Tap()
    .numberOfTaps(1)
    .onEnd(() => {
      if (onSingleTap) {
        runOnJS(onSingleTap)();
      }
    });

  const composed = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, singleTap));

  const animatedStyle = useAnimatedStyle(() => {
    const dismissProgress = Math.min(1, dismissY.value / 300);
    return {
      opacity: 1 - dismissProgress * 0.5,
      transform: [
        {translateX: translateX.value},
        {translateY: translateY.value + dismissY.value},
        {scale: scale.value * (1 - dismissProgress * 0.2)},
      ],
    };
  });

  return (
    <GestureDetector gesture={composed}>
      <Animated.Image
        source={{uri}}
        resizeMode="contain"
        style={[{width, height}, animatedStyle]}
      />
    </GestureDetector>
  );
}
