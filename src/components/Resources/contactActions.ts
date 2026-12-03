import type { ResourceWithDetails } from '~/api/supabase/queries/resources';
import { Alert, Linking } from 'react-native';

export async function openLink(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      'Couldn’t open this',
      'Please use the contact details shown instead.',
    );
  }
}

export function firstPhone(resource: ResourceWithDetails) {
  return resource.resource_contact
    .find(c => c.phone_number?.trim())
    ?.phone_number?.trim();
}

export const call = (phone: string) => void openLink(`tel:${phone}`);

export function websiteUrl(website: string) {
  const value = website.trim();
  // Only ever open web links, whatever was typed into the database.
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}
