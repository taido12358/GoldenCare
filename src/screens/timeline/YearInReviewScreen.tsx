import React, {useEffect, useRef, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ScrollView, Image} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing, Radius} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {yearInReviewService, YearInReview} from '../../services/yearInReviewService';
import {logger} from '../../utils/logger';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import type {TimelineStackParamList} from '../../navigation/AppNavigator';

const CURRENT_YEAR = new Date().getFullYear();

function StatTile({icon, label, value}: {icon: string; label: string; value: string}) {
  return (
    <Card style={styles.statTile} elevation="low">
      <View style={styles.statIconCircle}>
        <Icon name={icon} size={19} color={Colors.primary} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Card>
  );
}

export default function YearInReviewScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TimelineStackParamList>>();
  const familyId = useFamilyStore(state => state.familyId);
  const [year, setYear] = useState(CURRENT_YEAR);
  const [review, setReview] = useState<YearInReview | null>(null);
  const [loading, setLoading] = useState(true);
  // Bug thật (cùng lớp lỗi đã sửa ở web YearInReviewPage.tsx): nút ‹/› đổi năm nằm trong header,
  // render không phụ thuộc `loading` nên vẫn bấm được khi request trước chưa xong. Bấm liên tục
  // bắn nhiều request chồng nhau; nếu phản hồi của năm TRƯỚC về sau phản hồi của năm hiện tại
  // (hoàn toàn có thể xảy ra do mạng), màn hình hiện tiêu đề năm mới nhưng số liệu lại là năm cũ.
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (!familyId) {setLoading(false); return;}
    const seq = ++requestSeqRef.current;
    setLoading(true);
    yearInReviewService.get(familyId, year)
      .then(res => { if (seq === requestSeqRef.current) {setReview(res.data?.data ?? null);} })
      .catch(err => {
        if (seq !== requestSeqRef.current) {return;}
        logger.warn('YearInReviewScreen: tải thất bại', err);
        setReview(null);
      })
      .finally(() => { if (seq === requestSeqRef.current) {setLoading(false);} });
  }, [familyId, year]);

  const isEmpty = review && review.total_memories === 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerTitleRow}>
          <Icon name="sparkles-outline" size={16} color={Colors.textPrimary} />
          <Text style={styles.headerTitle}>Năm nhìn lại</Text>
        </View>
        <View style={styles.yearNav}>
          <TouchableOpacity onPress={() => setYear(y => y - 1)} hitSlop={8} disabled={year <= 2020}>
            <Text style={[styles.yearNavArrow, year <= 2020 && styles.yearNavArrowDisabled]}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.yearText}>{year}</Text>
          <TouchableOpacity onPress={() => setYear(y => Math.min(CURRENT_YEAR, y + 1))} hitSlop={8} disabled={year >= CURRENT_YEAR}>
            <Text style={[styles.yearNavArrow, year >= CURRENT_YEAR && styles.yearNavArrowDisabled]}>›</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <LoadingScreen message="Đang tổng hợp năm..." />
      ) : !review || isEmpty ? (
        <EmptyState
          icon="calendar-outline"
          title={`Chưa có kỷ niệm nào trong năm ${year}`}
          message="Hãy tạo kỷ niệm đầu tiên của năm để năm sau có gì đó để nhìn lại nhé!"
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <FadeInView delay={0}>
            <View style={styles.statsGrid}>
              <StatTile icon="camera-outline" label="Kỷ niệm đã lưu" value={String(review.total_memories)} />
              <StatTile icon="images-outline" label="Bức ảnh đã chụp" value={String(review.total_photos)} />
              <StatTile icon="mail-outline" label="Lời chúc đã gửi" value={String(review.total_greetings)} />
              <StatTile icon="calendar-outline" label="Ngày lễ, ngày giỗ" value={String(review.total_family_events)} />
            </View>
          </FadeInView>

          {review.top_contributor && (
            <FadeInView delay={100}>
              <Card style={styles.contributorCard} elevation="low">
                <Avatar uri={review.top_contributor.avatar_url} name={review.top_contributor.name ?? '?'} size={52} />
                <View style={styles.contributorText}>
                  <View style={styles.contributorTitleRow}>
                    <Icon name="trophy-outline" size={14} color={Colors.secondaryDark} />
                    <Text style={styles.contributorTitle}>{review.top_contributor.name ?? 'Thành viên'}</Text>
                  </View>
                  <Text style={styles.contributorSub}>
                    Người lưu giữ nhiều kỷ niệm nhất năm {year} — {review.top_contributor.memory_count} kỷ niệm
                  </Text>
                </View>
              </Card>
            </FadeInView>
          )}

          {review.highlights.length > 0 && (
            <View style={styles.highlightsSection}>
              <View style={styles.sectionTitleRow}>
                <Icon name="sparkles-outline" size={15} color={Colors.textPrimary} />
                <Text style={styles.sectionTitle}>Kỷ niệm nổi bật</Text>
              </View>
              <View style={styles.highlightsGrid}>
                {review.highlights.map((h, index) => (
                  <ListReveal key={h.id} index={index}>
                    <TouchableOpacity
                      style={styles.highlightItem}
                      activeOpacity={0.85}
                      onPress={() => navigation.navigate('MemoryDetail', {memoryId: h.id})}>
                      <Image
                        source={h.cover_photo_url ? {uri: h.cover_photo_url} : undefined}
                        style={styles.highlightImage}
                        resizeMode="cover"
                      />
                      <Text style={styles.highlightTitle} numberOfLines={1}>{h.title}</Text>
                      <Text style={styles.highlightSub}>{h.photo_count} ảnh</Text>
                    </TouchableOpacity>
                  </ListReveal>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      )}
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
  headerTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  headerTitle: {fontSize: 16, fontWeight: '800', color: Colors.textPrimary},
  yearNav: {flexDirection: 'row', alignItems: 'center', gap: 6},
  yearNavArrow: {fontSize: 22, fontWeight: '700', color: Colors.primary, paddingHorizontal: 4},
  yearNavArrowDisabled: {color: Colors.textMuted},
  yearText: {fontSize: 15, fontWeight: '800', color: Colors.textPrimary, minWidth: 44, textAlign: 'center'},
  scrollContent: {paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl},
  statsGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md},
  statTile: {width: '47%', alignItems: 'flex-start', gap: 4},
  statIconCircle: {width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: 4, backgroundColor: Colors.primaryLight},
  statValue: {fontSize: 22, fontWeight: '800', color: Colors.textPrimary},
  statLabel: {fontSize: 11, fontWeight: '600', color: Colors.textSecondary},
  contributorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.secondaryLight,
    borderWidth: 1,
    borderColor: Colors.secondary,
    marginBottom: Spacing.md,
  },
  contributorText: {flex: 1},
  contributorTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  contributorTitle: {fontSize: 15, fontWeight: '800', color: Colors.textPrimary},
  contributorSub: {fontSize: 12, color: Colors.textSecondary, marginTop: 2, lineHeight: 17},
  highlightsSection: {marginTop: Spacing.sm},
  sectionTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.sm},
  sectionTitle: {fontSize: 15, fontWeight: '800', color: Colors.textPrimary},
  highlightsGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  highlightItem: {width: '31%'},
  highlightImage: {width: '100%', aspectRatio: 1, borderRadius: Radius.lg, backgroundColor: Colors.border},
  highlightTitle: {fontSize: 12, fontWeight: '700', color: Colors.textPrimary, marginTop: 5},
  highlightSub: {fontSize: 10, color: Colors.textMuted, marginTop: 1},
});
