import { createContext, useContext } from "solid-js";
import type { PartyApi } from "./api.ts";

export const ApiContext = createContext<PartyApi>();

export function useApi(): PartyApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi needs an ApiContext");
  return api;
}
