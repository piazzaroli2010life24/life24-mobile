import React, {
  createContext,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';

type MetaWearablesContextValue = {
  isReady: boolean;
  setIsReady: Dispatch<SetStateAction<boolean>>;
};

const MetaWearablesContext =
  createContext<MetaWearablesContextValue | undefined>(undefined);

type MetaWearablesProviderProps = {
  children: ReactNode;
};

export function MetaWearablesProvider({
  children,
}: MetaWearablesProviderProps) {
  const [isReady, setIsReady] = useState(false);

  const value = useMemo(
    () => ({ isReady, setIsReady }),
    [isReady],
  );

  return (
    <MetaWearablesContext.Provider value={value}>
      {children}
    </MetaWearablesContext.Provider>
  );
}

export function useMetaWearablesContext(): MetaWearablesContextValue {
  const context = useContext(MetaWearablesContext);

  if (context === undefined) {
    throw new Error(
      'useMetaWearablesContext deve ser usado dentro de MetaWearablesProvider.',
    );
  }

  return context;
}
