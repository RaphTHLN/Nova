import { createContext, useContext } from 'react';
import { PopUpProps } from '../components/PopUp';

interface DebugContextType {
  debugMode: boolean;
  showPopUp: (props: PopUpProps) => string;
  notificationsEnabled: boolean;
}

const DebugContext = createContext<DebugContextType | undefined>(undefined);

export const DebugProvider = DebugContext.Provider;

export const useDebug = () => {
  const context = useContext(DebugContext);
  if (!context) {
    throw new Error('useDebug doit être utilisé dans un DebugProvider');
  }
  return context;
};

export const useOptionalDebug = () => {
  return useContext(DebugContext);
};
