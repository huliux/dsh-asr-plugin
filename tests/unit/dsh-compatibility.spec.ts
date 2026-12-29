import { readFileSync } from "node:fs";
import { evaluatePluginCompatibility } from "@deepseek-ai/dsh-app-boot";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));

describe("DSH host admission", () => {
  it("declares host services without pinning the host or its Cordis runtime", () => {
    expect(manifest.engines).not.toHaveProperty("dsh");
    expect(manifest.peerDependencies["@deepseek-ai/cordis"]).toBe("*");
    for (const [name, range] of Object.entries(manifest.peerDependencies)) {
      if (name.startsWith("@deepseek-ai/dsh-")) expect(range, name).toBe("*");
    }
  });

  it.each([
    "0.2.0-rc.2", "0.2.2", "0.3.0-rc.4", "0.3.1", "0.4.1-alpha.1", "1.0.0", "2.0.0-beta.1",
  ])("admits DSH %s without an exemption", runtime => {
    expect(evaluatePluginCompatibility(manifest, {}, runtime)).toBeUndefined();
  });
});
