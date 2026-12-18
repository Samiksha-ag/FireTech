// Account rules shared by the sign-up form and the server's validation.
export const USERNAME_RULE = /^[A-Za-z0-9_]{3,20}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128; // bounds the hashing work an attacker can request
