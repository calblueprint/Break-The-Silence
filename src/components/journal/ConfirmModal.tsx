import { Text, View } from 'react-native';
import Button from '@/components/Button/Button';
import PopupModal from './PopupModal';
import { confirmModalStyles as styles } from './styles';

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText: string;
  // Disables both buttons while the confirmed action is running
  busy?: boolean;
  // Red confirm button for actions that can't be undone, like deleting
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

type ConfirmDialogProps = Omit<ConfirmModalProps, 'visible'>;

// The dialog box on its own, for swapping in where another popup was
export function ConfirmDialog({
  title,
  message,
  confirmText,
  busy = false,
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <View style={styles.dialogContainer}>
      <Text style={styles.titleText}>{title}</Text>
      <Text style={styles.messageText}>{message}</Text>
      <Button
        disabled={busy}
        text={confirmText}
        onPress={onConfirm}
        containerStyle={styles.buttonContainer}
        buttonStyle={[styles.button, destructive && styles.destructiveButton]}
        titleStyle={[
          styles.buttonText,
          destructive && styles.destructiveButtonText,
        ]}
      />
      <Button
        disabled={busy}
        text="Go Back"
        onPress={onCancel}
        containerStyle={styles.buttonContainer}
        buttonStyle={[styles.button, styles.secondaryButton]}
        titleStyle={[styles.buttonText, styles.secondaryButtonText]}
      />
    </View>
  );
}

// Save this entry? / Discard / Delete style dialog
export default function ConfirmModal({ visible, ...props }: ConfirmModalProps) {
  return (
    <PopupModal
      visible={visible}
      onRequestClose={() => {
        if (!props.busy) props.onCancel();
      }}
    >
      <ConfirmDialog {...props} />
    </PopupModal>
  );
}
