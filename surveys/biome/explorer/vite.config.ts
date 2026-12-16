import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

const SURVEY = resolve(import.meta.dirname, "..");
const INPUTS = [
  ...["export", "frames", "people", "places", "shapes", "vocab"].map((name) =>
    resolve(import.meta.dirname, `${name}.py`),
  ),
  resolve(import.meta.dirname, "labels.yaml"),
  resolve(SURVEY, "paths.py"),
  resolve(SURVEY, "schema.py"),
  resolve(SURVEY, "pipeline/survey.py"),
  resolve(SURVEY, "lexicon"),
  resolve(SURVEY, "data/outputs"),
];

function surveyData(): Plugin {
  const exportData = () =>
    execFileSync("uv", ["run", "python", "-m", "surveys.biome.explorer.export"], {
      cwd: import.meta.dirname,
      stdio: "inherit",
    });
  return {
    name: "survey-data",
    buildStart() {
      exportData();
    },
    configureServer(server) {
      server.watcher.add(INPUTS);
      server.watcher.on("change", (file) => {
        if (!INPUTS.some((input) => file.startsWith(input))) return;
        try {
          exportData();
          server.ws.send({ type: "full-reload" });
        } catch (error) {
          server.config.logger.error(`survey data export failed: ${String(error)}`);
        }
      });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [tailwindcss(), surveyData()],
  resolve: { tsconfigPaths: true },
  build: {
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: "charts", test: /[\\/](echarts|zrender)[\\/]/ }] },
      },
    },
  },
});
