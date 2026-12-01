// The merged backend authorizes creator-only LOCKED -> OPEN transitions.
// This flag is a rollout control, not an authorization boundary.
export const BET_UNLOCK_ENABLED =
  import.meta.env.VITE_BET_UNLOCK_ENABLED !== "false";
