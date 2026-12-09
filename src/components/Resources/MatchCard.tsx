import type { Match } from '@/utils/resourceMatching';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { call, firstPhone } from '@/components/Resources/contactActions';
import { ActionButton } from '@/components/Resources/ui';
import { useMatching } from '@/context/MatchingContext';
import colors from '@/styles/colors';
import styles from '@/styles/matchingStyles';
import {
  categoriesOf,
  formatDistance,
  needFor,
  serviceAreaLabel,
} from '@/utils/resourceMatching';

export function verifiedLabel(value: string | null) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return `Verified ${date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
}

export const categoryLabels = (match: Match) =>
  categoriesOf(match.resource).map(c => needFor(c)?.short ?? c);

export default function MatchCard({
  match,
  from,
}: {
  match: Match;
  /** Title of the current screen, used as the back label on details */
  from: string;
}) {
  const router = useRouter();
  const { isSaved, toggleSaved, loading } = useMatching();
  const { resource, distance } = match;
  const phone = firstPhone(resource);
  const saved = isSaved(resource.id);
  const verified = verifiedLabel(resource.verified_at);
  const where = [
    serviceAreaLabel(resource),
    distance != null ? formatDistance(distance) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const reasons = [match.area, ...match.extras].filter((r): r is string => !!r);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View details for ${resource.name}`}
        onPress={() =>
          router.push({
            pathname: '/(app)/(tabs)/tools/resources/[id]',
            params: { id: resource.id, from },
          })
        }
        style={styles.group}
      >
        <Text style={styles.sectionTitle}>{resource.name}</Text>
        {verified ? <Text style={styles.successText}>✓ {verified}</Text> : null}
        <Text style={styles.accent}>{categoryLabels(match).join(' · ')}</Text>
        {where ? (
          <View style={[styles.row, { gap: 4 }]}>
            <Feather name="map-pin" size={14} color={colors.textMuted} />
            <Text style={[styles.small, { flex: 1 }]}>{where}</Text>
          </View>
        ) : null}
        {reasons.length ? (
          <View style={styles.wrap}>
            {reasons.map(reason => (
              <View key={reason} style={[styles.tag, styles.matchTag]}>
                <Text style={styles.successText}>✓ {reason}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Pressable>
      <View style={styles.row}>
        {phone ? (
          <ActionButton
            grow
            label="Call"
            icon="phone"
            accessibilityLabel={`Call ${resource.name}`}
            onPress={() => call(phone)}
          />
        ) : null}
        <ActionButton
          grow
          secondary
          label={saved ? 'Saved' : 'Save'}
          icon={saved ? 'check' : 'bookmark'}
          accessibilityLabel={
            saved
              ? `Remove ${resource.name} from saved`
              : `Save ${resource.name}`
          }
          disabled={loading}
          onPress={() => toggleSaved(resource.id)}
        />
      </View>
    </View>
  );
}
