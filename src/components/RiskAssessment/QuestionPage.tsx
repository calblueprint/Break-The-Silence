import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import colors from '@/styles/colors';
import styles from '@/styles/riskAssessmentStyles';

interface QuestionPageProps {
  question: string;
  questionNumber: number;
  totalQuestions: number;
  answer: boolean | undefined;
  onAnswer: (answer: boolean | undefined) => void;
  onPrevious: () => void;
  onNext: () => void;
  onFinish: () => void;
}

export default function QuestionPage({
  question,
  questionNumber,
  totalQuestions,
  answer,
  onAnswer,
  onPrevious,
  onNext,
  onFinish,
}: QuestionPageProps) {
  const isLastQuestion = questionNumber === totalQuestions;

  return (
    <ScrollView contentContainerStyle={styles.questionContainer}>
      <Text
        accessibilityLabel={`Question ${questionNumber} of ${totalQuestions}`}
        style={styles.questionProgress}
      >
        {questionNumber} / {totalQuestions}
      </Text>

      <Text accessibilityRole="header" style={styles.questionText}>
        {question}
      </Text>

      <View style={styles.answerOptions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: answer === true }}
          onPress={() => onAnswer(answer === true ? undefined : true)}
          style={[
            styles.answerButton,
            answer === true && styles.answerButtonSelected,
          ]}
        >
          <Text
            style={[
              styles.answerButtonLabel,
              answer === true && styles.answerButtonLabelSelected,
            ]}
          >
            Yes
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: answer === false }}
          onPress={() => onAnswer(answer === false ? undefined : false)}
          style={[
            styles.answerButton,
            answer === false && styles.answerButtonSelected,
          ]}
        >
          <Text
            style={[
              styles.answerButtonLabel,
              answer === false && styles.answerButtonLabelSelected,
            ]}
          >
            No
          </Text>
        </Pressable>
      </View>

      <View style={styles.questionNavigation}>
        <Pressable
          accessibilityRole="button"
          onPress={onPrevious}
          style={styles.navigationButton}
        >
          <Feather name="arrow-left" size={18} color={colors.primary} />
          <Text style={styles.navigationButtonLabel}>Back</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={isLastQuestion ? onFinish : onNext}
          style={[styles.navigationButton, styles.navigationButtonPrimary]}
        >
          <Text
            style={[
              styles.navigationButtonLabel,
              styles.navigationButtonPrimaryLabel,
            ]}
          >
            {isLastQuestion ? 'Finish' : 'Next'}
          </Text>
          <Feather
            name={isLastQuestion ? 'check' : 'arrow-right'}
            size={18}
            color={colors.white}
          />
        </Pressable>
      </View>
    </ScrollView>
  );
}
