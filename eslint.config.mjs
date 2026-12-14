import core from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
const config = [
  ...core,
  ...ts,
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "temp/**", "dist/**"] },
  { rules: { "@next/next/no-img-element": "off" } },
];
export default config;
