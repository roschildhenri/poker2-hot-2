/**
 * PM2 ecosystem config for this Poker44 miner instance.
 *
 * Unlike the config this repo shipped with (which hardcoded the source
 * top-miner's own wallet/path/port), every identity value here is read from
 * this project's own `.env` at the repo root, so each of the poker2-hot-*
 * clones runs under its own wallet/hotkey/port/model without editing this
 * file directly.
 *
 * Usage:
 *   pm2 start scripts/miner/ecosystem.config.cjs
 *   pm2 save
 */
const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..", "..");

function loadEnvFile(envPath) {
  const env = {};
  if (!fs.existsSync(envPath)) return env;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

function required(env, key) {
  const value = env[key];
  if (!value) {
    throw new Error(`Missing ${key} in ${REPO_ROOT}/.env`);
  }
  return value;
}

const dotenv = loadEnvFile(path.join(REPO_ROOT, ".env"));

const WALLET_NAME = required(dotenv, "POKER44_WALLET_NAME");
const WALLET_HOTKEY = required(dotenv, "POKER44_WALLET_HOTKEY");
const NETUID = dotenv.POKER44_NETUID || "126";
const AXON_PORT = required(dotenv, "POKER44_AXON_PORT");
const PM2_NAME = dotenv.POKER44_PM2_NAME || `poker44_miner_${WALLET_HOTKEY}`;

module.exports = {
  apps: [
    {
      name: PM2_NAME,
      cwd: REPO_ROOT,
      script: "./miner_env/bin/python",
      args: [
        "./neurons/miner.py",
        "--netuid",
        NETUID,
        "--wallet.name",
        WALLET_NAME,
        "--wallet.hotkey",
        WALLET_HOTKEY,
        "--subtensor.network",
        "finney",
        "--axon.port",
        AXON_PORT,
        "--logging.debug",
        "--blacklist.force_validator_permit",
      ],
      interpreter: "none",
      env: {
        PYTHONPATH: REPO_ROOT,
        POKER44_MODEL_PATH: dotenv.POKER44_MODEL_PATH || "",
        POKER44_MODEL_NAME: dotenv.POKER44_MODEL_NAME || "",
        POKER44_MODEL_VERSION: dotenv.POKER44_MODEL_VERSION || "",
        POKER44_MODEL_FRAMEWORK: dotenv.POKER44_MODEL_FRAMEWORK || "",
        POKER44_MODEL_REPO_URL: dotenv.POKER44_MODEL_REPO_URL || "",
        POKER44_MODEL_OPEN_SOURCE: "true",
        POKER44_MODEL_TRAINING_DATA_SOURCES: "released_training_benchmark",
        POKER44_MODEL_TRAINING_DATA_STATEMENT:
          dotenv.POKER44_MODEL_TRAINING_DATA_STATEMENT || "",
        POKER44_MODEL_PRIVATE_DATA_ATTESTATION:
          "No private data used. Training uses only the public benchmark API corpus.",
        POKER44_MODEL_DATA_ATTESTATION:
          "No private data used. Training uses only the public benchmark API corpus.",
        POKER44_LOG_SCORE_ARRAYS: "1",
        POKER44_LOG_SCORE_COMPONENTS: "1",
      },
    },
  ],
};
