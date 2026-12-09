import { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import IntroductionPage from '@/components/RiskAssessment/IntroductionPage';
import QuestionPage from '@/components/RiskAssessment/QuestionPage';
import SummaryPage from '@/components/RiskAssessment/SummaryPage';
import riskAssessmentQuestions from '@/data/riskAssessmentQuestions';
import styles from '@/styles/riskAssessmentStyles';

export default function RiskAssessmentScreen() {
  const router = useRouter();
  const questions = riskAssessmentQuestions.questions;
  const [questionNumber, setQuestionNumber] = useState(0);
  const [answers, setAnswers] = useState<(boolean | undefined)[]>([]);

  function handleAnswer(answer: boolean | undefined) {
    const answerIndex = questionNumber - 1;
    setAnswers(previousAnswers => {
      const updatedAnswers = [...previousAnswers];
      updatedAnswers[answerIndex] = answer;
      return updatedAnswers;
    });
  }

  function handleNext() {
    setQuestionNumber(current => current + 1);
  }

  function handleRestart() {
    setAnswers([]);
    setQuestionNumber(1);
  }

  const yesCount = answers.filter(answer => answer === true).length;
  const conclusionNumber = questions.length + 1;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      {questionNumber === 0 ? (
        <IntroductionPage
          onBack={() => router.replace('/(app)/(tabs)/home')}
          onStart={() => setQuestionNumber(1)}
        />
      ) : questionNumber <= questions.length ? (
        <QuestionPage
          question={questions[questionNumber - 1]}
          questionNumber={questionNumber}
          totalQuestions={questions.length}
          answer={answers[questionNumber - 1]}
          onAnswer={handleAnswer}
          onPrevious={() => setQuestionNumber(current => current - 1)}
          onNext={handleNext}
          onFinish={() => setQuestionNumber(conclusionNumber)}
        />
      ) : (
        <SummaryPage
          yesCount={yesCount}
          questions={questions}
          answers={answers}
          onRestart={handleRestart}
          onGoBack={() => setQuestionNumber(questions.length)}
          onExit={() => router.replace('/(app)/(tabs)/home')}
        />
      )}
    </SafeAreaView>
  );
}
