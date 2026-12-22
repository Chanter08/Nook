/** Shared input settings, so password managers fill and save the right fields. */
export const usernameField = { label: "Username", name: "username", autoComplete: "username", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, minLength: 3, maxLength: 30, required: true } as const;
export const newPasswordField = { type: "password", name: "new-password", autoComplete: "new-password", minLength: 8, maxLength: 200, required: true, hint: "At least 8 characters." } as const;
