import { useOptionalDebug } from '../contexts/DebugContext';

/**
 * Hook pour enregistrer une erreur en mode debug
 */
export const useDebugError = (componentName: string) => {
  const debug = useOptionalDebug();

  const logError = (title: string, message: string, errorType: 'error' | 'warning' = 'error') => {
    if (debug?.debugMode && debug?.notificationsEnabled) {
      console.error(`[${componentName}] ${title}:`, message);
      debug.showPopUp({
        type: errorType,
        title: `${componentName} - ${title}`,
        message: message,
        duration: 4000,
        sound: true,
      });
    }
  };

  return { logError };
};
