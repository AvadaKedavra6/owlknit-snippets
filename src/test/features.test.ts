/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MarkupContent } from "vscode-languageserver";
import { provideCompletions } from "../features/completion";
import { provideDiagnostics } from "../features/diagnostics";
import { provideHover } from "../features/hover";
import { provideInlayHints } from "../features/inlayHints";
import { provideSignatureHelp } from "../features/signatureHelp";
import { formatType } from "../types/format";
import { TestProject, controllerHeader } from "./helpers";

const clientPath = "/game/src/client/Controllers/HUDController.luau";
const serverPath = "/game/src/server/Services/ShopService.luau";

function labels(project: TestProject, filePath: string, text: string): string[] {
    const { context, offset } = project.withCursor(filePath, text);
    return provideCompletions(context, offset).map((item) => item.label);
}

describe("inference", () => {
    it("gives the client view of a Service on the client", () => {
        const project = new TestProject();
        const context = project.add(clientPath, `${controllerHeader}local CoinService = Owl.GetService("CoinService")\nlocal result = CoinService:GetCoins(5)\n`);
        const inference = context.analysis.inference;
        const statements = context.analysis.chunk.block.statements;
        const last = statements[statements.length - 1];

        assert.ok(last.kind === "Local");
        assert.equal(formatType(inference.typeOf(last.values[0])), "Promise<number>");
    });

    it("types hook parameters", () => {
        const project = new TestProject();
        const context = project.add(serverPath, `local Owl = require(game.ReplicatedStorage.OwlKnit)
local ShopService = Owl.CreateService({ Name = "ShopService" })
function ShopService:OwlOnPlayerAdded(plr)
end
return ShopService
`);
        const hints = provideInlayHints(context, { start: 0, end: context.document.getText().length });

        assert.ok(hints.some((hint) => hint.label === ": Player"));
    });
});

describe("completion", () => {
    it("lists the Owl API", () => {
        const project = new TestProject();
        const items = labels(project, clientPath, `${controllerHeader}Owl.|`);

        assert.ok(items.includes("GetService"));
        assert.ok(items.includes("Util"));
    });

    it("lists client members with a colon", () => {
        const project = new TestProject();
        const items = labels(project, clientPath, `${controllerHeader}local CoinService = Owl.GetService("CoinService")\nCoinService:|`);

        assert.deepEqual(items, ["GetCoins"]);
    });

    it("completes Service names inside strings", () => {
        const project = new TestProject();
        const items = labels(project, clientPath, `${controllerHeader}local CoinService = Owl.GetService("|")`);

        assert.deepEqual(items, ["CoinService"]);
    });

    it("completes option keys and values", () => {
        const project = new TestProject();
        const keys = labels(project, serverPath, `local Owl = require(game.ReplicatedStorage.OwlKnit)\nOwl.Util.Component.new({ Tag = "Door", | })`);
        const values = labels(project, serverPath, `local Owl = require(game.ReplicatedStorage.OwlKnit)\nOwl.Util.Component.new({ Tag = "Door", Type = "|" })`);

        assert.ok(keys.includes("Type"));
        assert.ok(!keys.includes("Tag"));
        assert.deepEqual(values, ["Server", "Client", "Shared"]);
    });

    it("completes hooks for the right side", () => {
        const project = new TestProject();
        const items = labels(project, clientPath, `${controllerHeader}function HUDController:|`);

        assert.ok(items.includes("OwlOnLocalPlayerReady"));
        assert.ok(!items.includes("OwlOnPlayerAdded"));
    });

    it("imports Owl automatically", () => {
        const project = new TestProject();
        const { context, offset } = project.withCursor("/game/src/server/Other.luau", `local Players = game:GetService("Players")\n\nlocal x = Ow|`);
        const [item] = provideCompletions(context, offset);

        assert.equal(item.label, "Owl");
        assert.match(item.additionalTextEdits?.[0].newText ?? "", /local Owl = require\(ReplicatedStorage\.OwlKnit\)/);
    });
});

describe("hover and signature help", () => {
    it("shows the config table of Owl.CreateService", () => {
        const project = new TestProject();
        const { context, offset } = project.withCursor(serverPath, `local Owl = require(game.ReplicatedStorage.OwlKnit)\nlocal Shop = Owl.Create|Service({ Name = "Shop" })`);
        const hover = provideHover(context, offset);
        const value = (hover?.contents as MarkupContent).value;

        assert.match(value, /function Owl\.CreateService\(config: ServiceConfig\): Service/);
        assert.match(value, /type ServiceConfig = \{\n {4}Name: string,/);
    });

    it("tracks the active parameter", () => {
        const project = new TestProject();
        const { context, offset } = project.withCursor(clientPath, `${controllerHeader}Owl.Util.Scheduler:Every(1, |)`);
        const help = provideSignatureHelp(context, offset);

        assert.equal(help?.activeParameter, 1);
        assert.match(help?.signatures[0].label ?? "", /^Owl\.Util\.Scheduler:Every\(interval: number, fn: /);
    });
});

describe("diagnostics", () => {
    function codes(project: TestProject, filePath: string, text: string): string[] {
        return provideDiagnostics(project.add(filePath, text)).map((diagnostic) => String(diagnostic.code));
    }

    it("accepts a correct Service", () => {
        const project = new TestProject();
        const context = project.add("/game/src/server/Services/CoinService.luau", project.project.get("file:///game/src/server/Services/CoinService.luau")?.text ?? "");

        assert.deepEqual(provideDiagnostics(context), []);
    });

    it("finds hook typos and wrong side hooks", () => {
        const project = new TestProject();
        const result = codes(project, serverPath, `local Owl = require(game.ReplicatedStorage.OwlKnit)
local ShopService = Owl.CreateService({ Name = "ShopService" })
function ShopService:OwlOnPlayerAded(plr) end
function ShopService:OwlOnLocalPlayerReady(plr) end
return ShopService
`);

        assert.deepEqual(result, ["unknown-hook", "wrong-side-hook"]);
    });

    it("checks names, options and values", () => {
        const project = new TestProject();
        const result = codes(project, clientPath, `${controllerHeader}
function HUDController:OwlStart()
	local coins = Owl.GetService("CoinSrvice")
	Owl.Util.Component.new({ Tag = "Door", Type = "Sever", Ancestorz = {} })
end
return HUDController
`);

        assert.deepEqual(result.sort(), ["invalid-value", "unknown-name", "unknown-option"]);
    });

    it("reports a missing return and unvalidated remotes", () => {
        const project = new TestProject();
        const result = codes(project, serverPath, `local Owl = require(game.ReplicatedStorage.OwlKnit)
local ShopService = Owl.CreateService({
	Name = "ShopService",
	Client = { Buy = function(self, plr, id) end },
})
`);

        assert.deepEqual(result.sort(), ["missing-return", "unvalidated-remote"]);
    });

    it("warns about APIs used on the wrong side", () => {
        const project = new TestProject();
        const result = codes(project, serverPath, `local Owl = require(game.ReplicatedStorage.OwlKnit)
local ShopService = Owl.CreateService({ Name = "ShopService" })
function ShopService:OwlStart()
	local hud = Owl.GetController("HUDController")
end
return ShopService
`);

        assert.deepEqual(result, ["wrong-side"]);
    });
});

describe("OwlKnit 1.2.1", () => {
    it("knows OwlOnPlayerReadyTimeout and ReadyTimeout", () => {
        const project = new TestProject();
        const hooks = labels(project, serverPath, `local Owl = require(game.ReplicatedStorage.OwlKnit)\nlocal ShopService = Owl.CreateService({ Name = "ShopService" })\nfunction ShopService:|`);
        const keys = labels(project, "/game/src/server/main.server.luau", `local Owl = require(game.ReplicatedStorage.OwlKnit)\nOwl.Start({ | })`);
        const context = project.add(serverPath, `local Owl = require(game.ReplicatedStorage.OwlKnit)
local ShopService = Owl.CreateService({ Name = "ShopService" })
function ShopService:OwlOnPlayerReadyTimeout(plr, seconds)
	plr:Kick("Too slow")
end
return ShopService
`);

        assert.ok(hooks.includes("OwlOnPlayerReadyTimeout"));
        assert.ok(keys.includes("ReadyTimeout"));
        assert.deepEqual(provideDiagnostics(context), []);
    });
});