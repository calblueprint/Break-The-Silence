import type {
  ContactSort,
  NewTrustedContact,
  TrustedContact,
} from '@/utils/trustedContacts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import ContactFormModal from '@/components/trustedContacts/ContactFormModal';
import {
  createTrustedContact,
  fetchTrustedContacts,
  updateTrustedContact,
} from '@/data/trustedContactsStore';
import useIsMountedRef from '@/hooks/useIsMountedRef';
import colors from '@/styles/colors';
import guideDetailStyles from '@/styles/guideDetailStyles';
import {
  filterTrustedContacts,
  getContactDetails,
  getContactInitial,
  groupTrustedContacts,
} from '@/utils/trustedContacts';

const SORT_OPTIONS: { value: ContactSort; label: string }[] = [
  { value: 'name', label: 'A–Z' },
  { value: 'relationship', label: 'Relationship' },
];

export default function TrustedContactsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isMounted = useIsMountedRef();
  const exitRequested = useRef(false);
  const isActive = useCallback(
    () => isMounted.current && !exitRequested.current,
    [isMounted],
  );

  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [sort, setSort] = useState<ContactSort>('name');
  const [query, setQuery] = useState('');
  // `key` changes on every open so the form starts from the right values
  const [form, setForm] = useState<{
    key: number;
    visible: boolean;
    contact: TrustedContact | null;
  }>({ key: 0, visible: false, contact: null });

  const openForm = (contact: TrustedContact | null) =>
    setForm(previous => ({ key: previous.key + 1, visible: true, contact }));
  const closeForm = () =>
    setForm(previous => ({ ...previous, visible: false }));

  const loadContacts = useCallback(async () => {
    try {
      const data = await fetchTrustedContacts();
      if (!isActive()) return;
      setContacts(data);
      setStatus('ready');
    } catch (error) {
      if (!isActive()) return;
      console.warn('Trusted contacts could not be loaded', error);
      setStatus('error');
    }
  }, [isActive]);

  useEffect(() => {
    void loadContacts();
  }, [loadContacts]);

  const retry = () => {
    setStatus('loading');
    void loadContacts();
  };

  const handleSafeExit = () => {
    // Close the native modal before navigation, and ignore pending results.
    exitRequested.current = true;
    setForm(previous => ({ ...previous, visible: false, contact: null }));
    setContacts([]);
    setQuery('');
  };

  const handleSaveContact = async (contact: NewTrustedContact) => {
    const editingId = form.contact?.id;
    let saved: TrustedContact;
    try {
      saved = editingId
        ? await updateTrustedContact(editingId, contact)
        : await createTrustedContact(contact);
    } catch (error) {
      console.warn('Trusted contact could not be saved', error);
      throw new Error('Could not save this contact. Please try again.');
    }
    if (!isActive()) return;
    setContacts(previous =>
      editingId
        ? previous.map(item => (item.id === editingId ? saved : item))
        : [...previous, saved],
    );
    setStatus('ready');
    closeForm();
  };

  const groups = useMemo(
    () => groupTrustedContacts(filterTrustedContacts(contacts, query), sort),
    [contacts, query, sort],
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Profile"
          onPress={() => router.navigate('/(app)/(tabs)/profile')}
          style={guideDetailStyles.detailHeader}
        >
          <Feather name="arrow-left" size={20} color={colors.primary} />
          <Text style={guideDetailStyles.detailHeaderLabel}>Profile</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Trusted contacts</Text>
        <br></br>
        <View style={styles.searchContainer}>
          <Feather name="search" size={20} color={colors.navInactive} />
          <TextInput
            accessibilityLabel="Search contacts"
            placeholder="Search contacts"
            style={styles.searchInput}
            placeholderTextColor={colors.navInactive}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>

        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>Contacts</Text>
          <View style={styles.sortToggle} accessibilityRole="radiogroup">
            {SORT_OPTIONS.map(option => {
              const selected = sort === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={
                    option.value === 'name'
                      ? 'Sort alphabetically'
                      : 'Sort by relationship'
                  }
                  style={[styles.sortOption, selected && styles.sortSelected]}
                  onPress={() => setSort(option.value)}
                >
                  <Text
                    style={[
                      styles.sortText,
                      selected && styles.sortTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {status === 'loading' ? (
          <View style={styles.cardWrapper}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : status === 'error' ? (
          <View style={styles.cardWrapper}>
            <Text style={styles.emptyText}>
              Your contacts could not be loaded.
            </Text>
            <Pressable
              accessibilityRole="button"
              style={styles.retryButton}
              onPress={retry}
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.cardWrapper}>
            <Text style={styles.emptyText}>
              {contacts.length === 0
                ? 'No contacts added yet'
                : 'No contacts match your search.'}
            </Text>
          </View>
        ) : (
          groups.map(group => (
            <View key={group.title ?? 'all'}>
              {group.title !== null && (
                <Text accessibilityRole="header" style={styles.groupTitle}>
                  {group.title}
                </Text>
              )}
              <View style={styles.cardWrapper}>
                {group.contacts.map((contact, index) => (
                  <View key={contact.id}>
                    <View style={styles.contactRow}>
                      <View
                        style={styles.contactInfo}
                        accessible
                        accessibilityLabel={[
                          contact.name,
                          contact.relationship,
                          ...getContactDetails(contact),
                        ].join(', ')}
                      >
                        <View style={styles.avatar}>
                          <Text style={styles.avatarText}>
                            {getContactInitial(contact.name)}
                          </Text>
                        </View>
                        <View style={styles.contactText}>
                          <Text numberOfLines={1} style={styles.contactName}>
                            {contact.name}
                          </Text>
                          <Text numberOfLines={1} style={styles.contactDetails}>
                            {contact.relationship}
                          </Text>
                          {contact.phone && (
                            <ContactDetail icon="phone" value={contact.phone} />
                          )}
                          {contact.email && (
                            <ContactDetail icon="mail" value={contact.email} />
                          )}
                        </View>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${contact.name}`}
                        style={styles.editButton}
                        hitSlop={4}
                        onPress={() => openForm(contact)}
                      >
                        <Feather
                          name="edit-2"
                          size={18}
                          color={colors.primary}
                        />
                      </Pressable>
                    </View>
                    {index < group.contacts.length - 1 && (
                      <View style={styles.divider} />
                    )}
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Pressable
        style={styles.floatingAddBtn}
        accessibilityRole="button"
        accessibilityLabel="Add contact"
        onPress={() => openForm(null)}
      >
        <Feather name="user-plus" size={20} color="white" />
        <Text style={styles.addText}>Add contact</Text>
      </Pressable>

      <ContactFormModal
        key={form.key}
        visible={form.visible}
        contact={form.contact}
        onSave={handleSaveContact}
        onClose={closeForm}
        onExit={handleSafeExit}
      />

      <StatusBar style="dark" />
    </View>
  );
}

const ContactDetail = ({
  icon,
  value,
}: {
  icon: 'phone' | 'mail';
  value: string;
}) => (
  <View style={styles.detailRow}>
    <Feather name={icon} size={12} color={colors.textMuted} />
    <Text numberOfLines={1} style={styles.detailText}>
      {value}
    </Text>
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
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    fontFamily: 'Montserrat',
  },
  sortToggle: {
    flexDirection: 'row',
    backgroundColor: colors.inputBackground,
    borderRadius: 18,
    padding: 3,
  },
  sortOption: {
    minHeight: 30,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 15,
  },
  sortSelected: { backgroundColor: colors.primary },
  sortText: {
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: '600',
    fontFamily: 'Nunito Sans',
  },
  sortTextSelected: { color: colors.white },
  groupTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 8,
    fontFamily: 'Nunito Sans',
  },
  cardWrapper: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  contactInfo: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  editButton: { padding: 12, marginRight: -8 },
  avatar: {
    width: 40,
    height: 40,
    backgroundColor: colors.white,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.primary,
    fontFamily: 'Montserrat',
  },
  contactText: { flex: 1, minWidth: 0 },
  contactName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    fontFamily: 'Nunito Sans',
  },
  contactDetails: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontFamily: 'Nunito Sans',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  detailText: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    fontFamily: 'Nunito Sans',
  },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  emptyText: {
    textAlign: 'center',
    color: colors.textMuted,
    paddingVertical: 10,
    fontFamily: 'Nunito Sans',
  },
  retryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: '600',
    fontFamily: 'Nunito Sans',
  },
  floatingAddBtn: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 150,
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
  addText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Nunito Sans',
  },
});
