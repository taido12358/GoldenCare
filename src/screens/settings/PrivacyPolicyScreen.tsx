import React from 'react';
import {View, Text, ScrollView, StyleSheet} from 'react-native';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import Card from '../../components/Card';
import FadeInView from '../../components/FadeInView';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';

interface CommitmentItem {
  number: string;
  title: string;
  description: string;
}

const COMMITMENTS: CommitmentItem[] = [
  {
    number: '1',
    title: 'Ảnh gia đình của bạn KHÔNG BAO GIỜ được dùng cho quảng cáo.',
    description:
      'Tất cả ảnh và kỷ niệm của gia đình bạn được lưu trữ riêng tư, chỉ những thành viên trong nhóm mới có thể xem được. Chúng tôi không bao giờ sử dụng ảnh của bạn cho mục đích quảng cáo hay tiếp thị.',
  },
  {
    number: '2',
    title: 'Dữ liệu sức khoẻ được mã hoá AES-256 và chỉ chia sẻ trong nhóm gia đình của bạn.',
    description:
      'Thông tin sức khoẻ như bước chân, cân nặng, lịch uống thuốc được mã hoá bằng tiêu chuẩn AES-256. Chỉ các thành viên trong nhóm gia đình mới có thể xem được dữ liệu này.',
  },
  {
    number: '3',
    title: 'Bạn có toàn quyền xoá dữ liệu của mình bất cứ lúc nào.',
    description:
      'Bạn có thể yêu cầu xoá toàn bộ dữ liệu cá nhân bất cứ lúc nào. Khi bạn xoá dữ liệu, chúng tôi sẽ xoá vĩnh viễn khỏi hệ thống trong vòng 30 ngày.',
  },
  {
    number: '4',
    title: 'Chúng tôi tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân.',
    description:
      'Golden Memories tuân thủ đầy đủ các quy định của pháp luật Việt Nam về bảo vệ dữ liệu cá nhân, bao gồm Nghị định 13/2023/NĐ-CP.',
  },
  {
    number: '5',
    title: 'Chúng tôi không bán dữ liệu của bạn cho bên thứ ba.',
    description:
      'Chúng tôi cam kết không bán, cho thuê hay chia sẻ dữ liệu cá nhân của bạn cho bất kỳ bên thứ ba nào vì mục đích thương mại.',
  },
  {
    number: '6',
    title: 'Bạn kiểm soát ai có thể xem thông tin của mình.',
    description:
      'Bạn có toàn quyền quyết định ai được mời vào nhóm gia đình. Chỉ những người bạn chấp nhận mới có thể xem ảnh và thông tin trong nhóm.',
  },
];

export default function PrivacyPolicyScreen() {
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}>
        <FadeInView>
        <Text style={styles.title}>Chính sách bảo mật</Text>

        <Card style={styles.introCard}>
          <View style={styles.introIconCircle}>
            <Icon name="lock-closed-outline" size={28} color={Colors.success} />
          </View>
          <Text style={styles.introTitle}>
            CAM KẾT CỦA CHÚNG TÔI
          </Text>
          <Text style={styles.introText}>
            Golden Memories được xây dựng với sứ mệnh kết nối gia đình. Chúng
            tôi hiểu rằng ảnh gia đình, kỷ niệm và dữ liệu sức khoẻ là những
            thông tin vô cùng riêng tư và quý giá.
          </Text>
        </Card>

        {COMMITMENTS.map((commitment, index) => (
          <ListReveal key={commitment.number} index={index}>
          <Card style={styles.commitmentCard}>
            <View style={styles.commitmentHeader}>
              <View style={styles.commitmentNumber}>
                <Text style={styles.commitmentNumberText}>
                  {commitment.number}
                </Text>
              </View>
              <Text style={styles.commitmentTitle}>{commitment.title}</Text>
            </View>
            <Text style={styles.commitmentDescription}>
              {commitment.description}
            </Text>
          </Card>
          </ListReveal>
        ))}

        <Card style={styles.contactCard}>
          <Text style={styles.contactTitle}>Liên hệ</Text>
          <Text style={styles.contactText}>
            Nếu bạn có bất kỳ câu hỏi nào về chính sách bảo mật, vui lòng liên
            hệ với chúng tôi qua:
          </Text>
          <View style={styles.contactRow}>
            <Text style={styles.contactLabel}>Email:</Text>
            <Text style={styles.contactValue}>
              privacy@goldenmemories.vn
            </Text>
          </View>
          <View style={styles.contactRow}>
            <Text style={styles.contactLabel}>Điện thoại:</Text>
            <Text style={styles.contactValue}>1800-XXXX</Text>
          </View>
        </Card>

        <Text style={styles.updateDate}>
          Cập nhật lần cuối: 01/06/2026
        </Text>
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
  introCard: {
    marginBottom: Spacing.md,
    alignItems: 'center',
    borderLeftWidth: 4,
    borderLeftColor: Colors.success,
  },
  introIconCircle: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: Colors.successLight,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  introTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.success,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  introText: {
    fontSize: 15,
    color: Colors.textPrimary,
    textAlign: 'center',
    lineHeight: 22,
  },
  commitmentCard: {
    marginBottom: Spacing.sm,
  },
  commitmentHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  commitmentNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  commitmentNumberText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  commitmentTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    flex: 1,
  },
  commitmentDescription: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
    paddingLeft: 40,
  },
  contactCard: {
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  contactTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  contactText: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  contactRow: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
  },
  contactLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
    width: 90,
  },
  contactValue: {
    fontSize: 14,
    color: Colors.primary,
  },
  updateDate: {
    fontSize: 12,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
});
