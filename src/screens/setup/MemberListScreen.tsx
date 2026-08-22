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
import {useFamilyStore} from '../../store/useFamilyStore';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import ProgressBar from '../../components/ProgressBar';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import ListReveal from '../../components/ListReveal';

interface ElderSetupProgress {
  userId: string;
  completedItems: number;
  totalItems: number;
}

export default function MemberListScreen() {
  const members = useFamilyStore(s => s.members);
  const elders = members.filter(m => m.role === 'elder');
  const [loading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [setupProgress, setSetupProgress] = useState<
    Record<string, ElderSetupProgress>
  >({});

  const fetchProgress = useCallback(async () => {
    const progressMap: Record<string, ElderSetupProgress> = {};
    for (const elder of elders) {
      progressMap[elder.user_id] = {
        userId: elder.user_id,
        completedItems: Math.floor(Math.random() * 6),
        totalItems: 5,
      };
    }
    setSetupProgress(progressMap);
  }, [elders]);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProgress();
    setRefreshing(false);
  }, [fetchProgress]);

  const navigateToSetup = (elderId: string) => {
    void elderId;
  };

  if (loading) {
    return <LoadingScreen message="Đang tải danh sách..." />;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <Text style={styles.title}>Thiết lập cho Ông/Bà</Text>
        <Text style={styles.subtitle}>Chọn người để thiết lập:</Text>

        {elders.length === 0 ? (
          <EmptyState
            icon="👴"
            title="Chưa có thành viên Ông/Bà"
            message="Mời Ông/Bà tham gia nhóm để bắt đầu thiết lập"
          />
        ) : (
          elders.map((elder, index) => {
            const progress = setupProgress[elder.user_id];
            const percent = progress
              ? progress.completedItems / progress.totalItems
              : 0;

            return (
              <ListReveal key={elder.user_id} index={index}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => navigateToSetup(elder.user_id)}>
                <Card style={styles.memberCard}>
                  <View style={styles.memberRow}>
                    <Avatar name={elder.name} size={48} />
                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>{elder.name}</Text>
                      <Text style={styles.memberRole}>Vai: Ông bà</Text>
                      <View style={styles.progressRow}>
                        <Text style={styles.progressLabel}>
                          Đã thiết lập: {progress?.completedItems ?? 0}/
                          {progress?.totalItems ?? 5} mục
                        </Text>
                        <ProgressBar
                          progress={percent}
                          height={6}
                          style={styles.miniProgress}
                        />
                      </View>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </View>
                </Card>
              </TouchableOpacity>
              </ListReveal>
            );
          })
        )}
      </ScrollView>
    </View>
  );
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
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  memberCard: {
    marginBottom: Spacing.md,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  memberRole: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  progressRow: {
    gap: Spacing.xs,
  },
  progressLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  miniProgress: {
    width: '80%',
  },
  chevron: {
    fontSize: 28,
    color: Colors.textLight,
    marginLeft: Spacing.sm,
  },
});
