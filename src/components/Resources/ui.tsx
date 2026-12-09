import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import colors from '@/styles/colors';
import styles from '@/styles/matchingStyles';

export type IconName = ComponentProps<typeof Feather>['name'];

export function ScreenHeader({
  label,
  onBack,
}: {
  label: string;
  onBack?: () => void;
}) {
  const router = useRouter();
  const goBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/tools');
  };
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={12}
        onPress={goBack}
      >
        <Feather name="arrow-left" size={24} color={colors.text} />
      </Pressable>
      <Text style={styles.headerLabel}>{label}</Text>
    </View>
  );
}

export function ActionButton({
  label,
  icon,
  secondary = false,
  disabled = false,
  grow = false,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  icon?: IconName;
  secondary?: boolean;
  disabled?: boolean;
  grow?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        grow && { flex: 1 },
        secondary && styles.buttonSecondary,
        disabled && styles.buttonDisabled,
        pressed && styles.pressed,
      ]}
    >
      {icon ? (
        <Feather
          name={icon}
          size={16}
          color={secondary ? colors.primary : '#FFFFFF'}
        />
      ) : null}
      <Text
        style={[styles.buttonLabel, secondary && styles.buttonLabelSecondary]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  trailing,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  onPress?: () => void;
}) {
  return (
    <View style={styles.listRow}>
      <Pressable
        accessibilityRole={onPress ? 'button' : undefined}
        disabled={!onPress}
        onPress={onPress}
        style={[styles.row, { flex: 1, gap: 12 }]}
      >
        <View style={styles.iconCircle}>
          <Feather name={icon} size={18} color={colors.primary} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.heading}>{title}</Text>
          {subtitle ? <Text style={styles.small}>{subtitle}</Text> : null}
        </View>
        {onPress && !trailing ? (
          <Feather name="chevron-right" size={20} color={colors.slate400} />
        ) : null}
      </Pressable>
      {trailing}
    </View>
  );
}

export function Note({ children }: { children: string }) {
  return (
    <View style={[styles.row, { alignItems: 'flex-start', gap: 6 }]}>
      <Feather name="lock" size={14} color={colors.textMuted} />
      <Text style={[styles.small, { flex: 1 }]}>{children}</Text>
    </View>
  );
}
