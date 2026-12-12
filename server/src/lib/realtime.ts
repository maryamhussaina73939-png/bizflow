import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { env } from "../env";

let io: Server | undefined;

/** Socket.IO with the same httpOnly-cookie auth as the REST API. Each user joins a private room. */
export function initRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: env.CLIENT_URL, credentials: true } });
  io.use((socket, next) => {
    const m = /(?:^|;\s*)token=([^;]+)/.exec(socket.handshake.headers.cookie ?? "");
    try { socket.data.userId = (jwt.verify(decodeURIComponent(m?.[1] ?? ""), env.JWT_SECRET) as { sub: string }).sub; next(); }
    catch { next(new Error("unauthorized")); }
  });
  io.on("connection", (s) => s.join(`user:${s.data.userId}`));
}

/** No-op when sockets aren't initialised (e.g. in tests). */
export function emitToUser(userId: string, event: string, payload: unknown) {
  io?.to(`user:${userId}`).emit(event, payload);
}
