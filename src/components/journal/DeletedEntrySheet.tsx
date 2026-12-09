import type { JournalEntry } from '@/types/journal';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Button from '@/components/Button/Button';
import { formatDaysLeft, formatMonthDay } from '@/utils/journalDates';
import { ConfirmDialog } from './ConfirmModal';
import PopupModal from './PopupModal';
import { deletedEntrySheetStyles as styles } from './styles';

interface DeletedEntrySheetProps {
  // The tapped entry in Recently Deleted; null hides the sheet
  entry: JournalEntry | null;
  // Disables the buttons while Restore or Delete is running
  busy: boolean;
  onRestore: () => void;
  // Runs after the user confirms deleting for good
  onDelete: () => void;
  onClose: () => void;
}

// Restore / Delete permanently options for one entry in Recently Deleted.
// Delete swaps the sheet for a confirm dialog in the same popup, since iOS
// can't open a second popup while the first one is still closing.
export default function DeletedEntrySheet({
  entry,
  busy,
  onRestore,
  onDelete,
  onClose,
}: DeletedEntrySheetProps) {
  const [confirming, setConfirming] = useState(false);

  // Starts on the options each time the sheet opens
  useEffect(() => {
    if (entry) setConfirming(false);
  }, [entry]);

  return (
    <PopupModal
      visible={entry !== null}
      variant={confirming ? 'dialog' : 'sheet'}
      animationType="none"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      {confirming ? (
        <ConfirmDialog
          title="Delete permanently?"
          message="This entry will be erased and can't be recovered. If it might help as a record later, restore it instead."
          confirmText={busy ? 'Deleting...' : 'Delete permanently'}
          busy={busy}
          destructive
          onConfirm={onDelete}
          onCancel={() => setConfirming(false)}
        />
      ) : entry ? (
        <View style={styles.sheetContainer}>
          <Text style={styles.titleText}>{entry.title || 'Untitled'}</Text>
          <Text style={styles.detailsText}>
            {entry.deletedAt
              ? `Deleted ${formatMonthDay(new Date(entry.deletedAt))} · Permanently deleted in ${formatDaysLeft(entry.deletedAt)}`
              : ''}
          </Text>
          <Button
            disabled={busy}
            text="Restore to diary"
            onPress={onRestore}
            containerStyle={styles.buttonContainer}
            buttonStyle={[styles.button, styles.primaryButton]}
            titleStyle={[styles.buttonText, styles.primaryButtonText]}
          />
          <Button
            disabled={busy}
            text="Delete permanently"
            onPress={() => setConfirming(true)}
            containerStyle={styles.buttonContainer}
            buttonStyle={[styles.button, styles.secondaryButton]}
            titleStyle={[styles.buttonText, styles.deleteButtonText]}
          />
          <Button
            disabled={busy}
            text="Cancel"
            onPress={onClose}
            containerStyle={styles.buttonContainer}
            buttonStyle={[styles.button, styles.secondaryButton]}
            titleStyle={styles.buttonText}
          />
        </View>
      ) : null}
    </PopupModal>
  );
}
