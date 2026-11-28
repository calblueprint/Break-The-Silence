import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import colors from '@/styles/colors';
import styles from '@/styles/riskAssessmentStyles';

interface IntroductionPageProps {
  onStart: () => void;
  onBack: () => void;
}

export default function IntroductionPage({
  onStart,
  onBack,
}: IntroductionPageProps) {
  return (
    <ScrollView contentContainerStyle={styles.introductionContainer}>
      <Pressable
        accessibilityLabel="Back to home"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.backButton}
      >
        <Feather name="arrow-left" size={20} color={colors.primary} />
        <Text style={styles.backButtonLabel}>Back</Text>
      </Pressable>

      <View style={styles.introductionContent}>
        <Text accessibilityRole="header" style={styles.title}>
          Risk Assessment Questionnaire
        </Text>
        <View style={styles.introductionCopy}>
          <Text style={styles.description}>
            This self-assessment can help survivors evaluate their level of
            risk.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={onStart}
          style={styles.startButton}
        >
          <Text style={styles.startButtonLabel}>Start</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
