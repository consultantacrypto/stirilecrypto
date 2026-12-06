/** True only when the env var is exactly "true" (case-insensitive). Unset means off. */
export function envFlag(name: string): boolean {
  return process.env[name]?.trim().toLowerCase() === 'true';
}

/** Unused AI chat route. Off unless AI_CHAT_ENABLED=true. */
export function aiChatEnabled(): boolean {
  return envFlag('AI_CHAT_ENABLED');
}

/**
 * Card payments. Off unless PAYMENTS_ENABLED=true and STRIPE_SECRET_KEY is set.
 * There is no Stripe SDK in the repo; checkout uses the Stripe REST API.
 */
export function paymentsEnabled(): boolean {
  return envFlag('PAYMENTS_ENABLED') && Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

/**
 * Anonymous affiliate/wallet events. Off unless AFFILIATE_TRACKING_ENABLED=true.
 * The browser half is separate and also off unless
 * NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED=true.
 */
export function affiliateTrackingEnabled(): boolean {
  return envFlag('AFFILIATE_TRACKING_ENABLED');
}

/**
 * Browser switch for affiliate events. Off unless the public env var is exactly "true".
 * The property access has to be direct: Next inlines NEXT_PUBLIC_ values only then.
 * A dynamic process.env[name] lookup stays empty in the browser bundle.
 */
export function affiliateTrackingClientEnabled(): boolean {
  return process.env.NEXT_PUBLIC_AFFILIATE_TRACKING_ENABLED?.trim().toLowerCase() === 'true';
}
