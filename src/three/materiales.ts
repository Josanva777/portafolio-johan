// Materiales del personaje. Parten de los de three.js y se extienden con onBeforeCompile
// para conservar luces, sombras y entorno sin reescribirlos.
import {
  Color,
  DoubleSide,
  type IUniform,
  type Material,
  MeshDepthMaterial,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  ReplaceStencilOp,
  RGBADepthPacking,
  ShaderChunk,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import type { Hebra } from "./cargar";
import { GIRO, MIRADA, OJO, PARPADO, RELIEVE, RUIDO, TONO } from "./glsl";

export interface UniformesPersonaje {
  [nombre: string]: IUniform;
  uGiro: IUniform<Vector3>;
  uMira: IUniform<Vector2>;
  uParpado: IUniform<number>;
  uLuz: IUniform<Vector3>;
  uAncho: IUniform<number>;
  /** Alto del cuadro, en píxeles reales. */
  uAlto: IUniform<number>;
}

/**
 * Cuánto se cierra el párpado en reposo (0 = como en la foto de frente, 1 = cerrado), según el alto de la mirada.
 * Acompaña al iris para taparle siempre un poquito: si se queda quieto cuando el ojo baja, asoma blanco por encima y parece un muñeco.
 */
export const parpadoEnReposo = (mirada: number) => 0.03 - 0.9 * mirada;

export const crearUniformes = (): UniformesPersonaje => ({
  uGiro: { value: new Vector3() },
  uMira: { value: new Vector2() },
  uParpado: { value: parpadoEnReposo(0) },
  uLuz: { value: new Vector3(-0.42, 0.5, 0.85).normalize() },
  uAncho: { value: 1 },
  uAlto: { value: 1080 },
});

interface Parche {
  uniformes: Record<string, IUniform>;
  vertice?: string;
  normalVertice?: string;
  posicion?: string;
  fragmento?: string;
  color?: string;
  rugosidad?: string;
  normal?: string;
  /** Después de armar el material físico (brillo y pelusa de la piel). */
  luces?: string;
  /** Cuánto llega de las luces de atrás (0 a 1). No tienen sombra propia: sin esto atraviesan la cabeza y encienden los costados de la nariz. */
  contraluz?: string;
  salida?: string;
  /** Usa la curva tonal que conserva el color de la piel en la sombra. */
  piel?: boolean;
}

/** Las luces de atrás se atenúan donde la cabeza las tapa; sobre la piel, además, pierden parte del rojo. */
const lucesConContra = (piel: boolean) =>
  ShaderChunk.lights_pars_begin.replace(
    "light.color = directionalLight.color;",
    `light.color = directionalLight.color;
    if (directionalLight.direction.z < 0.) light.color = ${piel ? "mix(light.color, vec3(dot(light.color, vec3(.3, .59, .11))), .45)" : "light.color"} * gContra;`,
  );

let contador = 0;

/** Inserta GLSL propio en los puntos de extensión de un material de three.js. */
export function parchar<M extends Material>(material: M, parche: Parche): M {
  const clave = `johan-${contador++}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, parche.uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${parche.vertice ?? ""}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${parche.normalVertice ?? ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${parche.posicion ?? ""}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${TONO} ${parche.fragmento ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${parche.contraluz ? `gContra = ${parche.contraluz};` : ""}\n${parche.color ?? ""}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${parche.rugosidad ?? ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${parche.normal ?? ""}`)
      .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>\n${parche.luces ?? ""}`)
      .replace("#include <opaque_fragment>", `${parche.salida ?? ""}\n#include <opaque_fragment>\ngl_FragColor.rgb = ${parche.piel ? "acesPiel" : "aces"}(gl_FragColor.rgb);`);
    if (parche.contraluz) shader.fragmentShader = shader.fragmentShader.replace("#include <lights_pars_begin>", `float gContra = 1.;\n${lucesConContra(!!parche.piel)}`);
  };
  material.customProgramCacheKey = () => clave;
  return material;
}

const VARYINGS = "varying float vAo; varying vec3 vObj;";
const ATRIBUTOS = `attribute float aAo; ${VARYINGS}`;
const PASAR = "vAo = aAo; vObj = position;";
/** gCanto: cuánta luz recoge la piel de canto. En la cara baja, para que las aletas de la nariz no se perfilen en rosa. */
const FRAGMENTO = `${VARYINGS} uniform vec3 uLuz; float gCanto = 1.; ${RUIDO} ${RELIEVE}`;
const oclusionDePiel = (ao = "vAo") => `diffuseColor.rgb *= mix(vec3(.46, .345, .305), vec3(1.), ${ao});`;
/** En un rincón no entra luz rasante: sin esto las fosas y las comisuras quedan con un velo claro. */
const RINCON_PIEL = "material.sheenColor *= smoothstep(.45, .95, vAo) * gCanto; material.specularColor *= smoothstep(.25, .8, vAo);";
const TONO_PIEL = "diffuseColor.rgb *= vec3(.715, .715, .755);";
/** Los brazos están pintados un poco más amarillos que la cara, que sale de sus fotos: acá se igualan. */
const TONO_BRAZO = "diffuseColor.rgb *= vec3(.742, .674, .768);";
const POROS = "normal = relieve(normal, -vViewPosition, ruido3(vObj * 13.) * .6 + ruido3(vObj * 31.) * .4, .009);";

/** Dispersión barata: en el límite de la sombra la piel vira al rojo, no al gris. */
const LUZ_PIEL = /* glsl */ `{
  float nl = dot(normalize(vNormal), normalize((viewMatrix * vec4(uLuz, 0.)).xyz));
  float termino = smoothstep(-.35, .12, nl) * (1. - smoothstep(.12, .62, nl));
  float borde = pow(1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 3.5);
  outgoingLight += diffuseColor.rgb * vec3(.5, .24, .17) * termino * .09 * vAo;
  outgoingLight += diffuseColor.rgb * vec3(1., .55, .42) * borde * .1 * vAo * gCanto;
  outgoingLight *= mix(.3, 1., smoothstep(.03, .4, vAo));
  // El rebote de las paredes rojas se nota, pero no tiñe la piel: la mayor parte vuelve a luz neutra, y en los rincones casi toda
  vec3 pesos = vec3(.3, .59, .11), rebote = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, .001);
  outgoingLight += diffuseColor.rgb * (dot(rebote, pesos) * vec3(1.06, .985, .95) - rebote) * .76;
  outgoingLight = mix(outgoingLight, dot(outgoingLight, pesos) * diffuseColor.rgb / max(dot(diffuseColor.rgb, pesos), .001), .85 * smoothstep(1., .5, vAo));
}`;
/** Debajo de la ceja, y más junto a la nariz, la piel se ilumina a sí misma: sin ese rebote quedaba un hueco marrón que cansa la mirada. */
const REBOTE_CUENCA = /* glsl */ `{
  float X = abs(vObj.x), cuenca = max(exp(-pow((X - 1.75) / .95, 2.) - pow((vObj.y - 3.55) / .8, 2.)) * smoothstep(1.6, 2.8, vObj.z), .55 * exp(-pow((X - 3.9) / 1.5, 2.) - pow((vObj.y - 3.95) / .55, 2.)) * smoothstep(.6, 1.8, vObj.z));
  float da = dot(outgoingLight, vec3(.3, .59, .11)) / max(dot(diffuseColor.rgb, vec3(.3, .59, .11)), .001);
  outgoingLight += diffuseColor.rgb * vec3(1.04, .99, .95) * .34 * cuenca * smoothstep(.95, .25, da);
}`;
/** De la mejilla para adelante la cabeza misma tapa las luces de atrás. */
const CONTRA_CARA = (z: string) => `mix(1., .15, smoothstep(.3, 3.2, ${z}))`;
/** Recortada y pegada a la mandíbula, la barba apenas recibe filo de atrás. */
const CONTRA_BARBA = "mix(.5, .12, smoothstep(-3., 1.6, vFrente))";
/** En la piel empieza antes: a la sien la tapan el pelo y la oreja, y sin esto se perfila en rosa. El cuello conserva su filo. */
const CONTRA_PIEL = "mix(1., .15, max(smoothstep(.3, 3.2, vObj.z), .85 * smoothstep(-2.6, 1.4, vObj.z) * smoothstep(-6., -3., vObj.y)))";

const baseDePiel = (color: string, brillo: number) =>
  new MeshPhysicalMaterial({ color, roughness: 0.52, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new Color("#ffb9a0"), specularIntensity: brillo });

const MOVER_CABEZA = "transformed = girar(parpado(transformed), position.y);";

/** La piel de la cabeza está pintada sobre un cilindro inclinado (atlas.mjs del taller usa esta misma cuenta). */
const MAPA_CABEZA = /* glsl */ `
  vec2 mapaDeCabeza(vec3 p) {
    vec2 q = vec2(p.x, p.z + 4.);
    float a = atan(q.x, q.y) / 3.14159265, t = abs(a), r = length(q);
    // Junto a la oreja se inclina al revés arriba: el cráneo de encima no comparte pintura con ella
    float oreja = smoothstep(.36, .43, t) * (1. - smoothstep(.62, .68, t)) * smoothstep(-1.5, 3.2, p.y) * (1. - smoothstep(6., 9., p.y));
    float s = (p.y + .4 * r - .8 * oreja * (r - 7.45) + .9) / 17.1, q2 = abs(s);
    return .5 + .5 * vec2(sign(a) * 2.5 * t / (1. + 1.5 * t), sign(s) * 1.8 * q2 / (1. + .8 * q2)); // la boca y los ojos reciben más puntos que el cuello
  }`;

export function pielDeCabeza(u: UniformesPersonaje, piel: Texture, relieve: Texture) {
  return parchar(baseDePiel("#ffffff", 0.5), {
    uniformes: { ...u, tPiel: { value: piel }, tRelieve: { value: relieve } },
    vertice: `${ATRIBUTOS} ${GIRO} ${PARPADO}`,
    normalVertice: "objectNormal = rotCabeza(position.y) * objectNormal;",
    posicion: `${PASAR} ${MOVER_CABEZA}`,
    fragmento: `${FRAGMENTO} ${PARPADO} ${MAPA_CABEZA} uniform sampler2D tPiel, tRelieve; vec2 gMapa; float gAlto, gBrillo, gDobla;
      // El relieve viaja en la luminancia y el brillo en el azul: así la compresión no lo rompe en bloques
      const vec3 LUMA = vec3(.299, .587, .114); float alto(vec2 p) { return dot(texture2D(tRelieve, p).rgb, LUMA); }`,
    color: /* glsl */ `
      gMapa = mapaDeCabeza(vObj); vec3 gR = texture2D(tRelieve, gMapa).rgb; gAlto = dot(gR, LUMA); gBrillo = .5 + (gR.b - gAlto) / .6; gCanto = mix(1., .25, smoothstep(3., 5., vObj.z));
      // Al cerrar el ojo, la piel que sale del pliegue es piel limpia: toma el color de la mejilla, apenas más oscuro (entre el pliegue y la ceja no hay lugar sin pelos). Sin esto se estiraban las pestañas de la foto y parecía sombra de ojos
      float gT = abs(vObj.x) - 3.27, gSube = (vObj.y - bordeSup(gT)) / pliegue(gT);
      gDobla = smoothstep(.06, .4, uParpado) * step(1.2, vObj.z) * smoothstep(1.75, 1.4, abs(gT)) * smoothstep(.22, .55, gSube) * smoothstep(2.3, 1.5, gSube);
      vec3 gLimpia = texture2D(tPiel, mapaDeCabeza(vec3(vObj.x, bordeInf(gT) - .8, vObj.z)), 3.5).rgb * vec3(.88, .815, .8);
      diffuseColor.rgb = mix(texture2D(tPiel, gMapa).rgb, gLimpia, .94 * gDobla);
      ${TONO_PIEL} ${oclusionDePiel("mix(vAo, 1., .75 * gDobla)")}`,
    rugosidad: "roughnessFactor = mix(.82, .34, gBrillo);",
    // Poros, surcos de los labios y arrugas: relieve sacado de la foto
    normal: /* glsl */ `{
      vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
      float d = dot(px, r1), hx = alto(gMapa + dFdx(gMapa)) - gAlto, hy = alto(gMapa + dFdy(gMapa)) - gAlto;
      normal = normalize(abs(d) * normal - .1 * (1. - gDobla) * sign(d) * (hx * r1 + hy * r2));
    }`,
    luces: RINCON_PIEL,
    contraluz: CONTRA_PIEL,
    salida: `${LUZ_PIEL} ${REBOTE_CUENCA}`,
    piel: true,
  });
}

/** La sombra también tiene que girar con la cabeza. */
export function profundidadDeCabeza(u: UniformesPersonaje) {
  return parchar(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), {
    uniformes: u,
    vertice: `${GIRO} ${PARPADO}`,
    posicion: MOVER_CABEZA,
  });
}

/** Los brazos no giran: su piel está pintada de frente, como una calcomanía. [x, y, 1/ancho, 1/alto] en cm.
 *  Los dedos se proyectan inclinados para que las uñas no se estiren (igual que `oblicua` en brazos.mjs del taller). */
type Ventana = readonly [x: number, y: number, porX: number, porY: number];
export const VENTANA_I: Ventana = [-26, -48, 1 / 51, 1 / 22];
export const VENTANA_D: Ventana = [-25, -50, 1 / 36, 1 / 24];
const OBLICUA = "vec2(vObj.x + .8 * (1. - smoothstep(-15., -8., vObj.x)) * (vObj.z - 9.), vObj.y)";
export const enVentana = ([x, y, porX, porY]: Ventana, oblicua = false) => `(${oblicua ? OBLICUA : "vObj.xy"} - vec2(${x.toFixed(1)}, ${y.toFixed(1)})) * vec2(${porX.toFixed(6)}, ${porY.toFixed(6)})`;

/** Marca en la plantilla dónde se ve la mano: ahí el apellido no pinta y nunca le corta un dedo. */
export const PLANTILLA_MANO = 1;

export function pielDeBrazo(u: UniformesPersonaje, mapa: Texture, ventana: Ventana) {
  const piel = parchar(baseDePiel("#ffffff", 0.5), {
    uniformes: { ...u, tBrazo: { value: mapa } },
    vertice: ATRIBUTOS,
    posicion: PASAR,
    fragmento: `${FRAGMENTO} uniform sampler2D tBrazo;`,
    color: /* glsl */ `
      diffuseColor.rgb = texture2D(tBrazo, ${enVentana(ventana, ventana === VENTANA_I)}).rgb;
      ${TONO_BRAZO} ${oclusionDePiel()}`,
    normal: POROS,
    salida: LUZ_PIEL,
    piel: true,
  });
  if (ventana === VENTANA_I) {
    piel.stencilWrite = true;
    piel.stencilRef = PLANTILLA_MANO;
    piel.stencilZPass = ReplaceStencilOp;
  }
  return piel;
}

const VARYING_TELA = "varying vec2 vTela;";
const algodon = () => new MeshPhysicalMaterial({ color: "#1b1b1e", roughness: 0.88, specularIntensity: 0.45, sheen: 1, sheenRoughness: 0.5, sheenColor: new Color("#6b6870") });

/** aUv trae, en decímetros del molde, la distancia al dobladillo y a la costura de la sisa. */
export function telaCamiseta(u: UniformesPersonaje) {
  return parchar(algodon(), {
    uniformes: u,
    vertice: `${ATRIBUTOS} attribute vec2 aUv; ${VARYING_TELA}`,
    posicion: `${PASAR} vTela = aUv * 10.;`,
    fragmento: `${FRAGMENTO} ${VARYING_TELA} float gCostura;
      float hilo(float d, float grosor) { float w = max(fwidth(d), .0001); return smoothstep(grosor + w, grosor - w * .2, abs(d)) * min(1., grosor * 2.4 / w); }`,
    color: /* glsl */ `
      gCostura = max(hilo(vTela.y, .05), max(hilo(vTela.x - 1.9, .035), hilo(vTela.x - 2.2, .035)));
      diffuseColor.rgb *= mix(.34, 1., vAo) * (1. - .45 * gCostura) * (.95 + .1 * ruido3(vObj * .8));`,
    normal: /* glsl */ `{
      float grano = max(fwidth(vObj.x), fwidth(vObj.y)) * 30.;
      float tejido = sin(vObj.x * 30.) * sin(vObj.y * 30. + vObj.z * 22.) * (1. - smoothstep(.3, .85, grano));
      float pespunte = smoothstep(.5, .0, abs(vTela.y - .02)) * .5 - gCostura * .6;
      normal = relieve(normal, -vViewPosition, tejido * .4 + ruido3(vObj * 2.6) * .8 + pespunte, .02);
    }`,
  });
}

/** Cuello redondo de punto: canales finos que van de la costura al borde. */
export function telaCuello(u: UniformesPersonaje) {
  return parchar(algodon(), {
    uniformes: u,
    vertice: `${ATRIBUTOS} attribute vec2 aUv; ${VARYING_TELA}`,
    posicion: `${PASAR} vTela = vec2(aUv.x * 100., aUv.y * 10.);`,
    fragmento: `${FRAGMENTO} ${VARYING_TELA} float gCanal;`,
    color: /* glsl */ `
      gCanal = sin(vTela.x * 25.) * (1. - smoothstep(.9, 2.6, fwidth(vTela.x) * 25.));
      diffuseColor.rgb *= mix(.3, 1., vAo) * (.93 + .16 * gCanal);`,
    normal: "normal = relieve(normal, -vViewPosition, gCanal, .035);",
  });
}

/** GLSL que coloca una esfera unitaria como globo ocular (lado: -1 derecho, +1 izquierdo). */
export const COLOCAR_OJO = /* glsl */ `
  float co = cos(${OJO.giro} * uLado), so = sin(${OJO.giro} * uLado);
  mat3 ro = mat3(co, 0., -so, 0., 1., 0., so, 0., co);
  vec3 radios = vec3(${OJO.rx}, ${OJO.ry}, ${OJO.rz}), centro = vec3(${OJO.x} * uLado, ${OJO.y}, ${OJO.z});`;

export function ojo(u: UniformesPersonaje, lado: -1 | 1) {
  const material = new MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.42, specularIntensity: 0, envMapIntensity: 0.6 });
  return parchar(material, {
    uniformes: { ...u, uLado: { value: lado } },
    vertice: `varying vec3 vOjo, vVer, vLuz; uniform float uLado; ${GIRO}`,
    normalVertice: `${COLOCAR_OJO} objectNormal = rotCabeza(2.6) * (ro * normalize(position / radios));`,
    posicion: "vOjo = ro * (position * radios) + centro; transformed = girar(vOjo, 2.6); mat3 aCabeza = transpose(rotCabeza(2.6)); vVer = aCabeza * (cameraPosition - transformed); vLuz = aCabeza * normalize(vec3(-.2, .3, .93));",
    fragmento: `varying vec3 vOjo, vVer, vLuz; uniform float uLado; uniform vec3 uLuz; float gReflejo; ${RUIDO} ${MIRADA} ${PARPADO}`,
    color: /* glsl */ `{
      vec3 ver = normalize(vVer);
      vec2 q = enIris(vOjo, ver, uLado);
      float a = atan(q.y, q.x), d = length(q) + .012 * (ruido3(vec3(cos(a) * 2.2, sin(a) * 2.2, 2. + uLado)) - .5), t = abs(vOjo.x) - 3.27;
      float cierre = uParpado, sup = bordeSup(t), inf = bordeInf(t), borde = sup - cierre * (sup - inf) * .95, alto = max(borde - inf, .02);
      // Blanco: cálido al medio, rosado hacia las puntas y con venitas que se pierden antes del iris
      float punta = smoothstep(.7, 1.36, abs(t)), hilo = ruido3(vec3(vOjo.x * 6., vOjo.y * 11. + 2.5 * ruido3(vOjo * 7.), 5.)) - .5, vena = smoothstep(1.4 * fwidth(hilo) + .03, 0., abs(hilo));
      vec3 blanco = mix(vec3(.5, .436, .392), mix(vec3(.46, .33, .295), vec3(.33, .205, .18), step(0., t)), punta) * (1. - vec3(.02, .09, .1) * vena * smoothstep(.72, 1.25, d));
      // Lagrimal: carne rosada y húmeda. Oscuro, el ojo terminaba en una punta negra
      float carne = smoothstep(-1.2, -1.4, t + .12 * sin(vOjo.y * 9.));
      blanco = mix(blanco, vec3(.5, .255, .225) * (.86 + .28 * ruido3(vOjo * 14.)), carne);
      float fibra = ruido3(vec3(a * 7., d * 3., 1.)) * .55 + ruido3(vec3(a * 19., d * 5., 4.)) * .45;
      // Café oscuro, con el aro un poco más oscuro (color y tamaños medidos en una foto de frente)
      vec3 iris = mix(vec3(.022, .0122, .0083), vec3(.0465, .0262, .0178), smoothstep(.2, .45, d)) * (.76 + .48 * fibra);
      iris *= 1. - .58 * smoothstep(.41, .6, d);
      iris *= 1. + .55 * smoothstep(.1, -.4, q.y) * smoothstep(.54, .3, d);
      vec3 c = mix(blanco, iris, 1. - smoothstep(.535, .64, d));
      c = mix(c, vec3(.003), 1. - smoothstep(.17, .25, d));
      // Sombra del párpado y de las pestañas; en las puntas la abertura es angosta y no puede taparla entera
      float bajoParpado = borde - vOjo.y, angosto = max(carne, .6 * punta);
      c *= mix(mix(.4, .7, angosto), 1., smoothstep(-.02, min(.4, .75 * alto), bajoParpado)) * mix(mix(.5, .8, angosto), 1., smoothstep(0., min(.12, .4 * alto), bajoParpado)) * mix(t > 0. ? .6 : .82, 1., smoothstep(t > 0. ? 1.38 : 1.6, .92, abs(t))); // la punta de afuera se pierde en la sombra de las pestañas
      // Borde húmedo del párpado de abajo: una línea pálida y despareja entre el ojo y las pestañas
      c = mix(vec3(.45, .3, .272) * (.84 + .3 * ruido3(vec3(t * 9., 2., uLado))), c * mix(.72, 1., smoothstep(.05, .24, vOjo.y - inf)), smoothstep(.015, min(.105, .45 * alto), vOjo.y - inf));
      diffuseColor.rgb = c;
      // El brillo es de la luz, no del iris: rebota en la córnea (una esfera más chica, adelante) y cuando el ojo gira se queda atrás.
      // vLuz viene un poco más de frente que la luz del estudio, para que caiga pegado a la pupila
      vec2 luz = q - enIris(centroDeOjo(uLado) + .56 * lineaDeOjo(uLado) + .78 * normalize(vLuz + ver), ver, uLado);
      gReflejo = smoothstep(0., .1, borde - vOjo.y) * smoothstep(.62, .5, d) * smoothstep(.08, .03, length(luz * vec2(1., .9)));
      gReflejo += .014 * smoothstep(.42, .05, length((luz - vec2(.05, .01)) * vec2(1., 1.25))) + .016 * smoothstep(.3, .05, length(q - vec2(.12, -.26))); // el ambiente en la córnea: un velo, no otro punto
      float chispa = smoothstep(.5, .78, ruido3(vec3(t * 8., 7., uLado * 3.)));
      gReflejo += .17 * chispa * smoothstep(.03, 0., abs(vOjo.y - inf - .034)) * smoothstep(1.1, .2, abs(t)); // lágrima en el borde de abajo
      vec2 l = vec2(t, (vOjo.y - inf) / alto) + vec2(.02, .06) * uLado; // el lagrimal siempre está húmedo
      gReflejo += .2 * smoothstep(.045, .01, length((l - vec2(-1.41, .5)) * vec2(1., .2))) + .13 * smoothstep(.03, .008, length((l - vec2(-1.31, .26)) * vec2(1., .22))) + .1 * smoothstep(.024, .006, length((l - vec2(-1.34, .62)) * vec2(1., .22)));
    }`,
    salida: "outgoingLight += vec3(1., .97, .94) * gReflejo * .85;",
  });
}

/** Oro o piedra de los aretes; cuelgan de la cabeza y giran con ella. */
export function arete(u: UniformesPersonaje, color: string, metal: boolean) {
  const base = metal ? { metalness: 1, roughness: 0.2 } : { metalness: 0, roughness: 0.04, clearcoat: 1, ior: 1.7, flatShading: true };
  return parchar(new MeshPhysicalMaterial({ color, ...base }), {
    uniformes: u,
    vertice: GIRO,
    normalVertice: "objectNormal = rotCabeza(-1.8) * objectNormal;",
    posicion: "transformed = girar(transformed, -1.8);",
  });
}

export interface EstiloHebra {
  oscuro: string;
  claro: string;
  punta: string;
  /** Intensidad del brillo anisotrópico. */
  brillo: number;
  /** Cuánto manda la forma del peinado sobre la normal de cada hebra. */
  volumen: number;
  /** Luz en la raíz. */
  raiz: number;
  /** true si acompaña a los párpados. */
  parpadea?: boolean;
  /** true si crece pegada a la piel pintada: comparte su curva tonal y pierde el rojo de las luces de atrás, así las hebras y la pintura son del mismo color. */
  sobrePiel?: boolean;
  /** Radio desde el que un pelo proyecta sombra, en cm. La de los más finos y sueltos salpicaba la mejilla de puntos oscuros. */
  sombraDesde?: number;
  /** true si de lejos mide menos de un píxel: se dibuja translúcida en vez de sólida. */
  fina?: boolean;
}

const PELO: EstiloHebra = { oscuro: ".014, .0095, .0072", claro: ".044, .029, .02", punta: ".078, .05, .034", brillo: 0.55, volumen: 0.72, raiz: 0.3 };
const BARBA: EstiloHebra = { oscuro: ".019, .0128, .0094", claro: ".082, .053, .037", punta: ".1, .065, .045", brillo: 0.13, volumen: 0.6, raiz: 0.5, sobrePiel: true };

export const ESTILO: Record<Hebra, EstiloHebra> = {
  pelo: PELO,
  rapado: { ...PELO, fina: true },
  barba: { ...BARBA, sombraDesde: 0.0074, fina: true },
  ceja: { oscuro: ".0195, .0155, .013", claro: ".07, .053, .043", punta: ".078, .059, .048", brillo: 0.15, volumen: 0.3, raiz: 0.3, fina: true },
  pestana: { oscuro: ".006, .004, .004", claro: ".13, .078, .062", punta: ".02, .013, .011", brillo: 0.1, volumen: 0.1, raiz: 0.3, parpadea: true, fina: true },
};

/** Cinta que siempre mira a la cámara, evaluada sobre la curva Bézier de cada hebra. */
/** Medio píxel de ancho como mínimo. Más fina que eso, una cinta sólida cae entera en el píxel o no cae, y el pelo se veía a puntos: se ensancha y se vuelve translúcida en la misma proporción. */
const CINTA_FINA = "float medio = length(aCamara) / (projectionMatrix[1][1] * uAlto); vCubre = min(1., ancho / medio); ancho = max(ancho, medio);";

export const verticeDeHebra = (volumen: number, parpadea: boolean, desde = 0, fina = false) => /* glsl */ `
  attribute vec3 aA, aB, aC, aD; attribute vec4 aE;
  uniform float uAncho; ${fina ? "uniform float uAlto; varying float vCubre;" : ""}
  ${GIRO} ${parpadea ? PARPADO : ""}
  vec3 hPunto, hNormal, hLado, hTangente;
  void hebra() {
    float t = position.y, u = 1. - t;
    mat3 r = rotCabeza(aA.y);
    vec3 c = u * u * u * aA + 3. * u * u * t * aB + 3. * u * t * t * aC + t * t * t * aD;
    vec3 d = 3. * (u * u * (aB - aA) + 2. * u * t * (aC - aB) + t * t * (aD - aC));
    ${parpadea ? "c += parpado(aA + vec3(0., 0., .05)) - aA - vec3(0., 0., .05);" : ""}
    c = r * (c - CUELLO) + CUELLO;
    hTangente = normalize(r * d + vec3(1e-5));
    vec3 aCamara = cameraPosition - (modelMatrix * vec4(c, 1.)).xyz, v = normalize(transpose(mat3(modelMatrix)) * aCamara);
    hLado = normalize(cross(hTangente, v));
    hNormal = normalize(cross(hLado, hTangente));
    if (dot(hNormal, v) < 0.) hNormal = -hNormal;
    float ancho = aE.x * uAncho * mix(.72, 1., smoothstep(0., .22, t)) * (1. - pow(t, 2.6) * .94)${desde ? ` * step(${desde}, aE.x)` : ""};
    ${fina ? CINTA_FINA : ""}
    hPunto = c + hLado * ancho * position.x;
    hNormal = normalize(mix(hNormal, normalize(r * (aA - vec3(0., 3.4, -4.4))), ${volumen.toFixed(2)}));
  }`;

export function hebras(u: UniformesPersonaje, estilo: EstiloHebra) {
  const fina = !!estilo.fina;
  // Translúcidas y sin escribir profundidad: son del mismo color, así que el orden entre ellas no se nota
  return parchar(new MeshLambertMaterial({ color: "#ffffff", side: DoubleSide, transparent: fina, depthWrite: !fina, forceSinglePass: true }), {
    uniformes: u,
    vertice: `varying vec3 vLado, vTangente, vDatos; varying float vS, vT, vFrente; ${verticeDeHebra(estilo.volumen, !!estilo.parpadea, 0, fina)}`,
    normalVertice: "hebra(); objectNormal = hNormal;",
    posicion: /* glsl */ `
      transformed = hPunto; vS = position.x; vT = position.y; vDatos = aE.yzw; vFrente = aA.z;
      vLado = normalize(normalMatrix * hLado); vTangente = normalize(normalMatrix * hTangente);`,
    fragmento: `varying vec3 vLado, vTangente, vDatos; varying float vS, vT, vFrente; uniform vec3 uLuz; ${fina ? "varying float vCubre;" : ""}`,
    contraluz: estilo.sobrePiel ? CONTRA_BARBA : CONTRA_CARA("vFrente"),
    piel: estilo.sobrePiel,
    color: /* glsl */ `
      vec3 tono = mix(vec3(${estilo.oscuro}), vec3(${estilo.claro}), vDatos.y);
      tono = mix(tono, vec3(${estilo.punta}), smoothstep(.35, 1., vT) * .55 * (.4 + vDatos.y));
      diffuseColor.rgb = tono * mix(${estilo.raiz.toFixed(2)}, 1., smoothstep(0., .55, vT)) * mix(.42, 1., vDatos.z) * (.86 + .28 * vDatos.x);
      ${fina ? "diffuseColor.a = vCubre;" : ""}`,
    normal: "normal = normalize(vNormal * sqrt(max(0., 1. - vS * vS * .85)) + vLado * vS * .92);",
    // Brillo tipo Kajiya-Kay: un reflejo fino y claro y otro ancho del color del pelo.
    salida: /* glsl */ `{
      vec3 l = normalize((viewMatrix * vec4(uLuz, 0.)).xyz), h = normalize(l + normalize(vViewPosition));
      vec3 t = normalize(vTangente + normalize(vNormal) * (vDatos.x - .5) * .35);
      outgoingLight += diffuseColor.rgb * (vec3(.3, .25, .25) + vec3(.22, .2, .2) * smoothstep(-.4, 1., vNormal.y));
      float th = dot(t, h), fino = pow(max(0., 1. - th * th), 46.), ancho = pow(max(0., 1. - pow(th + .16, 2.)), 14.);
      outgoingLight += (vec3(.36, .31, .28) * fino * .42 + diffuseColor.rgb * ancho * 1.5)
        * smoothstep(-.1, .6, dot(normalize(vNormal), l)) * ${estilo.brillo.toFixed(2)} * mix(.3, 1., vDatos.z) * smoothstep(.05, .4, vT);
    }`,
  });
}

export function profundidadDeHebras(u: UniformesPersonaje, estilo: EstiloHebra) {
  return parchar(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }), {
    uniformes: u,
    vertice: verticeDeHebra(estilo.volumen, !!estilo.parpadea, estilo.sombraDesde),
    posicion: "hebra(); transformed = hPunto;",
  });
}
