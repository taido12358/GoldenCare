import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Share,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore, FamilyMember} from '../../store/useFamilyStore';
import {useAuthStore} from '../../store/useAuthStore';
import type {RootScreenNavigationProp} from '../../navigation/types';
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
import Avatar from '../../components/Avatar';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import EngagementInsightCard from '../../components/EngagementInsightCard';
import Icon from '../../components/Icon';
import ScreenHeader from '../../components/ScreenHeader';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {formatFull} from '../../utils/dateFormatter';
import type {SettingsStackParamList} from '../../navigation/AppNavigator';

const PAGE_SIZE = 20;

const GROUP_ROLE_LABEL: Record<GroupRole, string> = {
  group_admin: 'Trưởng họ',
  group_elder: 'Ông/bà tổ',
  group_member: 'Thành viên dòng họ',
};

const ROLE_LABEL: Record<'admin' | 'member' | 'elder', string> = {
  admin: 'Quản trị viên',
  member: 'Con cháu',
  elder: 'Ông bà',
};

// ADR-0014: gộp màn Dòng họ (FamilyGroupScreen cũ) + Thành viên (MemberManagementScreen cũ) thành
// 1 màn — nhánh danh sách chỉ mang tính thông tin/quản trị (tạo nhánh mới, xem thống kê), KHÔNG cho
// bấm vào nhánh khác để xem thành viên nhánh đó (đòi quyền mới ngoài yêu cầu gốc, xem TASK-021).
// Section Thành viên luôn là thành viên NHÁNH CỦA MÌNH (useFamilyStore), y hệt màn cũ.
export default function FamilyGroupScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const {
    familyId,
    familyName,
    inviteCode,
    members,
    myRole,
    setMembers: updateMembers,
    clearFamily,
  } = useFamilyStore();
  const user = useAuthStore(s => s.user);
  // Rule bất biến #2: Ông/Bà không bao giờ thấy thanh toán/dung lượng — phòng thủ thêm ở đây dù
  // màn này không được liên kết từ menu Ông/Bà (SettingsScreen.tsx ELDER_MENU không có mục này).
  const isElder = user?.role === 'elder';
  const isAdmin = myRole === 'admin';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [leaving, setLeaving] = useState(false);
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

  const [membersError, setMembersError] = useState<string | null>(null);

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

  const fetchMembers = useCallback(async () => {
    if (!familyId) {
      return;
    }
    try {
      setMembersError(null);
      const res = await familyService.getMembers(familyId);
      updateMembers(res.data?.data?.members ?? []);
    } catch (err: unknown) {
      setMembersError(getFriendlyErrorMessage(err, 'Không thể tải danh sách thành viên'));
    }
  }, [familyId, updateMembers]);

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

      if (detailRes.data.data.family_count > 1) {
        await loadFamiliesPage(fam.family_group_id, 1, search, false);
      }

      await fetchMembers();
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

  const handleCopyGroupInvite = useCallback(() => {
    if (group?.invite_code) {
      Clipboard.setString(group.invite_code);
      toast.success('Đã sao chép mã mời dòng họ');
    }
  }, [group]);

  const handleCopyFamilyInvite = useCallback(() => {
    if (inviteCode) {
      Clipboard.setString(inviteCode);
      toast.success(`Đã sao chép mã mời "${inviteCode}"`);
    }
  }, [inviteCode]);

  const handleShareFamilyInvite = useCallback(async () => {
    if (!inviteCode) {
      return;
    }
    try {
      await Share.share({
        message: `Tham gia nhóm "${familyName}" trên Golden Memories! Mã mời: ${inviteCode}`,
      });
    } catch (err: unknown) {
      void err; // Người dùng tự huỷ hộp thoại chia sẻ — không phải lỗi
    }
  }, [inviteCode, familyName]);

  const handleLeaveFamily = useCallback(() => {
    if (!familyId || leaving) {return;}
    Alert.alert(
      'Rời gia đình',
      `Bạn sẽ rời "${familyName}". Dữ liệu gia đình không bị xoá, bạn có thể tham gia lại bằng mã mời bất kỳ lúc nào.`,
      [
        {text: 'Huỷ', style: 'cancel'},
        {
          text: 'Rời gia đình',
          style: 'destructive',
          onPress: async () => {
            setLeaving(true);
            try {
              await familyService.leaveFamily(familyId);
              clearFamily();
              toast.success('Đã rời gia đình thành công');
              const rootNav = navigation.getParent()?.getParent() as RootScreenNavigationProp | undefined;
              rootNav?.reset({
                index: 0,
                routes: [{name: 'Auth', state: {index: 0, routes: [{name: 'CreateFamily'}]}}],
              });
            } catch (err: unknown) {
              toast.error(getFriendlyErrorMessage(err, 'Không thể rời gia đình, vui lòng thử lại.'));
            } finally {
              setLeaving(false);
            }
          },
        },
      ],
    );
  }, [familyId, familyName, leaving, clearFamily, navigation]);

  const persistRole = useCallback(
    async (member: FamilyMember, newRole: 'admin' | 'member' | 'elder') => {
      if (!familyId) {
        return;
      }
      try {
        await familyService.updateMemberRole(familyId, member.user_id, newRole);
        await fetchMembers();
      } catch (err: unknown) {
        toast.error(getFriendlyErrorMessage(err, 'Không thể đổi vai trò. Vui lòng thử lại.'));
      }
    },
    [familyId, fetchMembers],
  );

  const handleChangeRole = useCallback(
    (member: FamilyMember) => {
      if (!isAdmin) {
        return;
      }
      const options = (['admin', 'member', 'elder'] as const).filter(
        r => r !== member.role,
      );
      Alert.alert(`Đổi vai trò cho ${member.name}`, 'Chọn vai trò mới', [
        ...options.map(role => ({
          text: ROLE_LABEL[role],
          onPress: () => persistRole(member, role),
        })),
        {text: 'Huỷ', style: 'cancel' as const},
      ]);
    },
    [isAdmin, persistRole],
  );

  const handleRemoveMember = useCallback(
    (member: FamilyMember) => {
      if (!isAdmin) {
        return;
      }
      Alert.alert(
        'Xoá thành viên',
        `Bạn có chắc muốn xoá ${member.name} khỏi nhóm?`,
        [
          {text: 'Huỷ', style: 'cancel'},
          {
            text: 'Xoá',
            style: 'destructive',
            onPress: async () => {
              if (!familyId) {
                return;
              }
              try {
                await familyService.removeMember(familyId, member.user_id);
                await fetchMembers();
              } catch (err: unknown) {
                toast.error(getFriendlyErrorMessage(err, 'Không thể xoá thành viên. Vui lòng thử lại.'));
              }
            },
          },
        ],
      );
    },
    [isAdmin, familyId, fetchMembers],
  );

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
        <FadeInView>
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
              <Text style={styles.inviteLabel}>Mã mời dòng họ</Text>
              <View style={styles.inviteCodeBox}>
                <Text style={styles.inviteCodeText}>{group.invite_code}</Text>
              </View>
              <TouchableOpacity style={styles.copyButton} onPress={handleCopyGroupInvite} activeOpacity={0.7}>
                <Text style={styles.copyButtonText}>Sao chép</Text>
              </TouchableOpacity>
            </View>
          )}
        </Card>

        {familyCount > 1 && (
          <>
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
                    <Text style={styles.familyNameText}>{f.name}</Text>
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
          </>
        )}

        <Text style={styles.sectionTitle}>Thành viên · {familyName}</Text>

        {membersError && members.length === 0 ? (
          <ErrorState message={membersError} onRetry={fetchMembers} />
        ) : (
          <>
            {inviteCode && (
              <Card style={styles.memberInviteCard}>
                <Text style={styles.inviteLabel}>Mã mời gia đình nhỏ</Text>
                <View style={styles.inviteCodeRow}>
                  <View style={styles.inviteCodeBox}>
                    <Text style={styles.inviteCodeText}>{inviteCode}</Text>
                  </View>
                  <View style={styles.inviteActions}>
                    <TouchableOpacity
                      style={styles.copyButton}
                      onPress={handleCopyFamilyInvite}
                      activeOpacity={0.7}>
                      <Text style={styles.copyButtonText}>Sao chép</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.shareButton}
                      onPress={handleShareFamilyInvite}
                      activeOpacity={0.7}>
                      <Text style={styles.shareButtonText}>Gửi</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            )}

            {isAdmin && familyId ? <EngagementInsightCard familyId={familyId} /> : null}

            {members.length === 0 ? (
              <EmptyState
                icon="people-outline"
                title="Chưa có thành viên"
                message="Mời thành viên tham gia nhóm gia đình"
              />
            ) : (
              members.map((member, index) => (
                <ListReveal key={member.user_id} index={index}>
                <Card style={styles.memberCard}>
                  <View style={styles.memberRow}>
                    <Avatar name={member.name} size={44} />
                    <View style={styles.memberInfo}>
                      <View style={styles.memberNameRow}>
                        <Text style={styles.memberName}>{member.name}</Text>
                        {member.role === 'admin' && (
                          <Icon name="ribbon" size={16} color={Colors.secondary} style={styles.adminIcon} />
                        )}
                      </View>
                      <Badge
                        label={ROLE_LABEL[member.role]}
                        variant={member.role === 'admin' ? 'warning' : member.role === 'elder' ? 'brand' : 'info'}
                        style={styles.roleBadge}
                      />
                      {member.joined_at && (
                        <Text style={styles.memberJoined}>
                          Tham gia: {formatFull(member.joined_at)}
                        </Text>
                      )}
                    </View>
                  </View>

                  {isAdmin && member.user_id !== user?.id && (
                    <View style={styles.memberActions}>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => handleChangeRole(member)}>
                        <Text style={styles.actionButtonText}>Đổi vai</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.actionButton,
                          styles.removeButton,
                        ]}
                        onPress={() => handleRemoveMember(member)}>
                        <Text
                          style={[
                            styles.actionButtonText,
                            styles.removeButtonText,
                          ]}>
                          Xoá
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </Card>
                </ListReveal>
              ))
            )}

            {isAdmin && (
              <TouchableOpacity
                style={styles.inviteMoreButton}
                onPress={handleShareFamilyInvite}
                activeOpacity={0.7}>
                <Text style={styles.inviteMoreText}>+ Mời thêm thành viên</Text>
              </TouchableOpacity>
            )}
          </>
        )}

        {!isElder && (
          <TouchableOpacity
            style={[styles.leaveButton, leaving && styles.leaveButtonDisabled]}
            onPress={handleLeaveFamily}
            disabled={leaving}
            activeOpacity={0.7}>
            <Text style={styles.leaveButtonText}>
              {leaving ? 'Đang xử lý...' : 'Rời gia đình'}
            </Text>
          </TouchableOpacity>
        )}
        </FadeInView>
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
  inviteLabel: {fontSize: 12, fontWeight: '600', color: Colors.textLight, marginBottom: Spacing.xs},
  inviteRow: {
    marginTop: Spacing.md,
  },
  memberInviteCard: {marginBottom: Spacing.md, alignItems: 'flex-start'},
  inviteCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  inviteCodeBox: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignSelf: 'flex-start',
    marginBottom: Spacing.sm,
  },
  inviteCodeText: {fontSize: 18, fontWeight: '700', color: Colors.primaryDark, letterSpacing: 3},
  inviteActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  copyButton: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  copyButtonText: {fontSize: 13, fontWeight: '600', color: Colors.white},
  shareButton: {
    backgroundColor: Colors.secondary,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  shareButtonText: {fontSize: 14, fontWeight: '600', color: Colors.white},
  sectionTitle: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary, marginBottom: Spacing.sm, marginTop: Spacing.md},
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
  familyNameText: {fontSize: 15, fontWeight: '700', color: Colors.textPrimary},
  familyMeta: {fontSize: 12, color: Colors.textSecondary, marginTop: 2},
  loadMoreButton: {marginTop: Spacing.sm},
  memberCard: {marginBottom: Spacing.sm},
  memberRow: {flexDirection: 'row', alignItems: 'center'},
  memberInfo: {flex: 1, marginLeft: Spacing.md},
  memberNameRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.xs},
  memberName: {fontSize: 16, fontWeight: '700', color: Colors.textPrimary},
  adminIcon: {},
  memberJoined: {fontSize: 12, color: Colors.textLight, marginTop: 2},
  memberActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  actionButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: 8,
    backgroundColor: Colors.primaryLight,
  },
  actionButtonText: {fontSize: 13, fontWeight: '600', color: Colors.primaryDark},
  removeButton: {backgroundColor: Colors.dangerLight},
  removeButtonText: {color: Colors.danger},
  inviteMoreButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  inviteMoreText: {fontSize: 16, fontWeight: '700', color: Colors.white},
  leaveButton: {
    marginTop: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: 12,
    padding: Spacing.md,
    alignItems: 'center' as const,
  },
  leaveButtonDisabled: {opacity: 0.5},
  leaveButtonText: {fontSize: 15, fontWeight: '700', color: Colors.danger},
});
