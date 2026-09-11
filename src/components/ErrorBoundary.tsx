import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {Colors} from '../theme/colors';
import {Spacing} from '../theme/spacing';
import {logger} from '../utils/logger';
import Icon from './Icon';

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {hasError: false, errorMessage: ''};
  }

  static getDerivedStateFromError(error: unknown): State {
    const message = error instanceof Error ? error.message : 'Lỗi không xác định';
    return {hasError: true, errorMessage: message};
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    logger.error('ErrorBoundary caught:', error, info.componentStack);
  }

  handleRetry = (): void => {
    this.setState({hasError: false, errorMessage: ''});
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <View style={styles.container}>
          <Icon name="bug-outline" size={56} color={Colors.danger} style={styles.icon} />
          <Text style={styles.title}>Có lỗi xảy ra</Text>
          <Text style={styles.message}>
            Ứng dụng gặp sự cố không mong muốn. Vui lòng thử lại.
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={this.handleRetry}
            activeOpacity={0.8}>
            <Text style={styles.buttonText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  icon: {marginBottom: Spacing.md},
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  button: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: 14,
    minWidth: 160,
    alignItems: 'center',
  },
  buttonText: {fontSize: 16, fontWeight: '700', color: Colors.white},
});
