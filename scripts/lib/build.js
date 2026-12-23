// Writes dist/<target>/<site>/: the public files, the agent files and wrangler.json.
import { execFile } from "node:child_process";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { COLLECTOR, GYM } from "@not-my-problem/demo-cases/companies.js";
import { COMPATIBILITY_DATE, ROOT, SITES, workerName } from "./settings.js";

const run = promisify(execFile);
const SKILL = path.join(ROOT, "vendor/agentic-web/skills/agentify-website");
const BYOK_ROUTER = "https://api.otari.ai/api/v1";
const MODEL = "alibaba/qwen3.8-flash";

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

export function distDir(target, site) {
  return path.join(ROOT, "dist", target.name, site);
}

export async function build(target, keys) {
  await Promise.all(SITES.map((site) => buildSite(site, target, keys)));
}

async function buildSite(site, target, keys) {
  const dist = distDir(target, site);
  const publicDir = path.join(dist, "public");
  await rm(publicDir, { recursive: true, force: true });
  await mkdir(publicDir, { recursive: true });
  await cp(path.join(ROOT, "sites", site, "public"), publicDir, { recursive: true });
  await cp(path.join(SKILL, "runtime"), path.join(publicDir, "runtime"), { recursive: true });
  await cp(path.join(ROOT, "sites/shared/base.css"), path.join(publicDir, "base.css"));
  if (site !== "case") await cp(path.join(ROOT, "sites/shared/window.js"), path.join(publicDir, "bridge/window.js"));
  if (site === "case") {
    await cp(path.join(SKILL, "templates/assistant.css"), path.join(publicDir, "assistant.css"));
    await cp(path.join(ROOT, "packages/demo-cases/src/situations.js"), path.join(publicDir, "lib/situations.js"));
    await cp(path.join(ROOT, "packages/demo-cases/src/companies.js"), path.join(publicDir, "lib/companies.js"));
  }
  await writeFile(path.join(publicDir, "origins.js"), `// Written by the build.\nexport const ORIGINS = ${json(target.origins).trim()};\n`);

  const { describe } = await import(path.join(ROOT, "sites", site, "network.js"));
  const network = describe(target.origins);
  await writeAgentFiles(publicDir, network, target);
  await writeFile(path.join(dist, "wrangler.json"), json(wranglerConfig(site, dist, keys)));
  if (target.ports && site === "gym") {
    await writeFile(path.join(dist, ".dev.vars"), `GYM_SIGNING_KEY='${JSON.stringify(keys.privateKey)}'\n`, { mode: 0o600 });
  }
}

async function writeAgentFiles(dir, network, target) {
  const { name, brand, frontAgent, description, sampleQueries, agentTools, agents, linkLabels, allowedPeers, replacements } = network;
  const hocon = {
    metadata: { description, sample_queries: sampleQueries },
    llm_config: { model_name: MODEL },
    max_steps: 12,
    ...(linkLabels ? { link_labels: linkLabels } : {}),
    commondefs: { replacement_strings: replacements },
    tools: agents,
  };
  const manifest = {
    brand,
    networks: [{ name, front_man: frontAgent, hocon: `./${name}.network.json`, description, tags: ["agentified-website"], sample_queries: sampleQueries }],
    // mock: true makes the runtime show its "MOCK LLM" badge until a visitor adds a key.
    llm_router: { base_url: `${target.origins.case}/api/llm/v1`, mock: true, byok_router: BYOK_ROUTER },
    allowed_peers: allowedPeers,
    peer_policy: { mode: "closed", deny_origins: [], note: "Calls only the sites in allowed_peers, after the visitor agrees." },
    agent_mcp: { protocol: "nsdeploy-agent-mcp/v1", network: name, front_man: frontAgent, available: false, reason: "No public MCP server." },
    linking: {
      protocol: "nsdeploy-link/v1",
      exports: [{ network: name, front_man: frontAgent, aliases: [name, frontAgent], url: name }],
      imports: [],
      link_updates: { mode: "browser-local" },
    },
    deployment: { mode: "static", self_contained_runtime: true, browser_mock: false, direct_byok: true, direct_mcp_requires_cors: true, public_mcp_facade: false },
    actions: { version: 1, module: "./site-actions.js", bridge: "./bridge/action-bridge.html", agentTools },
  };
  await writeFile(path.join(dir, `${name}.hocon`), json(hocon));
  await writeFile(path.join(dir, "agent-manifest.json"), json(manifest));
  await writeFile(path.join(dir, "links.json"), json({ version: 1, networks: { [name]: {} } }));
  const shared = ["/agent-manifest.json", `/${name}.network.json`, "/links.json", "/agent-mcp.json", "/.well-known/nsdeploy.json", "/.well-known/nsdeploy-agent.json"];
  await writeFile(path.join(dir, "_headers"), [
    ...shared.map((file) => `${file}\n  Access-Control-Allow-Origin: *`),
    "/runtime/sandbox-worker.js\n  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
    "",
  ].join("\n"));
  // The challenge's own build script checks the files and writes the network and bridge.
  const args = [path.join(SKILL, "scripts/build_network.mjs"), path.join(dir, `${name}.hocon`), "--manifest", path.join(dir, "agent-manifest.json")];
  try {
    const { stdout, stderr } = await run(process.execPath, args);
    if (process.env.NMP_VERBOSE) console.log(stdout, stderr);
  } catch (error) {
    throw new Error(`The agent files for ${name} were refused:\n${error.stdout}${error.stderr}`);
  }
}

function wranglerConfig(site, dist, keys) {
  const config = {
    name: workerName(site),
    main: path.relative(dist, path.join(ROOT, "sites", site, "src/worker.js")),
    compatibility_date: COMPATIBILITY_DATE,
    workers_dev: true,
    assets: { directory: "./public", binding: "ASSETS", run_worker_first: ["/api/*"] },
  };
  if (site === "case") {
    config.services = [{ binding: "COLLECTOR", service: workerName("collector"), entrypoint: "CaseDesk" }];
    config.ratelimits = [{ name: "NEW_CASE_LIMIT", namespace_id: "1001", simple: { limit: 10, period: 60 } }];
    config.vars = { ALLOWED_MODELS: [MODEL], MODEL_DAILY_LIMIT: 5000, MODEL_SPEND_CAP: 0 };
  }
  if (site === "gym") {
    config.assets.run_worker_first.push("/staff", "/.well-known/payment-statement-keys.json");
    config.vars = { GYM_KEY_NAME: keys.keyName, GYM_PUBLIC_KEY: keys.publicKey };
  }
  if (site === "collector") {
    config.assets.run_worker_first.push("/closing-requirements.json");
    config.durable_objects = { bindings: [{ name: "CASES", class_name: "CaseRecord" }] };
    config.migrations = [{ tag: "v1", new_sqlite_classes: ["CaseRecord"] }];
    // The collector trusts this gym key by configuration. See design decision 3.
    config.vars = { COLLECTOR_ID: COLLECTOR.id, TRUSTED_ISSUERS: { [GYM.id]: { [keys.keyName]: keys.publicKey } } };
  }
  return config;
}
