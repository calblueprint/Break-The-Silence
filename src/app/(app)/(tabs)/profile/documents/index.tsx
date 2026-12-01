import type { ComponentProps } from 'react';
import type {
  DocumentFolder,
  DocumentShareRecord,
} from '../../../../../../api/supabase/storage/documents';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Feather, Ionicons } from '@expo/vector-icons';
import DocumentNameEditor from '@/components/documents/DocumentNameEditor';
import DocumentShareModal from '@/components/documents/DocumentShareModal';
import DocumentViewer from '@/components/documents/DocumentViewer';
import SafeExitButton from '@/components/SafeExitButton';
import useIsMountedRef from '@/hooks/useIsMountedRef';
import colors from '@/styles/colors';
import guideDetailStyles from '@/styles/guideDetailStyles';
import {
  getDocumentDisplayName,
  isSensitiveDocument,
  MAX_DOCUMENT_FILE_SIZE_BYTES,
} from '@/utils/documentFiles';
import { getDocumentUploadError } from '@/utils/documentUploadErrors';
import {
  deleteFileFromSupabase,
  fetchDocumentShares,
  fetchUploadedFiles,
  getSecureFileUrl,
  moveDocumentToFolder,
  removeSharedFile,
  renameDocument,
  updateDocumentDetails,
  uploadFileToSupabase,
} from '../../../../../../api/supabase/storage/documents';

interface UploadedFile {
  id: string | null;
  name: string;
  displayName?: string;
  fullPath: string;
  folder: DocumentFolder;
  notes?: string | null;
  metadata?: {
    mimetype?: string;
    size?: number;
  };
  isShared?: boolean;
}

interface FolderConfig {
  id: DocumentFolder;
  label: string;
  icon: ComponentProps<typeof Feather>['name'];
  description: string;
}

const FOLDERS: FolderConfig[] = [
  {
    id: 'confidential',
    label: 'Confidential',
    icon: 'lock',
    description: 'Sensitive IDs, legal paperwork, and private records',
  },
  {
    id: 'everyday',
    label: 'Everyday',
    icon: 'folder',
    description: 'Leases, receipts, and general personal documents',
  },
  {
    id: 'evidence',
    label: 'Evidence',
    icon: 'camera',
    description: 'Photos, screenshots, and incident documentation',
  },
];

const FOLDER_LABELS: Record<DocumentFolder, string> = {
  confidential: 'Confidential',
  everyday: 'Everyday',
  evidence: 'Evidence',
};

export default function MyDocumentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isMounted = useIsMountedRef();
  const exitRequested = useRef(false);
  const deletionInProgress = useRef(false);
  const renameInProgress = useRef(false);
  const currentFullPathRef = useRef<string | null>(null);
  const shareOpenTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const isActive = useCallback(
    () => isMounted.current && !exitRequested.current,
    [isMounted],
  );

  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [sharesByPath, setSharesByPath] = useState<
    Record<string, DocumentShareRecord[]>
  >({});
  const [sharingFile, setSharingFile] = useState<UploadedFile | null>(null);
  const [activeFolder, setActiveFolder] = useState<DocumentFolder | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllRecent, setShowAllRecent] = useState(false);

  const [viewerVisible, setViewerVisible] = useState(false);
  const [currentViewUrl, setCurrentViewUrl] = useState<string | null>(null);
  const [currentMimeType, setCurrentMimeType] = useState<string | undefined>(
    undefined,
  );
  const [currentFileName, setCurrentFileName] = useState<string>('Document');
  const [currentFullPath, setCurrentFullPath] = useState<string | null>(null);

  const [selectedUploads, setSelectedUploads] = useState<
    DocumentPicker.DocumentPickerAsset[]
  >([]);
  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [uploadFolder, setUploadFolder] = useState<DocumentFolder>('everyday');
  const [isSensitiveUpload, setIsSensitiveUpload] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editingUploadIndex, setEditingUploadIndex] = useState<number | null>(
    null,
  );

  // Move folder modal state
  const [movingFile, setMovingFile] = useState<UploadedFile | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  // Edit details modal state
  const [editingFile, setEditingFile] = useState<UploadedFile | null>(null);
  const [editName, setEditName] = useState('');
  const [editFolder, setEditFolder] = useState<DocumentFolder>('everyday');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const closeViewer = useCallback(() => {
    currentFullPathRef.current = null;
    setViewerVisible(false);
    setCurrentViewUrl(null);
    setCurrentMimeType(undefined);
    setCurrentFileName('Document');
    setCurrentFullPath(null);
  }, []);

  const closeUploadModal = useCallback(() => {
    setUploadModalVisible(false);
    setSelectedUploads([]);
    setIsSensitiveUpload(false);
    setEditingUploadIndex(null);
  }, []);

  const closeMoveModal = useCallback(() => {
    setMovingFile(null);
    setIsMoving(false);
  }, []);

  const closeEditModal = useCallback(() => {
    setEditingFile(null);
    setEditName('');
    setEditNotes('');
    setEditError(null);
    setIsSavingEdit(false);
  }, []);

  const closeShareModal = useCallback(() => {
    if (shareOpenTimeoutRef.current) {
      clearTimeout(shareOpenTimeoutRef.current);
      shareOpenTimeoutRef.current = null;
    }
    setSharingFile(null);
  }, []);

  const handleSafeExit = () => {
    // Close native modals before navigation, and ignore pending async results.
    exitRequested.current = true;
    closeUploadModal();
    closeMoveModal();
    closeEditModal();
    closeShareModal();
    closeViewer();
    setFiles([]);
    setLoading(false);
  };

  const loadFiles = useCallback(async () => {
    try {
      const [data, outgoingShares] = await Promise.all([
        fetchUploadedFiles(),
        fetchDocumentShares().catch(() => [] as DocumentShareRecord[]),
      ]);
      if (!isActive()) return;
      setFiles((data as UploadedFile[]) || []);
      const grouped: Record<string, DocumentShareRecord[]> = {};
      for (const share of outgoingShares) {
        if (!grouped[share.file_path]) grouped[share.file_path] = [];
        grouped[share.file_path].push(share);
      }
      setSharesByPath(grouped);
    } catch (error) {
      if (isActive()) console.error(error);
    }
  }, [isActive]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    return () => {
      if (shareOpenTimeoutRef.current) {
        clearTimeout(shareOpenTimeoutRef.current);
      }
    };
  }, []);

  const folderCounts = useMemo(() => {
    const counts: Record<DocumentFolder, number> = {
      confidential: 0,
      everyday: 0,
      evidence: 0,
    };
    for (const file of files) {
      if (!file.isShared && file.folder in counts) {
        counts[file.folder] += 1;
      }
    }
    return counts;
  }, [files]);

  const sharedByMeFiles = useMemo(
    () =>
      files.filter(
        file =>
          !file.isShared && (sharesByPath[file.fullPath]?.length ?? 0) > 0,
      ),
    [files, sharesByPath],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleFiles = useMemo(() => {
    let list = files;
    if (activeFolder) {
      list = list.filter(
        file => !file.isShared && file.folder === activeFolder,
      );
    }
    if (normalizedQuery) {
      list = list.filter(file => {
        const displayName = getDocumentDisplayName(file).toLowerCase();
        const notes = (file.notes ?? '').toLowerCase();
        return (
          displayName.includes(normalizedQuery) ||
          notes.includes(normalizedQuery)
        );
      });
    }
    if (!activeFolder && !normalizedQuery && !showAllRecent) {
      return list.slice(0, 5);
    }
    return list;
  }, [files, activeFolder, normalizedQuery, showAllRecent]);

  const handleSelectFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: true,
      });

      if (result.canceled || !isActive()) return;

      setSelectedUploads(result.assets);
      setUploadFolder(activeFolder ?? 'everyday');
      setIsSensitiveUpload(true);
      setUploadModalVisible(true);
    } catch (error) {
      if (!isActive()) return;
      console.error(error);
      Alert.alert('Error', 'Failed to select files.');
    }
  };

  const confirmAndUploadFiles = async () => {
    if (
      !isActive() ||
      loading ||
      editingUploadIndex !== null ||
      selectedUploads.length === 0
    )
      return;
    setLoading(true);
    const uploadErrors = new Set<string>();
    let uploadedCount = 0;

    for (const file of selectedUploads) {
      if (!isActive()) return;
      if (file.size && file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
        uploadErrors.add('Files must be 10 MB or smaller.');
        continue;
      }

      const finalFileName = isSensitiveUpload
        ? `SENSITIVE_${file.name}`
        : file.name;
      try {
        await uploadFileToSupabase(
          file.uri,
          finalFileName,
          file.mimeType ?? 'application/octet-stream',
          uploadFolder,
        );
        uploadedCount += 1;
      } catch (err) {
        if (!isActive()) return;
        uploadErrors.add(getDocumentUploadError(err).userMessage);
      }
    }

    if (!isActive()) return;
    setLoading(false);
    closeUploadModal();

    if (uploadErrors.size === 0) {
      Alert.alert('Success', 'All files uploaded securely!');
    } else {
      Alert.alert(
        uploadedCount > 0 ? 'Some files were not uploaded' : 'Upload failed',
        [...uploadErrors].join('\n\n'),
      );
    }

    await loadFiles();
  };

  const handleOpenFile = async (file: UploadedFile) => {
    if (!isActive()) return;
    try {
      setLoading(true);
      const secureUrl = await getSecureFileUrl(file.fullPath);
      if (!isActive()) return;
      setCurrentViewUrl(secureUrl);
      setCurrentMimeType(file.metadata?.mimetype);
      setCurrentFileName(getDocumentDisplayName(file));
      currentFullPathRef.current = file.fullPath;
      setCurrentFullPath(file.fullPath);
      setViewerVisible(true);
    } catch (error) {
      if (!isActive()) return;
      console.error(error);
      Alert.alert('Error', 'Could not open file.');
    } finally {
      if (isActive()) setLoading(false);
    }
  };

  const handleDeleteFile = async (file: UploadedFile) => {
    if (!isActive() || deletionInProgress.current || renameInProgress.current)
      return;
    deletionInProgress.current = true;
    setIsDeleting(true);
    try {
      setLoading(true);
      if (file.isShared) {
        if (!file.id) throw new Error('Shared document is unavailable.');
        await removeSharedFile(file.id);
      } else {
        await deleteFileFromSupabase(file.fullPath);
      }
      if (!isActive()) return;
      if (currentFullPathRef.current === file.fullPath) closeViewer();
      await loadFiles();
    } catch (error) {
      if (!isActive()) return;
      const { code, status } = getDocumentUploadError(error);
      console.warn('Document deletion failed', { code, status });
      Alert.alert('Error', 'Failed to delete file.');
    } finally {
      deletionInProgress.current = false;
      if (isActive()) {
        setIsDeleting(false);
        setLoading(false);
      }
    }
  };

  const handleRenameFile = async (file: UploadedFile, name: string) => {
    if (!isActive()) return;
    if (deletionInProgress.current || renameInProgress.current) {
      throw new Error('Wait for the current change to finish.');
    }
    if (file.isShared || !file.id) {
      throw new Error('Only the owner can rename this document.');
    }
    renameInProgress.current = true;
    try {
      const displayName = await renameDocument(file.fullPath, file.id, name);
      if (!isActive()) return;
      setFiles(previous =>
        previous.map(item =>
          item.fullPath === file.fullPath ? { ...item, displayName } : item,
        ),
      );
      if (currentFullPathRef.current === file.fullPath) {
        setCurrentFileName(displayName);
      }
    } finally {
      renameInProgress.current = false;
    }
  };

  const handleMoveFile = async (targetFolder: DocumentFolder) => {
    if (!movingFile || !movingFile.id || isMoving || !isActive()) return;
    if (movingFile.folder === targetFolder) {
      closeMoveModal();
      return;
    }
    setIsMoving(true);
    try {
      const updatedFolder = await moveDocumentToFolder(
        movingFile.fullPath,
        movingFile.id,
        getDocumentDisplayName(movingFile),
        targetFolder,
      );
      if (!isActive()) return;
      setFiles(previous =>
        previous.map(item =>
          item.fullPath === movingFile.fullPath
            ? { ...item, folder: updatedFolder }
            : item,
        ),
      );
      closeMoveModal();
    } catch (error) {
      if (!isActive()) return;
      console.error(error);
      Alert.alert('Error', 'Could not move file. Please try again.');
      setIsMoving(false);
    }
  };

  const openEditDetails = (file: UploadedFile) => {
    setEditingFile(file);
    setEditName(getDocumentDisplayName(file));
    setEditFolder(file.folder);
    setEditNotes(file.notes ?? '');
    setEditError(null);
  };

  const handleSaveDetails = async () => {
    if (!editingFile || !editingFile.id || isSavingEdit || !isActive()) return;
    setIsSavingEdit(true);
    setEditError(null);
    try {
      const updated = await updateDocumentDetails(
        editingFile.fullPath,
        editingFile.id,
        {
          displayName: editName,
          folder: editFolder,
          notes: editNotes,
        },
      );
      if (!isActive()) return;
      setFiles(previous =>
        previous.map(item =>
          item.fullPath === editingFile.fullPath
            ? {
                ...item,
                displayName: updated.display_name,
                folder: updated.folder,
                notes: updated.notes,
              }
            : item,
        ),
      );
      if (currentFullPathRef.current === editingFile.fullPath) {
        setCurrentFileName(updated.display_name);
      }
      closeEditModal();
    } catch (error) {
      if (!isActive()) return;
      setEditError(
        error instanceof Error
          ? error.message
          : 'Could not save document details.',
      );
      setIsSavingEdit(false);
    }
  };

  const handleOpenShareModal = (file: UploadedFile, fromViewer = false) => {
    if (!isActive()) return;
    if (file.isShared) {
      Alert.alert(
        'Cannot share',
        'Only the owner can share or manage access to this document.',
      );
      return;
    }
    if (fromViewer) {
      closeViewer();
      // Wait for iOS viewer modal dismissal before presenting the share sheet.
      shareOpenTimeoutRef.current = setTimeout(() => {
        if (isActive()) setSharingFile(file);
      }, 350);
      return;
    }
    setSharingFile(file);
  };

  const handleSharesChange = (
    fullPath: string,
    nextShares: DocumentShareRecord[],
  ) => {
    setSharesByPath(prev => {
      const updated = { ...prev };
      if (nextShares.length === 0) {
        delete updated[fullPath];
      } else {
        updated[fullPath] = nextShares;
      }
      return updated;
    });
  };

  const confirmDelete = (file: UploadedFile) => {
    if (!isActive() || deletionInProgress.current || renameInProgress.current)
      return;
    Alert.alert(
      file.isShared ? 'Remove Shared Document' : 'Delete Document',
      file.isShared
        ? 'Remove this shared document from your list? The owner’s file will be kept.'
        : 'Are you sure you want to permanently delete this file?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: file.isShared ? 'Remove' : 'Delete',
          style: 'destructive',
          onPress: () => handleDeleteFile(file),
        },
      ],
    );
  };

  const openFileOptions = (file: UploadedFile) => {
    if (file.isShared) {
      Alert.alert('Shared File Options', getDocumentDisplayName(file), [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove from my list',
          style: 'destructive',
          onPress: () => confirmDelete(file),
        },
      ]);
      return;
    }

    Alert.alert('File Options', getDocumentDisplayName(file), [
      { text: 'Edit details', onPress: () => openEditDetails(file) },
      { text: 'Move to folder', onPress: () => setMovingFile(file) },
      {
        text: 'Share & manage access',
        onPress: () => handleOpenShareModal(file),
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => confirmDelete(file),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const currentFile = files.find(file => file.fullPath === currentFullPath);
  const activeFolderConfig = activeFolder
    ? FOLDERS.find(folder => folder.id === activeFolder)
    : null;

  const formatFileCount = (count: number) =>
    `${count} ${count === 1 ? 'file' : 'files'}`;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (activeFolder) {
              setActiveFolder(null);
              setSearchQuery('');
            } else {
              router.back();
            }
          }}
          style={guideDetailStyles.detailHeader}
        >
          <Feather name="arrow-left" size={20} color={colors.primary} />
          <Text style={guideDetailStyles.detailHeaderLabel}>
            {activeFolder ? 'My Documents' : 'Profile'}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>
          {activeFolderConfig ? activeFolderConfig.label : 'My Documents'}
        </Text>
        <Text style={styles.subtitle}>
          {activeFolderConfig
            ? activeFolderConfig.description
            : 'Private unless you choose to share'}
        </Text>

        <View style={styles.searchContainer}>
          <Feather name="search" size={20} color={colors.navInactive} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={
              activeFolderConfig
                ? `Search in ${activeFolderConfig.label}`
                : 'Search documents'
            }
            style={styles.searchInput}
            placeholderTextColor={colors.navInactive}
          />
          {searchQuery.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setSearchQuery('')}
            >
              <Feather name="x" size={18} color={colors.navInactive} />
            </Pressable>
          )}
        </View>

        {!activeFolder && !normalizedQuery && (
          <>
            <Text style={styles.sectionTitle}>Folders</Text>
            <View style={styles.cardWrapper}>
              {FOLDERS.map((folder, index) => (
                <View key={folder.id}>
                  <FolderRow
                    icon={folder.icon}
                    name={folder.label}
                    details={formatFileCount(folderCounts[folder.id])}
                    onPress={() => setActiveFolder(folder.id)}
                  />
                  {index < FOLDERS.length - 1 && (
                    <View style={styles.divider} />
                  )}
                </View>
              ))}
            </View>

            {sharedByMeFiles.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Shared by you</Text>
                <View style={styles.cardWrapper}>
                  {sharedByMeFiles.map((file, index) => {
                    const recipients = sharesByPath[file.fullPath] ?? [];
                    return (
                      <View key={`shared-out-${file.fullPath}`}>
                        <Pressable
                          style={styles.fileRow}
                          accessibilityRole="button"
                          accessibilityLabel={`Manage sharing for ${getDocumentDisplayName(file)}`}
                          onPress={() => handleOpenShareModal(file)}
                        >
                          <View style={styles.fileIconBox}>
                            <Feather
                              name="users"
                              size={18}
                              color={colors.primary}
                            />
                          </View>
                          <View style={styles.fileRowText}>
                            <Text numberOfLines={1} style={styles.fileRowTitle}>
                              {getDocumentDisplayName(file)}
                            </Text>
                            <Text
                              numberOfLines={1}
                              style={styles.fileRowDetails}
                            >
                              Shared with{' '}
                              {recipients
                                .map(r => r.shared_with_email)
                                .join(', ')}
                            </Text>
                          </View>
                          <Feather
                            name="chevron-right"
                            size={20}
                            color={colors.textMuted}
                          />
                        </Pressable>
                        {index < sharedByMeFiles.length - 1 && (
                          <View style={styles.divider} />
                        )}
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </>
        )}

        <View style={styles.recentHeader}>
          <Text style={styles.sectionTitle}>
            {normalizedQuery
              ? 'Search results'
              : activeFolderConfig
                ? formatFileCount(visibleFiles.length)
                : 'Recently added'}
          </Text>
          {!activeFolder && !normalizedQuery && files.length > 5 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowAllRecent(prev => !prev)}
            >
              <Text style={styles.seeAll}>
                {showAllRecent ? 'Show less' : 'See all'}
              </Text>
            </Pressable>
          )}
        </View>

        <View style={styles.cardWrapper}>
          {visibleFiles.length === 0 ? (
            <Text style={styles.emptyText}>
              {normalizedQuery
                ? 'No documents match your search.'
                : activeFolderConfig
                  ? `No files in ${activeFolderConfig.label} yet.`
                  : 'No files uploaded yet.'}
            </Text>
          ) : (
            visibleFiles.map((file, index) => {
              const shareCount = sharesByPath[file.fullPath]?.length ?? 0;
              return (
                <View
                  key={`${file.isShared ? 'shared' : 'own'}-${file.fullPath}`}
                >
                  <View style={styles.fileRow}>
                    <Pressable
                      style={styles.fileOpenButton}
                      accessibilityRole="button"
                      accessibilityLabel={`Open document ${getDocumentDisplayName(file)}`}
                      onPress={() => handleOpenFile(file)}
                    >
                      <View
                        style={[
                          styles.fileIconBox,
                          isSensitiveDocument(file.name) &&
                            styles.sensitiveIconBox,
                        ]}
                      >
                        <Ionicons
                          name={
                            isSensitiveDocument(file.name)
                              ? 'eye-off-outline'
                              : file.metadata?.mimetype?.startsWith('image/')
                                ? 'image-outline'
                                : 'document-text-outline'
                          }
                          size={20}
                          color={
                            isSensitiveDocument(file.name)
                              ? 'white'
                              : colors.primary
                          }
                        />
                      </View>
                      <View style={styles.fileRowText}>
                        <Text numberOfLines={1} style={styles.fileRowTitle}>
                          {getDocumentDisplayName(file)}
                        </Text>
                        <Text numberOfLines={1} style={styles.fileRowDetails}>
                          {file.metadata?.mimetype
                            ?.split('/')[1]
                            ?.toUpperCase() ?? 'FILE'}{' '}
                          • {((file.metadata?.size ?? 0) / 1024).toFixed(0)} KB
                          {file.isShared
                            ? ' • Shared with you'
                            : !activeFolder
                              ? ` • ${FOLDER_LABELS[file.folder]}`
                              : ''}
                          {!file.isShared && shareCount > 0
                            ? ` • Shared (${shareCount})`
                            : ''}
                        </Text>
                        {!!file.notes && (
                          <Text
                            numberOfLines={1}
                            style={styles.fileNotesPreview}
                          >
                            {file.notes}
                          </Text>
                        )}
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Options for ${getDocumentDisplayName(file)}`}
                      onPress={() => openFileOptions(file)}
                      style={{ padding: 8 }}
                    >
                      <Feather name="more-horizontal" size={20} color="#666" />
                    </Pressable>
                  </View>
                  {index < visibleFiles.length - 1 && (
                    <View style={styles.divider} />
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <Pressable
        style={styles.floatingUploadBtn}
        accessibilityRole="button"
        accessibilityLabel="Upload files"
        onPress={handleSelectFiles}
        disabled={loading}
      >
        <Feather name="upload" size={20} color="white" />
        <Text style={styles.uploadText}>Upload files</Text>
      </Pressable>

      <Modal
        visible={uploadModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!loading) closeUploadModal();
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.modalContainer,
            { paddingTop: Math.max(insets.top, 20) },
          ]}
        >
          <View style={styles.modalSafeExitRow}>
            <SafeExitButton onExit={handleSafeExit} />
          </View>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              Save {selectedUploads.length}{' '}
              {selectedUploads.length === 1 ? 'file' : 'files'}
            </Text>
            <Pressable onPress={closeUploadModal} disabled={loading}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.cardWrapper}>
              {selectedUploads.map((file, index) => (
                <View key={index}>
                  <View style={styles.fileRow}>
                    <View style={styles.sensitiveIconBox}>
                      <Ionicons
                        name="eye-off-outline"
                        size={20}
                        color="white"
                      />
                    </View>
                    <View style={styles.fileRowText}>
                      <Text numberOfLines={1} style={styles.fileRowTitle}>
                        {file.name}
                      </Text>
                      <Text style={styles.fileRowDetails}>
                        {file.mimeType?.split('/')[1]?.toUpperCase() ?? 'FILE'}{' '}
                        • {((file.size ?? 0) / 1024).toFixed(0)} KB
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Rename ${file.name}`}
                      style={{ padding: 12 }}
                      disabled={loading || editingUploadIndex !== null}
                      onPress={() => setEditingUploadIndex(index)}
                    >
                      <Feather name="edit-2" size={18} color={colors.primary} />
                    </Pressable>
                  </View>
                  {editingUploadIndex === index && (
                    <DocumentNameEditor
                      name={file.name}
                      onCancel={() => setEditingUploadIndex(null)}
                      onSave={name => {
                        if (!isActive()) return;
                        setSelectedUploads(previous =>
                          previous.map((asset, assetIndex) =>
                            assetIndex === index ? { ...asset, name } : asset,
                          ),
                        );
                        setEditingUploadIndex(null);
                      }}
                    />
                  )}
                  {index < selectedUploads.length - 1 && (
                    <View style={styles.divider} />
                  )}
                </View>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Save to folder</Text>
            <FolderPicker
              selected={uploadFolder}
              onSelect={setUploadFolder}
              disabled={loading}
            />

            <View style={styles.toggleCard}>
              <View style={styles.toggleTextContainer}>
                <Text style={styles.toggleTitle}>Blur these photos</Text>
                <Text style={styles.toggleSubtitle}>
                  You tap to view each one
                </Text>
              </View>
              <Switch
                value={isSensitiveUpload}
                onValueChange={setIsSensitiveUpload}
                trackColor={{ false: '#E2E8F0', true: colors.primary }}
              />
            </View>
          </ScrollView>

          <View style={styles.modalFooter}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save selected files"
              style={[styles.saveButton, loading && { opacity: 0.7 }]}
              onPress={confirmAndUploadFiles}
              disabled={
                loading ||
                editingUploadIndex !== null ||
                selectedUploads.length === 0
              }
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.saveButtonText}>
                  Save to {FOLDER_LABELS[uploadFolder]}
                </Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={movingFile !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!isMoving) closeMoveModal();
        }}
      >
        <View
          style={[
            styles.modalContainer,
            { paddingTop: Math.max(insets.top, 20) },
          ]}
        >
          <View style={styles.modalSafeExitRow}>
            <SafeExitButton onExit={handleSafeExit} />
          </View>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Move to folder</Text>
            <Pressable onPress={closeMoveModal} disabled={isMoving}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>

          <View style={styles.modalScroll}>
            {movingFile && (
              <Text style={styles.modalSubtitle} numberOfLines={1}>
                {getDocumentDisplayName(movingFile)}
              </Text>
            )}
            <View style={styles.cardWrapper}>
              {FOLDERS.map((folder, index) => {
                const isCurrent = movingFile?.folder === folder.id;
                return (
                  <View key={folder.id}>
                    <Pressable
                      style={styles.fileRow}
                      disabled={isMoving}
                      onPress={() => handleMoveFile(folder.id)}
                    >
                      <View style={styles.fileIconBox}>
                        <Feather
                          name={folder.icon}
                          size={20}
                          color={colors.primary}
                        />
                      </View>
                      <View style={styles.fileRowText}>
                        <Text style={styles.fileRowTitle}>{folder.label}</Text>
                        <Text style={styles.fileRowDetails}>
                          {folder.description}
                        </Text>
                      </View>
                      {isCurrent && (
                        <Feather
                          name="check"
                          size={20}
                          color={colors.primary}
                        />
                      )}
                    </Pressable>
                    {index < FOLDERS.length - 1 && (
                      <View style={styles.divider} />
                    )}
                  </View>
                );
              })}
            </View>
            {isMoving && (
              <ActivityIndicator
                color={colors.primary}
                style={{ marginTop: 8 }}
              />
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={editingFile !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!isSavingEdit) closeEditModal();
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.modalContainer,
            { paddingTop: Math.max(insets.top, 20) },
          ]}
        >
          <View style={styles.modalSafeExitRow}>
            <SafeExitButton onExit={handleSafeExit} />
          </View>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit document</Text>
            <Pressable onPress={closeEditModal} disabled={isSavingEdit}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.fieldLabel}>File name</Text>
            <TextInput
              value={editName}
              onChangeText={text => {
                setEditName(text);
                if (editError) setEditError(null);
              }}
              placeholder="Document name"
              placeholderTextColor={colors.navInactive}
              style={styles.textInput}
              editable={!isSavingEdit}
              autoCapitalize="none"
            />
            <Text style={styles.helperText}>
              Keep the original file extension (e.g., .pdf, .jpg).
            </Text>

            <Text style={styles.fieldLabel}>Folder</Text>
            <FolderPicker
              selected={editFolder}
              onSelect={setEditFolder}
              disabled={isSavingEdit}
            />

            <Text style={styles.fieldLabel}>Notes (optional)</Text>
            <TextInput
              value={editNotes}
              onChangeText={setEditNotes}
              placeholder="Add dates, context, or details about this document"
              placeholderTextColor={colors.navInactive}
              style={[styles.textInput, styles.notesInput]}
              multiline
              maxLength={500}
              textAlignVertical="top"
              editable={!isSavingEdit}
            />

            {!!editError && <Text style={styles.errorText}>{editError}</Text>}
          </ScrollView>

          <View style={styles.modalFooter}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save document details"
              style={[styles.saveButton, isSavingEdit && { opacity: 0.7 }]}
              onPress={handleSaveDetails}
              disabled={isSavingEdit || !editName.trim()}
            >
              {isSavingEdit ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.saveButtonText}>Save changes</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <DocumentShareModal
        visible={sharingFile !== null}
        file={
          sharingFile
            ? {
                fullPath: sharingFile.fullPath,
                displayName: getDocumentDisplayName(sharingFile),
                mimeType: sharingFile.metadata?.mimetype,
              }
            : null
        }
        initialShares={
          sharingFile ? (sharesByPath[sharingFile.fullPath] ?? []) : []
        }
        onSharesChange={handleSharesChange}
        onExit={handleSafeExit}
        onClose={closeShareModal}
      />

      <StatusBar style="dark" />
      <DocumentViewer
        visible={viewerVisible}
        fileUrl={currentViewUrl}
        mimeType={currentMimeType}
        fileName={currentFileName}
        isSensitive={currentFile ? isSensitiveDocument(currentFile.name) : true}
        onShare={() => {
          if (currentFile) handleOpenShareModal(currentFile, true);
        }}
        onDelete={currentFile ? () => confirmDelete(currentFile) : undefined}
        onRename={
          currentFile && !currentFile.isShared
            ? name => handleRenameFile(currentFile, name)
            : undefined
        }
        isDeleting={isDeleting}
        onExit={handleSafeExit}
        onClose={closeViewer}
      />
    </View>
  );
}

interface FolderRowProps {
  icon: ComponentProps<typeof Feather>['name'];
  name: string;
  details: string;
  onPress: () => void;
}

const FolderRow = ({ icon, name, details, onPress }: FolderRowProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`Open ${name} folder`}
    style={styles.fileRow}
    onPress={onPress}
  >
    <View style={styles.fileIconBox}>
      <Feather name={icon} size={20} color={colors.primary} />
    </View>
    <View style={styles.fileRowText}>
      <Text style={styles.fileRowTitle}>{name}</Text>
      <Text style={styles.fileRowDetails}>{details}</Text>
    </View>
    <Feather name="chevron-right" size={20} color={colors.textMuted} />
  </Pressable>
);

interface FolderPickerProps {
  selected: DocumentFolder;
  onSelect: (folder: DocumentFolder) => void;
  disabled?: boolean;
}

const FolderPicker = ({ selected, onSelect, disabled }: FolderPickerProps) => (
  <View style={styles.folderPickerRow}>
    {FOLDERS.map(folder => {
      const isSelected = selected === folder.id;
      return (
        <Pressable
          key={folder.id}
          accessibilityRole="button"
          accessibilityState={{ selected: isSelected }}
          disabled={disabled}
          onPress={() => onSelect(folder.id)}
          style={[styles.folderChip, isSelected && styles.folderChipSelected]}
        >
          <Feather
            name={folder.icon}
            size={15}
            color={isSelected ? colors.white : colors.primary}
          />
          <Text
            style={[
              styles.folderChipText,
              isSelected && styles.folderChipTextSelected,
            ]}
          >
            {folder.label}
          </Text>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    zIndex: 10,
  },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    marginTop: 10,
    fontFamily: 'Montserrat',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
    marginTop: 4,
    fontFamily: 'Nunito Sans',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBackground,
    padding: 12,
    borderRadius: 12,
    marginBottom: 24,
  },
  searchInput: { marginLeft: 10, fontSize: 16, flex: 1, color: colors.text },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 12,
    fontFamily: 'Montserrat',
  },
  cardWrapper: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  fileRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 6 },
  fileOpenButton: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  fileIconBox: {
    width: 40,
    height: 40,
    backgroundColor: colors.white,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  sensitiveIconBox: {
    width: 40,
    height: 40,
    backgroundColor: '#475569',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  fileRowText: { flex: 1 },
  fileRowTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    fontFamily: 'Nunito Sans',
  },
  fileRowDetails: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontFamily: 'Nunito Sans',
  },
  fileNotesPreview: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
    fontFamily: 'Nunito Sans',
  },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  seeAll: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '500',
    marginBottom: 12,
    fontFamily: 'Nunito Sans',
  },
  emptyText: {
    textAlign: 'center',
    color: colors.textMuted,
    paddingVertical: 10,
    fontFamily: 'Nunito Sans',
  },
  floatingUploadBtn: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 145,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  uploadText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Nunito Sans',
  },
  modalContainer: { flex: 1, backgroundColor: colors.white },
  modalSafeExitRow: {
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: colors.text },
  modalSubtitle: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 16,
    fontFamily: 'Nunito Sans',
  },
  cancelText: { fontSize: 16, color: colors.primary, fontWeight: '500' },
  modalScroll: { padding: 20 },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
    fontFamily: 'Nunito Sans',
  },
  folderPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  folderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F8FAFC',
  },
  folderChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  folderChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    fontFamily: 'Nunito Sans',
  },
  folderChipTextSelected: {
    color: colors.white,
  },
  textInput: {
    backgroundColor: colors.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
    fontFamily: 'Nunito Sans',
  },
  notesInput: {
    minHeight: 100,
    marginBottom: 16,
  },
  helperText: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 6,
    marginBottom: 20,
    fontFamily: 'Nunito Sans',
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    marginTop: 4,
    marginBottom: 16,
    fontFamily: 'Nunito Sans',
  },
  toggleCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.white,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 40,
  },
  toggleTextContainer: { flex: 1 },
  toggleTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  toggleSubtitle: { fontSize: 13, color: colors.textMuted },
  modalFooter: {
    padding: 20,
    paddingBottom: 40,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  saveButton: {
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: { color: 'white', fontSize: 16, fontWeight: '600' },
});
