// Genuine Web Crypto API E2EE: ECDH (P-256) + AES-256-GCM

const STORAGE_PREFIX = "debtsync_ecdh_priv_";

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Generates or loads the user's ECDH P-256 keypair.
 * Private key is stored locally in localStorage; public key is returned as Base64 JWK.
 */
export async function getOrCreateIdentityKeyPair(userId: string): Promise<{
  publicKeyBase64: string;
  privateKey: CryptoKey;
}> {
  const saved = typeof window !== "undefined" ? localStorage.getItem(STORAGE_PREFIX + userId) : null;

  if (saved) {
    const parsed = JSON.parse(saved) as { publicJwk: JsonWebKey; privateJwk: JsonWebKey };
    const privateKey = await crypto.subtle.importKey(
      "jwk",
      parsed.privateJwk,
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveKey"]
    );
    return {
      publicKeyBase64: btoa(JSON.stringify(parsed.publicJwk)),
      privateKey,
    };
  }

  const keyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveKey"]
  );

  const publicJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);
  const privateJwk = await crypto.subtle.exportKey("jwk", keyPair.privateKey);

  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_PREFIX + userId, JSON.stringify({ publicJwk, privateJwk }));
  }

  return {
    publicKeyBase64: btoa(JSON.stringify(publicJwk)),
    privateKey: keyPair.privateKey,
  };
}

/**
 * Derives a shared AES-256-GCM symmetric key from my private key and friend's public key.
 */
export async function deriveSharedKey(
  myPrivateKey: CryptoKey,
  peerPublicKeyBase64: string
): Promise<CryptoKey> {
  const peerJwk = JSON.parse(atob(peerPublicKeyBase64)) as JsonWebKey;
  const peerPublicKey = await crypto.subtle.importKey(
    "jwk",
    peerJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  return crypto.subtle.deriveKey(
    { name: "ECDH", public: peerPublicKey },
    myPrivateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts a plaintext message using AES-256-GCM with a random 12-byte IV.
 */
export async function encryptMessage(
  sharedKey: CryptoKey,
  plaintext: string
): Promise<{ ciphertext: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    sharedKey,
    encoded
  );

  return {
    ciphertext: bufferToBase64(encrypted),
    iv: bufferToBase64(iv.buffer),
  };
}

/**
 * Decrypts an AES-256-GCM ciphertext back into plaintext.
 */
export async function decryptMessage(
  sharedKey: CryptoKey,
  ciphertext: string,
  iv: string
): Promise<string> {
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(base64ToBuffer(iv)) },
      sharedKey,
      base64ToBuffer(ciphertext)
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return "[Encrypted message — key unavailable on this device]";
  }
}
