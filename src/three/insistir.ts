const INTENTOS = 3;

/** En un celular la señal se corta un momento y vuelve: una descarga que falla se repite, en vez de dejar la portada sin personaje. */
export async function insistir<T>(senal: AbortSignal, descargar: () => Promise<T>): Promise<T> {
  for (let intento = 1; ; intento++) {
    try {
      return await descargar();
    } catch (error) {
      if (senal.aborted || intento === INTENTOS) throw error;
      await new Promise((sigue) => setTimeout(sigue, intento * 600));
    }
  }
}
