import type { Configuration } from "lint-staged";

const config: Configuration = {
  "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
  "*.{json,md,css,scss,yml,yaml}": "prettier --write",
};

export default config;
