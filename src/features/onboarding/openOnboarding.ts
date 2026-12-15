/**
 * Ask the shell to open the business setup wizard (e.g. from the account
 * menu). Kept apart from the wizard so callers don't pull it into their chunk.
 */
export const openOnboarding = () => window.dispatchEvent(new CustomEvent("raqimo:onboarding:open"));
