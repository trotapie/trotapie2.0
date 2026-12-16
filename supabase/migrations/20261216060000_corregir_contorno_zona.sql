-- Actualiza también las instalaciones que recibieron el validador con area(polygon).
-- La restricción existente conserva su referencia a esta función.
create or replace function public.contorno_zona_valido(p jsonb) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare
  punto jsonb;
  anterior jsonb;
  doble_area numeric := 0;
  lados lseg[] := '{}';
  n int;
begin
  if jsonb_typeof(p) <> 'array' then return false; end if;
  n := jsonb_array_length(p);
  if n not between 3 and 500 then return false; end if;
  if (select count(distinct value) from jsonb_array_elements(p)) <> n then return false; end if;
  for punto in select value from jsonb_array_elements(p) loop
    if jsonb_typeof(punto) <> 'array' then return false; end if;
    if jsonb_array_length(punto) <> 2 or jsonb_typeof(punto->0) <> 'number'
      or jsonb_typeof(punto->1) <> 'number'
      or abs((punto->>0)::numeric) > 90 or abs((punto->>1)::numeric) > 180
    then return false; end if;
  end loop;

  -- Fórmula del cordón: basta comprobar que la superficie no sea cero.
  anterior := p -> -1;
  for punto in select value from jsonb_array_elements(p) loop
    doble_area := doble_area + (anterior->>0)::numeric * (punto->>1)::numeric
      - (anterior->>1)::numeric * (punto->>0)::numeric;
    lados := array_append(lados, lseg(point((anterior->>0)::float8,(anterior->>1)::float8),
      point((punto->>0)::float8,(punto->>1)::float8)));
    anterior := punto;
  end loop;
  for i in 1..n loop
    for j in i+2..n loop
      if not (i = 1 and j = n) and lados[i] ?# lados[j] then return false; end if;
    end loop;
  end loop;
  return doble_area <> 0;
end;
$$;
