import type { DocumentShareRecord } from '../../../api/supabase/storage/documents';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Feather } from '@expo/vector-icons';
import SafeExitButton from '@/components/SafeExitButton';
import colors from '@/styles/colors';
import {
  fetchDocumentShares,
  getSecureFileUrl,
  removeSharedFile,
  shareDocumentByEmail,
} from '../../../api/supabase/storage/documents';

export interface ShareableDocument {
  fullPath: string;
  displayName: string;
  mimeType?: string;
}

interface DocumentShareModalProps {
  visible: boolean;
  file: ShareableDocument | null;
  initialShares: DocumentShareRecord[];
  onSharesChange: (fullPath: string, nextShares: DocumentShareRecord[]) => void;
  onExit: () => void;
  onClose: () => void;
}

export default function DocumentShareModal({
  visible,
  file,
  initialShares,
  onSharesChange,
  onExit,
  onClose,
}: DocumentShareModalProps) {
  const insets = useSafeAreaInsets();
  const tempFileRef = useRef<File | null>(null);
  const onSharesChangeRef = useRef(onSharesChange);
  const initialSharesRef = useRef(initialShares);

  const [shares, setShares] = useState<DocumentShareRecord[]>(initialShares);
  const [loadingShares, setLoadingShares] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [shareError, setShareError] = useState<string | null>(null);
  const [isSharingEmail, setIsSharingEmail] = useState(false);
  const [isDeviceSharing, setIsDeviceSharing] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const cleanupTempFile = useCallback(() => {
    try {
      if (tempFileRef.current?.exists) {
        tempFileRef.current.delete();
      }
    } catch {
      // Best-effort cleanup of cached export file.
    } finally {
      tempFileRef.current = null;
    }
  }, []);

  useEffect(() => {
    onSharesChangeRef.current = onSharesChange;
    initialSharesRef.current = initialShares;
  });

  useEffect(() => {
    return () => {
      cleanupTempFile();
    };
  }, [cleanupTempFile]);

  const targetPath = file?.fullPath ?? null;

  useEffect(() => {
    if (!visible || !targetPath) {
      setRecipientEmail('');
      setShareError(null);
      cleanupTempFile();
      return;
    }

    let cancelled = false;
    setShares(initialSharesRef.current);
    setLoadingShares(true);

    fetchDocumentShares(targetPath)
      .then(records => {
        if (cancelled) return;
        setShares(records);
        onSharesChangeRef.current(targetPath, records);
      })
      .catch(error => {
        if (!cancelled) console.warn('Could not load document shares', error);
      })
      .finally(() => {
        if (!cancelled) setLoadingShares(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, targetPath, cleanupTempFile]);

  const handleSafeExit = () => {
    cleanupTempFile();
    onExit();
  };

  const handleDeviceShare = async () => {
    if (!file || isDeviceSharing) return;
    setIsDeviceSharing(true);
    setShareError(null);

    try {
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert('Unavailable', 'Sharing is not available on this device.');
        return;
      }

      const secureUrl = await getSecureFileUrl(file.fullPath);
      const safeName =
        file.displayName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'document';
      const tempFile = new File(Paths.cache, `share_${Date.now()}_${safeName}`);
      if (tempFile.exists) {
        tempFile.delete();
      }
      tempFileRef.current = tempFile;

      const downloaded = await File.downloadFileAsync(secureUrl, tempFile);
      await Sharing.shareAsync(downloaded.uri, {
        mimeType: file.mimeType,
        dialogTitle: `Share ${file.displayName}`,
      });
    } catch (error) {
      console.error(error);
      Alert.alert(
        'Share failed',
        'Could not prepare this file for sharing. Please try again.',
      );
    } finally {
      cleanupTempFile();
      setIsDeviceSharing(false);
    }
  };

  const handleShareByEmail = async () => {
    if (!file || isSharingEmail) return;
    const trimmed = recipientEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setShareError('Enter a valid email address.');
      return;
    }

    setIsSharingEmail(true);
    setShareError(null);

    try {
      const created = await shareDocumentByEmail(file.fullPath, trimmed);
      const next = [created, ...shares];
      setShares(next);
      onSharesChange(file.fullPath, next);
      setRecipientEmail('');
    } catch (error) {
      setShareError(
        error instanceof Error
          ? error.message
          : 'Could not share this document.',
      );
    } finally {
      setIsSharingEmail(false);
    }
  };

  const confirmRevoke = (share: DocumentShareRecord) => {
    if (!file || revokingId) return;
    Alert.alert(
      'Revoke access?',
      `${share.shared_with_email} will immediately lose access to "${file.displayName}".`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: async () => {
            setRevokingId(share.id);
            try {
              await removeSharedFile(share.id);
              const next = shares.filter(item => item.id !== share.id);
              setShares(next);
              onSharesChange(file.fullPath, next);
            } catch (error) {
              console.error(error);
              Alert.alert(
                'Error',
                'Could not revoke access. Please try again.',
              );
            } finally {
              setRevokingId(null);
            }
          },
        },
      ],
    );
  };

  const formatShareDate = (iso: string) => {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const isBusy = isDeviceSharing || isSharingEmail || revokingId !== null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        if (!isBusy) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.container, { paddingTop: Math.max(insets.top, 20) }]}
      >
        <View style={styles.safeExitRow}>
          <SafeExitButton onExit={handleSafeExit} />
        </View>

        <View style={styles.header}>
          <Text style={styles.title}>Share document</Text>
          <Pressable onPress={onClose} disabled={isBusy}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {file && (
            <Text style={styles.fileName} numberOfLines={2}>
              {file.displayName}
            </Text>
          )}

          <Text style={styles.sectionLabel}>Quick share</Text>
          <View style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share via AirDrop, Messages, or other apps"
              style={[
                styles.deviceShareButton,
                isDeviceSharing && { opacity: 0.7 },
              ]}
              onPress={handleDeviceShare}
              disabled={isDeviceSharing}
            >
              {isDeviceSharing ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Feather name="share" size={18} color={colors.white} />
                  <Text style={styles.deviceShareText}>
                    AirDrop, Messages, or Apps
                  </Text>
                </>
              )}
            </Pressable>
            <Text style={styles.privacyNote}>
              Exports a copy through your device share sheet. Copies sent
              outside the app cannot be revoked later.
            </Text>
          </View>

          <Text style={styles.sectionLabel}>Share privately in app</Text>
          <View style={styles.card}>
            <Text style={styles.cardHint}>
              Grant view-only access to another account. You can revoke access
              at any time.
            </Text>
            <View style={styles.emailRow}>
              <TextInput
                value={recipientEmail}
                onChangeText={text => {
                  setRecipientEmail(text);
                  if (shareError) setShareError(null);
                }}
                placeholder="Recipient email address"
                placeholderTextColor={colors.navInactive}
                style={styles.emailInput}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                editable={!isSharingEmail}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Grant access"
                style={[
                  styles.grantButton,
                  (isSharingEmail || !recipientEmail.trim()) && {
                    opacity: 0.6,
                  },
                ]}
                onPress={handleShareByEmail}
                disabled={isSharingEmail || !recipientEmail.trim()}
              >
                {isSharingEmail ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Text style={styles.grantButtonText}>Share</Text>
                )}
              </Pressable>
            </View>
            {!!shareError && <Text style={styles.errorText}>{shareError}</Text>}
          </View>

          <Text style={styles.sectionLabel}>
            People with access ({shares.length})
          </Text>
          <View style={styles.card}>
            {loadingShares && shares.length === 0 ? (
              <ActivityIndicator
                color={colors.primary}
                style={{ paddingVertical: 12 }}
              />
            ) : shares.length === 0 ? (
              <Text style={styles.emptyText}>
                Private — only you can access this document.
              </Text>
            ) : (
              shares.map((share, index) => (
                <View key={share.id}>
                  <View style={styles.shareRow}>
                    <View style={styles.avatarCircle}>
                      <Feather name="user" size={16} color={colors.primary} />
                    </View>
                    <View style={styles.shareInfo}>
                      <Text style={styles.shareEmail} numberOfLines={1}>
                        {share.shared_with_email}
                      </Text>
                      <Text style={styles.shareMeta}>
                        Shared {formatShareDate(share.created_at)}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Revoke access for ${share.shared_with_email}`}
                      style={styles.revokeButton}
                      disabled={revokingId === share.id}
                      onPress={() => confirmRevoke(share)}
                    >
                      {revokingId === share.id ? (
                        <ActivityIndicator size="small" color="#DC2626" />
                      ) : (
                        <Text style={styles.revokeText}>Revoke</Text>
                      )}
                    </Pressable>
                  </View>
                  {index < shares.length - 1 && <View style={styles.divider} />}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  safeExitRow: {
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    fontFamily: 'Montserrat',
  },
  doneText: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: '600',
    fontFamily: 'Nunito Sans',
  },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 48 },
  fileName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 20,
    fontFamily: 'Nunito Sans',
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
    fontFamily: 'Montserrat',
  },
  card: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  deviceShareButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deviceShareText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
    fontFamily: 'Nunito Sans',
  },
  privacyNote: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 10,
    lineHeight: 17,
    fontFamily: 'Nunito Sans',
  },
  cardHint: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: 12,
    lineHeight: 18,
    fontFamily: 'Nunito Sans',
  },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emailInput: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.text,
    fontFamily: 'Nunito Sans',
  },
  grantButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minWidth: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grantButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Nunito Sans',
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    marginTop: 8,
    fontFamily: 'Nunito Sans',
  },
  emptyText: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: 8,
    fontFamily: 'Nunito Sans',
  },
  shareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  shareInfo: { flex: 1, minWidth: 0 },
  shareEmail: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    fontFamily: 'Nunito Sans',
  },
  shareMeta: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
    fontFamily: 'Nunito Sans',
  },
  revokeButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    marginLeft: 8,
  },
  revokeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#DC2626',
    fontFamily: 'Nunito Sans',
  },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
});
