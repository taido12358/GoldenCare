import React, {useEffect, useState} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';
import {familyService, EngagementMember} from '../services/familyService';
import {logger} from '../utils/logger';
import Card from './Card';
import Avatar from './Avatar';
import Icon from './Icon';

function statusText(m: EngagementMember): string {
  const parts: string[] = [];
  if (m.days_since_active === null) {parts.push('chưa từng mở app');}
  else if (m.days_since_active > 14) {parts.push(`${m.days_since_active} ngày chưa mở app`);}
  if (m.days_since_greeting === null) {parts.push('chưa gửi lời chúc nào');}
  else if (m.days_since_greeting > 30) {parts.push(`${m.days_since_greeting} ngày chưa gửi lời chúc`);}
  return parts.join(' · ') || 'Lâu rồi chưa thấy hoạt động';
}

/**
 * Thẻ "Nhắc gắn kết" — chỉ admin gia đình thấy, nhắc nhẹ (không phán xét) những
 * thành viên lâu chưa mở app/gửi lời chúc. Tự ẩn nếu không ai cần nhắc. Xem
 * docs/project/ui-ux-upgrade-plan.md mục 6 Giai đoạn D, mục 13.
 */
export default function EngagementInsightCard({familyId}: {familyId: string}) {
  const [members, setMembers] = useState<EngagementMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    familyService.getEngagementInsight(familyId)
      .then(res => {
        if (!alive) {return;}
        setMembers((res.data?.data?.members ?? []).filter(m => m.needs_attention));
      })
      .catch(err => logger.warn('EngagementInsightCard: tải thất bại', err))
      .finally(() => { if (alive) {setLoading(false);} });
    return () => { alive = false; };
  }, [familyId]);

  if (loading || members.length === 0) {
    return null;
  }

  return (
    <Card style={styles.card} elevation="low">
      <View style={styles.headerRow}>
        <Icon name="people-outline" size={18} color={Colors.primary} style={styles.icon} />
        <Text style={styles.heading}>Nhắc gắn kết gia đình</Text>
      </View>
      <Text style={styles.subtitle}>Lâu rồi chưa thấy các thành viên này ghé thăm hoặc gửi lời chúc:</Text>
      {members.map(m => (
        <View key={m.user_id} style={styles.row}>
          <Avatar uri={m.avatar_url} name={m.name ?? '?'} size={34} />
          <View style={styles.textBlock}>
            <Text style={styles.name}>{m.name ?? 'Thành viên'}</Text>
            <Text style={styles.status}>{statusText(m)}</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.tintGreen,
    borderWidth: 1,
    borderColor: Colors.success,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  headerRow: {flexDirection: 'row', alignItems: 'center', marginBottom: 4},
  icon: {marginRight: Spacing.sm},
  heading: {fontSize: 15, fontWeight: '800', color: Colors.textPrimary},
  subtitle: {fontSize: 12, color: Colors.textSecondary, marginBottom: Spacing.sm},
  row: {flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: Spacing.sm},
  textBlock: {flex: 1},
  name: {fontSize: 13, fontWeight: '700', color: Colors.textPrimary},
  status: {fontSize: 12, color: Colors.textSecondary, marginTop: 1},
});
