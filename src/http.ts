const USER_AGENT = "job-finder/0.1 (personal weekly job digest)";

async function get(url: string, accept: string): Promise<Response> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: accept },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res;
}

export async function getJson<T>(url: string): Promise<T> {
  return (await (await get(url, "application/json")).json()) as T;
}

export async function getText(url: string): Promise<string> {
  return (await get(url, "application/rss+xml, application/xml, text/xml, */*")).text();
}
