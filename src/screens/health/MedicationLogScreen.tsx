import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {useFamilyStore} from '../../store/useFamilyStore';
import {
  healthService,
  type MedicationLog,
  type AdherenceResult,
} from '../../services/healthService';
import {toYMD} from '../../utils/dateFormatter';
import Avatar from '../../components/Avatar';
import LoadingScreen from '../../components/LoadingScreen';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

interface LogGroup {
  date: string;
  logs: MedicationLog[];
}

export default function MedicationLogScreen() {
  const user = useAuthStore(s => s.user);
  const members = useFamilyStore(s => s.members);
  const elders = members.filter(m => m.role === 'elder');
  const isElder = user?.role === 'elder';

  const [selectedElderId, setSelectedElderId] = useState<string>(
    isElder ? user?.id ?? '' : elders[0]?.user_id ?? '',
  );
  // Bug thật: elders (từ useFamilyStore) có thể nạp SAU khi màn hình này đã mount (gọi song song
  // lúc đăng nhập) — nếu chỉ khởi tạo 1 lần trong useState, selectedElderId kẹt ở '' mãi mãi, danh
  // sách lịch sử + biểu đồ tuân thủ không bao giờ tải dù server đã có dữ liệu (cùng lỗi đã sửa ở
  // MedicationManagerScreen.tsx và HealthDashboardScreen.tsx).
  useEffect(() => {
    if (!isElder && !selectedElderId && elders.length > 0) {
      setSelectedElderId(elders[0].user_id);
    }
  }, [isElder, elders, selectedElderId]);

  const [currentDate, setCurrentDate] = useState(new Date());
  const [logGroups, setLogGroups] = useState<LogGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adherence, setAdherence] = useState<AdherenceResult | null>(null);
  const [adherenceDays, setAdherenceDays] = useState<7 | 30>(7);

  // Biểu đồ tuân thủ — lỗi phần này không kéo sập danh sách lịch sử.
  useEffect(() => {
    if (!selectedElderId) {
      return;
    }
    healthService
      .getAdherence(selectedElderId, adherenceDays)
      .then(res => setAdherence(res.data?.data ?? null))
      .catch(() => setAdherence(null));
  }, [selectedElderId, adherenceDays]);

  const fetchLogs = useCallback(async () => {
    if (!selectedElderId) {
      return;
    }
    try {
      setError(null);
      const dateStr = toYMD(currentDate);   // ngày LOCAL — không dùng UTC
      const res = await healthService.getMedicationLogs(selectedElderId, dateStr);
      const logs = res.data?.data?.logs ?? [];
      const group = groupLogsByDate(logs, dateStr);
      setLogGroups(group);
    } catch (err: unknown) {
      // Bug thật: err instanceof Error luôn đúng với lỗi Axios nên err.message luôn được dùng — đó
      // là chuỗi kỹ thuật tiếng Anh của Axios, không phải thông điệp server thật trả về. Dùng
      // getFriendlyErrorMessage thay vì err.message trực tiếp.
      setError(getFriendlyErrorMessage(err, 'Không thể tải lịch sử uống thuốc'));
    }
  }, [selectedElderId, currentDate]);

  useEffect(() => {
    setLoading(true);
    fetchLogs().finally(() => setLoading(false));
  }, [fetchLogs]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchLogs();
    setRefreshing(false);
  }, [fetchLogs]);

  const goToPrevDay = () => {
    const prev = new Date(currentDate);
    prev.setDate(prev.getDate() - 1);
    setCurrentDate(prev);
  };

  const goToNextDay = () => {
    const next = new Date(currentDate);
    next.setDate(next.getDate() + 1);
    if (next <= new Date()) {
      setCurrentDate(next);
    }
  };

  const isToday = toYMD(currentDate) === toYMD(new Date());

  const formatDate = (d: Date): string => {
    const day = d.getDate();
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
  };

  if (loading) {
    return <LoadingScreen message="Đang tải lịch sử uống thuốc..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchLogs} />;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <FadeInView>
        <Text style={styles.title}>Lịch sử uống thuốc</Text>

        {!isElder && elders.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.elderSelector}
            contentContainerStyle={styles.elderSelectorContent}>
            {elders.map(elder => (
              <TouchableOpacity
                key={elder.user_id}
                style={[
                  styles.elderChip,
                  selectedElderId === elder.user_id &&
                    styles.elderChipActive,
                ]}
                onPress={() => setSelectedElderId(elder.user_id)}>
                <Avatar name={elder.name} size={28} />
                <Text
                  style={[
                    styles.elderChipText,
                    selectedElderId === elder.user_id &&
                      styles.elderChipTextActive,
                  ]}>
                  {elder.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {adherence && adherence.daily.some(d => d.total > 0) && (
          <View style={styles.adherenceCard}>
            <View style={styles.adherenceHeader}>
              <Text style={styles.adherenceTitle}>Tuân thủ uống thuốc</Text>
              <View style={styles.adherenceToggle}>
                {([7, 30] as const).map(d => (
                  <TouchableOpacity
                    key={d}
                    style={[
                      styles.adherenceToggleBtn,
                      adherenceDays === d && styles.adherenceToggleBtnActive,
                    ]}
                    onPress={() => setAdherenceDays(d)}>
                    <Text
                      style={[
                        styles.adherenceToggleText,
                        adherenceDays === d && styles.adherenceToggleTextActive,
                      ]}>
                      {d} ngày
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            {adherence.overall_percent !== null && (
              <Text style={styles.adherenceHero}>
                {adherence.overall_percent}
                <Text style={styles.adherenceHeroUnit}>%</Text>
              </Text>
            )}
            <View style={styles.adherenceChart}>
              {adherence.daily.map(d => (
                <View key={d.date} style={styles.adherenceBarSlot}>
                  {d.percent === null ? (
                    <View style={styles.adherenceBarEmpty} />
                  ) : (
                    <View
                      style={[
                        styles.adherenceBar,
                        {height: Math.max(4, (d.percent / 100) * 56)},
                      ]}
                    />
                  )}
                </View>
              ))}
            </View>
            <View style={styles.adherenceAxis}>
              <Text style={styles.adherenceAxisLabel}>
                {adherence.from.slice(8, 10)}/{adherence.from.slice(5, 7)}
              </Text>
              <Text style={styles.adherenceAxisLabel}>
                {adherence.to.slice(8, 10)}/{adherence.to.slice(5, 7)}
              </Text>
            </View>
            {(() => {
              const missedTotal = adherence.daily.reduce((s, d) => s + d.missed, 0);
              return missedTotal > 0 ? (
                <View style={styles.adherenceMissedRow}>
                  <Icon name="warning-outline" size={14} color={Colors.danger} />
                  <Text style={styles.adherenceMissedNote}>
                    {' '}{missedTotal} liều bỏ lỡ trong {adherence.days} ngày qua
                  </Text>
                </View>
              ) : null;
            })()}
          </View>
        )}

        <View style={styles.dateNav}>
          <TouchableOpacity
            onPress={goToPrevDay}
            style={styles.dateArrow}
            activeOpacity={0.7}>
            <Text style={styles.dateArrowText}>◀</Text>
          </TouchableOpacity>
          <View style={styles.dateTextRow}>
            <Icon name="calendar-outline" size={16} />
            <Text style={styles.dateText}> {formatDate(currentDate)}</Text>
          </View>
          <TouchableOpacity
            onPress={goToNextDay}
            style={[styles.dateArrow, isToday && styles.dateArrowDisabled]}
            activeOpacity={0.7}
            disabled={isToday}>
            <Text
              style={[
                styles.dateArrowText,
                isToday && styles.dateArrowTextDisabled,
              ]}>
              ▶
            </Text>
          </TouchableOpacity>
        </View>

        {logGroups.length === 0 ? (
          <EmptyState
            icon="clipboard-outline"
            title="Không có dữ liệu"
            message="Chưa có lịch sử uống thuốc cho ngày này"
          />
        ) : (
          logGroups.map((group, gIdx) => (
            <View key={group.date}>
              {gIdx > 0 && <View style={styles.divider} />}
              <View style={styles.groupDateRow}>
                <Icon name="calendar-outline" size={15} color={Colors.textSecondary} />
                <Text style={styles.groupDate}> {group.date}</Text>
              </View>
              {group.logs.map((log, lIdx) => (
                <ListReveal key={log.id} index={lIdx} style={styles.logRow}>
                  <Icon
                    name={getStatusIconName(log.status)}
                    color={getStatusIconColor(log.status)}
                    size={18}
                  />
                  <Text style={styles.logTime}>{log.scheduled_time}</Text>
                  <View style={styles.logInfo}>
                    <Text style={styles.logMedName} numberOfLines={1}>
                      {log.medication_name ?? 'Thuốc'}
                      {log.dosage ? ` · ${log.dosage}` : ''}
                    </Text>
                    <Text style={styles.logStatusLabel}>
                      {getStatusLabel(log.status)}
                      {log.taken_at ? `  (${log.taken_at})` : ''}
                    </Text>
                  </View>
                </ListReveal>
              ))}
            </View>
          ))
        )}
        </FadeInView>
      </ScrollView>
    </View>
  );
}

function getStatusIconName(status: MedicationLog['status']): string {
  switch (status) {
    case 'taken':
      return 'checkmark-circle';
    case 'skipped':
      return 'close-circle';
    case 'pending':
      return 'time-outline';
    case 'missed':
      return 'warning';
  }
}

function getStatusIconColor(status: MedicationLog['status']): string {
  switch (status) {
    case 'taken':
      return Colors.success;
    case 'skipped':
      return Colors.textSecondary;
    case 'pending':
      return Colors.warning;
    case 'missed':
      return Colors.danger;
  }
}

function getStatusLabel(status: MedicationLog['status']): string {
  switch (status) {
    case 'taken':
      return 'Đã uống';
    case 'skipped':
      return 'Bỏ qua';
    case 'pending':
      return 'Chờ';
    case 'missed':
      return 'Bỏ lỡ';
  }
}

function groupLogsByDate(
  logs: MedicationLog[],
  currentDate: string,
): LogGroup[] {
  if (logs.length === 0) {
    return [];
  }
  const todayLogs = logs.filter(
    log => log.scheduled_time.slice(0, 10) === currentDate,
  );

  if (todayLogs.length === 0) {
    const sorted = [...logs].sort(
      (a, b) => b.scheduled_time.localeCompare(a.scheduled_time),
    );
    const groups = new Map<string, MedicationLog[]>();
    for (const log of sorted) {
      const date = log.scheduled_time.slice(0, 10);
      if (!groups.has(date)) {
        groups.set(date, []);
      }
      groups.get(date)!.push(log);
    }
    return Array.from(groups.entries()).map(([date, logs]) => ({
      date,
      logs,
    }));
  }

  const sorted = [...logs].sort(
    (a, b) => b.scheduled_time.localeCompare(a.scheduled_time),
  );
  const groups = new Map<string, MedicationLog[]>();
  for (const log of sorted) {
    const date = log.scheduled_time.slice(0, 10);
    if (!groups.has(date)) {
      groups.set(date, []);
    }
    groups.get(date)!.push(log);
  }
  return Array.from(groups.entries()).map(([date, logs]) => ({date, logs}));
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  elderSelector: {
    marginBottom: Spacing.md,
  },
  elderSelectorContent: {
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  elderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.xs,
  },
  elderChipActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  elderChipText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  elderChipTextActive: {
    color: Colors.primaryDark,
  },
  adherenceCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  adherenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  adherenceTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  adherenceToggle: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  adherenceToggleBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  adherenceToggleBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  adherenceToggleText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  adherenceToggleTextActive: {
    color: Colors.primaryDark,
  },
  adherenceHero: {
    fontSize: 32,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  adherenceHeroUnit: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  adherenceChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 56,
    gap: 2,
  },
  adherenceBarSlot: {
    flex: 1,
    alignItems: 'stretch',
    justifyContent: 'flex-end',
  },
  adherenceBar: {
    backgroundColor: Colors.primary,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  adherenceBarEmpty: {
    height: 4,
    backgroundColor: Colors.border,
    borderRadius: 2,
  },
  adherenceAxis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  adherenceAxisLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  adherenceMissedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  adherenceMissedNote: {
    fontSize: 13,
    color: Colors.danger,
    fontWeight: '600',
  },
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    gap: Spacing.lg,
  },
  dateArrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateArrowDisabled: {
    opacity: 0.3,
  },
  dateArrowText: {
    fontSize: 18,
    color: Colors.primaryDark,
  },
  dateArrowTextDisabled: {
    color: Colors.textLight,
  },
  dateTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md,
  },
  groupDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  groupDate: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.white,
    borderRadius: 8,
    marginBottom: Spacing.xs,
    gap: Spacing.sm,
  },
  logStatus: {
    fontSize: 18,
  },
  logTime: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  logInfo: {
    flex: 1,
  },
  logMedName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  logStatusLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 1,
  },
});
