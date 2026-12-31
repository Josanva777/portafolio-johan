# Portafolio de Johan Sánchez

**[johansanchez.vercel.app](https://johansanchez.vercel.app)**

![Portada del portafolio: Johan Sánchez en 3D sobre fondo rojo](src/app/opengraph-image.jpg)

Un retrato 3D sobre rojo que deja ver lo que hay detrás: la idea del sitio es enseñar lo que se ve
(la interfaz) y lo que no se ve (lógica, datos, IA, nube). En computador se revela con una lente que sigue
al cursor; en celular, con una cortina que se jala con el dedo.

Hecho con Next.js, React, TypeScript, CSS Modules y Three.js, sin plantillas ni librerías de animación.

## Correrlo

```bash
npm install
npm run dev -- -p 3200
```

## Dónde se cambia cada cosa

| Quiero cambiar | Archivo |
|---|---|
| Textos, proyectos, trabajos y enlaces | `src/content/perfil.ts` |
| La arquitectura de cada proyecto | `src/components/proyectos/planos.ts` |
| Portadas de los proyectos | `npm run portadas` (ver abajo) |
| Hoja de vida que se descarga | `public/Johan-Sanchez-hoja-de-vida.pdf` |
| Colores y tipografía | `src/app/globals.css` |
| Escena 3D: cámara, luces, lente, mirada | `src/three/` (empieza por `motor.ts`) |
| Pantalla de carga | `src/components/escenario/` (`pintor.ts` la dibuja) |
| Qué se mide de las visitas | `src/components/visitas/Visitas.tsx` |

## Portadas de los proyectos

Son fotos: **no cambian solas cuando cambia el proyecto**. Cada proyecto tiene dos: la de computador y la pantalla
completa de un celular, que es la que se ve en pantallas angostas. Para volver a tomarlas:

```bash
npm run portadas                                  # todos
npm run portadas -- allure                        # solo uno
npm run portadas -- allure=http://localhost:3000  # una versión que aún no se publica
```

Abre cada sitio en Chrome y guarda las fotos en `src/components/proyectos/portadas/`. SIGP solo existe en local, así
que tiene que estar corriendo en el puerto 8000. Si un sitio no responde, se conserva la portada que ya había.
Las direcciones, los encuadres y la hora de cada foto (Casa Ángel sale siempre abierta) están al principio de
`scripts/portadas.mjs`. Si cambió lo que se ve, actualiza también su `alt` en `perfil.ts`.

## Cómo funciona la escena

Se dibujan dos mundos con la misma cámara: la superficie (`personaje.ts`, `estudio.ts`) y el interior
(`rayosx.ts`). `lente.ts` los mezcla según por dónde pasó el cursor y cuánto se ha bajado en la página.
En una pantalla vertical no hay cursor: ahí el borde entre los dos lo mueve `cortina.ts`, que sigue al dedo y se
cierra sola al bajar.

En un celular las barras del navegador se esconden y vuelven todo el tiempo. Por eso el escenario mide la pantalla sin
ellas, y si de verdad cambia de tamaño, el lienzo se ajusta dentro del mismo cuadro en que se dibuja: ajustarlo por
fuera lo deja en blanco un instante y el personaje desaparece.

Durante la carga, el motor mide el equipo y ajusta la resolución; después la vuelve a bajar si hace falta
y se detiene cuando la escena queda tapada.

Mientras tanto, un dibujo a línea del nombre y el retrato avanza con la descarga real. Corre en su propio hilo
(un worker) y va escrito dentro de la página, así que empieza antes que React y no se traba mientras se arma la
escena. Al terminar se rellena como un afiche y la lente lo abre sobre el 3D, que está exactamente en el mismo lugar
(`encuadre.ts` calcula la cámara para los dos). Si se corta la señal, cada descarga se vuelve a intentar (`insistir.ts`).
Si algún día se agrega un `Content-Security-Policy`, tiene que
permitir ese script, `worker-src blob:` y los dominios de Google Analytics.

La mano siempre tapa al apellido: marca una plantilla (stencil) y la letra no pinta ahí, sin importar el tamaño de la pantalla.
Sin WebGL o sin JavaScript se muestra `public/modelo/afiche.webp`, o `afiche-alto.webp` en vertical.

El modelo 3D se hace en un taller aparte, que no está en este repositorio. De ahí son los archivos `.mjs` que nombran
algunos comentarios.

## Visitas

Se cuentan con Google Analytics cuando existe `GOOGLE_ANALYTICS_ID` (el ID de medición, `G-…`). En Vercel esa variable
está solo en producción, para que las vistas previas y las pruebas locales no cuenten.

No hay aviso de cookies: a quien entra desde Europa, donde hay que pedir permiso, no se le guarda ninguna. A cambio, esas
visitas no aparecen en los informes. Google pide decir en el sitio que se usa Analytics; está en el pie de página.

El script de Google se pide cuando la página terminó de cargar lo suyo. Antes le quita señal al dibujo de la carga, y
después de la entrada congela la escena un instante.

## Publicar

Cada push a `main` publica el sitio en Vercel (proyecto `johansanchez`); las demás ramas sacan una vista previa.
Compila en la nube y tarda menos de un minuto. Funciona sin variables; con dominio propio, define `SITIO_URL` para que las
tarjetas de redes y los buscadores usen la dirección correcta.

Si algún día se crea de nuevo el proyecto en Vercel, su tipo (Framework Preset) tiene que ser **Next.js**.
