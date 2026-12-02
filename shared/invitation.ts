// New invitations: 8 uniformly random Crockford base32 characters (40 bits).
// Legacy 48-character hex codes remain valid until their original expiry.
export const INVITE_ALPHABET="0123456789abcdefghjkmnpqrstvwxyz";
export const INVITE_PATTERN="(?:[0-9a-hjkmnp-tv-zA-HJKMNP-TV-Z]{8}|[a-fA-F0-9]{48})";
export const normalizeInvitation=(code:string)=>code.trim().toLowerCase();
export const isShortInvitation=(code:string)=>/^[0-9a-hjkmnp-tv-z]{8}$/.test(code);
export const validInvitation=(code:string)=>isShortInvitation(code)||/^[a-f0-9]{48}$/.test(code);
export function createInvitation(){
 const bytes=crypto.getRandomValues(new Uint8Array(8));
 return Array.from(bytes,b=>INVITE_ALPHABET[b&31]).join("");
}
