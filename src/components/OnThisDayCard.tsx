import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Image, ScrollView} from 'react-native';
import {Colors} from '../theme/colors';
import {Spacing, Radius} from '../theme/spacing';
import {memoryService, OnThisDayMemory} from '../services/memoryService';
import {logger} from '../utils/logger';
import Card from './Card';
import Icon from './Icon';

interface Props {
  familyId: string;
  onPressMemory: (memoryId: string) => void;
}

function yearsAgoLabel(n: number): string {
  return n === 1 ? '1 năm trước' : `${n} năm trước`;
}

/**
 * Thẻ "Ngày này năm xưa" — kỷ niệm cùng ngày-tháng hôm nay ở các năm trước, gợi lại
 * bất ngờ thay vì phải tự lục Timeline. Xem docs/project/ui-ux-upgrade-plan.md mục 5
 * (P0) + mục 4.2. Chỉ dùng ở màn hình Con cháu (Trang chủ/Timeline) — không gắn vào
 * Ông bà, giữ đúng Rule 05 "không thêm decoration rườm rà vào màn elder".
 */
export default function OnThisDayCard({familyId, onPressMemory}: Props) {
  const [memories, setMemories] = useState<OnThisDayMemory[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await memoryService.getOnThisDay(familyId);
      setMemories(res.data?.data?.memories ?? []);
    } catch (err: unknown) {
      logger.warn('OnThisDayCard: tải "Ngày này năm xưa" thất bại', err);
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || memories.length === 0) {
    return null;
  }

  return (
    <Card style={styles.card} elevation="low">
      <View style={styles.headerRow}>
        <Icon name="calendar-outline" size={18} color={Colors.primary} style={styles.icon} />
        <Text style={styles.heading}>Ngày này năm xưa</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {memories.map(m => (
          <TouchableOpacity
            key={m.id}
            style={styles.item}
            activeOpacity={0.85}
            onPress={() => onPressMemory(m.id)}>
            <View style={styles.thumbWrap}>
              {m.cover_photo_url ? (
                <Image source={{uri: m.cover_photo_url}} style={styles.thumb} resizeMode="cover" />
              ) : (
                <View style={[styles.thumb, styles.thumbPlaceholder]}>
                  <Icon name="image-outline" size={22} color={Colors.textLight} />
                </View>
              )}
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{yearsAgoLabel(m.years_ago)}</Text>
              </View>
            </View>
            <Text style={styles.title} numberOfLines={1}>{m.title}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.secondaryLight,
    borderWidth: 1,
    borderColor: Colors.secondary,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  headerRow: {flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm},
  icon: {marginRight: Spacing.sm},
  heading: {fontSize: 15, fontWeight: '800', color: Colors.textPrimary},
  scrollContent: {gap: 10, paddingRight: 4},
  item: {width: 104},
  thumbWrap: {width: 104, height: 104, borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: Colors.border},
  thumb: {width: '100%', height: '100%'},
  thumbPlaceholder: {
    backgroundColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: Colors.overlayDarker,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: {color: Colors.white, fontSize: 10, fontWeight: '800'},
  title: {fontSize: 11, fontWeight: '700', color: Colors.textPrimary, marginTop: 5},
});
