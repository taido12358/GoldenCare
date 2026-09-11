import React from 'react';
import {View, Text, TouchableOpacity, Image, StyleSheet, ViewStyle} from 'react-native';
import Card from './Card';
import Avatar from './Avatar';
import Icon from './Icon';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';

interface GreetingProps {
  senderName: string;
  senderAvatar?: string | null;
  content: string;
  photo_url?: string | null;
  occasion?: string | null;
  createdAt: string;
  reacted?: boolean;
  reaction?: string | null;
  isElderMode?: boolean;
  onReact?: (reaction: 'heart' | 'smile' | 'thanks') => void;
  style?: ViewStyle;
}

export default function GreetingCard({
  senderName,
  senderAvatar,
  content,
  photo_url,
  occasion,
  createdAt,
  reacted = false,
  reaction = null,
  isElderMode = false,
  onReact,
  style,
}: GreetingProps) {
  const timeAgo = formatTimeAgo(createdAt);
  const reactionButtons = [
    {key: 'heart' as const, icon: 'heart', label: 'Cảm ơn con'},
    {key: 'smile' as const, icon: 'happy-outline', label: 'Vui lắm'},
    {key: 'thanks' as const, icon: 'hand-left-outline', label: 'Cảm ơn'},
  ];

  return (
    <Card style={[isElderMode && styles.elderCard, style]}>
      <View style={styles.header}>
        <Avatar uri={senderAvatar} name={senderName} size={isElderMode ? 56 : 40} />
        <View style={styles.headerText}>
          <Text style={[styles.senderName, isElderMode && styles.elderName]}>
            {senderName}
          </Text>
          <Text style={[styles.time, isElderMode && styles.elderTime]}>{timeAgo}</Text>
        </View>
      </View>

      <Text style={[styles.content, isElderMode && styles.elderContent]}>
        {content}
      </Text>

      {photo_url && (
        <Image
          source={{uri: photo_url}}
          style={[styles.photo, isElderMode && styles.elderPhoto]}
          resizeMode="cover"
        />
      )}

      {occasion && (
        <View style={styles.occasionBadge}>
          <Icon name={occasionInfo(occasion).icon} size={12} color={Colors.secondary} />
          <Text style={styles.occasionText}>{occasionInfo(occasion).label}</Text>
        </View>
      )}

      {isElderMode && !reacted && onReact && (
        <View style={styles.reactionRow}>
          {reactionButtons.map(btn => (
            <TouchableOpacity
              key={btn.key}
              style={styles.reactionButton}
              onPress={() => onReact(btn.key)}
              activeOpacity={0.6}>
              <Icon name={btn.icon} size={28} color={Colors.primary} />
              <Text style={styles.reactionLabel}>{btn.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {reacted && reaction && (
        <View style={styles.reactedBadge}>
          <Text style={styles.reactedText}>
            ✅ Đã phản hồi: {reaction === 'heart' ? '❤️ Cảm ơn con' : reaction === 'smile' ? '😊 Vui lắm' : '🙏 Cảm ơn'}
          </Text>
        </View>
      )}
    </Card>
  );
}

function formatTimeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) {return 'Vừa xong';}
  if (diffMins < 60) {return `${diffMins} phút`;}
  if (diffHours < 24) {return `${diffHours} giờ`;}
  if (diffDays === 1) {return 'Hôm qua';}
  if (diffDays < 7) {return `${diffDays} ngày`;}
  return date.toLocaleDateString('vi-VN');
}

function occasionInfo(occasion: string): {icon: string; label: string} {
  const map: Record<string, {icon: string; label: string}> = {
    birthday: {icon: 'gift-outline', label: 'Sinh nhật'},
    death_anniversary: {icon: 'flame-outline', label: 'Ngày giỗ'},
    recovery: {icon: 'fitness-outline', label: 'Ốm dậy'},
    goal_achieved: {icon: 'trophy-outline', label: 'Đạt mục tiêu'},
    holiday: {icon: 'sparkles-outline', label: 'Lễ'},
    tet: {icon: 'flower-outline', label: 'Tết'},
    general: {icon: 'mail-outline', label: 'Thường'},
  };
  return map[occasion] || {icon: 'mail-outline', label: 'Lời chúc'};
}

const styles = StyleSheet.create({
  elderCard: {
    padding: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  headerText: {
    marginLeft: Spacing.sm,
    flex: 1,
  },
  senderName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  elderName: {
    fontSize: 22,
  },
  time: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  elderTime: {
    fontSize: 16,
  },
  content: {
    fontSize: 15,
    color: Colors.textPrimary,
    lineHeight: 22,
    marginBottom: Spacing.sm,
  },
  elderContent: {
    fontSize: 20,
    lineHeight: 28,
  },
  photo: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: Spacing.sm,
  },
  elderPhoto: {
    height: 280,
  },
  occasionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: Colors.secondaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: Spacing.sm,
  },
  occasionText: {
    fontSize: 12,
    color: Colors.secondary,
    fontWeight: '600',
  },
  reactionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  reactionButton: {
    alignItems: 'center',
    padding: Spacing.sm,
    minWidth: 80,
    minHeight: 56,
  },
  reactionLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  reactedBadge: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  reactedText: {
    fontSize: 15,
    color: Colors.success,
    fontWeight: '600',
    textAlign: 'center',
  },
});
