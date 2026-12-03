import type { IconName } from '@/components/Resources/ui';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import colors from '@/styles/colors';
import styles from '@/styles/matchingStyles';

function HelpCard({
  title,
  subtitle,
  icon,
  background,
  onPress,
}: {
  title: string;
  subtitle: string;
  icon: IconName;
  background: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { padding: 0, overflow: 'hidden' },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.art, { backgroundColor: background }]}>
        <Feather name={icon} size={72} color={colors.primary} />
      </View>
      <View style={styles.listRow}>
        <View style={styles.flex}>
          <Text style={styles.heading}>{title}</Text>
          <Text style={styles.small}>{subtitle}</Text>
        </View>
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: colors.primary, borderRadius: 20 },
          ]}
        >
          <Feather name="arrow-right" size={20} color="#FFFFFF" />
        </View>
      </View>
    </Pressable>
  );
}

export default function HelpScreen() {
  const router = useRouter();

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: 8 }]}>
        <View style={[styles.group, { paddingRight: 56 }]}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { fontSize: 28 }]}
          >
            Help
          </Text>
          <Text style={styles.body}>What would you like to do?</Text>
        </View>
        <HelpCard
          title="Find resources"
          subtitle="Shelters, legal help and counseling near you"
          icon="message-circle"
          background="#FDE8D8"
          onPress={() => router.navigate('/tools/resources')}
        />
        <HelpCard
          title="Survivor toolkit"
          subtitle="Guides to read at your own pace"
          icon="shield"
          background="#F1E3F7"
          onPress={() => router.navigate('/tools/guides')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
