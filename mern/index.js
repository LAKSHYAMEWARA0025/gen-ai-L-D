// Week 2 + Week 3 API server.   Run: npm run api   ->   http://localhost:4000/api
import "../shared/config.js"; // loads .env
import { createChatModel } from "../shared/llm.js";
import { createApp } from "./app.js";
import { connectDB } from "./db.js";

const llm = createChatModel(); // one reusable model client for every feature

let disconnect;
try {
  disconnect = await connectDB();
} catch (error) {
  console.error("Database startup failed:", error.message);
  process.exit(1);
}

const port = Number(process.env.API_PORT) || 4000;
const server = createApp({ llm }).listen(port, () => console.log(`API listening on http://localhost:${port}/api`));

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(async () => {
      await disconnect();
      process.exit(0);
    });
  });
}
