import type { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

type IconName = ComponentProps<typeof Feather>['name'];

export interface Need {
  /** Value stored in resource_category_map.category */
  category: string;
  /** Label on the quiz card */
  label: string;
  /** Short label on chips and result cards */
  short: string;
  icon: IconName;
}

export const needs: Need[] = [
  {
    category: 'Housing',
    label: 'Safe place to stay',
    short: 'Shelter',
    icon: 'home',
  },
  { category: 'Legal', label: 'Legal help', short: 'Legal help', icon: 'file' },
  {
    category: 'Mental Health',
    label: 'Counseling',
    short: 'Counseling',
    icon: 'message-circle',
  },
  {
    category: 'Medical',
    label: 'Medical care',
    short: 'Medical care',
    icon: 'plus-square',
  },
  {
    category: 'Financial & Employment',
    label: 'Money & jobs',
    short: 'Money & jobs',
    icon: 'dollar-sign',
  },
  {
    category: 'Family',
    label: 'Kids & family',
    short: 'Kids & family',
    icon: 'users',
  },
  {
    category: 'Immigration',
    label: 'Immigration',
    short: 'Immigration',
    icon: 'globe',
  },
  {
    category: 'Peer Support',
    label: 'Someone to talk to',
    short: 'Someone to talk to',
    icon: 'heart',
  },
];

export interface TagOption {
  /** Value stored in resource_tag.tag. Options without one don't affect results. */
  value: string;
  label: string;
  /** Wording used when a resource matches this answer */
  match?: string;
  /** Selecting this clears the other choices in its group */
  exclusive?: boolean;
}

export type AboutKey =
  | 'language'
  | 'age'
  | 'gender'
  | 'ethnicity'
  | 'filters'
  | 'circumstances'
  | 'companions';

export interface AboutGroup {
  key: AboutKey;
  title: string;
  hint?: string;
  multiple: boolean;
  options: TagOption[];
}

const tag = (value: string, label: string, match?: string): TagOption => ({
  value,
  label,
  match,
});
const noPreference = (value: string, label: string): TagOption => ({
  value,
  label,
  exclusive: true,
});

export const aboutGroups: AboutGroup[] = [
  {
    key: 'language',
    title: 'Language you’re most comfortable in',
    multiple: false,
    options: [
      tag('language:en', 'English', 'Speaks English'),
      tag('language:es', 'Español', 'Speaks Spanish'),
      tag('language:zh', '中文', 'Speaks Chinese'),
      tag('language:vi', 'Tiếng Việt', 'Speaks Vietnamese'),
      tag('none:language', 'Other'),
    ],
  },
  {
    key: 'age',
    title: 'Your age',
    multiple: false,
    options: [
      tag('age:under18', 'Under 18', 'Serves under 18s'),
      tag('age:18-24', '18–24', 'Serves ages 18–24'),
      tag('age:25-44', '25–44', 'Serves ages 25–44'),
      tag('age:45-64', '45–64', 'Serves ages 45–64'),
      tag('age:65plus', '65+', 'Serves ages 65+'),
      noPreference('none:age', 'Prefer not to say'),
    ],
  },
  {
    key: 'gender',
    title: 'Your gender',
    multiple: false,
    options: [
      tag('serves:women', 'Woman', 'Serves women'),
      tag('serves:men', 'Man', 'Serves men'),
      tag('serves:nonbinary', 'Non-binary', 'Serves non-binary people'),
      tag('serves:transgender', 'Transgender', 'Serves transgender people'),
      tag('none:self-describe', 'Self-describe'),
      noPreference('none:gender', 'Prefer not to say'),
    ],
  },
  {
    key: 'ethnicity',
    title: 'Your race or ethnicity',
    hint: 'Choose all that apply. Some places offer culturally specific support.',
    multiple: true,
    options: [
      tag(
        'culture:aian',
        'American Indian or Alaska Native',
        'Culturally specific support',
      ),
      tag('culture:asian', 'Asian', 'Culturally specific support'),
      tag(
        'culture:black',
        'Black or African American',
        'Culturally specific support',
      ),
      tag(
        'culture:latine',
        'Hispanic or Latina/o/e',
        'Culturally specific support',
      ),
      tag(
        'culture:mena',
        'Middle Eastern or North African',
        'Culturally specific support',
      ),
      tag(
        'culture:nhpi',
        'Native Hawaiian or Pacific Islander',
        'Culturally specific support',
      ),
      tag('culture:white', 'White', 'Culturally specific support'),
      noPreference('none:ethnicity', 'Prefer not to say'),
    ],
  },
  {
    key: 'filters',
    title: 'Show me resources that are…',
    multiple: true,
    options: [
      tag('serves:lgbtq', 'LGBTQ+ friendly', 'LGBTQ+ friendly'),
      tag('serves:women', 'For women', 'Serves women'),
      tag('serves:men', 'For men', 'Serves men'),
      tag('serves:teens', 'For teens', 'Serves teens'),
      tag('serves:immigrants', 'Immigrant friendly', 'Immigrant friendly'),
    ],
  },
  {
    key: 'circumstances',
    title: 'Do any of these apply to you?',
    hint: 'Choose all that apply.',
    multiple: true,
    options: [
      tag('serves:pregnant', 'Pregnant', 'Supports pregnancy'),
      tag(
        'serves:veterans',
        'Veteran or military family',
        'Serves military families',
      ),
      tag('serves:tribal', 'Tribal member', 'Serves tribal members'),
      tag('serves:disability', 'Disability', 'Disability support'),
      tag('serves:uninsured', 'No health insurance', 'No insurance needed'),
      tag('serves:lowincome', 'Low or no income', 'Serves low income'),
    ],
  },
  {
    key: 'companions',
    title: 'I’ll also need help for…',
    multiple: true,
    options: [
      tag('accepts:children', 'My children', 'Takes children'),
      tag('accepts:pets', 'My pets', 'Takes pets'),
    ],
  },
];
