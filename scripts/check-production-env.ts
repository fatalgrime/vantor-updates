import { config } from "dotenv";
import { productionConfigErrors } from "../lib/production-config";

config({ path: [".env.local", ".env"], quiet: true });
const errors = productionConfigErrors(process.env);
if (errors.length) {
  for (const error of errors) console.error(`FAIL ${error}`);
  process.exitCode = 1;
} else {
  console.log(
    "PASS production environment format and secret lengths. Live connectivity is not tested.",
  );
}
