// Whether the app is talking to the built-in demo backend instead of a real server.
// It mirrors the API client's own switch: demo unless EXPO_PUBLIC_MOCK_NETWORK is "false".

type Env = Record<string, string | undefined>;

export function isDemoBackend(env: Env = process.env as Env): boolean {
  return env["EXPO_PUBLIC_MOCK_NETWORK"] !== "false";
}
