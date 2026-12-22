const FIRST_RETRY = 5_000;

/**
 * Lance task tout de suite puis toutes les delay ms. Après un échec, réessaie au bout de 5 s puis en
 * doublant l'attente : au démarrage de la télé, le réseau n'est pas encore prêt. Renvoie de quoi arrêter.
 */
export function repeat(task: () => Promise<void>, delay: number): () => void {
  let timeout: ReturnType<typeof setTimeout>;
  let retry = FIRST_RETRY;
  let stopped = false;

  const run = async () => {
    let next = delay;
    try {
      await task();
      retry = FIRST_RETRY;
    } catch (error) {
      console.error(error);
      next = Math.min(retry, delay);
      retry *= 2;
    }
    if (!stopped) timeout = setTimeout(run, next);
  };
  run();

  return () => {
    stopped = true;
    clearTimeout(timeout);
  };
}
