import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import https from 'node:https';
import type { AddressInfo } from 'node:net';
import { generate } from 'selfsigned';

/**
 * A local HTTP(S) server for tests that must run without any external website. It records every
 * request, so a test can prove that a URL was (or, for restricted pages, was never) fetched.
 */

export interface FixtureHit {
  method: string;
  url: string;
  userAgent: string | undefined;
}

export interface FixtureServer {
  port: number;
  /** Every request received, in order. */
  hits: FixtureHit[];
  /** PEM certificate to trust for the HTTPS variant; null for plain HTTP. */
  ca: string | null;
  close(): Promise<void>;
}

export type FixtureHandler = (request: IncomingMessage, response: ServerResponse) => void;

async function listen(server: http.Server | https.Server, hits: FixtureHit[], ca: string | null): Promise<FixtureServer> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    port,
    hits,
    ca,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

function recorder(hits: FixtureHit[], handler: FixtureHandler): FixtureHandler {
  return (request, response) => {
    hits.push({
      method: request.method ?? '',
      url: request.url ?? '',
      userAgent: request.headers['user-agent'],
    });
    handler(request, response);
  };
}

export async function startFixtureServer(handler: FixtureHandler): Promise<FixtureServer> {
  const hits: FixtureHit[] = [];
  return listen(http.createServer(recorder(hits, handler)), hits, null);
}

/** HTTPS fixture with a freshly generated self-signed certificate valid for `hostname`. */
export async function startTlsFixtureServer(
  handler: FixtureHandler,
  hostname = 'fixture.test',
): Promise<FixtureServer> {
  const pems = await generate([{ name: 'commonName', value: hostname }], {
    algorithm: 'sha256',
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: hostname }] }],
  });
  const hits: FixtureHit[] = [];
  const server = https.createServer({ key: pems.private, cert: pems.cert }, recorder(hits, handler));
  return listen(server, hits, pems.cert);
}
