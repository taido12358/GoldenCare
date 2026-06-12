import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';
import {widgetService, WidgetData} from '../services/widgetService';
import {useWidgetStore} from '../store/useWidgetStore';
import {logger} from '../utils/logger';

interface FamilyWidgetProps {
  userId: string;
  onPress?: () => void;
}

interface WidgetContent {
  photoUrl: string | null;
  greetingContent: string | null;
  greetingSenderName: string | null;
  eventReminder: string | null;
}

export default function FamilyWidget({userId, onPress}: FamilyWidgetProps) {
  const persistWidget = useWidgetStore(s => s.setWidgetData);

  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState<WidgetContent>({
    photoUrl: null,
    greetingContent: null,
    greetingSenderName: null,
    eventReminder: null,
  });

  useEffect(() => {
    let mounted = true;

    const loadWidget = async () => {
      try {
        // Try store first (đã persist MMKV → hiện ngay nội dung cũ, offline-first).
        const cached = useWidgetStore.getState();
        if (cached.latestPhoto || cached.latestGreeting) {
          setContent({
            photoUrl: cached.latestPhoto,
            greetingContent: cached.latestGreeting,
            greetingSenderName: cached.greetingSender,
            eventReminder: cached.eventReminder,
          });
          setLoading(false);
          return;
        }

        const res = await widgetService.getWidgetData(userId);
        const data: WidgetData = res.data?.data;

        if (data && mounted) {
          const newContent: WidgetContent = {
            photoUrl: data.photo_url,
            greetingContent: data.greeting_content,
            greetingSenderName: data.greeting_sender_name,
            eventReminder: data.event_reminder,
          };
          setContent(newContent);

          persistWidget({
            photo_url: data.photo_url,
            greeting_content: data.greeting_content,
            greeting_sender_name: data.greeting_sender_name,
            event_reminder: data.event_reminder,
            updated_at: data.updated_at,
          });
        }
      } catch (err: unknown) {
        // Widget shows default content on error
        logger.warn('FamilyWidget: tải dữ liệu widget thất bại', err);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadWidget();
    return () => {
      mounted = false;
    };
  }, [userId, persistWidget]);

  const hasData =
    content.photoUrl || content.greetingContent || content.eventReminder;

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color={Colors.primary} />
        <Text style={styles.brandText}>Golden Memories</Text>
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityLabel="Golden Memories Widget - Chạm để mở ứng dụng"
      accessibilityRole="button">
      {hasData ? (
        <>
          {/* Photo thumbnail */}
          <View style={styles.photoContainer}>
            {content.photoUrl ? (
              <Image
                source={{uri: content.photoUrl}}
                style={styles.thumbnail}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Text style={styles.photoPlaceholderIcon}>🌸</Text>
              </View>
            )}
          </View>

          {/* Greeting content */}
          <View style={styles.contentArea}>
            {content.greetingContent ? (
              <>
                <Text style={styles.greetingContent} numberOfLines={2}>
                  "{content.greetingContent}"
                </Text>
                {content.greetingSenderName ? (
                  <View style={styles.senderRow}>
                    <Text style={styles.heartIcon}>❤️</Text>
                    <Text style={styles.senderName}>
                      — {content.greetingSenderName}
                    </Text>
                  </View>
                ) : null}
              </>
            ) : (
              <Text style={styles.defaultGreeting}>
                Chào ngày mới Ông/Bà nhé! 🌸
              </Text>
            )}

            {/* Event reminder */}
            {content.eventReminder ? (
              <View style={styles.eventRow}>
                <Text style={styles.eventIcon}>📅</Text>
                <Text style={styles.eventText} numberOfLines={1}>
                  {content.eventReminder}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Branding */}
          <View style={styles.brandingRow}>
            <Text style={styles.brandText}>Golden Memories</Text>
          </View>
        </>
      ) : (
        /* Default content when no data */
        <View style={styles.defaultContainer}>
          <Text style={styles.defaultIcon}>🌸</Text>
          <Text style={styles.defaultTitle}>
            Chào ngày mới Ông/Bà nhé!
          </Text>
          <Text style={styles.defaultSubtitle}>
            Chạm để mở ứng dụng
          </Text>
          <View style={styles.brandingRow}>
            <Text style={styles.brandText}>Golden Memories</Text>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    shadowColor: Colors.black,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    overflow: 'hidden',
  },
  // Photo
  photoContainer: {
    width: '100%',
    height: 120,
    backgroundColor: Colors.border,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  photoPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  photoPlaceholderIcon: {
    fontSize: 48,
  },
  // Content
  contentArea: {
    padding: Spacing.sm,
  },
  greetingContent: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  heartIcon: {
    fontSize: 16,
    marginRight: 4,
  },
  senderName: {
    fontSize: 13,
    color: Colors.primary,
    fontWeight: '600',
  },
  defaultGreeting: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  // Event
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  eventIcon: {
    fontSize: 16,
    marginRight: Spacing.xs,
  },
  eventText: {
    fontSize: 13,
    color: Colors.secondary,
    fontWeight: '600',
    flex: 1,
  },
  // Branding
  brandingRow: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  brandText: {
    fontSize: 10,
    color: Colors.textLight,
    fontWeight: '500',
    textAlign: 'right',
  },
  // Default (no data)
  defaultContainer: {
    padding: Spacing.lg,
    alignItems: 'center',
  },
  defaultIcon: {
    fontSize: 48,
    marginBottom: Spacing.sm,
  },
  defaultTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  defaultSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
});
