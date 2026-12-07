/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import * as vscode from "vscode";
import { LanguageClient } from "vscode-languageclient/node";
import { TemplateKind, templates } from "./templates";

const docsUrl = "https://owlknit-docs.vercel.app/docs/introduction";

interface ModuleEntry {
    kind: string;
    name: string;
    location: { uri: string; range: { start: { line: number; character: number } } } | undefined;
}

export function registerCommands(context: vscode.ExtensionContext, getClient: () => LanguageClient | undefined, restart: () => Promise<void>): void {
    const register = (command: string, callback: (...args: any[]) => unknown) => {
        context.subscriptions.push(vscode.commands.registerCommand(command, callback));
    };

    register("owlknit.newService", (target?: vscode.Uri) => createFromTemplate("service", target));
    register("owlknit.newController", (target?: vscode.Uri) => createFromTemplate("controller", target));
    register("owlknit.newComponent", (target?: vscode.Uri) => createFromTemplate("component", target));
    register("owlknit.newSpec", (target?: vscode.Uri) => createFromTemplate("spec", target));
    register("owlknit.newServerEntry", (target?: vscode.Uri) => createFromTemplate("serverEntry", target));
    register("owlknit.newClientEntry", (target?: vscode.Uri) => createFromTemplate("clientEntry", target));
    register("owlknit.openDocs", () => vscode.env.openExternal(vscode.Uri.parse(docsUrl)));
    register("owlknit.restartServer", () => restart());
    register("owlknit.showModules", () => showModules(getClient()));
}

async function createFromTemplate(kind: TemplateKind, target?: vscode.Uri): Promise<void> {
    const template = templates[kind];
    const folder = await folderFor(target);

    if (!folder) {
        return;
    }

    let name = template.placeholder;

    if (template.asksForName) {
        const input = await vscode.window.showInputBox({
            title: template.title,
            prompt: "Name of the module",
            placeHolder: template.placeholder,
            validateInput: (value) => (/^[A-Za-z_]\w*$/.test(value) ? undefined : "Use letters, digits and _ only, starting with a letter."),
        });

        if (!input) {
            return;
        }

        name = input;

        if (template.suffix && !name.endsWith(template.suffix)) {
            const choice = await vscode.window.showQuickPick([`${name}${template.suffix}`, name], {
                title: template.title,
                placeHolder: `Add the "${template.suffix}" suffix?`,
            });

            if (!choice) {
                return;
            }

            name = choice;
        }
    }

    const configuration = vscode.workspace.getConfiguration("owlknit");
    const extension = configuration.get<string>("fileExtension", ".luau");
    const packagePath = configuration.get<string>("packagePath", "OwlKnit");
    const fileUri = vscode.Uri.joinPath(folder, template.fileName(name, extension));

    if (await exists(fileUri)) {
        vscode.window.showWarningMessage(`${fileUri.fsPath} already exists.`);
        return;
    }

    await vscode.workspace.fs.writeFile(fileUri, Buffer.from(template.body(name, packagePath), "utf8"));
    await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(fileUri));
}

async function folderFor(target?: vscode.Uri): Promise<vscode.Uri | undefined> {
    if (target) {
        const stat = await vscode.workspace.fs.stat(target);
        return stat.type & vscode.FileType.Directory ? target : vscode.Uri.joinPath(target, "..");
    }

    const active = vscode.window.activeTextEditor?.document.uri;

    if (active?.scheme === "file") {
        return vscode.Uri.joinPath(active, "..");
    }

    const picked = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, openLabel: "Create here" });
    return picked?.[0];
}

async function exists(uri: vscode.Uri): Promise<boolean> {
    try {
        await vscode.workspace.fs.stat(uri);
        return true;
    } catch {
        return false;
    }
}

async function showModules(client: LanguageClient | undefined): Promise<void> {
    if (!client) {
        return;
    }

    const entries = await client.sendRequest<ModuleEntry[]>("owlknit/modules");
    const icons: Record<string, string> = { Service: "$(server)", Controller: "$(device-desktop)", Component: "$(extensions)" };

    const picked = await vscode.window.showQuickPick(
        entries.map((entry) => ({
            label: `${icons[entry.kind] ?? "$(symbol-class)"} ${entry.name}`,
            description: entry.kind,
            entry,
        })),
        { title: "OwlKnit", placeHolder: "Go to a Service, Controller or Component", matchOnDescription: true },
    );

    const location = picked?.entry.location;

    if (!location) {
        return;
    }

    const position = new vscode.Position(location.range.start.line, location.range.start.character);
    const document = await vscode.workspace.openTextDocument(vscode.Uri.parse(location.uri));

    await vscode.window.showTextDocument(document, { selection: new vscode.Range(position, position) });
}