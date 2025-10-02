// encryption.ts
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/**
 * สร้าง AES-GCM 256-bit key
 */
export async function generateKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true, // extractable
    ["encrypt", "decrypt"]
  );
}

/**
 * @param plaintext
 * @param key
 * @returns string format: cipher:iv
 */
export async function encryptToString(
  plaintext: string,
  key: CryptoKey
): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    textEncoder.encode(plaintext)
  );

  const cipher = Buffer.from(encryptedBuffer).toString("base64");
  const ivBase64 = Buffer.from(iv).toString("base64");

  return `${cipher}:${ivBase64}`;
}

/**

 * @param combinedString
 * @param key
 * @returns plaintext
 */
export async function decryptFromString(
  combinedString: string,
  key: CryptoKey
): Promise<string> {
  const [cipher, ivBase64] = combinedString.split(":");
  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: Uint8Array.from(Buffer.from(ivBase64, "base64")) },
    key,
    Buffer.from(cipher, "base64")
  );
  return textDecoder.decode(decryptedBuffer);
}
