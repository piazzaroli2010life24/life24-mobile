import { useCallback } from "react";
import * as MetaWearables from "expo-meta-wearables-dat";
import { useMetaWearablesContext } from "@/hooks/MetaWearablesContext";

export const useMetaGlasses = () => {
  const { isReady } = useMetaWearablesContext();

  const checkCameraPermission = useCallback(async () => {
    if (!isReady) {
      console.warn("MetaWearables SDK ainda não está inicializado.");
      return "uninitialized";
    }

    return await MetaWearables.checkPermissionStatus("camera");
  }, [isReady]);

  const requestCameraPermission = useCallback(async () => {
    if (!isReady) {
      console.warn("MetaWearables SDK ainda não está inicializado.");
      return "uninitialized";
    }

    return await MetaWearables.requestPermission("camera");
  }, [isReady]);

  return {
    checkCameraPermission,
    requestCameraPermission,
  };
};
