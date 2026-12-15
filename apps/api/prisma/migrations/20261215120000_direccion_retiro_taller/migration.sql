-- La semilla dejó la dirección de retiro con marcadores de la maqueta
-- ("[TU DIRECCIÓN], [COMUNA] · [HORARIO DE RETIRO]") y los correos la mostraban
-- así. Se reemplaza por el taller real, en la configuración y en los pedidos que
-- ya la copiaron. Solo toca textos que aún tienen marcadores o el texto por
-- defecto anterior: una dirección escrita en el panel se respeta.
UPDATE "settings"
SET "pickup_details" = 'Pueblo Nuevo, Pasaje 4. 01695, Temuco · Lunes a viernes, 09:00 a 18:00 hrs.'
WHERE "pickup_details" LIKE '%[TU DIRECCI%'
   OR "pickup_details" LIKE '%[HORARIO DE RETIRO]%';

UPDATE "orders"
SET "pickup_details" = 'Pueblo Nuevo, Pasaje 4. 01695, Temuco · Lunes a viernes, 09:00 a 18:00 hrs.'
WHERE "pickup_details" LIKE '%[TU DIRECCI%'
   OR "pickup_details" LIKE '%[HORARIO DE RETIRO]%'
   OR "pickup_details" = 'Taller Total Kids (dirección y horario por confirmar)';
