require("dotenv").config();

const { env } = require("./config/env");
const { app } = require("./app");

app.listen(env.PORT, () => {
  console.log(`hb-technologies-api listening on :${env.PORT} (${env.NODE_ENV})`);
});
