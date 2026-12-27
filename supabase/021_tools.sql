-- Our Library: tools and accessories, where they lie, and what the projects at home need.
-- Safe to run again. Nothing you already have is changed. Run after 010_family_access.sql.
create table if not exists public.tool_places (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.tool_places (id) on delete set null, -- empty: a main place such as the attic
  name text not null check (length(trim(name)) between 1 and 60),
  type text not null default 'other' check (type in ('room', 'shelf', 'drawer', 'box', 'cabinet', 'other')),
  climate text not null default '' check (climate in ('', 'dry', 'damp', 'swings')), -- of a main place: swings means hot in summer, cold in winter
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and length(photos::text) <= 1500),
  plan text not null default '' check (length(plan) <= 4000), -- how to arrange this place
  sort int not null default 0,
  removed_at timestamptz,
  check (parent_id is null or parent_id <> id)
);
create index if not exists tool_places_parent on public.tool_places (parent_id);

create table if not exists public.tool_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  kind text not null default 'tool' check (kind in ('tool', 'fixing', 'supply')), -- of a fixing or supply we count how many there are
  stock jsonb not null default '[]' check (jsonb_typeof(stock) = 'array' and length(stock::text) <= 6000), -- [{"p": place or empty, "n": how many}]
  unit text not null default '' check (length(unit) <= 20),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and length(photos::text) <= 1500),
  note text not null default '' check (length(note) <= 1000),
  keep boolean not null default false, -- it stays where it is, no more suggestions
  loan jsonb check (loan is null or jsonb_typeof(loan) = 'object'), -- {"to", "since", "due"}
  counted date not null default current_date,
  added timestamptz not null default now(),
  removed_at timestamptz -- removed things are hidden, so "Undo" can bring them back
);

create table if not exists public.tool_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  note text not null default '' check (length(note) <= 500),
  sort int not null default 0,
  removed_at timestamptz
);

create table if not exists public.tool_needs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  kind text not null default 'tool' check (kind in ('tool', 'fixing', 'supply')),
  per jsonb not null default '{}' check (jsonb_typeof(per) = 'object' and length(per::text) <= 2000), -- {"project": how many}
  unit text not null default '' check (length(unit) <= 20),
  note text not null default '' check (length(note) <= 300),
  price numeric(9, 2) not null default 0 check (price >= 0), -- for all of it together; 0: not known
  url text not null default '' check (url = '' or url ~ '^https://[^\s"<>]+$' and length(url) <= 500),
  item_id uuid references public.tool_items (id) on delete set null, -- the thing at home that covers this
  answer text not null default '' check (answer in ('', 'no')), -- empty: not checked yet
  parts jsonb not null default '[]' check (jsonb_typeof(parts) = 'array' and length(parts::text) <= 3000), -- [["his cabinet", 298]]
  sort int not null default 0,
  removed_at timestamptz
);
create index if not exists tool_needs_item on public.tool_needs (item_id);

-- Only people who may use Our Library.
do $$ declare t text; begin
  foreach t in array array['tool_places', 'tool_items', 'tool_projects', 'tool_needs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('drop policy if exists "library people see" on public.%I', t);
    execute format('drop policy if exists "library people add" on public.%I', t);
    execute format('drop policy if exists "library people change" on public.%I', t);
    execute format('create policy "library people see" on public.%I for select to authenticated using ((select private.can_use(''library'')))', t);
    execute format('create policy "library people add" on public.%I for insert to authenticated with check ((select private.can_use(''library'')))', t);
    execute format('create policy "library people change" on public.%I for update to authenticated using ((select private.can_use(''library''))) with check ((select private.can_use(''library'')))', t);
  end loop;
end $$;
drop policy if exists "library sees tool photos" on storage.objects;
create policy "library sees tool photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select private.can_use('library')) and (exists (select 1 from public.tool_items i where i.photos ? replace(storage.objects.name, 'hd/', '')) or exists (select 1 from public.tool_places p where p.photos ? replace(storage.objects.name, 'hd/', ''))));

-- The first places. The toolbox stands in the office for now; it can be moved in the app.
insert into public.tool_places (id, parent_id, name, type, climate, sort) values
  ('1af3b6c6-40f2-5c4d-9c19-e8786bc4eecd', null, 'Office', 'room', 'dry', 1),
  ('7047bae7-d086-5d89-ba75-8df83629d3c0', null, 'Attic', 'room', 'swings', 2),
  ('a245f720-ce51-5403-b01d-19833a0f3bdb', null, 'Garden shed', 'room', 'damp', 3),
  ('2c08b51f-682e-5f50-9cd7-d8456af91d9b', null, 'Car', 'room', 'swings', 4),
  ('0f4dd91c-fea7-54c6-bab5-fcc4fba75e2e', '1af3b6c6-40f2-5c4d-9c19-e8786bc4eecd', 'Toolbox', 'box', '', 1)
on conflict (id) do nothing;
insert into public.tool_projects (id, name, note, sort) values
  ('c09021a2-8f08-5de1-97b3-8289ceb0bf5a', 'Home office', 'The office plan names no tools, so the tools here are a suggestion.', 1),
  ('b6e7b42d-df1e-53ef-9313-78c14a0123da', 'Shower cabin', 'From your shower plan. The cabin itself is not in this list.', 2),
  ('4be41a75-4744-5999-8ae6-7b4bfdde5b9a', 'Walk-in closet', 'From the picture manual, for when you build it yourselves. The cut panels and the door panel are not in this list.', 3)
on conflict (id) do nothing;
insert into public.tool_needs (id, name, kind, per, unit, note, price, url, answer, parts, sort) values
  ('e2a45575-505d-5e14-a5a3-8dba24260b1d', 'Cordless drill', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "b6e7b42d-df1e-53ef-9313-78c14a0123da": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 1),
  ('c94cb072-8044-543b-a49a-d24afcd84296', 'Tape measure', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "b6e7b42d-df1e-53ef-9313-78c14a0123da": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 2),
  ('a2adfeb0-07d9-5a86-901d-c351ab7828d4', 'Spirit level, 120 cm', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "b6e7b42d-df1e-53ef-9313-78c14a0123da": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 3),
  ('aaac9c00-0f02-5347-8b43-5dfa2c8368d5', 'Cable and stud detector', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "b6e7b42d-df1e-53ef-9313-78c14a0123da": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'Use it before every hole in a wall', 0, '', '', '[]', 4),
  ('de843a92-e076-5ed1-be4c-5ecf9aa3ecf1', 'Hammer drill', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'For the solid walls', 0, '', '', '[]', 5),
  ('1a8461c3-fb9a-54b2-b906-7c39c704c4b4', 'Stone drill bit, 8 mm', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 6),
  ('0ee20e1d-c992-5645-8ad1-d9b014cef3cb', 'Wood drill bits, 3, 5 and 8 mm', 'tool', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 7),
  ('90e07e73-a21c-5e83-ab59-efc0d7b85d9a', 'Torx bits, 15, 20 and 25', 'tool', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 8),
  ('1f0a35d5-b260-5d17-8fa9-c78e39d59345', 'Countersink bit', 'tool', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 9),
  ('bf986dd1-ef6b-5ba2-b3d0-f7fd5ecd9240', 'Clamp', 'tool', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 10),
  ('cbe193ec-ab60-5ab8-a6f4-9015c67101f5', 'Square', 'tool', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 11),
  ('e46b0f54-e0aa-5331-8978-2077232fc2e2', 'Pencil and awl', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "b6e7b42d-df1e-53ef-9313-78c14a0123da": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 12),
  ('52adfb93-10dc-5814-809f-be7cf7d1fde9', 'Safety glasses', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "b6e7b42d-df1e-53ef-9313-78c14a0123da": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 13),
  ('2b0469a6-0957-59fc-aabd-dc74170b31e6', 'Work gloves', 'tool', '{"b6e7b42d-df1e-53ef-9313-78c14a0123da": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 14),
  ('0f30f119-d73c-5a12-b83d-d14a68a4c94e', 'Dust mask', 'tool', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'For sawing plasterboard and sanding filler', 0, '', '', '[]', 15),
  ('014e00bc-381c-5e46-9a4c-2109a92bd882', 'Stepladder', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 16),
  ('ea24ba6d-aab6-5f4f-98bc-e09c508c5c25', 'Circular saw with guide', 'tool', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 17),
  ('bb00ca0c-664f-5082-88e0-1a029e46c7b0', 'Metal saw', 'tool', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'For the clothes rods and the door rail', 0, '', '', '[]', 18),
  ('fdcb0969-4a81-5d04-a8d1-9899c941c995', 'Filling knife and roller', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 19),
  ('5049b43c-ee10-50da-ac39-0e552bd14b32', 'Iron', 'tool', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'For the walnut edge band', 0, '', '', '[]', 20),
  ('1f078ed1-52fd-5d95-9c77-48023f18fca3', 'Caulking gun', 'tool', '{"b6e7b42d-df1e-53ef-9313-78c14a0123da": 1}', '', '', 0, '', '', '[]', 21),
  ('2d779978-2056-55eb-9b67-22a203272d60', 'Utility knife', 'tool', '{"b6e7b42d-df1e-53ef-9313-78c14a0123da": 1}', '', '', 0, '', '', '[]', 22),
  ('d7d6a459-afaf-5c63-a61f-5e98fcaf7ec4', 'Masking tape', 'tool', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1, "b6e7b42d-df1e-53ef-9313-78c14a0123da": 1, "4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', '', 0, '', '', '[]', 23),
  ('093f8cf7-70dc-52ac-8f85-4fd54f8e8d4d', 'Diamond tile bit, 6 mm', 'tool', '{"b6e7b42d-df1e-53ef-9313-78c14a0123da": 1}', '', 'First check the plug size in the manual of the cabin', 15.5, 'https://www.hornbach.nl/p/wolfcraft-diamantboor-ceramic-o-6-mm/7638048/', 'no', '[]', 24),
  ('9fdabb90-3bbd-5690-96e6-f79ec9e84fe3', 'Sealant smoothing tool', 'tool', '{"b6e7b42d-df1e-53ef-9313-78c14a0123da": 1}', '', 'Also scrapes off the old sealant', 4.39, 'https://www.gamma.nl/assortiment/bison-siliconenkit-multi-tool/p/B206064', 'no', '[]', 25),
  ('191b1010-f486-52a3-8ef3-8504e68b016e', 'Screws 4 x 16 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1057}', '', 'Brackets, drawer runners and rod holders', 0, '', '', '[["Low row under the slope", 224], ["His cabinet", 298], ["Her cabinet", 191], ["Handbag and shoe cabinet", 80], ["Make-up table", 56], ["8 wide drawers", 96], ["2 make-up drawers", 16], ["Glass trays", 96]]', 26),
  ('dbbd1c62-82f2-5870-87aa-9c4faffcd17f', 'Screws 4 x 30 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 56}', '', 'Drawer fronts', 0, '', '', '[["8 wide drawers", 48], ["2 make-up drawers", 8]]', 27),
  ('2eb11905-5e07-52b1-a2ac-8998da4a2e47', 'Screws 4 x 50 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 218}', '', 'Drawer boxes and wall strips', 0, '', '', '[["His cabinet", 15], ["Her cabinet", 6], ["Handbag and shoe cabinet", 9], ["8 wide drawers", 160], ["2 make-up drawers", 28]]', 28),
  ('a8d04847-a5bb-56b5-831a-6ab772936249', 'Screws 5 x 50 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 12}', '', 'Her wall strips', 0, '', '', '[]', 29),
  ('8e5a8a1d-7e43-5cc6-953b-a82a2096aca5', 'Screws 5 x 70 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 75}', '', 'Frame of the new wall and his wall strips', 0, '', '', '[["The new wall", 67], ["His cabinet", 8]]', 30),
  ('1ae1af3c-b30f-5673-9ead-2bc78ad48919', 'Screws 6 x 70 mm with 8 mm plugs', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 31}', '', 'For the solid walls', 0, '', '', '[["The new wall", 4], ["Low row under the slope", 16], ["Handbag and shoe cabinet", 6], ["Make-up table", 3], ["Mirror with light", 2]]', 31),
  ('0306fff1-1d95-5235-bcd4-0999b4d106aa', 'Screws 6 x 100 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 6}', '', 'Beam of the door rail', 0, '', '', '[]', 32),
  ('2942d584-f1bd-5925-8921-c4c7bb061519', 'Hollow-wall anchors', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 8}', '', 'His cabinet, on the hollow wall', 0, '', '', '[]', 33),
  ('9cf1ed5c-fc43-58e4-b99c-b9a20dc5554e', 'Plasterboard screws, 35 and 45 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 220}', '', 'About 100 of 35 mm and 120 of 45 mm', 0, '', '', '[]', 34),
  ('244127fd-ec74-5156-8dfb-6c036eedd60b', 'Angle brackets 30 x 30 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 229}', '', 'Steel', 0, '', '', '[["Low row under the slope", 56], ["His cabinet", 70], ["Her cabinet", 44], ["Handbag and shoe cabinet", 21], ["Make-up table", 14], ["Glass trays", 24]]', 35),
  ('c49d758b-cd14-5844-8999-b7ea2429e426', 'Shelf pins, 5 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 44}', '', '', 0, '', '', '[["His cabinet", 20], ["Handbag and shoe cabinet", 24]]', 36),
  ('29bd5e14-686e-5da5-8aa6-61e7d073c0bd', 'Rod holders, 25 mm', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 16}', '', '', 0, '', '', '[["His cabinet", 10], ["Her cabinet", 6]]', 37),
  ('d9bf4fb3-f342-5a3c-8bec-24af6b276dfb', 'Plastic wedges', 'fixing', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', 'pack', 'One pack, to set cabinets level', 0, '', '', '[]', 38),
  ('6b3e90ed-abf5-5a77-9f86-14fc2ed4b848', 'Screws, plugs and cable covers', 'fixing', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1}', 'set', 'Sizes still to choose. Budget from your office plan', 60, '', 'no', '[]', 39),
  ('b17bdf63-2964-5f9d-b238-79baca70d662', 'Self-adhesive cap hooks', 'fixing', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 40}', '', 'Price is an estimate', 55, '', 'no', '[]', 40),
  ('aacf99a1-0964-5162-b1d9-1b1f2e65897f', 'Rail for the wall cupboards', 'fixing', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 1}', '', 'Price is an estimate', 30, '', 'no', '[]', 41),
  ('e073433e-5bb7-5944-9bf4-65817def960e', 'Cable trays', 'supply', '{"c09021a2-8f08-5de1-97b3-8289ceb0bf5a": 3}', '', 'For under the desks', 45, '', 'no', '[]', 42),
  ('d66a73a7-bb7a-53b1-8686-915473ff84f1', 'Sanitary silicone, clear', 'supply', '{"b6e7b42d-df1e-53ef-9313-78c14a0123da": 1}', '', '300 ml, resists mould', 11.59, 'https://www.gamma.nl/assortiment/bison-siliconenkit-sanitair-transparant-300-ml/p/B484624', 'no', '[]', 43),
  ('3860c40a-4c1f-58b4-8214-ede32a4f3985', 'Silicone remover', 'supply', '{"b6e7b42d-df1e-53ef-9313-78c14a0123da": 1}', '', '100 ml', 11.89, 'https://www.hornbach.nl/p/hg-silikonenkit-verwijderaar-100-ml/4170597/', 'no', '[]', 44),
  ('117b37ab-a346-5937-baba-dd07097ec30c', 'White tile repair filler', 'supply', '{"b6e7b42d-df1e-53ef-9313-78c14a0123da": 1}', '', '100 ml, for the old screw holes. Try one hole first', 0, 'https://www.bol.com/nl/nl/p/reparatieset-voor-tegels-bad-tegel-reparatie-schade-herstellen-waterdicht-krasbestendig-100-ml-wit/9300000316673480/', 'no', '[]', 45),
  ('b6926a05-5469-5eae-9c6a-8058de8598cb', 'Drawer runners, 400 mm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 8}', '', 'Sets of 2, with ball bearings', 0, '', 'no', '[]', 46),
  ('5bc11ecd-fb48-5e1f-9bad-e8a2ff427054', 'Drawer runners, 300 mm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 2}', '', 'Sets of 2, for the make-up drawers', 0, '', 'no', '[]', 47),
  ('8887c551-8135-5f69-b785-af9bf2869ba1', 'Handles, brass color', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 10}', '', 'Screws included', 0, '', 'no', '[]', 48),
  ('02d0126c-70ba-55bc-bd75-f9fa566e6260', 'Clothes rods, 25 mm, 200 cm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 3}', '', 'Gold color, sawn to size', 0, '', 'no', '[]', 49),
  ('17c259be-30a2-5c60-8db2-f9c46195f5bd', 'Battens 28 x 44 mm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 2}', '', 'Carry the loose lids', 0, '', 'no', '[]', 50),
  ('044aafec-1e10-5d7c-9ea8-ec17e62d9074', 'Clear bumpers', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 16}', '', 'About 10 mm, for the glass trays', 0, '', 'no', '[]', 51),
  ('a68f6ec4-58ce-5705-9b0b-4063842441dc', 'Felt or velvet', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 2}', '', '760 x 419 mm, for the glass trays', 0, '', 'no', '[]', 52),
  ('8bb0a566-ca5e-5bd0-8b23-8e3799f554e1', 'Tempered glass, 5 mm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 2}', '', '794 x 463 mm. Order after the trays are built and measured', 0, '', 'no', '[]', 53),
  ('a9543089-ae65-5795-9960-baf0db1544cd', 'Mounting glue', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'For the cover strips', 0, '', 'no', '[]', 54),
  ('08584719-fe77-53b4-bc8e-1b6708c41ca0', 'LED strips, 24 V', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 3}', '', '5 m on a roll', 0, '', 'no', '[]', 55),
  ('aed3185b-9786-5922-ac18-2775134102a3', 'Power supplies, 24 V', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 3}', '', 'The electrician does the 230 V side', 0, '', 'no', '[]', 56),
  ('75eb95d1-102b-5634-9a73-c2b1ebaaebde', 'Dimmers, 24 V', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 3}', '', '1 to 3, depending on the light you want', 0, '', 'no', '[]', 57),
  ('8c2bb455-bdb9-5804-8c5a-c3a98ae2308c', 'Clip connectors for LED strip', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 30}', '', 'About 30', 0, '', 'no', '[]', 58),
  ('8372c1c4-ed38-542c-abe0-c05477fd73e5', 'Mirror with light', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'About 58 x 58 cm', 0, '', 'no', '[]', 59),
  ('1d71364c-4fad-5c6e-a7de-4f2289b70c44', 'Beams 44 x 69 mm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 13}', '', 'Frame of the new wall', 0, '', 'no', '[]', 60),
  ('c81a0fdb-9737-5398-8244-cc4cae4a1797', 'Plasterboard 12.5 mm, 260 x 120 cm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 6}', '', 'The new wall', 0, '', 'no', '[]', 61),
  ('e95f1ebc-1334-531a-8db2-5d9dda09b165', 'OSB 18 mm, 244 x 122 cm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 3}', '', 'The new wall', 0, '', 'no', '[]', 62),
  ('934083aa-7f20-5a5a-b8d6-8cc1d1f6c169', 'Hanging rail, 240 cm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'Sliding door', 0, '', 'no', '[]', 63),
  ('f1d8f4b0-0c3c-52ab-9123-1fd412156ce4', 'Door wheels with bolt', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 2}', '', 'Sliding door, up to 40 kg', 0, '', 'no', '[]', 64),
  ('0e9257a7-2abc-521e-8354-27f23177d5ab', 'Stops for the rail', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 2}', '', 'Sliding door', 0, '', 'no', '[]', 65),
  ('d4afa6e3-7e95-5ae5-8977-610181cf8b53', 'Floor guide', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'Sliding door', 0, '', 'no', '[]', 66),
  ('3f51c71d-f189-5769-b15d-3c6cc4bef9bc', 'Door straightener, aluminum', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', '', 'Back of the sliding door', 0, '', 'no', '[]', 67),
  ('b7c2d5e9-10e0-5a9a-a110-ce59f9b6441f', 'Oak slats 28 x 12 mm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 27}', '', 'Sliding door', 0, '', 'no', '[]', 68),
  ('6426e43c-c783-5cb2-808b-cc85da781e88', 'Flat door grips', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 2}', '', 'Let into the wood', 0, '', 'no', '[]', 69),
  ('e750dd71-ce46-5cac-9820-2b0855f42923', 'Walnut edge band', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 5}', 'm', '23 mm wide, ironed on', 0, '', 'no', '[]', 70),
  ('46982b0b-ff90-5022-a6c0-b8daef4016a1', 'Insulation, 60 to 70 mm', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 6}', 'm²', 'The new wall', 0, '', 'no', '[]', 71),
  ('717accd0-d16b-5f8b-9902-696e201ba560', 'Foam tape', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', 'roll', 'Under the frame of the new wall', 0, '', 'no', '[]', 72),
  ('0989d43e-7068-5376-900a-5d9cb4f25078', 'Corner strip, seam tape and filler', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}', 'set', 'The new wall', 0, '', 'no', '[]', 73)
on conflict (id) do nothing;
-- A second shop for a thing, next to the first one. For now Hornbach, prices of 27 December 2026 for all of it together (0: not known).
alter table public.tool_needs add column if not exists alt_url text not null default '' check (alt_url = '' or alt_url ~ '^https://[^\s"<>]+$' and length(alt_url) <= 500);
alter table public.tool_needs add column if not exists alt_price numeric(9, 2) not null default 0 check (alt_price >= 0);
update public.tool_needs n set alt_url = v.url, alt_price = v.price from (values
  ('d66a73a7-bb7a-53b1-8686-915473ff84f1'::uuid, 'https://www.hornbach.nl/p/bison-sanitair-siliconenkit-transparant-300-ml/4149941/', 8.75),
  ('9fdabb90-3bbd-5690-96e6-f79ec9e84fe3'::uuid, 'https://www.hornbach.nl/c/machines-gereedschap-werkplaats/handgereedschap/kitpistolen-toebehoren/S22736/f/Merk=Bison', 2.29),
  ('117b37ab-a346-5937-baba-dd07097ec30c'::uuid, 'https://www.hornbach.nl/p/werkzeyt-tegel-reparatieset-excl-batterijen/10421423/', 22.95),
  ('1f078ed1-52fd-5d95-9c77-48023f18fca3'::uuid, 'https://www.hornbach.nl/p/precit-kitpistool-metaal/10648695/', 4.95),
  ('191b1010-f486-52a3-8ef3-8504e68b016e'::uuid, 'https://www.hornbach.nl/p/heco-topix-plus-universele-schroef-4-0x16-mm-platverzonken-kop-met-freesholtes-torx-t20-voldraad-blauw-verzinkt-1000-stuks/10434540/', 22.15),
  ('2eb11905-5e07-52b1-a2ac-8998da4a2e47'::uuid, 'https://www.hornbach.nl/p/dresselhaus-jd-spaanplaatschroef-verzonken-kop-4x50-mm-torx-galv-verzinkt-geel-gechromateerd-200-stuks/7817935/', 14.7),
  ('244127fd-ec74-5156-8dfb-6c036eedd60b'::uuid, 'https://www.hornbach.nl/p/hettich-stoelhoek-30x30x15-mm-verzinkt-20-stuks/6827593/', 57.0),
  ('1d71364c-4fad-5c6e-a7de-4f2289b70c44'::uuid, 'https://www.hornbach.nl/p/konsta-vuren-balk-geschaafd-44-x-69-x-ca-2700-mm/5185889/', 63.05),
  ('c81a0fdb-9737-5398-8244-cc4cae4a1797'::uuid, 'https://www.hornbach.nl/p/siniat-gipswandplaat-afgeschuinde-kant-2600-x-1200-x-12-5-mm/8415061/', 70.5),
  ('e95f1ebc-1334-531a-8db2-5d9dda09b165'::uuid, 'https://www.hornbach.nl/p/constructieplaat-osb-iii-2-zijdige-tong-groef-2440x1220x18-mm/6800343/', 74.85),
  ('b6926a05-5469-5eae-9c6a-8058de8598cb'::uuid, 'https://www.hornbach.nl/shop/HETTICH-Ladegeleider-kogellager-geheel-uittrekbaar-410-mm-metaal-verzinkt-1-paar/3818574/artikel.html', 0),
  ('e750dd71-ce46-5cac-9820-2b0855f42923'::uuid, 'https://www.hornbach.nl/c/bouwstoffen-hout-ramen-deuren/meubelbouw-kasten/kantenband/S9356/', 3.99),
  ('934083aa-7f20-5a5a-b8d6-8cc1d1f6c169'::uuid, 'https://www.hornbach.nl/p/buildify-20-h-40-h-rail-240-cm/10572293/', 16.45),
  ('f1d8f4b0-0c3c-52ab-9123-1fd412156ce4'::uuid, 'https://www.hornbach.nl/p/buildify-40-h-wielset-voor-hangend-systeem/10572306/', 19.25)
) as v (id, url, price) where n.id = v.id and n.alt_url = '';
notify pgrst, 'reload schema';
select 'Ready' as result;
