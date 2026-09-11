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
import {familyService} from '../../services/familyService';
import {toast} from '../../store/useToastStore';
import Card from '../../components/Card';
import Avatar from '../../components/Avatar';
import LoadingScreen from '../../components/LoadingScreen';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import EngagementInsightCard from '../../components/EngagementInsightCard';
import Icon from '../../components/Icon';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';
import {formatFull} from '../../utils/dateFormatter';

export default function MemberManagementScreen() {
  const {
    familyId,
    familyName,
    inviteCode,
    members,
    myRole,
    setMembers: updateMembers,
  } = useFamilyStore();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        void err;
        toast.error('Không thể đổi vai trò. Vui lòng thử lại.');
      }
    },
    [familyId, fetchMembers],
  );

  const handleChangeRole = useCallback(
    (member: FamilyMember) => {
      if (!isAdmin) {
        return;
      }
      const roleLabel: Record<'admin' | 'member' | 'elder', string> = {
        admin: 'Quản trị viên',
        member: 'Con cháu (thành viên)',
        elder: 'Ông/Bà',
      };
      const options = (['admin', 'member', 'elder'] as const).filter(
        r => r !== member.role,
      );
      Alert.alert(`Đổi vai trò cho ${member.name}`, 'Chọn vai trò mới', [
        ...options.map(role => ({
          text: roleLabel[role],
          onPress: () => persistRole(member, role),
        })),
        {text: 'Huỷ', style: 'cancel' as const},
      ]);
    },
    [isAdmin, persistRole],
  );

  const handleRemoveMember = useCallback(
    (member: FamilyMember) => {
      if (!isAdmin || member.role === 'admin') {
        toast.warning('Không thể xoá — bạn không thể xoá quản trị viên khác.');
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
                void err;
                toast.error('Không thể xoá thành viên. Vui lòng thử lại.');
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
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        <FadeInView>
        <Text style={styles.title}>Thành viên nhóm</Text>

        <Card style={styles.inviteCard}>
          <Text style={styles.familyName}>{familyName}</Text>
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
                  <View
                    style={[
                      styles.roleBadge,
                      member.role === 'admin' && styles.roleBadgeAdmin,
                      member.role === 'elder' && styles.roleBadgeElder,
                    ]}>
                    <Text
                      style={[
                        styles.roleBadgeText,
                        member.role === 'admin' && styles.roleBadgeTextAdmin,
                        member.role === 'elder' && styles.roleBadgeTextElder,
                      ]}>
                      {member.role === 'admin'
                        ? 'Quản trị viên'
                        : member.role === 'member'
                        ? 'Con cháu'
                        : 'Ông bà'}
                    </Text>
                  </View>
                  {member.joined_at && (
                    <Text style={styles.memberJoined}>
                      Tham gia: {formatFull(member.joined_at)}
                    </Text>
                  )}
                </View>
              </View>

              {isAdmin && (
                <View style={styles.memberActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleChangeRole(member)}>
                    <Text style={styles.actionButtonText}>Đổi vai</Text>
                  </TouchableOpacity>
                  {member.role !== 'admin' && (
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
                  )}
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
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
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
  memberRole: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.tintBlue,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 2,
    marginTop: 3,
  },
  roleBadgeAdmin: {backgroundColor: Colors.secondaryLight},
  roleBadgeElder: {backgroundColor: Colors.primaryLight},
  roleBadgeText: {fontSize: 11, fontWeight: '700', color: Colors.primary},
  roleBadgeTextAdmin: {color: Colors.secondaryDark},
  roleBadgeTextElder: {color: Colors.primaryDark},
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
