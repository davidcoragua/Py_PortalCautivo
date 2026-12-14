/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Piezas visuales compartidas: variación (▲ ▼), mapa de calor por antena y sus botones «Por hora / Por día». */
import type { Antenas, Antena } from "./api";
import { usePanel, useDibujo } from "./contexto";
import { DIAS, DIAS_LARGO, LUNES_A_DOMINGO, rangoHora } from "./formato";
import { mapaCalor } from "./graficos";

/** Variación contra el periodo anterior: ▲ 12% · ▼ 3% · = · nuevo */
export function Delta({ actual, previo }: { actual: number; previo: number }) {
  if (!previo && !actual) return <span className="delta igual">=</span>;
  if (!previo) return <span className="delta sube">nuevo</span>;
  const p = Math.round(((actual - previo) / previo) * 100);
  const cls = p > 0 ? "sube" : p < 0 ? "baja" : "igual";
  return <span className={`delta ${cls}`}>{p > 0 ? "▲" : p < 0 ? "▼" : "="} {Math.abs(p)}%</span>;
}

export const nombreAntena = (a: Antena) => a.nombre || `Sin nombre (${a.mac.slice(-5)})`;

/** Mapa de calor antena × hora (o × día). También se usa en Inicio. */
export function MapaCalor({ id, datos }: { id: string; datos: Antenas | null }) {
  const { calor } = usePanel();
  const ref = useDibujo((cont) => {
    if (!datos) return;
    const filas = datos.antenas.filter((a) => a.visitas);
    if (calor === "horas") {
      const horas = Array.from({ length: 24 }, (_, h) => h);
      mapaCalor(cont, filas.map((a) => ({ nombre: nombreAntena(a), valores: a.horas })),
        horas.map((h) => `${h}h`), { titulos: horas.map(rangoHora) });
    } else {
      mapaCalor(cont, filas.map((a) => ({ nombre: nombreAntena(a), valores: LUNES_A_DOMINGO.map((i) => a.semana[i]) })),
        LUNES_A_DOMINGO.map((i) => DIAS[i]), { titulos: LUNES_A_DOMINGO.map((i) => DIAS_LARGO[i]) });
    }
  }, [datos, calor]);
  return <div className="calor-wrap" id={id} ref={ref}></div>;
}

/** Botones «Por hora / Por día»: los de Inicio y Antenas van sincronizados. */
export function BotonesCalor() {
  const { calor, setCalor } = usePanel();
  return (
    <div className="seg" role="group" aria-label="Ver por">
      <button className={`chip${calor === "horas" ? " activo" : ""}`} type="button" onClick={() => setCalor("horas")}>Por hora</button>
      <button className={`chip${calor === "semana" ? " activo" : ""}`} type="button" onClick={() => setCalor("semana")}>Por día</button>
    </div>
  );
}
