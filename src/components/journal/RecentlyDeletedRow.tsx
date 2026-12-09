import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import colors from '@/styles/colors';
import { RECENTLY_DELETED_DAYS } from '@/utils/journalDates';
import { recentlyDeletedRowStyles as styles } from './styles';

interface RecentlyDeletedRowProps {
  count: number;
  style?: StyleProp<ViewStyle>;
}

export default function RecentlyDeletedRow({
  count,
  style,
}: RecentlyDeletedRowProps) {
  const router = useRouter();
  const countText = count === 1 ? '1 entry' : `${count} entries`;
  return (
    <Pressable
      onPress={() => router.push('/journal/recently_deleted')}
      style={({ pressed }) => [
        styles.rowContainer,
        style,
        pressed && styles.rowPressedContainer,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Recently deleted, ${countText}`}
    >
      <View style={styles.textContainer}>
        <Text style={styles.titleText}>Recently deleted</Text>
        <Text style={styles.detailsText}>
          {countText} · kept for {RECENTLY_DELETED_DAYS} days
        </Text>
      </View>
      <Feather name="chevron-right" size={20} color={colors.slate400} />
    </Pressable>
  );
}
