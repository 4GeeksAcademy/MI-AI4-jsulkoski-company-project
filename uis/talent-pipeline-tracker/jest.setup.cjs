const { TextEncoder, TextDecoder } = require("node:util");
Object.assign(globalThis, { TextEncoder, TextDecoder });
const { ReadableStream, WritableStream, TransformStream } = require("node:stream/web");
Object.assign(globalThis, { ReadableStream, WritableStream, TransformStream });
const { MessageChannel, MessagePort } = require("node:worker_threads");
Object.assign(globalThis, { MessageChannel, MessagePort });
const { fetch, Headers, Request, Response } = require("undici");
Object.assign(globalThis, { fetch, Headers, Request, Response });
