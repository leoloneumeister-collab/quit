// Run one review from the command line (handy for testing or an external scheduler).
import { runCheck } from "../lib/check.js";

const report = await runCheck({ trigger: "cli", question: process.argv.slice(2).join(" ") || undefined });
console.log(report.markdown);
