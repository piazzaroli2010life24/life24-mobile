import { useCallback } from "react";
import {
  useMetaWearables,
  type UseMetaWearablesOptions,
} from "@chrisgocode/expo-meta-wearables-dat";
import { useMetaWearablesContext } from "@/hooks/MetaWearablesContext";

/**
 * Hook do app para os óculos Ray-Ban Meta.
 *
 * Reúne o estado do SDK (do MetaWearablesContext, configurado na
 * abertura do app em _layout.tsx) com o hook de sessão e stream do
 * pacote @chrisgocode/expo-meta-wearables-dat 2.2.0 (DAT SDK 1.0). As telas usam este hook em
 * vez de importar o pacote diretamente.
 *
 * O hook do pacote pode configurar o SDK sozinho (autoConfig), mas
 * a tela de óculos passa autoConfig: false e sincroniza quando o
 * SDK global fica pronto: o configure() nativo é idempotente, mas
 * duas chamadas ao mesmo tempo podem dar erro.
 */
export const useMetaGlasses = (options?: UseMetaWearablesOptions) => {
  const { isReady, sdkError } = useMetaWearablesContext();
  const wearables = useMetaWearables(options);

  const checkCameraPermission = useCallback(async () => {
    if (!isReady) {
      console.warn("MetaWearables SDK ainda não está inicializado.");
      return "uninitialized" as const;
    }

    return await wearables.checkPermissionStatus("camera");
  }, [isReady, wearables.checkPermissionStatus]);

  const requestCameraPermission = useCallback(async () => {
    if (!isReady) {
      console.warn("MetaWearables SDK ainda não está inicializado.");
      return "uninitialized" as const;
    }

    return await wearables.requestPermission("camera");
  }, [isReady, wearables.requestPermission]);

  return {
    ...wearables,
    /** SDK configurado na abertura do app (contexto global). */
    sdkReady: isReady,
    /** Erro da configuração feita na abertura do app, se houve. */
    sdkError,
    checkCameraPermission,
    requestCameraPermission,
  };
};
