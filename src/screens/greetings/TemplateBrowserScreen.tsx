import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Colors} from '../../theme/colors';
import {Spacing} from '../../theme/spacing';
import {greetingService, GreetingTemplate} from '../../services/greetingService';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import ListReveal from '../../components/ListReveal';
import Icon from '../../components/Icon';
import type {HomeStackParamList} from '../../navigation/AppNavigator';
import {getFriendlyErrorMessage} from '../../utils/errorMessage';

interface OccasionChip {
  key: string;
  icon: string;
  label: string;
}

const OCCASIONS: OccasionChip[] = [
  {key: 'birthday', icon: 'gift-outline', label: 'SN'},
  {key: 'death_anniversary', icon: 'flame-outline', label: 'Giỗ'},
  {key: 'recovery', icon: 'fitness-outline', label: 'Ốm dậy'},
  {key: 'goal_achieved', icon: 'trophy-outline', label: 'Mục tiêu'},
  {key: 'holiday', icon: 'sparkles-outline', label: 'Lễ'},
  {key: 'tet', icon: 'flower-outline', label: 'Tết'},
  {key: 'general', icon: 'mail-outline', label: 'Thường'},
];

interface StyleChip {
  key: string;
  label: string;
}

const STYLES: StyleChip[] = [
  {key: 'warm', label: 'Ấm áp'},
  {key: 'formal', label: 'Trang trọng'},
  {key: 'humorous', label: 'Hài hước'},
  {key: 'poetry', label: 'Thơ'},
];

export default function TemplateBrowserScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList, 'TemplateBrowser'>>();
  const route = useRoute<RouteProp<HomeStackParamList, 'TemplateBrowser'>>();
  const initialOccasion = (route.params as {initialOccasion?: string} | undefined)?.initialOccasion;

  const [templates, setTemplates] = useState<GreetingTemplate[]>([]);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>(
    initialOccasion ? [initialOccasion] : [],
  );
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTemplates = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const occasionParam = selectedOccasions.length > 0
        ? selectedOccasions.join(',')
        : undefined;
      const styleParam = selectedStyles.length > 0
        ? selectedStyles.join(',')
        : undefined;
      const response = await greetingService.getTemplates(occasionParam, styleParam);
      if (response.data.success) {
        setTemplates(response.data.data.templates);
      }
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, 'Không thể tải kho mẫu'));
    } finally {
      setLoading(false);
    }
  }, [selectedOccasions, selectedStyles]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const toggleOccasion = useCallback((key: string) => {
    setSelectedOccasions(prev =>
      prev.includes(key) ? prev.filter(o => o !== key) : [...prev, key],
    );
  }, []);

  const toggleStyle = useCallback((key: string) => {
    setSelectedStyles(prev =>
      prev.includes(key) ? prev.filter(s => s !== key) : [...prev, key],
    );
  }, []);

  const handleSelectTemplate = useCallback(
    (content: string) => {
      navigation.navigate('ComposeGreeting', {prefillContent: content});
    },
    [navigation],
  );

  const getStyleLabel = (style: string): string => {
    const s = STYLES.find(item => item.key === style);
    return s ? s.label : style;
  };

  const renderTemplateCard = ({item, index}: {item: GreetingTemplate; index: number}) => (
    <ListReveal index={index}>
      <Card style={styles.templateCard}>
        <Text style={styles.templateContent}>{item.content}</Text>
        <View style={styles.templateFooter}>
          <View style={styles.styleBadge}>
            <Icon name="pricetag-outline" size={11} color={Colors.secondary} />
            <Text style={styles.styleBadgeText}>
              {getStyleLabel(item.style)}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.selectButton}
            onPress={() => handleSelectTemplate(item.content)}
            activeOpacity={0.7}>
            <Text style={styles.selectButtonText}>Chọn mẫu</Text>
          </TouchableOpacity>
        </View>
      </Card>
    </ListReveal>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>← Soạn lời chúc</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Kho mẫu lời chúc</Text>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.loadingContainer}>
          <EmptyState icon="alert-circle-outline" title="Lỗi tải mẫu" message={error} />
          <TouchableOpacity style={styles.retryButton} onPress={fetchTemplates}>
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlashList
          data={templates}
          keyExtractor={item => String(item.id)}
          renderItem={renderTemplateCard}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View>
              <Text style={styles.sectionLabel}>Dịp:</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipsScroll}
                contentContainerStyle={styles.chipsContainer}>
                {OCCASIONS.map(chip => (
                  <TouchableOpacity
                    key={chip.key}
                    style={[
                      styles.chip,
                      selectedOccasions.includes(chip.key) && styles.chipSelected,
                    ]}
                    onPress={() => toggleOccasion(chip.key)}
                    activeOpacity={0.7}>
                    <Icon name={chip.icon} size={14} color={Colors.primary} />
                    <Text
                      style={[
                        styles.chipLabel,
                        selectedOccasions.includes(chip.key) && styles.chipLabelSelected,
                      ]}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.sectionLabel}>Phong cách:</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipsScroll}
                contentContainerStyle={styles.chipsContainer}>
                {STYLES.map(chip => (
                  <TouchableOpacity
                    key={chip.key}
                    style={[
                      styles.chip,
                      selectedStyles.includes(chip.key) && styles.chipSelected,
                    ]}
                    onPress={() => toggleStyle(chip.key)}
                    activeOpacity={0.7}>
                    <Text
                      style={[
                        styles.chipLabel,
                        selectedStyles.includes(chip.key) && styles.chipLabelSelected,
                      ]}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title="Không có mẫu phù hợp"
              message="Thử chọn bộ lọc khác"
              style={styles.emptyContainer}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.white,
  },
  backText: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  headerSpacer: {
    width: 80,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.md,
  },
  chipsScroll: {
    marginBottom: Spacing.xs,
  },
  chipsContainer: {
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  chipSelected: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  chipLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  chipLabelSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: Spacing.xxl,
  },
  templateCard: {
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
  },
  templateContent: {
    fontSize: 15,
    color: Colors.textPrimary,
    lineHeight: 22,
    marginBottom: Spacing.md,
  },
  templateFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  styleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.secondaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: 8,
  },
  styleBadgeText: {
    fontSize: 11,
    color: Colors.secondary,
    fontWeight: '600',
  },
  selectButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
  },
  selectButtonText: {
    fontSize: 13,
    color: Colors.white,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryButton: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  retryText: {
    color: Colors.white,
    fontWeight: '600',
  },
  emptyContainer: {
    marginTop: Spacing.xl,
    minHeight: 200,
  },
});
