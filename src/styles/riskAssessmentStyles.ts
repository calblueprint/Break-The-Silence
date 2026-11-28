import { StyleSheet } from 'react-native';
import colors from '@/styles/colors';
import { typography } from '@/styles/typography';

export default StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.white,
  },
  introductionContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    backgroundColor: colors.white,
  },
  backButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
  },
  backButtonLabel: {
    ...typography.p1,
    color: colors.primary,
  },
  introductionContent: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    gap: 20,
    paddingTop: 16,
  },
  introductionCopy: {
    gap: 12,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  description: {
    ...typography.p1,
    color: colors.text,
    lineHeight: 24,
  },
  startButton: {
    minHeight: 52,
    width: '85%',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.primary,
    marginTop: 12,
  },
  startButtonLabel: {
    ...typography.h4,
    color: colors.white,
  },
  questionContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 24,
    backgroundColor: colors.white,
  },
  questionProgress: {
    ...typography.p1,
    color: colors.textMuted,
    marginBottom: 24,
  },
  questionText: {
    ...typography.h3,
    color: colors.text,
  },
  answerOptions: {
    gap: 12,
    marginTop: 32,
  },
  answerButton: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.white,
  },
  answerButtonSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  answerButtonLabel: {
    ...typography.p1,
    color: colors.text,
  },
  answerButtonLabelSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  questionNavigation: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 'auto',
    paddingTop: 32,
  },
  navigationButton: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    backgroundColor: colors.white,
  },
  navigationButtonPrimary: {
    backgroundColor: colors.primary,
  },
  navigationButtonLabel: {
    ...typography.p1,
    color: colors.primary,
    fontWeight: '600',
  },
  navigationButtonPrimaryLabel: {
    color: colors.white,
  },
  summaryContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 24,
    backgroundColor: colors.white,
  },
  summaryContent: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    gap: 20,
    paddingTop: 16,
  },
  summaryTitle: {
    ...typography.h2,
    color: colors.text,
  },
  summaryScore: {
    ...typography.h1,
    fontSize: 48,
    lineHeight: 56,
    color: colors.primary,
    textAlign: 'center',
  },
  summaryCount: {
    ...typography.p1,
    color: colors.black,
    textAlign: 'center',
  },
  summaryMessage: {
    ...typography.p1,
    color: colors.text,
    lineHeight: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  summaryActions: {
    gap: 12,
    marginTop: 16,
  },
  summaryNavigationRow: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryNavigationButton: {
    flex: 1,
  },
  summaryReviewButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.primary,
  },
  summaryReviewButtonLabel: {
    ...typography.p1,
    color: colors.white,
    fontWeight: '600',
  },
  summaryExitButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    backgroundColor: colors.white,
  },
  summaryExitButtonLabel: {
    ...typography.p1,
    color: colors.primary,
    fontWeight: '600',
  },
  reviewDialog: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '80%',
    gap: 12,
    padding: 24,
    borderRadius: 16,
    backgroundColor: colors.white,
  },
  reviewTitle: {
    ...typography.h4,
    color: colors.black,
  },
  reviewList: {
    flexGrow: 0,
    maxHeight: 420,
  },
  reviewListContent: {
    gap: 12,
  },
  reviewRow: {
    gap: 6,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  reviewQuestion: {
    ...typography.p2,
    color: colors.text,
  },
  reviewAnswer: {
    ...typography.p2,
    color: colors.black,
    fontWeight: '600',
  },
});
