import type { ResourceWithDetails } from '../../api/supabase/queries/resources';
import type { ZipInfo } from '../data/zipCodes';
import { aboutGroups, needs } from '../data/quizOptions';
import { zipCodes } from '../data/zipCodes';

/** Only coarse location is kept: never a street address or GPS position. */
export interface QuizLocation {
  zip?: string;
  city?: string;
  state?: string;
  county?: string;
}

export interface QuizAnswers {
  location: QuizLocation | null;
  includeNational: boolean;
  needs: string[];
  about: Partial<Record<(typeof aboutGroups)[number]['key'], string[]>>;
}

export const emptyAnswers: QuizAnswers = {
  location: null,
  includeNational: true,
  needs: [],
  about: {},
};

export const WIDE_RADIUS_MILES = 50;
/** Filters that must all be met; the rest of the filter group needs any one. */
const REQUIRE_ALL = ['serves:lgbtq', 'serves:immigrants'];

const same = (a?: string | null, b?: string | null) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

const findZip = (zip?: string | null) => zipCodes.find(z => z.zip === zip);

function fromZip({ zip, city, state, county }: ZipInfo): QuizLocation {
  return { zip, city, state, county };
}

/** Read a ZIP or city from what was typed. A street address is discarded. */
export function parseLocation(text: string): QuizLocation | null {
  const value = text.trim();
  if (!value) return null;
  const zip = value.match(/\b\d{5}(?=(-\d{4})?\s*$)/)?.[0];
  if (zip) {
    const known = findZip(zip);
    return known ? fromZip(known) : { zip };
  }
  const parts = value
    .replace(/,?\s+([a-z]{2})$/i, ', $1')
    .split(',')
    .map(p => p.trim())
    .filter(Boolean);
  const state =
    parts.length > 1 ? parts.at(-1)!.match(/^[a-z]{2}$/i)?.[0] : undefined;
  const city = state ? parts.at(-2)! : parts.at(-1)!;
  if (/\d/.test(city)) return null;
  const known = zipCodes.find(
    z => same(z.city, city) && (!state || same(z.state, state)),
  );
  if (known)
    return { city: known.city, state: known.state, county: known.county };
  return state ? { city, state: state.toUpperCase() } : null;
}

export function milesBetween(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

/** The nearest ZIP in the table, if one is close enough to be meaningful. */
export function nearestLocation(point: {
  latitude: number;
  longitude: number;
}): QuizLocation | null {
  const [best] = [...zipCodes].sort(
    (a, b) => milesBetween(point, a) - milesBetween(point, b),
  );
  return best && milesBetween(point, best) <= 25 ? fromZip(best) : null;
}

function locationPoint(location: QuizLocation | null) {
  if (!location) return undefined;
  return (
    findZip(location.zip) ??
    zipCodes.find(
      z => same(z.city, location.city) && same(z.state, location.state),
    )
  );
}

export function formatLocation(location: QuizLocation | null) {
  if (!location) return '';
  return (
    location.zip ?? [location.city, location.state].filter(Boolean).join(', ')
  );
}

/** Straight-line distance from the centre of the user's ZIP or city. */
export function distanceTo(
  resource: ResourceWithDetails,
  location: QuizLocation | null,
) {
  const from = locationPoint(location);
  const { latitude, longitude, address_confidential } = resource;
  if (!from || address_confidential || latitude == null || longitude == null)
    return null;
  return milesBetween(from, { latitude, longitude });
}

/** Each service area is as specific as its narrowest field: ZIP, city, county, state. */
export function servesLocation(
  resource: ResourceWithDetails,
  location: QuizLocation,
) {
  const areas = resource.resource_service_area.length
    ? resource.resource_service_area
    : [{ ...resource, county: null }];
  return areas.some(area => {
    if (area.state && location.state && !same(area.state, location.state))
      return false;
    if (area.zip_code) {
      if (location.zip) return area.zip_code === location.zip;
      return same(findZip(area.zip_code)?.city, location.city);
    }
    if (area.city) return same(area.city, location.city);
    if (area.county) return same(area.county, location.county);
    return same(area.state, location.state);
  });
}

function withinRadius(resource: ResourceWithDetails, location: QuizLocation) {
  const from = locationPoint(location);
  if (!from) return false;
  const points = resource.resource_service_area.flatMap(area => {
    const found =
      findZip(area.zip_code) ??
      zipCodes.find(z =>
        area.city ? same(z.city, area.city) : same(z.county, area.county),
      );
    return found ? [found] : [];
  });
  const distance = distanceTo(resource, location);
  return (
    (distance != null && distance <= WIDE_RADIUS_MILES) ||
    points.some(p => milesBetween(from, p) <= WIDE_RADIUS_MILES)
  );
}

const tagsOf = (resource: ResourceWithDetails) =>
  new Set(resource.resource_tag.map(t => t.tag));

export function categoriesOf(resource: ResourceWithDetails) {
  return [
    ...new Set(
      resource.resource_category_map
        .map(({ category }) =>
          same(category, 'Legal Services') ? 'Legal' : category.trim(),
        )
        .filter(Boolean),
    ),
  ];
}

export function needFor(category: string) {
  return needs.find(n => same(n.category, category));
}

export function passesFilters(
  resource: ResourceWithDetails,
  filters: string[],
) {
  const tags = tagsOf(resource);
  const anyOf = filters.filter(f => !REQUIRE_ALL.includes(f));
  return (
    filters.filter(f => REQUIRE_ALL.includes(f)).every(f => tags.has(f)) &&
    (anyOf.length === 0 || anyOf.some(f => tags.has(f)))
  );
}

/**
 * Restricted places are tagged only:women, only:men or only:adults. They are
 * hidden when the user's own answer rules them out. Skipped or other answers
 * hide nothing, since they don't tell us whether someone is eligible.
 */
export function isEligible(
  resource: ResourceWithDetails,
  answers: QuizAnswers,
) {
  const tags = tagsOf(resource);
  const gender = answers.about.gender ?? [];
  const age = answers.about.age ?? [];
  return !(
    (tags.has('only:women') && gender.includes('serves:men')) ||
    (tags.has('only:men') && gender.includes('serves:women')) ||
    (tags.has('only:adults') && age.includes('age:under18'))
  );
}

export interface Match {
  resource: ResourceWithDetails;
  distance: number | null;
  /** Why it matches: area, needs met, then other answers met */
  area: string | null;
  needs: string[];
  extras: string[];
}

export function describeMatch(
  resource: ResourceWithDetails,
  answers: QuizAnswers | null,
): Match {
  const location = answers?.location ?? null;
  const categories = categoriesOf(resource);
  const tags = tagsOf(resource);
  const chosen = Object.values(answers?.about ?? {}).flat();
  const options = aboutGroups.flatMap(g => g.options);
  return {
    resource,
    distance: distanceTo(resource, location),
    area: !location
      ? null
      : resource.is_national
        ? 'Serves everyone nationwide'
        : servesLocation(resource, location)
          ? 'Serves your area'
          : withinRadius(resource, location)
            ? `Within ${WIDE_RADIUS_MILES} miles`
            : null,
    needs: (answers?.needs ?? []).filter(n => categories.some(c => same(c, n))),
    extras: [
      ...new Set(
        chosen
          .filter(value => tags.has(value))
          .map(value => options.find(o => o.value === value)?.match)
          .filter((label): label is string => !!label),
      ),
    ],
  };
}

export type SearchScope = 'local' | 'wide' | 'national';

/**
 * Location, needs, the "Show me resources that are…" answers and eligibility
 * filter. Every other answer only affects the order.
 */
export function findMatches(
  resources: ResourceWithDetails[],
  answers: QuizAnswers,
  scope: SearchScope = 'local',
): Match[] {
  const { location } = answers;
  return resources
    .filter(resource => {
      if (!isEligible(resource, answers)) return false;
      // "See national resources" lists all of them, whatever was answered.
      if (scope === 'national') return resource.is_national;
      if (resource.is_national) {
        if (!answers.includeNational) return false;
      } else if (location) {
        const near =
          servesLocation(resource, location) ||
          (scope === 'wide' && withinRadius(resource, location));
        if (!near) return false;
      }
      const categories = categoriesOf(resource);
      return (
        (answers.needs.length === 0 ||
          answers.needs.some(n => categories.some(c => same(c, n)))) &&
        passesFilters(resource, answers.about.filters ?? [])
      );
    })
    .map(resource => describeMatch(resource, answers))
    .sort(
      (a, b) =>
        b.needs.length - a.needs.length ||
        b.extras.length - a.extras.length ||
        Number(a.resource.is_national) - Number(b.resource.is_national) ||
        (a.distance ?? Infinity) - (b.distance ?? Infinity) ||
        a.resource.name.localeCompare(b.resource.name),
    );
}

/** Distances come from ZIP centres, so very short ones aren't precise. */
export const formatDistance = (miles: number) =>
  miles < 1 ? 'under 1 mi' : `${miles.toFixed(1)} mi`;

export function formatAddress(parts: {
  street_address?: string | null;
  city?: string | null;
  state?: string | null;
  zip_code?: string | null;
  county?: string | null;
}) {
  const cityState = [
    parts.city ?? (parts.county ? `${parts.county} County` : null),
    parts.state,
  ]
    .filter(Boolean)
    .join(', ');
  const line = [cityState, parts.zip_code].filter(Boolean).join(' ');
  return [parts.street_address, line].filter(Boolean).join(', ');
}

export function serviceAreaLabel(resource: ResourceWithDetails) {
  if (resource.is_national) return 'Serves everyone nationwide';
  const areas = resource.resource_service_area
    .map(formatAddress)
    .filter(Boolean);
  return areas.length ? `Serves ${areas.join('; ')}` : '';
}

/** Search by name or place. Confidential addresses are never searched. */
export function searchResources(
  resources: ResourceWithDetails[],
  search: string,
) {
  const query = search.trim().toLowerCase();
  if (!query) return [];
  return resources.filter(r =>
    [
      r.name,
      r.description,
      r.address_confidential ? '' : formatAddress(r),
      serviceAreaLabel(r),
      ...categoriesOf(r),
      ...r.resource_category_map.map(c => c.category),
    ]
      .join(' ')
      .toLowerCase()
      .includes(query),
  );
}
