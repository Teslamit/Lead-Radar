// LAUNCH_MODE=waitlist closes sign-ups: the sign-up form turns into an email waitlist, so you can
// collect interest before opening. Anything else (or unset) leaves sign-ups open. People who
// already have an account can still sign in.
export const signupsClosed = () => process.env.LAUNCH_MODE === "waitlist";
