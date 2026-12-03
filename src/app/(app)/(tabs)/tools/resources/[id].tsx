import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import {
  call,
  openLink,
  websiteUrl,
} from '@/components/Resources/contactActions';
import {
  categoryLabels,
  verifiedLabel,
} from '@/components/Resources/MatchCard';
import ResourceStatus from '@/components/Resources/ResourceStatus';
import {
  ActionButton,
  ListRow,
  Note,
  ScreenHeader,
} from '@/components/Resources/ui';
import { useMatching } from '@/context/MatchingContext';
import { useResources } from '@/context/ResourcesContext';
import styles from '@/styles/matchingStyles';
import {
  describeMatch,
  formatAddress,
  needFor,
  serviceAreaLabel,
} from '@/utils/resourceMatching';

// "Shelter, counseling and legal help"
function joinWords(words: string[]) {
  const [first = '', ...rest] = words;
  const all = [first, ...rest.map(w => w.toLowerCase())];
  const last = all.pop()!;
  return all.length ? `${all.join(', ')} and ${last}` : last;
}

export default function ResourceDetailsScreen() {
  const { id, from = 'Back' } = useLocalSearchParams<{
    id: string;
    from?: string;
  }>();
  const { resources, loading, error, refresh } = useResources();
  const {
    answers,
    isSaved,
    toggleSaved,
    loading: storageLoading,
  } = useMatching();
  const resource = resources.find(r => r.id === id);

  if (!resource) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <ScreenHeader label="Back" />
        <ResourceStatus
          loading={loading}
          error={error}
          title="Resource unavailable"
          description="It may have been removed."
          actionLabel={error ? 'Try again' : undefined}
          onAction={() => void refresh()}
        />
      </SafeAreaView>
    );
  }

  const match = describeMatch(resource, answers);
  const saved = isSaved(resource.id);
  const verified = verifiedLabel(resource.verified_at);
  const updated = resource.updated_at ? new Date(resource.updated_at) : null;
  const address = formatAddress(resource);
  const reasons = [
    match.area ? serviceAreaLabel(resource) : '',
    joinWords(match.needs.map(n => needFor(n)?.short ?? n)),
    match.extras.join(' · '),
  ].filter(Boolean);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader label={from} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.group}>
          <View style={styles.wrap}>
            {categoryLabels(match).map(label => (
              <View key={label} style={styles.tag}>
                <Text style={styles.accent}>{label}</Text>
              </View>
            ))}
          </View>
          {verified ? (
            <Text style={styles.successText}>✓ {verified}</Text>
          ) : null}
          <Text accessibilityRole="header" style={styles.title}>
            {resource.name}
          </Text>
          {resource.description ? (
            <Text style={styles.body}>{resource.description}</Text>
          ) : null}
        </View>
        {reasons.length ? (
          <View style={styles.matchBox}>
            <Text accessibilityRole="header" style={styles.heading}>
              Why it’s a match
            </Text>
            {reasons.map(reason => (
              <Text key={reason} style={styles.successText}>
                ✓ {reason}
              </Text>
            ))}
          </View>
        ) : null}
        <View
          style={[styles.card, { paddingHorizontal: 0, paddingVertical: 4 }]}
        >
          {resource.resource_contact.map(contact => (
            <View key={contact.id}>
              {contact.phone_number ? (
                <ListRow
                  icon="phone"
                  title={contact.phone_number}
                  subtitle={contact.name ?? 'Phone'}
                  trailing={
                    <ActionButton
                      label="Call"
                      icon="phone"
                      accessibilityLabel={`Call ${contact.phone_number}`}
                      onPress={() => call(contact.phone_number!.trim())}
                    />
                  }
                />
              ) : null}
              {contact.email_address ? (
                <ListRow
                  icon="mail"
                  title={contact.email_address}
                  subtitle="Email"
                  onPress={() =>
                    void openLink(`mailto:${contact.email_address!.trim()}`)
                  }
                />
              ) : null}
            </View>
          ))}
          {resource.website ? (
            <ListRow
              icon="globe"
              title={resource.website.replace(/^https?:\/\//i, '')}
              subtitle="Website"
              onPress={() => void openLink(websiteUrl(resource.website!))}
            />
          ) : null}
          {resource.address_confidential ? (
            <ListRow
              icon="map-pin"
              title="Address shared by phone"
              subtitle="Confidential location"
            />
          ) : address ? (
            <ListRow icon="map-pin" title={address} subtitle="Address" />
          ) : null}
        </View>
        <Note>
          {`Calls may show in your phone’s recent calls.${
            updated && !Number.isNaN(updated.getTime())
              ? ` Last updated ${updated.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}.`
              : ''
          }`}
        </Note>
      </ScrollView>
      <View style={styles.footer}>
        <ActionButton
          secondary={saved}
          icon={saved ? 'check' : undefined}
          label={saved ? 'Saved' : 'Save to my resources'}
          accessibilityLabel={
            saved ? 'Remove from saved' : 'Save to my resources'
          }
          disabled={storageLoading}
          onPress={() => toggleSaved(resource.id)}
        />
      </View>
    </SafeAreaView>
  );
}
