import React from 'react';
import {View, Text, StyleSheet, ViewStyle} from 'react-native';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';
import Icon from './Icon';

interface EmptyStateProps {
  icon?: string;
  title: string;
  message?: string;
  style?: ViewStyle;
}

// `icon` nhận tên Ionicons (vd. "mail-outline") để hiện Icon vector — vẫn nhận
// emoji thô (vd. "📭") để tương thích ngược với các màn chưa migrate, hiện lại
// dạng Text như trước.
const ICON_NAME_RE = /^[a-z][a-z0-9-]*$/;

export default function EmptyState({
  icon = 'folder-open-outline',
  title,
  message,
  style,
}: EmptyStateProps) {
  const isVectorIcon = ICON_NAME_RE.test(icon);
  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconWrap}>
        {isVectorIcon ? (
          <Icon name={icon} size={52} color={Colors.primary} />
        ) : (
          <Text style={styles.icon}>{icon}</Text>
        )}
      </View>
      <Text style={styles.title}>{title}</Text>
      {message && <Text style={styles.message}>{message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  icon: {
    fontSize: 52,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    letterSpacing: 0.2,
  },
  message: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});
