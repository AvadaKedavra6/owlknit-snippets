/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import assert from "node:assert/strict";
import { ChildProcess, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { after, before, describe, it } from "node:test";
import { MessageConnection, StreamMessageReader, StreamMessageWriter, createMessageConnection } from "vscode-jsonrpc/node";
import { CompletionItem, Hover, InlayHint, MarkupContent, PublishDiagnosticsParams } from "vscode-languageserver";
import { URI } from "vscode-uri";
import { coinService, controllerHeader } from "./helpers";

describe("language server", () => {
    let workspace: string;
    let server: ChildProcess;
    let connection: MessageConnection;
    const diagnostics = new Map<string, PublishDiagnosticsParams>();

    const controllerText = `${controllerHeader}
function HUDController:OwlStart()
	local CoinService = Owl.GetService("CoinService")
	CoinService:GetCoins(5)
	Owl.GetService("CoinSrvice")
end

return HUDController
`;

    let controllerUri: string;

    before(async () => {
        workspace = mkdtempSync(path.join(tmpdir(), "owlknit-"));
        mkdirSync(path.join(workspace, "src", "server"), { recursive: true });
        mkdirSync(path.join(workspace, "src", "client"), { recursive: true });
        writeFileSync(path.join(workspace, "src", "server", "CoinService.luau"), coinService);

        const controllerPath = path.join(workspace, "src", "client", "HUDController.luau");
        writeFileSync(controllerPath, controllerText);
        controllerUri = URI.file(controllerPath).toString();

        server = spawn(process.execPath, [path.join(__dirname, "..", "server", "server.js"), "--stdio"]);
        connection = createMessageConnection(new StreamMessageReader(server.stdout!), new StreamMessageWriter(server.stdin!));

        connection.onNotification("textDocument/publishDiagnostics", (params: PublishDiagnosticsParams) => {
            diagnostics.set(params.uri, params);
        });

        connection.listen();

        await connection.sendRequest("initialize", {
            processId: process.pid,
            rootUri: URI.file(workspace).toString(),
            workspaceFolders: [{ uri: URI.file(workspace).toString(), name: "game" }],
            capabilities: {},
        });

        connection.sendNotification("initialized", {});
        await wait(300);

        connection.sendNotification("textDocument/didOpen", {
            textDocument: { uri: controllerUri, languageId: "luau", version: 1, text: controllerText },
        });
    });

    after(() => {
        connection.dispose();
        server.kill();
        rmSync(workspace, { recursive: true, force: true });
    });

    it("indexes the workspace and completes client members", async () => {
        const line = controllerText.split("\n").findIndex((text) => text.includes("CoinService:GetCoins"));
        const character = controllerText.split("\n")[line].indexOf(":") + 1;

        const items = await connection.sendRequest<CompletionItem[]>("textDocument/completion", {
            textDocument: { uri: controllerUri },
            position: { line, character },
        });

        assert.deepEqual(items.map((item) => item.label), ["GetCoins"]);
    });

    it("answers hovers", async () => {
        const line = controllerText.split("\n").findIndex((text) => text.includes("Owl.GetService(\"CoinService\")"));
        const character = controllerText.split("\n")[line].indexOf("GetService") + 2;

        const hover = await connection.sendRequest<Hover>("textDocument/hover", {
            textDocument: { uri: controllerUri },
            position: { line, character },
        });

        assert.match((hover.contents as MarkupContent).value, /function Owl\.GetService\(name: ServiceName\): Service/);
    });

    it("sends inlay hints", async () => {
        const hints = await connection.sendRequest<InlayHint[]>("textDocument/inlayHint", {
            textDocument: { uri: controllerUri },
            range: { start: { line: 0, character: 0 }, end: { line: 20, character: 0 } },
        });

        assert.ok(hints.some((hint) => hint.label === ": CoinService"));
    });

    it("publishes diagnostics", async () => {
        await wait(600);

        const published = diagnostics.get(controllerUri);
        assert.deepEqual(published?.diagnostics.map((diagnostic) => diagnostic.code), ["unknown-name"]);
    });
});

function wait(milliseconds: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}