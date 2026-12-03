-- FICTIONAL test data for the Resources matching flow. Do not run against a
-- database that real users see. Run the resource_matching migration first.
-- Names start with [TEST], websites use example.org, phones use 555-01xx.
-- Safe to re-run: it replaces earlier [TEST] rows.
begin;

delete from public.resource_contact where resource_id in (select id from public.resource where name like '[TEST]%');
delete from public.resource_category_map where resource_id in (select id from public.resource where name like '[TEST]%');
delete from public.resource_service_area where resource_id in (select id from public.resource where name like '[TEST]%');
delete from public.resource_tag where resource_id in (select id from public.resource where name like '[TEST]%');
delete from public.resource where name like '[TEST]%';

create temporary table seed (
  name text, slug text, description text, phone text,
  categories text, tags text,
  city text, state text, zip text, county text,
  lat double precision, lng double precision,
  national boolean, confidential boolean
) on commit drop;

insert into seed values
 ('[TEST] Safe Harbor Center','safe-harbor','Fictional emergency shelter, counseling and safety planning.','510-555-0101',
  'Housing,Mental Health,Peer Support','language:en,language:es,serves:women,only:women,accepts:children,age:25-44',
  null,'CA',null,'Alameda',null,null,false,true),
 ('[TEST] Bay Legal Advocates','bay-legal','Fictional legal aid for protective orders.','510-555-0102',
  'Legal,Immigration','language:en,language:es,serves:lgbtq,serves:immigrants,serves:lowincome,only:adults',
  'Berkeley','CA',null,'Alameda',37.8703,-122.2680,false,false),
 ('[TEST] Berkeley Healing Center','healing','Fictional trauma-informed counseling and medical advocacy.','510-555-0103',
  'Mental Health,Medical','language:en,language:zh,serves:lgbtq,serves:uninsured,culture:asian',
  'Berkeley','CA','94704',null,37.8664,-122.2574,false,false),
 ('[TEST] Oakland Family Resource Hub','family-hub','Fictional family services, job help and benefits support.','510-555-0104',
  'Family,Financial & Employment','language:en,language:vi,accepts:children,accepts:pets,serves:pregnant,serves:lowincome,serves:men,serves:women',
  'Oakland','CA',null,'Alameda',37.8044,-122.2712,false,false),
 ('[TEST] SF Survivor Counseling','sf-counseling','Fictional individual and group therapy.','415-555-0105',
  'Mental Health,Peer Support','language:en,serves:lgbtq,serves:men,serves:teens,age:under18,age:18-24',
  'San Francisco','CA',null,'San Francisco',37.7725,-122.4147,false,false),
 ('[TEST] South Bay Medical Advocates','south-bay','Fictional medical advocacy, about 40 miles from Berkeley.','408-555-0106',
  'Medical,Housing','language:en,language:vi,serves:disability,serves:veterans',
  'San Jose','CA',null,'Santa Clara',37.3382,-121.8863,false,false),
 ('[TEST] LA Family Law Clinic','la-law','Fictional family law clinic.','213-555-0107',
  'Legal,Family','language:en,language:es,culture:latine',
  'Los Angeles','CA',null,'Los Angeles',34.0614,-118.2385,false,false),
 ('[TEST] National Listening Line','listening-line','Fictional 24/7 phone and chat support.','800-555-0108',
  'Peer Support,Mental Health','language:en,language:es,serves:lgbtq,serves:immigrants,serves:teens,serves:women,serves:men',
  null,null,null,null,null,null,true,false),
 ('[TEST] National Immigration Help Desk','immigration-desk','Fictional online immigration legal information.','800-555-0109',
  'Immigration,Legal','language:en,language:es,language:zh,serves:immigrants',
  null,null,null,null,null,null,true,false);

insert into public.resource (name, description, website, city, state, zip_code, latitude, longitude, is_national, address_confidential, verified_at, updated_at)
select name, description, 'https://example.org/' || slug,
       case when confidential then null else city end, state, zip, lat, lng, national, confidential, now(), now()
from seed;

insert into public.resource_category_map (resource_id, category)
select r.id, c from seed s join public.resource r using (name), unnest(string_to_array(s.categories, ',')) c;

insert into public.resource_tag (resource_id, tag)
select r.id, t from seed s join public.resource r using (name), unnest(string_to_array(s.tags, ',')) t;

insert into public.resource_service_area (resource_id, city, state, zip_code, county)
select r.id, case when s.county is null then s.city end, s.state, s.zip, s.county from seed s join public.resource r using (name) where not s.national;

insert into public.resource_contact (resource_id, name, phone_number, email_address)
select r.id, '24/7 test line', s.phone, s.slug || '@example.org' from seed s join public.resource r using (name);

commit;
