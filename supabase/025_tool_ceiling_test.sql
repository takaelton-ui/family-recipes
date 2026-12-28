-- The ceiling has a layer of wood: no concrete screws before the test hole. Also the paste to make his closet wall smooth.
update public.tool_needs set note = 'Do not buy yet. Only if the ceiling test finds concrete. With wooden beams: wood screws' where id in ('b1d7b61a-0221-50e1-8c63-6ed942f43b79', '6e84f0c2-75f9-52ed-a94a-4d318d1b6d2d', 'e5f4c3d8-2bab-528b-b0f8-b34582e885e8') and removed_at is null;
insert into public.tool_needs (id, name, kind, per, unit, note, price, url, alt_url, alt_price, answer, sort) values
  ('7c2e5d90-3b1f-5a64-8d27-91c0e4a6f325', 'Wall paste to make a rough wall smooth, 10 liters', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', 'bucket', 'His wall in the closet, two layers. Also buy the MuurGlad roller and squeegee', 42.19, 'https://www.hornbach.nl/p/alabastine-muurglad-wit-10-l/7649013/', 'https://www.gamma.nl/assortiment/alabastine-muurglad-rolbaar-10-liter/p/B303444', 50.99, 'no', 90)
on conflict (id) do nothing;
notify pgrst, 'reload schema';
