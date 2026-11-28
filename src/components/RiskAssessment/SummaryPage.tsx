import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import PopupModal from '@/components/journal/PopupModal';
import styles from '@/styles/riskAssessmentStyles';

interface SummaryPageProps {
  yesCount: number;
  questions: readonly string[];
  answers: readonly (boolean | undefined)[];
  onRestart: () => void;
  onGoBack: () => void;
  onExit: () => void;
}

export default function SummaryPage({
  yesCount,
  questions,
  answers,
  onRestart,
  onGoBack,
  onExit,
}: SummaryPageProps) {
  const [reviewVisible, setReviewVisible] = useState(false);

  return (
    <>
      <ScrollView contentContainerStyle={styles.summaryContainer}>
        <View style={styles.summaryContent}>
          <Text accessibilityRole="header" style={styles.summaryTitle}>
            Assessment Summary
          </Text>
          <Text
            accessibilityLabel={`${yesCount} of ${questions.length} yes answers`}
            style={styles.summaryScore}
          >
            {yesCount} / {questions.length}
          </Text>
          <Text style={styles.summaryCount}>
            You answered "Yes" to {yesCount}{' '}
            {yesCount === 1 ? 'question' : 'questions'}.
          </Text>
          <Text style={styles.summaryMessage}>
            If you answered "Yes" to multiple questions, it may indicate a
            higher level of risk, and seeking professional support is strongly
            recommended.
          </Text>
          <View style={styles.summaryActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setReviewVisible(true)}
              style={styles.summaryReviewButton}
            >
              <Text style={styles.summaryReviewButtonLabel}>
                Review answers
              </Text>
            </Pressable>
            <View style={styles.summaryNavigationRow}>
              <Pressable
                accessibilityRole="button"
                onPress={onGoBack}
                style={[
                  styles.summaryExitButton,
                  styles.summaryNavigationButton,
                ]}
              >
                <Text numberOfLines={1} style={styles.summaryExitButtonLabel}>
                  Go back
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={onRestart}
                style={[
                  styles.summaryExitButton,
                  styles.summaryNavigationButton,
                ]}
              >
                <Text numberOfLines={1} style={styles.summaryExitButtonLabel}>
                  Restart quiz
                </Text>
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={onExit}
              style={styles.summaryExitButton}
            >
              <Text style={styles.summaryExitButtonLabel}>Back to Home</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <PopupModal
        visible={reviewVisible}
        onRequestClose={() => setReviewVisible(false)}
      >
        <View style={styles.reviewDialog}>
          <Text accessibilityRole="header" style={styles.reviewTitle}>
            Review your answers
          </Text>
          <ScrollView
            style={styles.reviewList}
            contentContainerStyle={styles.reviewListContent}
          >
            {questions.map((question, index) => {
              const answer = answers[index];
              const answerLabel =
                answer === undefined ? 'Not answered' : answer ? 'Yes' : 'No';

              return (
                <View key={index} style={styles.reviewRow}>
                  <Text style={styles.reviewQuestion}>
                    {index + 1}. {question}
                  </Text>
                  <Text style={styles.reviewAnswer}>Answer: {answerLabel}</Text>
                </View>
              );
            })}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            onPress={() => setReviewVisible(false)}
            style={styles.summaryReviewButton}
          >
            <Text style={styles.summaryReviewButtonLabel}>Close</Text>
          </Pressable>
        </View>
      </PopupModal>
    </>
  );
}
