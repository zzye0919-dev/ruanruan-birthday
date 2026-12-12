window.MomentCryptoLock = {
  async decryptSealedPayload(envelope, passphrase) {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) throw new Error('当前环境无法解密，请使用 HTTPS 或 localhost 打开舞台。');
    if (envelope?.version !== 1 || envelope.cipher !== 'AES-256-GCM' ||
        (envelope.kdf !== undefined && envelope.kdf !== 'PBKDF2-SHA256')) {
      throw new Error('这封密信的加密格式不受支持。');
    }
    const iterations = envelope.iterations === undefined ? 250000 : envelope.iterations;
    const decode = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
    let salt, iv, ciphertext;
    try {
      salt = decode(envelope.salt);
      iv = decode(envelope.iv);
      ciphertext = decode(envelope.ciphertext);
      if (!Number.isInteger(iterations) || iterations < 1 || iterations > 2000000 ||
          salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) throw new Error();
    } catch {
      throw new Error('密信文件不完整或参数无效。');
    }
    const material = await subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const key = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
      material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let plaintext;
    try {
      plaintext = await subtle.decrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, ciphertext);
    } catch {
      throw new Error('口令不正确，或密信文件已损坏。');
    }
    try {
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plaintext));
    } catch {
      throw new Error('密信内容无法读取。');
    }
  },
};
