export function extractKeyFromUrl(url: string): string {
  const match = url.match(/\/object\/(?:public|sign)\/[^/]+\/(.+?)(?:\?|$)/);
  if (!match) {
    throw new Error(`Cannot parse storage key from URL: ${url}`);
  }
  return decodeURIComponent(match[1]);
}

