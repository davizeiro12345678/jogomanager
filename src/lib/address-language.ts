import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

/** The address in the bar, before the router maps it to a route. */
export const currentAddress = createIsomorphicFn()
  .server((): string => new URL(getRequest().url).pathname)
  .client((): string => window.location.pathname);
