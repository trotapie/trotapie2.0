alter table public.catalogo_destinos
  add column if not exists frase_corta text;

grant select (frase_corta) on public.catalogo_destinos to anon, authenticated;
grant insert (frase_corta), update (frase_corta) on public.catalogo_destinos to authenticated;

-- Use the country and, where the slug is ambiguous, the division to avoid
-- changing unrelated destinations with the same name.
update public.catalogo_destinos as destino
set frase_corta = copy.frase
from public.divisiones_area as area
join public.paises as pais on pais.id = area.pais_id
join (values
  ('MX', array['acapulco'], 'guerrero', 'Bahía de clavadistas'),
  ('MX', array['cancun-y-alrededores', 'alrededores-de-cancun'], 'quintana-roo', 'Playas más tranquilas'),
  ('MX', array['cancun', 'cancun-zona-hotelera'], 'quintana-roo', 'Caribe y laguna'),
  ('MX', array['cozumel', 'isla-cozumel'], 'quintana-roo', 'Arrecifes y buceo'),
  ('MX', array['ixtapa-zihuatanejo'], 'guerrero', 'Resort y pueblo'),
  ('MX', array['los-cabos'], 'baja-california-sur', 'Desierto y mar'),
  ('MX', array['mazatlan'], 'sinaloa', 'Malecón y carnaval'),
  ('MX', array['nuevo-vallarta'], 'nayarit', 'Resorts en familia'),
  ('MX', array['playa-del-carmen'], 'quintana-roo', 'Quinta Avenida'),
  ('MX', array['puerto-vallarta'], 'jalisco', 'Malecón y sierra'),
  ('MX', array['cancun-riviera-maya', 'riviera-maya'], 'quintana-roo', 'Cenotes y selva'),
  ('MX', array['leon-de-los-aldama', 'leon'], 'guanajuato', 'Piel y calzado'),
  ('MX', array['morelia'], 'michoacan', 'Cantera rosa'),
  ('MX', array['san-luis-potosi'], 'san-luis-potosi', 'Centro y Huasteca'),
  ('MX', array['san-miguel-de-allende'], 'guanajuato', 'Arte y parroquia'),
  ('MX', array['queretaro', 'santiago-de-queretaro'], null, 'Acueducto y Bernal'),
  ('MX', array['celaya'], 'guanajuato', 'Cajeta y Bajío'),
  ('MX', array['mazamitla'], 'jalisco', 'Bosque y cascadas'),
  ('CO', array['cartagena', 'cartagena-de-indias'], 'bolivar', 'Ciudad amurallada'),
  ('JM', array['montego-bay'], null, 'Resorts y reggae'),
  ('DO', array['punta-cana'], null, 'Arena blanca'),
  ('CO', array['san-andres'], 'san-andres-y-providencia', 'Mar de siete colores'),
  ('CO', array['quimbaya'], null, 'Eje Cafetero')
) as copy(iso2, slugs, area_slug, frase)
  on copy.iso2 = pais.iso2 and (copy.area_slug is null or copy.area_slug = area.slug)
where destino.division_area_id = area.id
  and destino.slug = any(copy.slugs)
  and destino.frase_corta is null;
