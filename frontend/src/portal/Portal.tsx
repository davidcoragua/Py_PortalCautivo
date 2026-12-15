/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* =========================================================
   Portal Cautivo «El Rey Invita» · El Castillo de Chancay
   Galería de fondo, registro en 4 pasos con validación en vivo,
   puerta del castillo y confeti al conectarse.
   ========================================================= */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";

/* ---------- CONFIGURACIÓN ---------- */
const CONFIG = {
  // Registro del visitante (portal/views.py → portal/registro.py)
  submitUrl: "/api/registro",
  // A dónde ir tras conectarse si el controlador no envía ?url=
  redirectUrl: "https://www.google.com",
  // Segundos antes de redirigir automáticamente (0 = no redirigir)
  redirectSeconds: 10,
};

const raiz = document.getElementById("raiz") as HTMLElement;
const LOGO = raiz.dataset.logo || "";
const FOTOS = (raiz.dataset.fotos || "").split(" ").filter(Boolean);
const FOTOS_HD = (raiz.dataset.fotosHd || "").split(" ").filter(Boolean);
const LEYENDAS = ["El Castillo de Chancay", "Atardecer desde el barco", "La Torre del Reloj", "Miradores frente al Pacífico",
  "El Salón de los Frescos", "La gran entrada del castillo"];
const params = Object.fromEntries(new URLSearchParams(location.search));

const vibrate = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* sin vibración */ } };

/* =========================================================
   Validaciones
   ========================================================= */
const NAME_RE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]{2,}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const DOMAINS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "icloud.com", "live.com", "yahoo.es", "outlook.es", "hotmail.es"];

type TipoDoc = "DNI" | "CE" | "PAS";
const docRules: Record<TipoDoc, { label: string; max: number; mode: "numeric" | "text"; re: RegExp; msg: string }> = {
  DNI: { label: "Número de DNI", max: 8, mode: "numeric", re: /^\d{8}$/, msg: "El DNI tiene 8 dígitos" },
  CE: { label: "Carné de extranjería", max: 12, mode: "numeric", re: /^\d{9,12}$/, msg: "Ingresa entre 9 y 12 dígitos" },
  PAS: { label: "Número de pasaporte", max: 12, mode: "text", re: /^[A-Za-z0-9]{6,12}$/, msg: "Entre 6 y 12 letras o números" },
};
const limpiarDoc = (tipo: TipoDoc, v: string) => tipo === "PAS" ? v.replace(/[^a-z0-9]/gi, "").toUpperCase() : v.replace(/\D/g, "");

type Campo = "nombre" | "apellido" | "documento" | "correo" | "celular";
interface Valores {
  nombre: string; apellido: string; tipoDoc: TipoDoc; documento: string; correo: string; prefijo: string; celular: string;
  origen: string; region: string; pais: string; terminos: boolean; promos: boolean;
}
const validar = (v: Valores): Record<Campo, (x: string) => string> => ({
  nombre: (x) => NAME_RE.test(x.trim()) ? "" : (x.trim() ? "Usa solo letras, por favor" : "¿Cómo te llamas?"),
  apellido: (x) => NAME_RE.test(x.trim()) ? "" : (x.trim() ? "Usa solo letras, por favor" : "Tu apellido, noble visitante"),
  documento: (x) => {
    const r = docRules[v.tipoDoc];
    if (!x) return "Necesitamos tu documento para abrir la puerta";
    return r.re.test(x) ? "" : r.msg;
  },
  correo: (x) => !x ? "Escribe tu correo" : EMAIL_RE.test(x.trim()) ? "" : "Ese correo no parece válido",
  celular: (x) => {
    const d = x.replace(/\D/g, "");
    if (!d) return "Escribe tu número de celular";
    if (v.prefijo === "+51") return /^9\d{8}$/.test(d) ? "" : "En Perú son 9 dígitos y empieza con 9";
    if (v.prefijo === "other") return /^\d{8,15}$/.test(d) ? "" : "Incluye el código de tu país (solo números)";
    return /^\d{6,14}$/.test(d) ? "" : "Revisa el número";
  },
});

function lev(a: string, b: string) {
  const m: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}
/** ¿Quisiste decir…? para dominios de correo mal escritos. */
function sugerirCorreo(valor: string): string | null {
  const v = valor.trim().toLowerCase();
  const at = v.lastIndexOf("@");
  if (at < 1) return null;
  const domain = v.slice(at + 1);
  if (!domain || DOMAINS.includes(domain)) return null;
  let best: string | null = null, bestD = 3;
  DOMAINS.forEach((d) => { const dist = lev(domain, d); if (dist < bestD) { bestD = dist; best = d; } });
  return best ? v.slice(0, at + 1) + best : null;
}

const TIPS = [
  ["🌅 Tip del castillo", "El mejor atardecer se ve desde la cubierta del barco. ¡No te lo pierdas!"],
  ["🕰️ ¿Sabías que…?", "La Torre del Reloj está inspirada en el Big Ben de Londres."],
  ["🎨 Tip del castillo", "Levanta la mirada en el Salón de los Frescos: cada bóveda cuenta una historia."],
  ["📸 Reto del día", "Tómate una foto con los caballeros de la entrada y etiquétanos."],
  ["🌊 Tip del castillo", "Baja a los miradores frente al mar y siente la brisa del Pacífico."],
];
const PREFIJOS = [["+51", "🇵🇪 +51"], ["+54", "🇦🇷 +54"], ["+591", "🇧🇴 +591"], ["+55", "🇧🇷 +55"], ["+56", "🇨🇱 +56"], ["+57", "🇨🇴 +57"],
  ["+593", "🇪🇨 +593"], ["+34", "🇪🇸 +34"], ["+1", "🇺🇸 +1"], ["+52", "🇲🇽 +52"], ["+58", "🇻🇪 +58"], ["+598", "🇺🇾 +598"],
  ["+595", "🇵🇾 +595"], ["other", "🌍 Otro"]];
const ORIGENES = [["Chancay", "🏰", "Chancay"], ["Huaral", "🌾", "Huaral"], ["Huacho", "🌊", "Huacho"], ["Lima", "🏙️", "Lima"],
  ["region", "🗺️", "Otra región"], ["pais", "✈️", "Otro país"]];
const REGIONES = ["Amazonas", "Áncash", "Apurímac", "Arequipa", "Ayacucho", "Cajamarca", "Callao", "Cusco", "Huancavelica", "Huánuco", "Ica",
  "Junín", "La Libertad", "Lambayeque", "Lima Provincias", "Loreto", "Madre de Dios", "Moquegua", "Pasco", "Piura", "Puno", "San Martín",
  "Tacna", "Tumbes", "Ucayali"];
const PAISES = ["Argentina", "Bolivia", "Brasil", "Canadá", "Chile", "China", "Colombia", "Ecuador", "España", "Estados Unidos", "Francia",
  "Alemania", "Italia", "Japón", "México", "Paraguay", "Reino Unido", "Uruguay", "Venezuela"];

interface EstadoCampo { valido: boolean; invalido: boolean; error: string }
const SIN_ESTADO: EstadoCampo = { valido: false, invalido: false, error: "" };

export default function Portal() {
  /* =========================================================
     Galería de fondo
     ========================================================= */
  const [slide, setSlide] = useState(0);
  const [hd, setHd] = useState<Record<number, "loading" | "ok" | "none">>({});
  const [leyenda, setLeyenda] = useState({ texto: LEYENDAS[0], opacidad: 1 });
  const temporizador = useRef<number>(undefined);
  // Carga la versión 4K solo en pantallas grandes; en celulares basta la normal
  const pantallaGrande = useRef(matchMedia("(min-width: 1200px)").matches
    && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  const cargarHd = useCallback((i: number) => {
    if (!pantallaGrande.current || !FOTOS.length) return;
    const n = (i + FOTOS.length) % FOTOS.length;
    const src = FOTOS_HD[n];
    if (!src) return;
    setHd((h) => {
      if (h[n]) return h;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const listo = () => setHd((x) => ({ ...x, [n]: "ok" }));
        img.decode ? img.decode().then(listo, listo) : listo();
      };
      img.onerror = () => setHd((x) => ({ ...x, [n]: "none" }));
      img.src = src;
      return { ...h, [n]: "loading" };
    });
  }, []);
  const mostrarSlide = useCallback((i: number) => {
    const n = (i + FOTOS.length) % (FOTOS.length || 1);
    cargarHd(n);
    cargarHd(n + 1);
    setSlide(n);
    setLeyenda((l) => ({ ...l, opacidad: 0 }));
    setTimeout(() => setLeyenda({ texto: LEYENDAS[n], opacidad: 1 }), 300);
  }, [cargarHd]);
  const slideRef = useRef(0);
  slideRef.current = slide;
  const reiniciarSlides = useCallback(() => {
    clearInterval(temporizador.current);
    temporizador.current = window.setInterval(() => mostrarSlide(slideRef.current + 1), 6000);
  }, [mostrarSlide]);
  useEffect(() => {
    cargarHd(0);
    cargarHd(1);
    reiniciarSlides();
    return () => clearInterval(temporizador.current);
  }, [cargarHd, reiniciarSlides]);

  /* =========================================================
     Formulario
     ========================================================= */
  const [v, setV] = useState<Valores>({ nombre: "", apellido: "", tipoDoc: "DNI", documento: "", correo: "", prefijo: "+51", celular: "",
    origen: "", region: "", pais: "", terminos: false, promos: true });
  const [campos, setCampos] = useState<Record<Campo, EstadoCampo>>({
    nombre: SIN_ESTADO, apellido: SIN_ESTADO, documento: SIN_ESTADO, correo: SIN_ESTADO, celular: SIN_ESTADO });
  const [sugerencia, setSugerencia] = useState<string | null>(null);
  const [origenError, setOrigenError] = useState("");
  const [terminosError, setTerminosError] = useState("");
  const [paso, setPaso] = useState(0);
  const [atras, setAtras] = useState(false);
  const [saludoNombre, setSaludoNombre] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [puerta, setPuerta] = useState("");
  const [fin, setFin] = useState({ nombre: "viajero", lead: "Ya estás conectado a «El Rey Invita». Disfruta tu visita.",
    tip: null as string[] | null, destino: CONFIG.redirectUrl, mensaje: "" });

  const form = useRef<HTMLFormElement>(null);
  const pasos = useRef<(HTMLElement | null)[]>([]);
  const refs = {
    nombre: useRef<HTMLInputElement>(null), apellido: useRef<HTMLInputElement>(null), documento: useRef<HTMLInputElement>(null),
    correo: useRef<HTMLInputElement>(null), celular: useRef<HTMLInputElement>(null),
  };
  const region = useRef<HTMLSelectElement>(null);
  const pais = useRef<HTMLInputElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  const checkTerminos = useRef<HTMLLabelElement>(null);
  const botonEnviar = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLElement>(null);
  const confeti = useRef<HTMLCanvasElement>(null);
  const terminos = useRef<HTMLDialogElement>(null);

  // Sacudida: se reinicia la animación aunque React vuelva a escribir las clases del campo
  const porSacudir = useRef<HTMLElement[]>([]);
  const reiniciarSacudida = (el: HTMLElement) => { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); };
  const shake = (el: HTMLElement | null | undefined) => {
    if (!el) return;
    reiniciarSacudida(el);
    porSacudir.current.push(el);
    vibrate([30, 40, 30]);
  };
  useLayoutEffect(() => {
    porSacudir.current.splice(0).forEach(reiniciarSacudida);
  });

  const reglas = validar(v);
  const fijarEstado = (campo: Campo, error: string, mostrar: boolean) => {
    const valido = !error;
    setCampos((c) => {
      const antes = c[campo];
      const nuevo = mostrar ? { valido, invalido: !valido, error }
        : valido ? { valido, invalido: false, error: "" } : { ...antes, valido };
      return { ...c, [campo]: nuevo };
    });
    return valido;
  };
  const cambiar = <K extends keyof Valores>(k: K, valor: Valores[K]) => setV((x) => ({ ...x, [k]: valor }));
  // Validación en vivo (muestra el error solo después de salir del campo)
  const alEscribir = (campo: Campo, valor: string, reglasNuevas = reglas) => {
    fijarEstado(campo, reglasNuevas[campo](valor), campos[campo].invalido);
  };
  const alSalir = (campo: Campo, valor: string) => { if (valor) fijarEstado(campo, reglas[campo](valor), true); };
  const capitalizar = (t: string) => t.trim().replace(/\s+/g, " ").toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase());

  const propsCampo = (campo: Campo) => ({
    ref: refs[campo],
    "aria-invalid": campos[campo].invalido ? true : undefined,
  });
  const claseCampo = (campo: Campo, extra = "") =>
    ["field", extra, campos[campo].valido && "is-valid", campos[campo].invalido && "is-invalid"].filter(Boolean).join(" ");
  const campoDe = (el: HTMLElement | null) => el?.closest<HTMLElement>(".field");

  /* ---------- Documento ---------- */
  const regla = docRules[v.tipoDoc];
  const cambiarTipoDoc = (tipo: TipoDoc) => {
    const doc = limpiarDoc(tipo, v.documento).slice(0, docRules[tipo].max);
    const nuevas = validar({ ...v, tipoDoc: tipo });
    setV((x) => ({ ...x, tipoDoc: tipo, documento: doc }));
    if (doc) fijarEstado("documento", nuevas.documento(doc), true);
    refs.documento.current?.focus();
  };
  const cambiarDocumento = (valor: string) => {
    const doc = limpiarDoc(v.tipoDoc, valor);
    cambiar("documento", doc);
    alEscribir("documento", doc);
    if (v.tipoDoc === "DNI" && doc.length === 8 && !reglas.documento(doc)) {
      fijarEstado("documento", "", true);
      vibrate(15);
    }
  };

  /* ---------- Celular ---------- */
  const cambiarPrefijo = (prefijo: string) => {
    const nuevas = validar({ ...v, prefijo });
    cambiar("prefijo", prefijo);
    if (v.celular) fijarEstado("celular", nuevas.celular(v.celular), true);
    refs.celular.current?.focus();
  };

  /* ---------- Procedencia ---------- */
  const elegirOrigen = (o: string) => {
    cambiar("origen", o);
    setOrigenError("");
    chips.current?.classList.remove("shake");
    vibrate(12);
    if (o === "pais") setTimeout(() => pais.current?.focus(), 50);
  };
  const valorOrigen = () => v.origen === "region" ? v.region || "" : v.origen === "pais" ? v.pais.trim() : v.origen || "";
  // local = Chancay/Huaral/Huacho/Lima · region = otra región del Perú · pais = extranjero
  const tipoOrigen = () => (v.origen === "region" || v.origen === "pais") ? v.origen : "local";

  /* =========================================================
     Navegación entre pasos
     ========================================================= */
  const validarPaso = (n: number) => {
    let ok = true;
    let primero: HTMLElement | null = null;
    const revisar = (campo: Campo) => {
      const el = refs[campo].current;
      const valor = v[campo];
      if (!fijarEstado(campo, reglas[campo](valor), true)) { ok = false; primero = primero || el; }
    };
    if (n === 1) { revisar("nombre"); revisar("apellido"); }
    if (n === 2) revisar("documento");
    if (n === 3) { revisar("correo"); revisar("celular"); }
    if (n === 4) {
      const o = v.origen;
      if (!o) { setOrigenError("Elige de dónde nos visitas"); shake(chips.current); ok = false; }
      else if (!valorOrigen()) {
        setOrigenError(o === "region" ? "Selecciona tu región" : "Escribe tu país");
        ok = false; primero = o === "region" ? region.current : pais.current;
      } else setOrigenError("");
      if (!v.terminos) { setTerminosError("Debes aceptar los términos para conectarte"); if (ok) shake(checkTerminos.current); ok = false; }
      else setTerminosError("");
    }
    if (primero) { shake(campoDe(primero)); (primero as HTMLElement).focus(); }
    return ok;
  };

  const irA = (n: number, back = false) => {
    setPaso(n);
    setAtras(back);
    // Saludo personalizado
    setSaludoNombre(v.nombre.trim().split(" ")[0]);
    // Foco al primer campo del paso
    const sig = pasos.current[n];
    const primero = sig?.querySelector<HTMLElement>("input:not([type=radio]):not([type=checkbox]), select");
    if (primero && n > 0 && n < 4) setTimeout(() => primero.focus({ preventScroll: true }), 350);
    if (window.innerWidth < 900) card.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const siguiente = () => { if (paso === 0 || validarPaso(paso)) { vibrate(10); irA(paso + 1); } };

  // Enter avanza al siguiente campo / paso
  const alTeclear = (e: KeyboardEvent<HTMLFormElement>) => {
    const t = e.target as HTMLElement;
    if (e.key !== "Enter" || t.tagName === "BUTTON" || t.tagName === "A") return;
    if (paso >= 4) return; // en el último paso, Enter envía
    e.preventDefault();
    const fields = [...(pasos.current[paso]?.querySelectorAll<HTMLElement>("input:not([type=radio]):not([type=checkbox])") || [])];
    const i = fields.indexOf(t);
    if (i > -1 && i < fields.length - 1) fields[i + 1].focus();
    else siguiente();
  };

  /* =========================================================
     Envío
     ========================================================= */
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (paso !== 4 || !validarPaso(4)) return;
    setEnviando(true);
    const data = {
      nombre: v.nombre.trim(),
      apellido: v.apellido.trim(),
      tipoDocumento: v.tipoDoc,
      documento: v.documento.trim(),
      correo: v.correo.trim().toLowerCase(),
      celular: (v.prefijo === "other" ? "+" : v.prefijo) + v.celular.replace(/\D/g, ""),
      procedenciaTipo: tipoOrigen(),
      procedencia: valorOrigen(),
      aceptaTerminos: true,
      aceptaPromociones: v.promos,
      // Parámetros que UniFi agrega a la dirección del portal
      dispositivo: { mac: params.id || null, ap: params.ap || null, ssid: params.ssid || null },
    };
    let out: { ok?: boolean; error?: string; minutos?: number } | null = null;
    try {
      const res = await fetch(CONFIG.submitUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      try { out = await res.json(); } catch { /* sin cuerpo */ }
      if (!res.ok || !out || !out.ok) throw Object.assign(new Error((out && out.error) || "HTTP " + res.status), { userMessage: out?.error });
      celebrar(data.nombre, out);
    } catch (err) {
      console.error(err);
      setEnviando(false);
      setTerminosError((err as { userMessage?: string }).userMessage || "Uy, el puente se atascó. Revisa tu señal e inténtalo otra vez.");
      shake(botonEnviar.current);
    }
  };

  /* =========================================================
     Celebración final
     ========================================================= */
  const celebrar = (nombre: string, out: { minutos?: number }) => {
    let lead = "Ya estás conectado a «El Rey Invita». Disfruta tu visita.";
    if (out.minutos) {
      const m = out.minutos, txt = m >= 60 ? `${Math.round(m / 60 * 10) / 10} horas` : `${m} minutos`;
      lead = `Ya estás conectado a «El Rey Invita» por ${txt}. ¡Disfruta tu visita!`;
    }
    const wanted = params.url || "";
    const destino = /^https?:\/\//i.test(wanted) ? wanted : CONFIG.redirectUrl;
    setFin({ nombre: nombre.split(" ")[0], lead, tip: TIPS[Math.floor(Math.random() * TIPS.length)], destino, mensaje: "" });

    setPuerta("is-closing");
    vibrate([20, 60, 20]);
    setTimeout(() => {
      irA(5);
      setPuerta("is-opening");
      lanzarConfeti();
      vibrate([40, 30, 80]);
      setTimeout(() => setPuerta(""), 1300);
      redirigir(destino);
    }, 650);
  };

  const redirigir = (destino: string) => {
    let s = CONFIG.redirectSeconds;
    if (!s) return;
    const tick = () => {
      setFin((f) => ({ ...f, mensaje: `Te llevaremos a internet en ${s} s…` }));
      if (s-- <= 0) { location.href = destino; return; }
      setTimeout(tick, 1000);
    };
    tick();
  };

  /* ---------- Confeti ---------- */
  const lanzarConfeti = () => {
    const cv = confeti.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const colors = ["#d4a640", "#7a4a1f", "#d32f2f", "#ffffff", "#2fc0d2", "#f1cd6e"];
    const parts = Array.from({ length: 160 }, () => ({
      x: innerWidth / 2 + (Math.random() - .5) * 120,
      y: innerHeight * .45,
      vx: (Math.random() - .5) * 14,
      vy: -Math.random() * 15 - 5,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
      c: colors[(Math.random() * colors.length) | 0],
    }));
    const start = performance.now();
    const frame = (now: number) => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts.forEach((p) => {
        p.vy += .38; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.cos(p.r * 2));
        ctx.restore();
      });
      if (now - start < 4000) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    frame(start);
  };

  /* ---------- Términos ---------- */
  const abrirTerminos = (e: React.MouseEvent) => {
    e.preventDefault();
    const d = terminos.current;
    if (d?.showModal) d.showModal(); else if (d) alert(d.innerText);
  };

  const clasePaso = (n: number, extra = "") =>
    ["step", extra, paso === n && "is-active", paso === n && atras && "is-back"].filter(Boolean).join(" ");
  const saludo = saludoNombre ? `¡Un gusto, ${saludoNombre}!` : "¡Un gusto!";
  const errorDe = (campo: Campo) => <p className="field__error" aria-live="polite">{campos[campo].error}</p>;
  const nav = (
    <div className="nav">
      <button type="button" className="btn btn--ghost" aria-label="Volver" onClick={() => irA(paso - 1, true)}>←</button>
      <button type="button" className="btn btn--primary" onClick={siguiente}>Continuar</button>
    </div>
  );

  return <>
    {/* ====== Fondo: galería con efecto Ken Burns (versión 4K opcional en pantallas grandes) ====== */}
    <div className="bg" aria-hidden="true">
      {FOTOS.map((f, i) => (
        <div key={f} className={["bg__slide", i === slide && "is-active", hd[i] === "ok" && "is-hd"].filter(Boolean).join(" ")}
          style={{ backgroundImage: `url('${f}')`, ...(hd[i] === "ok" ? { "--hd": `url("${FOTOS_HD[i]}")` } : {}) } as CSSProperties}></div>
      ))}
      <div className="bg__shade"></div>
    </div>

    <div className="layout">
      {/* ====== Lado visual (escritorio) / cabecera (móvil) ====== */}
      <header className="hero">
        <div className="hero__wifi" aria-hidden="true">
          <span></span><span></span><span></span><i></i>
        </div>
        <p className="hero__eyebrow">WiFi «El Rey Invita»</p>
        <h1 className="hero__title">Conéctate y comparte<br />la magia del castillo</h1>
        <p className="hero__caption" id="caption" style={{ opacity: leyenda.opacidad }}>{leyenda.texto}</p>
        <div className="hero__dots" id="dots" aria-hidden="true">
          {FOTOS.map((f, i) => (
            <button key={f} type="button" tabIndex={-1} className={i === slide ? "is-active" : undefined}
              onClick={() => { mostrarSlide(i); reiniciarSlides(); }}></button>
          ))}
        </div>
      </header>

      {/* ====== Tarjeta de pergamino ====== */}
      <main className="card" id="card" ref={card}>
        {/* Almenas = barra de progreso */}
        <div className="battlements" id="battlements" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={["merlon", (i < paso - 1 || paso === 5) && "is-done", i === paso - 1 && paso < 5 && "is-current"].filter(Boolean).join(" ")}></span>
          ))}
          <div className="flag" id="flag" style={{ left: `${Math.min(Math.max(paso - 1, 0), 3) * 44 + 4}px`, opacity: paso === 0 ? 0 : 1 }}>
            <svg viewBox="0 0 30 20"><rect width="10" height="20" fill="#d32f2f" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#d32f2f" /></svg>
          </div>
        </div>

        <form id="portal" noValidate autoComplete="on" ref={form} onSubmit={enviar} onKeyDown={alTeclear}>

          {/* PASO 0 · Bienvenida */}
          <section className={clasePaso(0)} data-step="0" ref={(el) => { pasos.current[0] = el; }}>
            <img className="logo" src={LOGO} alt="El Castillo de Chancay" width="140" height="140" />
            <h2 className="step__title">¡Bienvenido, viajero!</h2>
            <p className="step__lead">¡El Rey invita el WiFi! Las puertas del castillo están a punto de abrirse. Solo necesitamos conocerte un poquito.</p>
            <ul className="perks">
              <li><span>⚡</span> Internet gratis durante tu visita</li>
              <li><span>⏱️</span> Te toma menos de 30 segundos</li>
              <li><span>🎁</span> Promos y eventos exclusivos</li>
            </ul>
            <button type="button" className="btn btn--primary btn--big" onClick={siguiente}>
              Comenzar la aventura <span className="btn__icon">⚔️</span>
            </button>
          </section>

          {/* PASO 1 · Nombre */}
          <section className={clasePaso(1)} data-step="1" aria-labelledby="t1" ref={(el) => { pasos.current[1] = el; }}>
            <p className="step__count">Paso 1 de 4</p>
            <h2 className="step__title" id="t1">¿Quién llega al castillo?</h2>
            <p className="step__lead">El guardia necesita anunciar tu llegada.</p>
            {(["nombre", "apellido"] as const).map((c) => (
              <div className={claseCampo(c)} key={c}>
                <input id={c} name={c} type="text" placeholder=" " autoComplete={c === "nombre" ? "given-name" : "family-name"} autoCapitalize="words"
                  maxLength={c === "nombre" ? 40 : 60} required value={v[c]} {...propsCampo(c)}
                  onChange={(e) => { cambiar(c, e.target.value); alEscribir(c, e.target.value); }}
                  onBlur={(e) => { const t = capitalizar(e.target.value); cambiar(c, t); alSalir(c, e.target.value); }} />
                <label htmlFor={c}>{c === "nombre" ? "Nombre" : "Apellido"}</label>
                <span className="field__ok" aria-hidden="true">✓</span>
                {errorDe(c)}
              </div>
            ))}
            {nav}
          </section>

          {/* PASO 2 · Documento */}
          <section className={clasePaso(2)} data-step="2" aria-labelledby="t2" ref={(el) => { pasos.current[2] = el; }}>
            <p className="step__count">Paso 2 de 4</p>
            <h2 className="step__title" id="t2"><span data-name-greet>{saludo}</span> Tu sello real</h2>
            <p className="step__lead">Tu documento es tu llave de acceso al reino.</p>
            <div className="segmented" role="radiogroup" aria-label="Tipo de documento">
              {([["DNI", "DNI"], ["CE", "Carné Ext."], ["PAS", "Pasaporte"]] as const).map(([valor, txt]) => (
                <label key={valor}><input type="radio" name="tipoDoc" value={valor} checked={v.tipoDoc === valor} onChange={() => cambiarTipoDoc(valor)} /><span>{txt}</span></label>
              ))}
            </div>
            <div className={claseCampo("documento")}>
              <input id="dni" name="documento" type="text" inputMode={regla.mode} placeholder=" " maxLength={regla.max} autoComplete="off" required
                value={v.documento} {...propsCampo("documento")} onChange={(e) => cambiarDocumento(e.target.value)}
                onBlur={(e) => alSalir("documento", e.target.value)} />
              <label htmlFor="dni" id="dniLabel">{regla.label}</label>
              <span className="field__ok" aria-hidden="true">✓</span>
              <span className="field__counter" id="dniCounter">{v.documento.length}/{regla.max}</span>
              {errorDe("documento")}
            </div>
            {nav}
          </section>

          {/* PASO 3 · Contacto */}
          <section className={clasePaso(3)} data-step="3" aria-labelledby="t3" ref={(el) => { pasos.current[3] = el; }}>
            <p className="step__count">Paso 3 de 4</p>
            <h2 className="step__title" id="t3">¿Cómo te enviamos noticias del reino?</h2>
            <p className="step__lead">Prometemos no enviar palomas mensajeras a medianoche. 🕊️</p>

            <div className={claseCampo("correo")}>
              <input id="correo" name="correo" type="email" inputMode="email" placeholder=" " autoComplete="email" autoCapitalize="off" spellCheck={false}
                maxLength={80} required value={v.correo} {...propsCampo("correo")}
                onChange={(e) => { cambiar("correo", e.target.value); alEscribir("correo", e.target.value); if (sugerencia) setSugerencia(sugerirCorreo(e.target.value)); }}
                onBlur={(e) => { setSugerencia(sugerirCorreo(e.target.value)); alSalir("correo", e.target.value); }} />
              <label htmlFor="correo">Correo electrónico</label>
              <span className="field__ok" aria-hidden="true">✓</span>
              {errorDe("correo")}
              <button type="button" className="suggest" id="emailSuggest" hidden={!sugerencia} onClick={() => {
                if (!sugerencia) return;
                cambiar("correo", sugerencia);
                setSugerencia(null);
                fijarEstado("correo", reglas.correo(sugerencia), true);
                vibrate(15);
              }}>¿Quisiste decir <b>{sugerencia}</b>?</button>
            </div>

            <div className={claseCampo("celular", "field--phone")}>
              <select id="prefijo" name="prefijo" aria-label="Código de país" value={v.prefijo} onChange={(e) => cambiarPrefijo(e.target.value)}>
                {PREFIJOS.map(([valor, txt]) => <option key={valor} value={valor}>{txt}</option>)}
              </select>
              <div className="field__inner">
                <input id="celular" name="celular" type="tel" inputMode="tel" placeholder=" " autoComplete="tel-national" maxLength={15} required
                  value={v.celular} {...propsCampo("celular")}
                  onChange={(e) => { const c = e.target.value.replace(/[^\d ]/g, ""); cambiar("celular", c); alEscribir("celular", c); }}
                  onBlur={(e) => alSalir("celular", e.target.value)} />
                <label htmlFor="celular">{v.prefijo === "other" ? "Código de país + número" : "Celular"}</label>
                <span className="field__ok" aria-hidden="true">✓</span>
              </div>
              {errorDe("celular")}
            </div>
            {nav}
          </section>

          {/* PASO 4 · Procedencia */}
          <section className={clasePaso(4)} data-step="4" aria-labelledby="t4" ref={(el) => { pasos.current[4] = el; }}>
            <p className="step__count">Paso 4 de 4 · ¡último!</p>
            <h2 className="step__title" id="t4">¿De dónde nos visitas?</h2>
            <p className="step__lead">Marca tu punto de partida en el mapa del reino.</p>

            <div className="chips" role="radiogroup" aria-label="Procedencia" ref={chips}>
              {ORIGENES.map(([valor, ico, txt]) => (
                <label className="chip" key={valor}><input type="radio" name="origen" value={valor} checked={v.origen === valor}
                  onChange={() => elegirOrigen(valor)} /><span><b>{ico}</b>{txt}</span></label>
              ))}
            </div>

            <div className="field reveal" id="regionWrap" hidden={v.origen !== "region"}>
              <select id="region" name="region" ref={region} value={v.region} onChange={(e) => { cambiar("region", e.target.value); setOrigenError(""); }}>
                <option value="" disabled>Elige tu región</option>
                {REGIONES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="field reveal" id="paisWrap" hidden={v.origen !== "pais"}>
              <input id="pais" name="pais" type="text" placeholder=" " list="paises" autoComplete="country-name" maxLength={50} ref={pais}
                value={v.pais} onChange={(e) => { cambiar("pais", e.target.value); setOrigenError(""); }} />
              <label htmlFor="pais">¿Desde qué país?</label>
              <datalist id="paises">{PAISES.map((p) => <option key={p}>{p}</option>)}</datalist>
            </div>
            <p className="field__error field__error--block" id="origenError" aria-live="polite">{origenError}</p>

            <label className="check" ref={checkTerminos}>
              <input type="checkbox" id="terminos" name="terminos" required checked={v.terminos}
                onChange={(e) => { cambiar("terminos", e.target.checked); if (e.target.checked) setTerminosError(""); }} />
              <span className="check__box" aria-hidden="true"></span>
              <span>Acepto los <a href="#" onClick={abrirTerminos}>términos de uso</a> y el tratamiento de mis datos personales (Ley N.° 29733).</span>
            </label>
            <label className="check">
              <input type="checkbox" id="promos" name="promos" checked={v.promos} onChange={(e) => cambiar("promos", e.target.checked)} />
              <span className="check__box" aria-hidden="true"></span>
              <span>Quiero recibir promociones y novedades del castillo.</span>
            </label>
            <p className="field__error field__error--block" id="terminosError" aria-live="polite">{terminosError}</p>

            <div className="nav">
              <button type="button" className="btn btn--ghost" aria-label="Volver" onClick={() => irA(3, true)}>←</button>
              <button type="submit" className={`btn btn--primary btn--gold${enviando ? " is-loading" : ""}`} id="submitBtn" disabled={enviando} ref={botonEnviar}>
                <span className="btn__label">¡Bajar el puente levadizo!</span>
                <span className="btn__spinner" aria-hidden="true"></span>
              </button>
            </div>
          </section>

          {/* PASO 5 · Conectado */}
          <section className={clasePaso(5, "step--done")} data-step="5" aria-live="polite" ref={(el) => { pasos.current[5] = el; }}>
            <div className="done__badge" aria-hidden="true">
              <svg viewBox="0 0 64 64"><path d="M12 33l13 13 27-28" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <h2 className="step__title">¡Las puertas están abiertas, <span id="doneName">{fin.nombre}</span>!</h2>
            <p className="step__lead">{fin.lead}</p>
            <div className="tip" id="tip">{fin.tip && <><strong>{fin.tip[0]}</strong><span>{fin.tip[1]}</span></>}</div>
            <a className="btn btn--primary btn--big" id="continueBtn" href={fin.destino}>Empezar a navegar <span className="btn__icon">🌐</span></a>
            <p className="done__redirect" id="redirectMsg">{fin.mensaje}</p>
          </section>
        </form>

        <p className="card__foot">El Castillo de Chancay · Chancay, Lima – Perú</p>
      </main>
    </div>

    {/* Puerta del castillo (animación final) */}
    <div className={`gate${puerta ? " " + puerta : ""}`} id="gate" aria-hidden="true">
      <div className="gate__door gate__door--l"></div>
      <div className="gate__door gate__door--r"></div>
    </div>
    <canvas className="confetti" id="confetti" aria-hidden="true" ref={confeti}></canvas>

    {/* Términos */}
    <dialog className="terms" id="terms" ref={terminos}>
      <h3>Términos de uso del WiFi «El Rey Invita»</h3>
      <div className="terms__body">
        <p>El servicio de WiFi gratuito «El Rey Invita» de El Castillo de Chancay se brinda a los visitantes durante su estadía, sujeto a disponibilidad.</p>
        <p>Los datos que registras (nombre, apellido, documento, correo, celular y procedencia) se usan para gestionar el acceso a la red, generar estadísticas de visitas y, solo si lo autorizas, enviarte promociones. Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición escribiendo al castillo.</p>
        <p>Está prohibido el uso de la red para actividades ilícitas o que afecten a otros usuarios.</p>
      </div>
      <form method="dialog"><button className="btn btn--primary">Entendido</button></form>
    </dialog>
  </>;
}
