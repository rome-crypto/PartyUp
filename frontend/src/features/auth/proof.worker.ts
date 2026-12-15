import { sha256 } from '@noble/hashes/sha2.js'

self.onmessage = ({ data }) => {
  const { challenge, bits, expires } = data
  const encoder = new TextEncoder()
  const prefix = sha256.create().update(encoder.encode(challenge + ':'))
  // Сервер требует от 16 до 22 нулевых битов в начале хеша.
  for (let nonce = 0; Date.now() < expires * 1000; nonce++) {
    const hash = prefix.clone().update(encoder.encode(String(nonce))).digest()
    if (hash[0] === 0 && hash[1] === 0 && hash[2] < 2 ** (24 - bits)) {
      self.postMessage(nonce)
      return
    }
  }
  self.postMessage(null)
}
