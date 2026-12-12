import { createServer } from "http";
import { app } from "./app";
import { env } from "./env";
import { initRealtime } from "./lib/realtime";

const server = createServer(app);
initRealtime(server);
server.listen(env.PORT, () => console.log(`BizFlow API on :${env.PORT}`));
