// A small TEST table of California ZIP codes with approximate centre points.
// It lets matching work out city, county and distance on the device, without
// sending anyone's location to a geocoding service. Replace with a full
// dataset before launch.
export interface ZipInfo {
  zip: string;
  city: string;
  state: string;
  county: string;
  latitude: number;
  longitude: number;
}

const rows: [string, string, string, number, number][] = [
  ['94704', 'Berkeley', 'Alameda', 37.8664, -122.2574],
  ['94702', 'Berkeley', 'Alameda', 37.8657, -122.2864],
  ['94703', 'Berkeley', 'Alameda', 37.863, -122.2756],
  ['94710', 'Berkeley', 'Alameda', 37.8696, -122.2959],
  ['94612', 'Oakland', 'Alameda', 37.8085, -122.2668],
  ['94601', 'Oakland', 'Alameda', 37.7766, -122.2184],
  ['94501', 'Alameda', 'Alameda', 37.7712, -122.2824],
  ['94541', 'Hayward', 'Alameda', 37.674, -122.0894],
  ['94804', 'Richmond', 'Contra Costa', 37.9265, -122.3342],
  ['94103', 'San Francisco', 'San Francisco', 37.7725, -122.4147],
  ['95113', 'San Jose', 'Santa Clara', 37.3337, -121.8907],
  ['95814', 'Sacramento', 'Sacramento', 38.5804, -121.4922],
  ['90012', 'Los Angeles', 'Los Angeles', 34.0614, -118.2385],
  ['92101', 'San Diego', 'San Diego', 32.7194, -117.1628],
];

export const zipCodes: ZipInfo[] = rows.map(
  ([zip, city, county, latitude, longitude]) => ({
    zip,
    city,
    county,
    state: 'CA',
    latitude,
    longitude,
  }),
);
