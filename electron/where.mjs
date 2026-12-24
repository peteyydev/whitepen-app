/* The only two places Whitepen ever talks to. Empty means it isn't open yet, and the app says so. */
/* Where a note from “Send feedback” goes. See /feedback. */
export const FEEDBACK = 'https://feedback.whitepen.app/';
/* The folder new versions are fetched from: whatever is in the newest release. It is put into the app when it is made, by dist.mjs. */
export const UPDATES = 'https://github.com/peteyydev/whitepen-app/releases/latest/download';
