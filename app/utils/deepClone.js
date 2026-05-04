// JSON-based deep clone — survives Vue/Pinia reactive proxies that
// `structuredClone` chokes on. All cloned data in this app is plain
// numbers/strings/objects/arrays, so JSON serialization is sufficient.
export const deepClone = (v) => JSON.parse(JSON.stringify(v))
