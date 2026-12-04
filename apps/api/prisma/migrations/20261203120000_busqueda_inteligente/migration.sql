-- RF-02: búsqueda inteligente del catálogo.
--
-- pg_trgm (contrib, "trusted" desde PostgreSQL 13) compara por trigramas para
-- tolerar errores de tipeo ("sila" encuentra "Silla").
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Texto normalizado para comparar como suena en español: sin tildes ni
-- mayúsculas, z = s, v = b, sin h y ll = y ("meza" encuentra "Mesa",
-- "siya" encuentra "Silla", "amaca" encuentra "Hamaca"). La API aplica la misma
-- regla a lo que escribe el comprador (services/catalog-search.ts).
CREATE FUNCTION "tk_search_fold"(input text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS $$
  SELECT translate(replace(tk_search_normalize(input), 'll', 'y'), 'zvh', 'sb')
$$;
