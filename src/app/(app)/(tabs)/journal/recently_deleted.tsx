import type { JournalEntry } from '@/types/journal';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, SectionList, Text, View } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useNavigation, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import ConfirmModal from '@/components/journal/ConfirmModal';
import DeletedEntrySheet from '@/components/journal/DeletedEntrySheet';
import EntryCard from '@/components/journal/EntryCard';
import { recentlyDeletedStyles as styles } from '@/components/journal/styles';
import { useJournal } from '@/context/JournalContext';
import colors from '@/styles/colors';
import {
  formatDaysLeft,
  groupByMonth,
  RECENTLY_DELETED_DAYS,
} from '@/utils/journalDates';

export default function RecentlyDeleted() {
  const router = useRouter();
  const { deletedEntries, restoreEntries, eraseEntries } = useJournal();
  // Entry whose Restore / Delete sheet is open
  const [sheetEntry, setSheetEntry] = useState<JournalEntry | null>(null);
  // Select mode: tapping entries checks them instead of opening the sheet
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmEraseVisible, setConfirmEraseVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  const sections = useMemo(
    () => groupByMonth(deletedEntries),
    [deletedEntries],
  );

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/journal');
    }
  };

  const toggleSelecting = () => {
    setSelecting(prev => !prev);
    setSelectedIds(new Set());
  };

  const toggleSelected = (id: string) =>
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

  // Restores or erases entries, then closes the sheet and leaves Select mode
  const run = async (
    action: (ids: string[]) => Promise<void>,
    ids: string[],
    failTitle: string,
  ) => {
    setBusy(true);
    try {
      await action(ids);
      setSheetEntry(null);
      setSelecting(false);
      setSelectedIds(new Set());
    } catch {
      Alert.alert(failTitle, 'Please check your connection and try again.');
    } finally {
      setBusy(false);
      setConfirmEraseVisible(false);
    }
  };

  const selectedCount = selectedIds.size;
  const disabled = selectedCount === 0 || busy;

  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  // The Restore / Delete bar takes the tab dock's place while selecting.
  // Brings the dock back if the screen is left mid-select.
  useEffect(() => {
    const tabs = navigation.getParent();
    tabs?.setOptions({
      tabBarStyle: selecting ? { display: 'none' } : undefined,
    });
    return () => tabs?.setOptions({ tabBarStyle: undefined });
  }, [navigation, selecting]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Pressable
        onPress={goBack}
        hitSlop={12}
        style={styles.backButtonContainer}
        accessibilityLabel="Back to diary"
      >
        <Feather name="arrow-left" size={24} color={colors.black} />
        <Text style={styles.backText}>Diary</Text>
      </Pressable>
      <View style={styles.headerContainer}>
        <View style={styles.headerTextContainer}>
          <Text style={styles.titleText}>Recently deleted</Text>
          <Text style={styles.subtitleText}>
            Entries stay here for {RECENTLY_DELETED_DAYS} days, then
            they&apos;re permanently deleted.
          </Text>
        </View>
        {deletedEntries.length > 0 ? (
          <Pressable
            onPress={toggleSelecting}
            hitSlop={8}
            style={styles.selectButtonContainer}
            accessibilityRole="button"
            accessibilityLabel={
              selecting ? 'Stop selecting entries' : 'Select entries'
            }
          >
            <Text style={styles.selectButtonText}>
              {selecting ? 'Cancel' : 'Select'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={entry => entry.id}
        contentContainerStyle={styles.listContentContainer}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text style={styles.sectionHeaderText}>{section.title}</Text>
        )}
        renderItem={({ item, index, section }) => (
          <EntryCard
            entry={item}
            isFirst={index === 0}
            isLast={index === section.data.length - 1}
            selecting={selecting}
            selected={selectedIds.has(item.id)}
            daysLeft={item.deletedAt ? formatDaysLeft(item.deletedAt) : ''}
            onPress={() =>
              selecting ? toggleSelected(item.id) : setSheetEntry(item)
            }
          />
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No recently deleted entries</Text>
        }
      />

      {selecting ? (
        <View
          style={[
            styles.bottomBarContainer,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <Pressable
            onPress={() =>
              run(restoreEntries, [...selectedIds], 'Could not restore')
            }
            disabled={disabled}
            style={({ pressed }) => [
              styles.restoreButtonContainer,
              disabled && styles.buttonDisabledContainer,
              pressed && styles.buttonPressedContainer,
            ]}
            accessibilityRole="button"
          >
            <Text
              style={[styles.buttonText, disabled && styles.buttonDisabledText]}
            >
              Restore
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setConfirmEraseVisible(true)}
            disabled={disabled}
            style={({ pressed }) => [
              styles.eraseButtonContainer,
              disabled && styles.buttonDisabledContainer,
              pressed && styles.buttonPressedContainer,
            ]}
            accessibilityRole="button"
          >
            <Text
              style={[styles.buttonText, disabled && styles.buttonDisabledText]}
            >
              Delete
            </Text>
          </Pressable>
        </View>
      ) : null}

      <DeletedEntrySheet
        entry={sheetEntry}
        busy={busy}
        onRestore={() =>
          sheetEntry &&
          run(restoreEntries, [sheetEntry.id], 'Could not restore entry')
        }
        onDelete={() =>
          sheetEntry &&
          run(eraseEntries, [sheetEntry.id], 'Could not delete entry')
        }
        onClose={() => setSheetEntry(null)}
      />
      <ConfirmModal
        visible={confirmEraseVisible}
        title={
          selectedCount === 1
            ? 'Delete permanently?'
            : `Delete ${selectedCount} entries permanently?`
        }
        message={
          selectedCount === 1
            ? "This entry will be erased and can't be recovered. If it might help as a record later, restore it instead."
            : "These entries will be erased and can't be recovered. If they might help as a record later, restore them instead."
        }
        confirmText={busy ? 'Deleting...' : 'Delete permanently'}
        busy={busy}
        destructive
        onConfirm={() =>
          run(eraseEntries, [...selectedIds], 'Could not delete entries')
        }
        onCancel={() => setConfirmEraseVisible(false)}
      />
    </SafeAreaView>
  );
}
