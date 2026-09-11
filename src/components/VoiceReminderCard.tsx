import React, {useEffect, useState, useCallback} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ActivityIndicator} from 'react-native';
import Video from 'react-native-video';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';
import {calendarService, VoiceReminder} from '../services/calendarService';
import {logger} from '../utils/logger';
import Card from './Card';
import Icon from './Icon';

interface Props {
  familyId: string;
  isElder?: boolean;
}

/**
 * Thẻ "Nhắc bằng giọng nói" (Commad.md #8).
 * Hiển thị câu nhắc của hôm nay; nếu backend đã tạo audio (Supertonic) thì phát
 * ngay trong app bằng react-native-video (ẩn, audio-only) — không mở trình duyệt.
 */
export default function VoiceReminderCard({familyId, isElder = false}: Props) {
  const [reminder, setReminder] = useState<VoiceReminder | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [playing, setPlaying] = useState<boolean>(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await calendarService.getVoiceReminderToday(familyId);
      if (res.data.success) {
        setReminder(res.data.data.reminder);
      }
    } catch (e) {
      logger.warn('VoiceReminder load failed', e);
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <Card style={styles.card}>
        <ActivityIndicator color={Colors.primary} />
      </Card>
    );
  }

  if (!reminder) {
    return null;
  }

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <Icon name="volume-high-outline" size={20} color={Colors.primary} style={styles.icon} />
        <Text style={[styles.heading, isElder && styles.headingElder]}>Lời nhắc hôm nay</Text>
      </View>
      <Text style={[styles.text, isElder && styles.textElder]}>{reminder.text}</Text>
      {reminder.audio_url ? (
        <>
          <TouchableOpacity
            style={styles.playButton}
            onPress={() => setPlaying(p => !p)}
            activeOpacity={0.8}>
            <Text style={[styles.playText, isElder && styles.playTextElder]}>
              {playing ? '⏸  Dừng đọc' : '▶  Nghe đọc'}
            </Text>
          </TouchableOpacity>
          {/* Trình phát ẩn — chỉ mount khi bấm nghe, phát xong tự gỡ để lần sau đọc lại từ đầu */}
          {playing && (
            <Video
              source={{uri: reminder.audio_url}}
              style={styles.hiddenPlayer}
              playInBackground={false}
              ignoreSilentSwitch="ignore"
              onEnd={() => setPlaying(false)}
              onError={e => {
                logger.warn('VoiceReminder play failed', e);
                setPlaying(false);
              }}
            />
          )}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  icon: {
    marginRight: Spacing.sm,
  },
  heading: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  headingElder: {
    fontSize: 18,
  },
  text: {
    fontSize: 15,
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  textElder: {
    fontSize: 20,
    lineHeight: 30,
  },
  playButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.md,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: 20,
  },
  playText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
  playTextElder: {
    fontSize: 18,
  },
  hiddenPlayer: {
    width: 0,
    height: 0,
  },
});
