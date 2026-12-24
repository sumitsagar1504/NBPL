import next from "eslint-config-next/core-web-vitals";
const config = [
  {
    ignores: [
      ".next/**",
      ".next-*/**",
      "playwright-report/**",
      "test-results/**",
      "next-env.d.ts",
    ],
  },
  ...next,
];
export default config;
