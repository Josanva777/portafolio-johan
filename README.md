# Portafolio de Johan Sánchez

**[johansanchez.vercel.app](https://johansanchez.vercel.app)**

![Portada del portafolio: Johan Sánchez en 3D sobre fondo rojo](src/app/opengraph-image.jpg)

Un retrato 3D sobre rojo y una lente que muestra lo que hay por dentro: la idea del sitio es
enseñar lo que se ve (la interfaz) y lo que no se ve (lógica, datos, IA, nube).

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
| El plano «por dentro» de cada proyecto | `src/components/proyectos/planos.ts` |
| Portadas de los proyectos | `npm run portadas` (ver abajo) |
| Hoja de vida que se descarga | `public/Johan-Sanchez-hoja-de-vida.pdf` |
| Colores y tipografía | `src/app/globals.css` |
| Escena 3D: cámara, luces, lente, mirada | `src/three/` (empieza por `motor.ts`) |
| Pantalla de carga | `src/components/escenario/` (`pintor.ts` la dibuja) |

## Portadas de los proyectos

Son fotos: **no cambian solas cuando cambia el proyecto**. Para volver a tomarlas, en computador y en celular:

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
Durante la carga, el motor mide el equipo y ajusta la resolución; después la vuelve a bajar si hace falta
y se detiene cuando la escena queda tapada.

Mientras tanto, un dibujo a línea del nombre y el retrato avanza con la descarga real. Corre en su propio hilo
(un worker) y va escrito dentro de la página, así que empieza antes que React y no se traba mientras se arma la
escena. Al terminar se rellena como un afiche y la lente lo abre sobre el 3D, que está exactamente en el mismo lugar
(`encuadre.ts` calcula la cámara para los dos). Si algún día se agrega un `Content-Security-Policy`, tiene que
permitir ese script y `worker-src blob:`.

La mano siempre tapa al apellido: marca una plantilla (stencil) y la letra no pinta ahí, sin importar el tamaño de la pantalla.
Sin WebGL o sin JavaScript se muestra `public/modelo/afiche.webp`.

El modelo 3D se hace en un taller aparte, que no está en este repositorio. De ahí son los archivos `.mjs` que nombran
algunos comentarios.

## Publicar

El sitio está en Vercel, en el proyecto `johansanchez`. Se publica desde esta carpeta:

```bash
npx vercel login          # solo si pide entrar
npx vercel deploy --prod
```

Compila en la nube y tarda menos de un minuto. No necesita variables. Si algún día se crea de nuevo el proyecto en Vercel,
su tipo (Framework Preset) tiene que ser **Next.js**. Con dominio propio, define `SITIO_URL` para que las tarjetas de
redes y los buscadores usen la dirección correcta.
