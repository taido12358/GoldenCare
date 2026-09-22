import React, {useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {useAuthStore} from '../../store/useAuthStore';
import {authService} from '../../services/authService';
import {toast} from '../../store/useToastStore';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Icon from '../../components/Icon';
import ScreenHeader from '../../components/ScreenHeader';
import FadeInView from '../../components/FadeInView';

// Chia sẻ sức khỏe với gia đình/dòng họ (ADR-0010, ADR-0012) — mobile CHƯA từng có màn này (web đã
// có HealthConsentCard.tsx/HealthSharingToggle.tsx từ trước). Mỗi người tự bật/tắt CHO CHÍNH MÌNH,
// không phụ thuộc role — cả Ông bà lẫn Con cháu đều vào được màn này từ Cài đặt.
export default function HealthSharingScreen() {
  const user = useAuthStore(s => s.user);
  const setUser = useAuthStore(s => s.setUser);
  const isElder = user?.role === 'elder';
  const [busy, setBusy] = useState(false);

  const on = user?.share_health !== false;
  const scope = user?.health_share_scope ?? 'family';

  const toggle = async () => {
    setBusy(true);
    try {
      const res = await authService.setHealthSharing(!on);
      const d = res.data.data;
      setUser({share_health: d.share_health, health_consent_at: d.health_consent_at, health_share_scope: d.health_share_scope});
      toast.success(d.share_health ? 'Đã bật chia sẻ với gia đình.' : 'Đã tắt chia sẻ. Gia đình sẽ không xem được thông tin sức khỏe của bạn.');
    } catch {
      toast.error('Chưa lưu được, vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  // Chỉ có ý nghĩa khi đang bật chia sẻ. 'group' = cả dòng họ xem được (vd cháu ở nhánh khác), không
  // chỉ nhánh mình. Đổi phạm vi không tắt/bật lại share — chỉ gửi kèm scope mới (ADR-0012).
  const changeScope = async (next: 'family' | 'group') => {
    if (next === scope || busy) {return;}
    setBusy(true);
    try {
      const res = await authService.setHealthSharing(true, next);
      const d = res.data.data;
      setUser({share_health: d.share_health, health_consent_at: d.health_consent_at, health_share_scope: d.health_share_scope});
      toast.success(next === 'group' ? 'Cả dòng họ sẽ xem được thông tin sức khỏe của bạn.' : 'Chỉ gia đình mình xem được thông tin sức khỏe của bạn.');
    } catch {
      toast.error('Chưa lưu được, vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Chia sẻ sức khỏe" />
      <View style={[styles.content, isElder && styles.elderContent]}>
        <FadeInView>
          <Card style={styles.card}>
            <View style={styles.headerRow}>
              <View style={[styles.iconCircle, isElder && styles.elderIconCircle]}>
                <Icon name="shield-checkmark" size={isElder ? 30 : 22} color={Colors.primary} />
              </View>
              <View style={styles.headerText}>
                <Text style={[styles.title, isElder && styles.elderTitle]}>Chia sẻ sức khỏe với gia đình</Text>
                <Text style={[styles.subtitle, isElder && styles.elderSubtitle]}>
                  {on
                    ? 'Gia đình thấy bạn đã uống thuốc/nước chưa và lần cuối bạn mở ứng dụng.'
                    : 'Đang tắt — chỉ mình bạn xem được thông tin sức khỏe của bạn.'}
                </Text>
              </View>
            </View>

            <Button
              title={on ? 'Tắt chia sẻ' : 'Bật chia sẻ'}
              onPress={toggle}
              loading={busy}
              variant={on ? 'outline' : 'primary'}
              size={isElder ? 'elder' : 'md'}
              style={styles.toggleButton}
            />

            {on && (
              <View style={styles.scopeSection}>
                <Text style={[styles.scopeLabel, isElder && styles.elderScopeLabel]}>Ai xem được?</Text>
                <View style={styles.scopeRow}>
                  <TouchableOpacity
                    style={[
                      styles.scopeOption,
                      isElder && styles.elderScopeOption,
                      scope === 'family' && styles.scopeOptionActive,
                    ]}
                    onPress={() => changeScope('family')}
                    disabled={busy}
                    activeOpacity={0.7}>
                    <Text style={[
                      styles.scopeOptionText,
                      isElder && styles.elderScopeOptionText,
                      scope === 'family' && styles.scopeOptionTextActive,
                    ]}>
                      Chỉ gia đình mình
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.scopeOption,
                      isElder && styles.elderScopeOption,
                      scope === 'group' && styles.scopeOptionActive,
                    ]}
                    onPress={() => changeScope('group')}
                    disabled={busy}
                    activeOpacity={0.7}>
                    <Text style={[
                      styles.scopeOptionText,
                      isElder && styles.elderScopeOptionText,
                      scope === 'group' && styles.scopeOptionTextActive,
                    ]}>
                      Cả dòng họ
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </Card>
        </FadeInView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: Colors.background},
  content: {flex: 1, padding: Spacing.md},
  elderContent: {padding: Spacing.lg},
  card: {padding: Spacing.lg},
  headerRow: {flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.lg},
  iconCircle: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  elderIconCircle: {width: 56, height: 56, borderRadius: 28},
  headerText: {flex: 1},
  title: {fontSize: 16, fontWeight: '800', color: Colors.textPrimary},
  elderTitle: {fontSize: 20},
  subtitle: {fontSize: 13, color: Colors.textSecondary, marginTop: 4, lineHeight: 18},
  elderSubtitle: {fontSize: 18, lineHeight: 26, marginTop: Spacing.sm},
  toggleButton: {marginBottom: Spacing.sm},
  scopeSection: {marginTop: Spacing.md, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.border},
  scopeLabel: {fontSize: 12, fontWeight: '700', color: Colors.textLight, textTransform: 'uppercase', marginBottom: Spacing.sm},
  elderScopeLabel: {fontSize: 16},
  scopeRow: {flexDirection: 'row', gap: Spacing.sm},
  scopeOption: {
    flex: 1, paddingVertical: 12, paddingHorizontal: Spacing.sm,
    borderRadius: 12, borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center',
  },
  elderScopeOption: {paddingVertical: 18, minHeight: 56},
  scopeOptionActive: {borderColor: Colors.primary, backgroundColor: Colors.primaryLight},
  scopeOptionText: {fontSize: 13, fontWeight: '700', color: Colors.textSecondary, textAlign: 'center'},
  elderScopeOptionText: {fontSize: 17},
  scopeOptionTextActive: {color: Colors.primaryDark},
});
