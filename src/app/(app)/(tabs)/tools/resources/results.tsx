import type { QuizAnswers, SearchScope } from '@/utils/resourceMatching';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import MatchCard from '@/components/Resources/MatchCard';
import ResourceRefreshNotice from '@/components/Resources/ResourceRefreshNotice';
import ResourceStatus from '@/components/Resources/ResourceStatus';
import { ActionButton, ListRow, ScreenHeader } from '@/components/Resources/ui';
import { useMatching } from '@/context/MatchingContext';
import { useResources } from '@/context/ResourcesContext';
import { aboutGroups } from '@/data/quizOptions';
import colors from '@/styles/colors';
import styles from '@/styles/matchingStyles';
import {
  describeMatch,
  emptyAnswers,
  findMatches,
  formatLocation,
  needFor,
  WIDE_RADIUS_MILES,
} from '@/utils/resourceMatching';

type Mode = 'matches' | 'all' | 'wide' | 'national' | 'saved';

const titles: Record<Mode, string> = {
  matches: 'Your matches',
  all: 'All resources',
  wide: 'Your matches',
  national: 'National resources',
  saved: 'Saved resources',
};

function summary(answers: QuizAnswers) {
  const options = aboutGroups.flatMap(g => g.options);
  return [
    formatLocation(answers.location),
    ...answers.needs.map(n => needFor(n)?.short ?? n),
    ...Object.values(answers.about)
      .flat()
      .filter(value => !value.startsWith('none:'))
      .map(value => options.find(o => o.value === value)?.label ?? ''),
  ].filter(Boolean);
}

export default function ResultsScreen() {
  const router = useRouter();
  const { mode = 'matches' } = useLocalSearchParams<{ mode?: Mode }>();
  const { resources, loading, refreshing, error, refresh } = useResources();
  const matching = useMatching();
  const answers = matching.answers ?? emptyAnswers;
  const scope: SearchScope =
    mode === 'wide' || mode === 'national' ? mode : 'local';
  const matches =
    mode === 'saved'
      ? matching.savedIds.flatMap(id => {
          const resource = resources.find(r => r.id === id);
          return resource ? [describeMatch(resource, matching.answers)] : [];
        })
      : mode === 'all'
        ? resources.map(resource => describeMatch(resource, null))
        : findMatches(resources, answers, scope);

  const waiting =
    matching.loading || (resources.length === 0 && (loading || !!error));
  const noMatches = matches.length === 0 && mode !== 'saved' && mode !== 'all';
  const place = formatLocation(answers.location);
  const near =
    [answers.location?.city, answers.location?.state]
      .filter(Boolean)
      .join(', ') || place;
  const wideCount =
    mode === 'matches' ? findMatches(resources, answers, 'wide').length : 0;
  const nationalCount =
    mode === 'national'
      ? 0
      : findMatches(resources, answers, 'national').length;
  const chips = mode === 'all' ? [] : summary(answers);
  const editAnswers = () => router.push('/(app)/(tabs)/tools/resources/quiz');
  const show = (next: Mode) =>
    router.push({
      pathname: '/(app)/(tabs)/tools/resources/results',
      params: { mode: next },
    });
  const plural = `${matches.length} ${matches.length === 1 ? 'resource' : 'resources'}`;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader
        label="Find resources"
        onBack={() => router.dismissTo('/(app)/(tabs)/tools/resources')}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing && !loading}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
          />
        }
      >
        <ResourceRefreshNotice />
        {waiting ? (
          <ResourceStatus
            loading={!error}
            error={error}
            actionLabel="Try again"
            onAction={() => void refresh()}
          />
        ) : noMatches ? (
          <>
            <View
              style={[styles.group, { alignItems: 'center', paddingTop: 12 }]}
            >
              <Feather name="search" size={32} color={colors.primary} />
              <Text accessibilityRole="header" style={styles.title}>
                No exact matches yet
              </Text>
              <Text style={[styles.body, { textAlign: 'center' }]}>
                We couldn’t find a resource that fits everything you chose
                {near ? ` near ${near}` : ''}. Here’s what we can do.
              </Text>
            </View>
            <View
              style={[
                styles.card,
                { paddingHorizontal: 0, paddingVertical: 4 },
              ]}
            >
              {answers.location && wideCount > 0 ? (
                <ListRow
                  icon="map-pin"
                  title="Search a wider area"
                  subtitle={`Within ${WIDE_RADIUS_MILES} miles`}
                  onPress={() => show('wide')}
                />
              ) : null}
              <ListRow
                icon="edit-2"
                title="Change my answers"
                subtitle="Show more types of help"
                onPress={editAnswers}
              />
              {nationalCount > 0 ? (
                <ListRow
                  icon="globe"
                  title="See national resources"
                  subtitle={`${nationalCount} ${nationalCount === 1 ? 'option that serves' : 'options that serve'} everyone`}
                  onPress={() => show('national')}
                />
              ) : null}
            </View>
            <View style={styles.outlined}>
              <ListRow
                icon="smartphone"
                title="Talk to a volunteer"
                subtitle="Check out our Non-Crisis Support line, they can help you find local resources."
                trailing={
                  <ActionButton
                    label="Go"
                    accessibilityLabel="Go to the support line"
                    onPress={() =>
                      router.navigate('/(app)/(tabs)/support/support-line')
                    }
                  />
                }
              />
            </View>
          </>
        ) : (
          <>
            <View style={styles.group}>
              <Text accessibilityRole="header" style={styles.title}>
                {titles[mode]}
              </Text>
              <Text style={styles.body}>
                {mode === 'all' ||
                mode === 'saved' ||
                mode === 'national' ||
                !place
                  ? plural
                  : mode === 'wide'
                    ? `${plural} within ${WIDE_RADIUS_MILES} miles of ${place}`
                    : `${plural} ${matches.length === 1 ? 'serves' : 'serve'} ${place}`}
              </Text>
            </View>
            {mode !== 'saved' && mode !== 'national' ? (
              <View style={styles.wrap}>
                {chips.slice(0, 5).map(chip => (
                  <View key={chip} style={styles.tag}>
                    <Text style={styles.accent}>{chip}</Text>
                  </View>
                ))}
                {chips.length > 5 ? (
                  <View style={styles.tag}>
                    <Text style={styles.accent}>+{chips.length - 5}</Text>
                  </View>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit my answers"
                  hitSlop={10}
                  onPress={editAnswers}
                  style={[styles.tag, styles.outlined, styles.row, { gap: 4 }]}
                >
                  <Feather name="edit-2" size={12} color={colors.primary} />
                  <Text style={styles.accent}>Edit</Text>
                </Pressable>
              </View>
            ) : null}
            {matches.length ? (
              matches.map(match => (
                <MatchCard
                  key={match.resource.id}
                  from={titles[mode]}
                  match={match}
                />
              ))
            ) : mode === 'all' ? (
              <ResourceStatus title="No resources available" />
            ) : (
              <ResourceStatus
                title="Nothing saved yet"
                description="Tap Save on any resource to keep it here."
              />
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
