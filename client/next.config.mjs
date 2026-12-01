import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  // O backend tem outro package-lock.json na pasta acima; a raiz deste app é a pasta client.
  turbopack: { root: dirname(fileURLToPath(import.meta.url)) },
  // Permite abrir o frontend em modo dev pelo IP da máquina na rede local (multiplayer em LAN).
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*']
};

export default nextConfig;
