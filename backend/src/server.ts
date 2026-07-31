import { env } from "./config/env";
import app from "./app";
import { startDigestScheduler } from "./jobs/scheduler";



app.listen(env.PORT, () => {
  console.log(`🚀 Server running on http://localhost:${env.PORT}`);
  startDigestScheduler();
});
