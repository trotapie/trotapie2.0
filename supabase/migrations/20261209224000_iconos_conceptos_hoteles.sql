-- Add icons for the public concepts without overwriting existing catalog artwork.
update public.conceptos c set icono = i.icono
from (values
  ('solo_adultos', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2 9 3-2v10m-3 0h6m10-5h5m-2.5-2.5v5"/><rect x="10" y="7" width="5" height="5" rx="2.5"/><rect x="10" y="12" width="5" height="5" rx="2.5"/></svg>'),
  ('proxima_apertura', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-9 3v3l2 1"/></svg>')
) as i(clave, icono)
where c.clave_insignia = i.clave and nullif(btrim(c.icono), '') is null;
