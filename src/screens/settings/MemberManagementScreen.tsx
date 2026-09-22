import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Share,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useFamilyStore, FamilyMember} from '../../store/useFamilyStore';
import {useAuthStore} from '../../store/useAuthStore';
import {familyService} from '../../services/familyService';
import {toast} from '../../store/useToastStore';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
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

// Bug thật: trước đây có 2 map nhãn vai trò độc lập trong chính file này — badge thành viên hiện
// "Ông bà"/"Con cháu", nhưng picker đổi vai trò (mở ra từ CHÍNH thành viên đó) lại hiện "Ông/Bà"/
// "Con cháu (thành viên)" cho cùng giá trị role — lệch nhau trong 1 luồng thao tác liên tục. Dùng
// chung 1 map duy nhất.
const ROLE_LABEL: Record<'admin' | 'member' | 'elder', string> = {
  admin: 'Quản trị viên',
  member: 'Con cháu',
  elder: 'Ông bà',
};

const GROUP_ROLE_LABEL: Record<'group_admin' | 'group_elder' | 'group_member', string> = {
  group_admin: 'Trưởng họ',
  group_elder: 'Ông/bà tổ',
  group_member: 'Thành viên dòng họ',
};

export default function MemberManagementScreen() {
  const {
    familyId,
    familyName,
    inviteCode,
    members,
    myRole,
    setMembers: updateMembers,
  } = useFamilyStore();

  const user = useAuthStore(state => state.user);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // ADR-0011: chỉ vai trò cấp dòng họ của NGƯỜI XEM (chính mình) — GET /families/:id/members chưa
  // trả role cấp dòng họ theo TỪNG thành viên khác, nên không bịa badge đó cho người khác ở đây
  // (xem FamilyGroupScreen.tsx cho màn quản lý dòng họ đầy đủ).
  const [myGroupRole, setMyGroupRole] = useState<'group_admin' | 'group_elder' | 'group_member' | null>(null);

  const isAdmin = myRole === 'admin';

  const fetchMembers = useCallback(async () => {
    if (!familyId) {
      return;
    }
    try {
      setError(null);
      const res = await familyService.getMembers(familyId);
      updateMembers(res.data?.data?.members ?? []);
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không thể tải danh sách thành viên'));
    }
  }, [familyId, updateMembers]);

  useEffect(() => {
    setLoading(true);
    fetchMembers().finally(() => setLoading(false));
  }, [fetchMembers]);

  useEffect(() => {
    if (!familyId) {
      return;
    }
    familyService
      .getDetail(familyId)
      .then(r => setMyGroupRole(r.data.data.family.group_role ?? null))
      .catch(() => undefined);
  }, [familyId]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMembers();
    setRefreshing(false);
  }, [fetchMembers]);

  const handleCopyInviteCode = useCallback(() => {
    if (inviteCode) {
      // Trước đây chỉ hiện thông báo "Đã sao chép!" mà không hề gọi Clipboard — dán ra sẽ rỗng
      // hoặc nội dung clipboard cũ, không phải mã mời.
      Clipboard.setString(inviteCode);
      toast.success(`Đã sao chép mã mời "${inviteCode}"`);
    }
  }, [inviteCode]);

  const handleShareInvite = useCallback(async () => {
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

  const persistRole = useCallback(
    async (member: FamilyMember, newRole: 'admin' | 'member' | 'elder') => {
      if (!familyId) {
        return;
      }
      try {
        await familyService.updateMemberRole(familyId, member.user_id, newRole);
        await fetchMembers();
      } catch (err: unknown) {
        // Bug thật: trước đây luôn hiện toast chung "Không thể đổi vai trò" — server thật ra đã trả
        // về lý do cụ thể (vd "Đây là quản trị viên duy nhất..."), bị bỏ qua hoàn toàn nên người
        // dùng không biết vì sao thao tác thất bại. Dùng getFriendlyErrorMessage như fetchMembers ở
        // trên đã làm.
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

  // Bug thật: trước đây chặn hẳn `member.role === 'admin'` ở client — nghiêm ngặt hơn server (và
  // hơn cả handleChangeRole ngay phía trên trong chính file này, vốn cho phép đổi vai trò 1 admin
  // khác thoải mái). Server (family.ts DELETE /members/:mid) chỉ chặn xoá ĐÚNG admin CUỐI CÙNG
  // (isLastAdmin) — admin không phải cuối cùng vẫn xoá được, đúng như web (MemberManagementPage.tsx)
  // đã cho phép từ trước. Bỏ chặn cứng ở client, để server tự quyết đúng luật, hiện đúng lý do khi
  // server từ chối (getFriendlyErrorMessage) thay vì luôn nói "không thể xoá quản trị viên khác".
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
    return <LoadingScreen message="Đang tải danh sách thành viên..." />;
  }

  if (error && members.length === 0) {
    return <ErrorState message={error} onRetry={fetchMembers} />;
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Thành viên nhóm" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <FadeInView>
        <Card style={styles.inviteCard}>
          <Text style={styles.familyName}>{familyName}</Text>
          {myGroupRole && (
            <Badge label={`Bạn: ${GROUP_ROLE_LABEL[myGroupRole]}`} variant="brand" style={styles.roleBadge} />
          )}
          {inviteCode && (
            <View style={styles.inviteCodeRow}>
              <View style={styles.inviteCodeBox}>
                <Text style={styles.inviteCodeText}>{inviteCode}</Text>
              </View>
              <View style={styles.inviteActions}>
                <TouchableOpacity
                  style={styles.copyButton}
                  onPress={handleCopyInviteCode}
                  activeOpacity={0.7}>
                  <Text style={styles.copyButtonText}>Sao chép</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.shareButton}
                  onPress={handleShareInvite}
                  activeOpacity={0.7}>
                  <Text style={styles.shareButtonText}>Gửi</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </Card>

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

              {/* Bug thật: trước đây gate bằng `member.role !== 'admin'` — vừa chặn nhầm việc admin
                  tự thao tác lên CHÍNH mình (vì vai trò của mình cũng là 'admin'), vừa chặn cả việc
                  xoá 1 admin khác không phải cuối cùng (server chỉ chặn đúng admin CUỐI CÙNG, xem
                  isLastAdmin ở family.ts). Web (MemberManagementPage.tsx) dùng đúng điều kiện
                  `m.user_id !== user?.id` — không cho tự thao tác lên bản thân, nhưng cho thao tác
                  lên bất kỳ thành viên khác kể cả admin khác. */}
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
            onPress={handleShareInvite}
            activeOpacity={0.7}>
            <Text style={styles.inviteMoreText}>+ Mời thêm thành viên</Text>
          </TouchableOpacity>
        )}
        </FadeInView>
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
  inviteCard: {
    marginBottom: Spacing.lg,
    alignItems: 'center',
  },
  familyName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  inviteCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  inviteCodeBox: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  inviteCodeText: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.primaryDark,
    letterSpacing: 4,
  },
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
  copyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },
  shareButton: {
    backgroundColor: Colors.secondary,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  shareButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },
  memberCard: {
    marginBottom: Spacing.sm,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  adminIcon: {},
  roleBadge: {
    marginTop: 3,
  },
  memberJoined: {
    fontSize: 12,
    color: Colors.textLight,
    marginTop: 2,
  },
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
  actionButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
  removeButton: {
    backgroundColor: Colors.dangerLight,
  },
  removeButtonText: {
    color: Colors.danger,
  },
  inviteMoreButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  inviteMoreText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
});
