import { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { call, firstPhone } from '@/components/Resources/contactActions';
import MatchCard from '@/components/Resources/MatchCard';
import ResourceRefreshNotice from '@/components/Resources/ResourceRefreshNotice';
import ResourceSearchBar from '@/components/Resources/ResourceSearchBar';
import ResourceStatus from '@/components/Resources/ResourceStatus';
import {
  ActionButton,
  ListRow,
  Note,
  ScreenHeader,
} from '@/components/Resources/ui';
import { useMatching } from '@/context/MatchingContext';
import { useResources } from '@/context/ResourcesContext';
import colors from '@/styles/colors';
import styles from '@/styles/matchingStyles';
import {
  categoriesOf,
  describeMatch,
  findMatches,
  formatDistance,
  formatLocation,
  needFor,
  searchResources,
} from '@/utils/resourceMatching';

const steps = [
  ['Tell us where you need help', 'Just a ZIP code or city'],
  ['Choose what you need', 'Shelter, legal help, counseling…'],
  ['Tell us about you', 'Optional: age, language, identity and more'],
];

export default function FindResourcesScreen() {
  const router = useRouter();
  const { resources, loading, refreshing, error, refresh } = useResources();
  const { answers, answeredAt, savedIds, error: storageError } = useMatching();
  const [search, setSearch] = useState('');
  const saved = savedIds.flatMap(id => resources.find(r => r.id === id) ?? []);
  const results = searchResources(resources, search);
  const firstVisit = !answers && savedIds.length === 0;

  const lastRun = () => {
    const count = findMatches(resources, answers!).length;
    const place = formatLocation(answers!.location);
    const date = new Date(answeredAt!).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    return `${count} ${count === 1 ? 'resource' : 'resources'}${place ? ` near ${place}` : ''} · ${date}`;
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader
        label="Help"
        onBack={() => router.dismissTo('/(app)/(tabs)/tools')}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing && !loading}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
          />
        }
      >
        <Text accessibilityRole="header" style={styles.title}>
          Find resources
        </Text>
        <ResourceSearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name or place"
        />
        <ResourceRefreshNotice />
        {storageError ? (
          <Text accessibilityRole="alert" style={styles.body}>
            {storageError}
          </Text>
        ) : null}
        {resources.length === 0 && (loading || error) ? (
          <ResourceStatus
            loading={loading}
            error={error}
            actionLabel="Try again"
            onAction={() => void refresh()}
          />
        ) : null}
        {search.trim() ? (
          results.length ? (
            results.map(r => (
              <MatchCard
                key={r.id}
                from="Find resources"
                match={describeMatch(r, answers)}
              />
            ))
          ) : (
            <ResourceStatus
              title="No matches found"
              description="Try another name or place."
            />
          )
        ) : (
          <>
            <View style={styles.banner}>
              <View
                style={[
                  styles.bannerCircle,
                  { width: 150, height: 150, right: -40, top: -60 },
                ]}
              />
              <View
                style={[
                  styles.bannerCircle,
                  { width: 90, height: 90, right: 0, bottom: -35 },
                ]}
              />
              <Text style={styles.bannerEyebrow}>
                2-MINUTE PRIVATE QUESTIONS
              </Text>
              <Text style={styles.bannerTitle}>
                Find resources that fit you
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push('/(app)/(tabs)/tools/resources/quiz')
                }
                style={styles.bannerButton}
              >
                <Text style={styles.bannerButtonLabel}>Get matched</Text>
                <Feather name="arrow-right" size={16} color="#320F43" />
              </Pressable>
            </View>
            {firstVisit ? (
              <View style={styles.group}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  How it works
                </Text>
                <View style={styles.card}>
                  {steps.map(([title, detail], index) => (
                    <View key={title} style={styles.row}>
                      <View style={styles.iconCircle}>
                        <Text style={styles.heading}>{index + 1}</Text>
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.heading}>{title}</Text>
                        <Text style={styles.small}>{detail}</Text>
                      </View>
                    </View>
                  ))}
                </View>
                <Note>
                  Your answers stay on this phone. Resources you save will show
                  up here.
                </Note>
              </View>
            ) : (
              <View style={styles.group}>
                <View style={styles.between}>
                  <Text accessibilityRole="header" style={styles.sectionTitle}>
                    Saved resources
                  </Text>
                  {saved.length ? (
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={12}
                      onPress={() =>
                        router.push({
                          pathname: '/(app)/(tabs)/tools/resources/results',
                          params: { mode: 'saved' },
                        })
                      }
                    >
                      <Text style={styles.link}>See all</Text>
                    </Pressable>
                  ) : null}
                </View>
                {saved.length === 0 &&
                savedIds.length > 0 &&
                !resources.length ? (
                  <Text style={styles.body}>
                    Your saved resources will appear once the list loads.
                  </Text>
                ) : saved.length === 0 ? (
                  <View style={[styles.outlined, styles.dashed]}>
                    <Feather name="bookmark" size={24} color={colors.primary} />
                    <Text style={styles.heading}>Nothing saved yet</Text>
                    <Text style={[styles.small, { textAlign: 'center' }]}>
                      Tap Save on any resource to keep it here, so you can find
                      it again quickly.
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.card,
                      { paddingHorizontal: 0, paddingVertical: 4 },
                    ]}
                  >
                    {saved.slice(0, 2).map(resource => {
                      const categories = categoriesOf(resource);
                      const { distance } = describeMatch(resource, answers);
                      const phone = firstPhone(resource);
                      return (
                        <ListRow
                          key={resource.id}
                          icon={needFor(categories[0] ?? '')?.icon ?? 'compass'}
                          title={resource.name}
                          subtitle={[
                            ...categories.map(c => needFor(c)?.short ?? c),
                            ...(distance != null
                              ? [formatDistance(distance)]
                              : []),
                          ].join(' · ')}
                          onPress={() =>
                            router.push({
                              pathname: '/(app)/(tabs)/tools/resources/[id]',
                              params: {
                                id: resource.id,
                                from: 'Find resources',
                              },
                            })
                          }
                          trailing={
                            phone ? (
                              <ActionButton
                                label="Call"
                                icon="phone"
                                accessibilityLabel={`Call ${resource.name}`}
                                onPress={() => call(phone)}
                              />
                            ) : undefined
                          }
                        />
                      );
                    })}
                  </View>
                )}
                {answers && answeredAt && resources.length ? (
                  <View style={styles.outlined}>
                    <ListRow
                      icon="edit-2"
                      title="Your last matches"
                      subtitle={lastRun()}
                      onPress={() =>
                        router.push('/(app)/(tabs)/tools/resources/results')
                      }
                    />
                  </View>
                ) : null}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
