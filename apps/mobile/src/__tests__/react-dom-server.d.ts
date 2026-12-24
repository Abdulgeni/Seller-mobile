// Minimal typing for the one react-dom/server function the render checks use.
declare module "react-dom/server" {
  import type { ReactNode } from "react";
  export function renderToString(node: ReactNode): string;
}
