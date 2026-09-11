import React from 'react';
import {View, Text, StyleSheet, ViewStyle} from 'react-native';
import Card from './Card';
import Icon from './Icon';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';

interface HealthStatProps {
  type: 'steps' | 'water' | 'bmi' | 'weight';
  value: number;
  goal?: number;
  unit?: string;
  friendlyMessage?: string;
  style?: ViewStyle;
  isElderMode?: boolean;
}

export default function HealthStat({
  type,
  value,
  goal,
  unit,
  friendlyMessage,
  style,
  isElderMode = false,
}: HealthStatProps) {
  const config = getConfig(type);
  const percent = goal && goal > 0 ? Math.min(value / goal, 1) : null;

  const progressColor =
    percent !== null
      ? percent >= 1
        ? Colors.success
        : percent >= 0.8
          ? Colors.secondary
          : percent >= 0.5
            ? Colors.warning
            : Colors.info
      : Colors.primary;

  return (
    <Card style={[isElderMode && styles.elderCard, style]}>
      <View style={styles.header}>
        <Icon name={config.icon} size={24} color={Colors.primary} style={styles.icon} />
        <Text style={[styles.label, isElderMode && styles.elderLabel]}>
          {config.label}
        </Text>
      </View>

      <Text style={[styles.value, isElderMode && styles.elderValue, {color: progressColor}]}>
        {formatNumber(value)}
        {goal ? <Text style={styles.goal}> / {formatNumber(goal)}</Text> : null}
        <Text style={styles.unit}> {unit || config.unit}</Text>
      </Text>

      {percent !== null && (
        <View style={[styles.progressBg, isElderMode && styles.elderProgressBg]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.min(percent * 100, 100)}%`,
                backgroundColor: progressColor,
              },
            ]}
          />
        </View>
      )}

      {friendlyMessage && (
        <Text style={[styles.message, isElderMode && styles.elderMessage]}>
          {friendlyMessage}
        </Text>
      )}
    </Card>
  );
}

function getConfig(type: string) {
  const configs: Record<string, {icon: string; label: string; unit: string}> = {
    steps: {icon: 'walk-outline', label: 'Bước chân', unit: 'bước'},
    water: {icon: 'water-outline', label: 'Nước', unit: 'ml'},
    bmi: {icon: 'barbell-outline', label: 'BMI', unit: ''},
    weight: {icon: 'body-outline', label: 'Cân nặng', unit: 'kg'},
  };
  return configs[type] || {icon: 'stats-chart-outline', label: type, unit: ''};
}

function formatNumber(n: number): string {
  return n.toLocaleString('vi-VN');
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
  icon: {
    marginRight: Spacing.sm,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  elderLabel: {
    fontSize: 20,
  },
  value: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  elderValue: {
    fontSize: 48,
  },
  goal: {
    fontSize: 18,
    fontWeight: '400',
    color: Colors.textSecondary,
  },
  unit: {
    fontSize: 16,
    fontWeight: '400',
    color: Colors.textSecondary,
  },
  progressBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  elderProgressBg: {
    height: 12,
    borderRadius: 6,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  message: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    marginTop: Spacing.xs,
  },
  elderMessage: {
    fontSize: 18,
  },
});
