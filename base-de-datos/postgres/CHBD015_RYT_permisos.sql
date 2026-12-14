-- Propiedad: Asociación Civil Castillo de Chancay
-- Ruc: 20601172420
-- Desarrollado por: David Coragua
-- Versión: V1.0

-- =====================================================================
--  CHBD015_RYT · permisos de mínimo privilegio (EST-DAT-001 sección 14, A01)
--    chbd015_ryt_owner    dueño de los objetos (solo el DBA lo usa para desplegar)
--    chbd015_ryt_app      la aplicación: lee, inserta y actualiza; NUNCA borra (eliminado lógico con FLG_ACTIVO)
--                         y la auditoría solo se anexa (sin UPDATE)
--    chbd015_ryt_lectura  Data Analítica: solo las vistas VW, nunca las tablas TB
--  {E} = entorno (DE, QA o PR)
-- =====================================================================
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO chbd015_ryt_app, chbd015_ryt_lectura;

GRANT SELECT, INSERT, UPDATE ON
    "TB_{E}_CHBD015_VISITANTE", "TB_{E}_CHBD015_PUNTO_ACCESO", "TB_{E}_CHBD015_DISPOSITIVO", "TB_{E}_CHBD015_VISITA",
    "TB_{E}_CHBD015_CONSENTIMIENTO", "TB_{E}_CHBD015_USUARIO", "TB_{E}_CHBD015_SESION"
TO chbd015_ryt_app;
GRANT SELECT, INSERT ON "TB_{E}_CHBD015_AUDITORIA" TO chbd015_ryt_app;
GRANT SELECT ON "VW_{E}_CHBD015_REGISTRO_VISITA" TO chbd015_ryt_app, chbd015_ryt_lectura;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO chbd015_ryt_app;
REVOKE DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM chbd015_ryt_app, chbd015_ryt_lectura;
