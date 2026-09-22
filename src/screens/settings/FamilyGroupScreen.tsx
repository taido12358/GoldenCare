import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore} from '../../store/useFamilyStore';
import {useAuthStore} from '../../store/useAuthStore';
import {familyService} from '../../services/familyService';
import {
  familyGroupService,
  FamilyGroup,
  GroupFamilySummary,
  GroupRole,
} from '../../services/familyGroupService';
import {toast} from '../../store/useToastStore';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import ScreenHeader from '../../components/ScreenHeader';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';

const PAGE_SIZE = 20;

const GROUP_ROLE_LABEL: Record<GroupRole, string> = {
  group_admin: 'Trưởng họ',
  group_elder: 'Ông/bà tổ',
  group_member: 'Thành viên dòng họ',
};

export default function FamilyGroupScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const familyId = useFamilyStore(s => s.familyId);
  const user = useAuthStore(s => s.user);
  // Rule bất biến #2: Ông/Bà không bao giờ thấy thanh toán/dung lượng — phòng thủ thêm ở đây dù
  // màn này không được liên kết từ menu Ông/Bà (SettingsScreen.tsx ELDER_MENU không có mục này).
  const isElder = user?.role === 'elder';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [group, setGroup] = useState<FamilyGroup | null>(null);
  const [groupRole, setGroupRole] = useState<GroupRole | null>(null);
  const [familyCount, setFamilyCount] = useState(0);
  const [memberCount, setMemberCount] = useState(0);

  const [families, setFamilies] = useState<GroupFamilySummary[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);

  const loadFamiliesPage = useCallback(
    async (gid: string, pageNum: number, searchTerm: string, append: boolean) => {
      try {
        const res = await familyGroupService.getFamilies(gid, pageNum, PAGE_SIZE, searchTerm || undefined);
        const {families: pageFamilies, pagination} = res.data.data;
        setFamilies(prev => (append ? [...prev, ...pageFamilies] : pageFamilies));
        setPage(pagination.page);
        setTotal(pagination.total);
      } catch (err: unknown) {
        toast.error(getFriendlyErrorMessage(err, 'Không tải được danh sách nhánh'));
      }
    },
    [],
  );

  const loadAll = useCallback(async () => {
    if (!familyId) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      // family_group_id/group_role không có sẵn trong useFamilyStore (state phẳng, chỉ 1 gia đình
      // đang chọn) — lấy trực tiếp từ GET /families/:id mỗi lần vào màn này.
      const familyRes = await familyService.getDetail(familyId);
      const fam = familyRes.data.data.family;
      if (!fam.family_group_id) {
        throw new Error('Gia đình chưa thuộc dòng họ nào');
      }
      setGroupId(fam.family_group_id);
      setGroupRole(fam.group_role ?? null);

      const detailRes = await familyGroupService.getDetail(fam.family_group_id);
      setGroup(detailRes.data.data.family_group);
      setGroupRole(detailRes.data.data.group_role);
      setFamilyCount(detailRes.data.data.family_count);
      setMemberCount(detailRes.data.data.member_count);

      await loadFamiliesPage(fam.family_group_id, 1, search, false);
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không tải được thông tin dòng họ'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [familyId]);

  useEffect(() => {
    setLoading(true);
    loadAll();
  }, [loadAll]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  }, [loadAll]);

  const handleSearchSubmit = useCallback(async () => {
    if (!groupId) {
      return;
    }
    await loadFamiliesPage(groupId, 1, search, false);
  }, [groupId, search, loadFamiliesPage]);

  const handleLoadMore = useCallback(async () => {
    if (!groupId || loadingMore || families.length >= total) {
      return;
    }
    setLoadingMore(true);
    await loadFamiliesPage(groupId, page + 1, search, true);
    setLoadingMore(false);
  }, [groupId, page, search, families.length, total, loadingMore, loadFamiliesPage]);

  const handleCopyInvite = useCallback(() => {
    if (group?.invite_code) {
      Clipboard.setString(group.invite_code);
      toast.success('Đã sao chép mã mời dòng họ');
    }
  }, [group]);

  if (loading) {
    return <LoadingScreen message="Đang tải thông tin dòng họ..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadAll} />;
  }

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Dòng họ"
        right={
          groupRole === 'group_admin' ? (
            <TouchableOpacity
              onPress={() => navigation.navigate('CreateFamilyInGroup', {groupId: groupId ?? ''})}
              accessibilityLabel="Tạo gia đình nhỏ mới trong dòng họ">
              <Icon name="add-circle-outline" size={26} color={Colors.primary} />
            </TouchableOpacity>
          ) : undefined
        }
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <Card style={styles.infoCard}>
          <Text style={styles.groupName}>{group?.name}</Text>
          {groupRole && <Badge label={GROUP_ROLE_LABEL[groupRole]} variant="brand" style={styles.roleBadge} />}
          <View style={styles.statsRow}>
            <Text style={styles.statText}>{familyCount} gia đình nhỏ</Text>
            <Text style={styles.statDivider}>·</Text>
            <Text style={styles.statText}>{memberCount} thành viên</Text>
          </View>

          {groupRole === 'group_admin' && groupId && (
            <TouchableOpacity
              style={styles.statsLink}
              onPress={() => navigation.navigate('GroupStats', {groupId})}
              activeOpacity={0.7}>
              <Icon name="stats-chart-outline" size={16} color={Colors.primary} />
              <Text style={styles.statsLinkText}>Xem thống kê dòng họ</Text>
            </TouchableOpacity>
          )}

          {/* Rule bất biến #2: subscription_plan/storage_quota_bytes KHÔNG hiện cho Ông/Bà. */}
          {!isElder && group?.invite_code && (
            <View style={styles.inviteRow}>
              <View style={styles.inviteCodeBox}>
                <Text style={styles.inviteCodeText}>{group.invite_code}</Text>
              </View>
              <TouchableOpacity style={styles.copyButton} onPress={handleCopyInvite} activeOpacity={0.7}>
                <Text style={styles.copyButtonText}>Sao chép</Text>
              </TouchableOpacity>
            </View>
          )}
        </Card>

        <Text style={styles.sectionTitle}>Các gia đình nhỏ trong dòng họ</Text>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={handleSearchSubmit}
          placeholder="Tìm theo tên gia đình..."
          placeholderTextColor={Colors.textLight}
          returnKeyType="search"
        />

        {families.length === 0 ? (
          <EmptyState icon="people-outline" title="Chưa có gia đình nhỏ nào" message="Dòng họ này chưa có nhánh nào khác." />
        ) : (
          families.map((f, index) => (
            <ListReveal key={f.id} index={index}>
              <Card style={styles.familyCard}>
                <Text style={styles.familyName}>{f.name}</Text>
                <Text style={styles.familyMeta}>{f.member_count} thành viên</Text>
                <Text style={styles.familyMeta}>
                  {f.elder_count} ông bà · {f.memory_count} kỷ niệm · {f.event_count} sự kiện
                </Text>
              </Card>
            </ListReveal>
          ))
        )}

        {families.length < total && (
          <Button
            title={loadingMore ? 'Đang tải...' : `Tải thêm (${families.length}/${total})`}
            onPress={handleLoadMore}
            variant="outline"
            loading={loadingMore}
            disabled={loadingMore}
            style={styles.loadMoreButton}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.md, paddingBottom: Spacing.xxl},
  infoCard: {marginBottom: Spacing.lg},
  groupName: {fontSize: 20, fontWeight: '800', color: Colors.textPrimary},
  roleBadge: {marginTop: Spacing.xs},
  statsRow: {flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm, gap: Spacing.xs},
  statText: {fontSize: 13, color: Colors.textSecondary, fontWeight: '600'},
  statDivider: {fontSize: 13, color: Colors.textLight},
  statsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  statsLinkText: {fontSize: 13, fontWeight: '700', color: Colors.primary},
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    gap: Spacing.md,
  },
  inviteCodeBox: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  inviteCodeText: {fontSize: 18, fontWeight: '700', color: Colors.primaryDark, letterSpacing: 3},
  copyButton: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  copyButtonText: {fontSize: 13, fontWeight: '600', color: Colors.white},
  sectionTitle: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.sm},
  searchInput: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  familyCard: {marginBottom: Spacing.sm},
  familyName: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary},
  familyMeta: {fontSize: 12, color: Colors.textSecondary, marginTop: 2},
  loadMoreButton: {marginTop: Spacing.sm},
});
