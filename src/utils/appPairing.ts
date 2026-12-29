import type { AppPairingInfoDTO } from "@/api/system/user";

export interface BrowserLocationLike {
  protocol: string;
  hostname: string;
  port: string;
  origin: string;
}

export interface MobilePairingViewModel {
  /** 当前浏览器是否为明文 HTTP 访问 */
  isHttpProtocol: boolean;
  /** 供用户一键复制的服务端连接地址 */
  serverUrl: string;
  /** 推荐升级的 HTTPS 示例地址（仅明文 HTTP 下提供引导） */
  suggestedHttpsUrl: string;
  /** 是否持有合法的 64 位十六进制自签 TLS 证书指纹 */
  hasValidFingerprint: boolean;
  /** 64 位小写十六进制 SHA-256(cert.der) 指纹 */
  fingerprint64: string;
  /** 末尾 8 位大写视觉复核码（TLS-OOB-8） */
  oob8: string;
  /** 100% 兼容 FortuneBoot-App TlsPinOutOfBandParser 的 fortuneboot-pin://pair 二维码 URI */
  pairingUri: string;
}

const HEX64_REGEX = /^[0-9a-f]{64}$/i;

/**
 * 构建「连接手机 App」配对视图模型。
 *
 * 【工程约束 / 防误报】
 * 移动端 `FortuneBoot-App` (`TlsPinOutOfBandParser.parse`) 严格校验：
 * - `scheme === "fortuneboot-pin"` 且 `host === "pair"`
 * - `fp` 为 64 位十六进制 `SHA-256(cert.der)`
 * - 可选 `host`（剥离 IPv6 方括号）与 `port`（`1..65535`）用于主机防窜配校验，同时携带 `url` 供一键回填服务端地址。
 */
export function buildMobilePairingPayload(
  loc: BrowserLocationLike,
  info?: AppPairingInfoDTO | null
): MobilePairingViewModel {
  const protocol = (loc.protocol || "https:").toLowerCase();
  const isHttpProtocol = protocol === "http:";
  const rawHost = (loc.hostname || "localhost").trim();
  const cleanHost = rawHost.replace(/^\[|\]$/g, "");
  const formattedHost =
    cleanHost.includes(":") && !rawHost.startsWith("[")
      ? `[${cleanHost}]`
      : rawHost;

  const browserPortNum = loc.port ? Number.parseInt(loc.port, 10) : NaN;
  const backendTlsPort =
    info?.serverPort && info.serverPort > 0 ? info.serverPort : 8443;

  const effectivePort = !Number.isNaN(browserPortNum)
    ? browserPortNum
    : isHttpProtocol
      ? 80
      : 443;

  const suggestedTlsPort = !isHttpProtocol
    ? effectivePort
    : backendTlsPort === 8080
      ? 8443
      : backendTlsPort;

  const suggestedHttpsUrl =
    suggestedTlsPort === 443
      ? `https://${formattedHost}`
      : `https://${formattedHost}:${suggestedTlsPort}`;

  const serverUrl = loc.origin || suggestedHttpsUrl;

  const rawFp = (info?.certSha256Fingerprint || "").trim().toLowerCase();
  const hasValidFingerprint = HEX64_REGEX.test(rawFp);
  const fingerprint64 = hasValidFingerprint ? rawFp : "";
  const oob8 = hasValidFingerprint
    ? (info?.oob8 || fingerprint64.slice(-8)).toUpperCase()
    : "";

  const pairingTargetUrl = isHttpProtocol ? suggestedHttpsUrl : serverUrl;
  const pairingTargetPort = isHttpProtocol ? suggestedTlsPort : effectivePort;

  const pairingUri = hasValidFingerprint
    ? `fortuneboot-pin://pair?url=${encodeURIComponent(pairingTargetUrl)}&fp=${fingerprint64}&host=${encodeURIComponent(cleanHost)}&port=${pairingTargetPort}`
    : "";

  return {
    isHttpProtocol,
    serverUrl,
    suggestedHttpsUrl,
    hasValidFingerprint,
    fingerprint64,
    oob8,
    pairingUri
  };
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback to textarea copy in non-secure / older contexts
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "readonly");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}
