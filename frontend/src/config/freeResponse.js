// The merged backend supports persisted free-response joining and resolution.
// Set either variable to "false" to opt out in a specific environment.
export const FREE_RESPONSE_JOIN_ENABLED =
  import.meta.env.VITE_FREE_RESPONSE_JOIN_ENABLED !== "false";

export const FREE_RESPONSE_RESOLVE_ENABLED =
  import.meta.env.VITE_FREE_RESPONSE_RESOLVE_ENABLED !== "false";
