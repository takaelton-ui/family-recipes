-- The strong glue for the beams of the new wall on the floor (no drilling there). Can be run again safely.
insert into public.tool_needs (id, name, kind, per, unit, note, price, url, alt_url, alt_price, answer, sort) values
  ('5b1f0c1e-7d3a-5c42-9e60-2f4a8d7b6c11', 'High tack glue for the beams on the floor', 'supply', '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 2}', 'tube', 'Polymer glue (montagekit polymeer). Glue on the bare, hard floor, never on loose laminate. Wait 2 days before you screw the posts on it', 0, 'https://www.hornbach.nl/p/bison-professional-poly-max-high-tack-wit-425-g/4611274/', 'https://www.hornbach.nl/c/behang-verf-wandbekleding/lijmen-kitten/montagelijm/S4883/', 7.45, 'no', 89)
on conflict (id) do nothing;
update public.tool_needs set per = per || '{"4be41a75-4744-5999-8ae6-7b4bfdde5b9a": 1}'::jsonb where name = 'Caulking gun' and removed_at is null;
update public.tool_needs set url = 'https://www.hornbach.nl/s/stofmasker%20ffp3', note = 'FFP3, for sawing and sanding wood, plasterboard and filler' where name = 'Dust mask' and removed_at is null;
notify pgrst, 'reload schema';
select name, kind, per from public.tool_needs where removed_at is null and (name ilike '%glue%' or name ilike '%caulk%' or name ilike '%sealant%');
