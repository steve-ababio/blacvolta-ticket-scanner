import { useEffect, useState } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

export interface NetworkStatus {
  isConnected: boolean;
  isInternetReachable: boolean;
  isOffline: boolean;
  connectionType: string;
}

export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = useState<NetworkStatus>({
    isConnected: true,
    isInternetReachable: true,
    isOffline: false,
    connectionType: 'unknown',
  });

  useEffect(() => {
    const updateFromState = (state: NetInfoState) => {
      const connected = state.isConnected !== false;
      const reachable = state.isInternetReachable !== false;
      setStatus({
        isConnected: connected,
        isInternetReachable: reachable,
        isOffline: !connected || state.isInternetReachable === false,
        connectionType: state.type,
      });
    };

    NetInfo.fetch().then(updateFromState).catch(() => {});
    const unsubscribe = NetInfo.addEventListener(updateFromState);
    return () => unsubscribe();
  }, []);

  return status;
}

