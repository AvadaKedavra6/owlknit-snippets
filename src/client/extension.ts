/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import * as path from "path";
import * as vscode from "vscode";
import { LanguageClient, LanguageClientOptions, ServerOptions, TransportKind } from "vscode-languageclient/node";
import { registerCommands } from "./commands";

interface ProjectStatus {
    services: number;
    controllers: number;
    components: number;
    files: number;
}

let client: LanguageClient | undefined;
let statusItem: vscode.StatusBarItem | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
    statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
    statusItem.name = "OwlKnit";
    statusItem.command = "owlknit.showModules";
    statusItem.text = "$(loading~spin) OwlKnit";
    statusItem.tooltip = "OwlKnit is indexing your workspace";
    statusItem.show();

    context.subscriptions.push(statusItem);

    registerCommands(context, () => client, () => restartClient(context));

    await startClient(context);
}

export async function deactivate(): Promise<void> {
    await client?.stop();
}

async function startClient(context: vscode.ExtensionContext): Promise<void> {
    const serverModule = context.asAbsolutePath(path.join("out", "server", "server.js"));

    const serverOptions: ServerOptions = {
        run: { module: serverModule, transport: TransportKind.ipc },
        debug: { module: serverModule, transport: TransportKind.ipc, options: { execArgv: ["--nolazy", "--inspect=6009"] } },
    };

    const clientOptions: LanguageClientOptions = {
        documentSelector: [
            { scheme: "file", language: "lua" },
            { scheme: "file", language: "luau" },
            { scheme: "untitled", language: "lua" },
            { scheme: "untitled", language: "luau" },
        ],
        synchronize: {
            configurationSection: "owlknit",
            fileEvents: vscode.workspace.createFileSystemWatcher("**/*.{lua,luau}"),
        },
    };

    client = new LanguageClient("owlknit", "OwlKnit", serverOptions, clientOptions);

    client.onNotification("owlknit/status", (status: ProjectStatus) => updateStatus(status));

    await client.start();
}

async function restartClient(context: vscode.ExtensionContext): Promise<void> {
    await client?.stop();
    await startClient(context);
}

function updateStatus(status: ProjectStatus): void {
    if (!statusItem) {
        return;
    }

    statusItem.text = `$(symbol-namespace) Owl ${status.services} · ${status.controllers} · ${status.components}`;

    const tooltip = new vscode.MarkdownString();
    tooltip.appendMarkdown("**OwlKnit**\n\n");
    tooltip.appendMarkdown(`${status.services} Services, ${status.controllers} Controllers and ${status.components} Components in ${status.files} files.\n\n`);
    tooltip.appendMarkdown("Click to jump to one of them.");

    statusItem.tooltip = tooltip;
}