import { createApp } from './app.js';
import { config } from './config.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(`API Thépa démarrée sur http://localhost:${config.port}`);
});
