import type { AboutGroup } from '@/data/quizOptions';
import type { QuizAnswers } from '@/utils/resourceMatching';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ActionButton, Note, ScreenHeader } from '@/components/Resources/ui';
import { useMatching } from '@/context/MatchingContext';
import { aboutGroups, needs } from '@/data/quizOptions';
import useIsMountedRef from '@/hooks/useIsMountedRef';
import colors from '@/styles/colors';
import styles from '@/styles/matchingStyles';
import {
  emptyAnswers,
  formatLocation,
  nearestLocation,
  parseLocation,
} from '@/utils/resourceMatching';

export default function QuizScreen() {
  const { answers, loading } = useMatching();
  // Wait for earlier answers so that editing starts from them.
  if (loading)
    return <ActivityIndicator style={{ flex: 1 }} color={colors.primary} />;
  return <Quiz initial={answers ?? emptyAnswers} />;
}

function Quiz({ initial }: { initial: QuizAnswers }) {
  const router = useRouter();
  const { saveAnswers } = useMatching();
  const isMounted = useIsMountedRef();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(initial);
  const [place, setPlace] = useState(formatLocation(initial.location));
  const [message, setMessage] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (step === 1) return false;
        setStep(step - 1);
        return true;
      },
    );
    return () => subscription.remove();
  }, [step]);

  async function useCurrentLocation() {
    setLocating(true);
    setMessage(null);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        if (isMounted.current)
          setMessage(
            'Location is off. You can type a ZIP code or city instead.',
          );
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      // The exact position is turned into a ZIP on the device and then dropped.
      const found = nearestLocation(position.coords);
      if (!isMounted.current) return;
      if (found) setPlace(formatLocation(found));
      else
        setMessage('We couldn’t find a ZIP near you. Please type one instead.');
    } catch {
      if (isMounted.current)
        setMessage(
          'We couldn’t get your location. Please type a ZIP code or city.',
        );
    } finally {
      if (isMounted.current) setLocating(false);
    }
  }

  function continueFromLocation() {
    const location = parseLocation(place);
    if (!location) {
      setMessage(
        'Enter a 5-digit ZIP code, or a city and state such as “Berkeley, CA”.',
      );
      return;
    }
    setDraft(d => ({ ...d, location }));
    setPlace(formatLocation(location));
    setMessage(null);
    setStep(2);
  }

  function finish(answers: QuizAnswers, all = false) {
    saveAnswers(answers);
    router.dismissTo({
      pathname: '/(app)/(tabs)/tools/resources/results',
      params: { mode: all ? 'all' : 'matches' },
    });
  }

  function toggleNeed(category: string) {
    setDraft(d => ({
      ...d,
      needs: d.needs.includes(category)
        ? d.needs.filter(n => n !== category)
        : [...d.needs, category],
    }));
  }

  function toggleAbout(group: AboutGroup, value: string) {
    setDraft(d => {
      const current = d.about[group.key] ?? [];
      const exclusive = group.options
        .filter(o => o.exclusive)
        .map(o => o.value);
      const next = current.includes(value)
        ? current.filter(v => v !== value)
        : !group.multiple || exclusive.includes(value)
          ? [value]
          : [...current.filter(v => !exclusive.includes(v)), value];
      return { ...d, about: { ...d.about, [group.key]: next } };
    });
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader
        label={step === 1 ? 'Find resources' : 'Back'}
        onBack={step === 1 ? undefined : () => setStep(step - 1)}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          key={step}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.group}>
            <Text style={styles.small}>Step {step} of 3</Text>
            <View style={styles.progress}>
              <View
                style={[styles.progressFill, { width: `${(step / 3) * 100}%` }]}
              />
            </View>
          </View>
          {step === 1 ? (
            <>
              <Text accessibilityRole="header" style={styles.title}>
                Where do you need help?
              </Text>
              <Text style={styles.body}>
                We’ll show places that serve your area.
              </Text>
              <View style={styles.inputBox}>
                <Feather name="map-pin" size={20} color={colors.primary} />
                <TextInput
                  accessibilityLabel="ZIP code or city"
                  placeholder="ZIP code or city"
                  placeholderTextColor={colors.textMuted}
                  autoCorrect={false}
                  value={place}
                  onChangeText={text => {
                    setPlace(text);
                    setMessage(null);
                  }}
                  onSubmitEditing={continueFromLocation}
                  style={styles.input}
                />
              </View>
              <Text style={[styles.small, { textAlign: 'center' }]}>or</Text>
              <ActionButton
                secondary
                icon="navigation"
                label={locating ? 'Finding you…' : 'Use my current location'}
                disabled={locating}
                onPress={() => void useCurrentLocation()}
              />
              {message ? (
                <Text accessibilityRole="alert" style={styles.body}>
                  {message}
                </Text>
              ) : null}
              <Note>
                We save your ZIP code or city on this device. We discard precise
                GPS coordinates after looking up your ZIP code.
              </Note>
              <View style={[styles.card, styles.between]}>
                <View style={styles.flex}>
                  <Text style={styles.heading}>Include national resources</Text>
                  <Text style={styles.small}>
                    Hotlines and online help that serve everyone
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Include national resources"
                  value={draft.includeNational}
                  onValueChange={includeNational =>
                    setDraft(d => ({ ...d, includeNational }))
                  }
                  trackColor={{ true: colors.primary }}
                />
              </View>
            </>
          ) : step === 2 ? (
            <>
              <Text accessibilityRole="header" style={styles.title}>
                What do you need help with?
              </Text>
              <Text style={styles.body}>Choose all that apply.</Text>
              <View style={styles.grid}>
                {needs.map(need => {
                  const selected = draft.needs.includes(need.category);
                  return (
                    <Pressable
                      key={need.category}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      onPress={() => toggleNeed(need.category)}
                      style={[styles.needCard, selected && styles.needSelected]}
                    >
                      <View style={styles.between}>
                        <Feather
                          name={need.icon}
                          size={20}
                          color={colors.primary}
                        />
                        <Feather
                          name={selected ? 'check-square' : 'square'}
                          size={20}
                          color={selected ? colors.primary : colors.slate400}
                        />
                      </View>
                      <Text style={styles.heading}>{need.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <Text accessibilityRole="header" style={styles.title}>
                Tell us about you
              </Text>
              <Text style={styles.body}>
                Optional. This helps us find places that welcome you. Skip
                anything you like.
              </Text>
              {aboutGroups.map(group => (
                <View key={group.key} style={styles.group}>
                  <Text accessibilityRole="header" style={styles.heading}>
                    {group.title}
                  </Text>
                  {group.hint ? (
                    <Text style={styles.small}>{group.hint}</Text>
                  ) : null}
                  <View style={styles.wrap}>
                    {group.options.map(option => {
                      const selected =
                        draft.about[group.key]?.includes(option.value) ?? false;
                      return (
                        <Pressable
                          key={option.value}
                          accessibilityRole={
                            group.multiple ? 'checkbox' : 'radio'
                          }
                          accessibilityState={{ checked: selected }}
                          onPress={() => toggleAbout(group, option.value)}
                          style={[styles.chip, selected && styles.chipSelected]}
                        >
                          {selected ? (
                            <Feather name="check" size={14} color="#FFFFFF" />
                          ) : null}
                          <Text
                            style={[
                              styles.chipLabel,
                              selected && { color: '#FFFFFF' },
                            ]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
              <Note>
                Your answers stay on this phone and are only used to sort
                results.
              </Note>
            </>
          )}
        </ScrollView>
        <View style={styles.footer}>
          {step === 1 ? (
            <>
              <ActionButton
                label="Continue"
                disabled={locating}
                onPress={continueFromLocation}
              />
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => {
                  setDraft(d => ({ ...d, location: null }));
                  setPlace('');
                  setMessage(null);
                  setStep(2);
                }}
              >
                <Text style={styles.link}>Skip this step</Text>
              </Pressable>
            </>
          ) : step === 2 ? (
            <ActionButton
              label={
                draft.needs.length
                  ? `Continue · ${draft.needs.length} selected`
                  : 'Continue'
              }
              disabled={draft.needs.length === 0}
              onPress={() => setStep(3)}
            />
          ) : (
            <>
              <ActionButton
                label="Show my matches"
                onPress={() => finish(draft)}
              />
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => finish({ ...draft, about: {} }, true)}
              >
                <Text style={styles.link}>Skip, show all resources</Text>
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
