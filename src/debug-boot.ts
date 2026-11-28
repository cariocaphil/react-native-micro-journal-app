import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';

// #region agent log
function probeExpoSqlite() {
  let expoSqlitePresent: boolean | null = null;
  let probeError: string | null = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core') as {
      requireOptionalNativeModule: (name: string) => unknown;
    };
    expoSqlitePresent = requireOptionalNativeModule('ExpoSQLite') != null;
  } catch (error) {
    probeError = error instanceof Error ? error.message : String(error);
  }
  return { expoSqlitePresent, probeError };
}

function emitBootLog(phase: string, hypothesisId: string, extra: Record<string, unknown> = {}) {
  const probe = probeExpoSqlite();
  const payload = {
    sessionId: '927bf4',
    runId: 'pre-fix-reopen',
    hypothesisId,
    location: 'src/debug-boot.ts',
    message: phase,
    data: {
      phase,
      platform: Platform.OS,
      appOwnership: Constants.appOwnership,
      executionEnvironment: Constants.executionEnvironment,
      expoGoVersion: Constants.expoVersion,
      sdkVersion: Constants.expoConfig?.sdkVersion ?? null,
      hostUri: Constants.expoConfig?.hostUri ?? null,
      appState: AppState.currentState,
      ...probe,
      ...extra,
    },
    timestamp: Date.now(),
  };

  // Use console.error so it shows alongside Metro ERROR lines
  console.error('DEBUG_927BF4_BOOT', JSON.stringify(payload));

  const hosts = new Set<string>(['127.0.0.1']);
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    hosts.add(hostUri.split(':')[0]);
  }
  for (const host of hosts) {
    fetch(`http://${host}:7894/ingest/432b31cd-091f-4bad-91c1-8a770a44cc10`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Debug-Session-Id': '927bf4',
      },
      body: JSON.stringify(payload),
    }).catch(() => {});
  }
}

emitBootLog('boot-sync', 'E');

queueMicrotask(() => {
  emitBootLog('boot-microtask', 'E');
});

const sub = AppState.addEventListener('change', (next) => {
  emitBootLog('boot-appstate', 'E', { nextAppState: next });
  if (next === 'active') {
    sub.remove();
  }
});
// #endregion
