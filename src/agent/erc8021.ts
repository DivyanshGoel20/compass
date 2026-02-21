/**
 * ERC-8021 data suffix for Base Builder Codes.
 * Format: txData + schemaData + schemaId (0x00) + ercMarker (16 bytes 0x8021...)
 * schemaData for schema 0: <codes as ASCII hex> + <length byte>
 * Register your code at https://base.dev (Settings → Builder Code).
 */
const ERC_MARKER =
  "0x80218021802180218021802180218021";

function toHexByte(n: number): string {
  const h = n.toString(16);
  return h.length === 1 ? "0" + h : h;
}

/**
 * Appends ERC-8021 attribution suffix to transaction calldata.
 * @param txData - Original calldata (0x-prefixed hex)
 * @param codes - Builder codes (e.g. from base.dev)
 * @returns Calldata with suffix appended
 */
export function appendAttribution(txData: string, codes: string[]): string {
  const code = codes[0] ?? "baseagent";
  const codeBytes = Buffer.from(code, "ascii");
  const lengthByte = codeBytes.length;
  const schemaData =
    "0x" +
    Array.from(codeBytes)
      .map((b) => toHexByte(b))
      .join("") +
    toHexByte(lengthByte);
  const schemaId = "00";
  const dataSuffix = schemaData.slice(2) + schemaId + ERC_MARKER.slice(2);
  const cleanTx = txData.startsWith("0x") ? txData.slice(2) : txData;
  return "0x" + cleanTx + dataSuffix;
}
