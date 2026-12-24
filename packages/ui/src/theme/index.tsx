import React, { createContext, useContext } from "react";
import { colorTokens } from "../tokens";

// Which palette the shared components draw with. The app's ThemeProvider sets it from the
// seller's appearance setting; anything rendered outside a provider draws the day palette.
export type UiScheme = "light" | "dark";

const UiSchemeContext = createContext<UiScheme>("light");

export interface UiSchemeProviderProps {
  scheme: UiScheme;
  children: React.ReactNode;
}

export function UiSchemeProvider({ scheme, children }: UiSchemeProviderProps): React.JSX.Element {
  return <UiSchemeContext.Provider value={scheme}>{children}</UiSchemeContext.Provider>;
}

export function useUiScheme(): UiScheme {
  return useContext(UiSchemeContext);
}

export function useUiColors(): (typeof colorTokens)[UiScheme] {
  return colorTokens[useUiScheme()];
}
