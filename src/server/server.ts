/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { readFileSync } from "fs";
import * as path from "path";
import {
    CodeActionKind,
    DidChangeConfigurationNotification,
    FileChangeType,
    InitializeParams,
    InitializeResult,
    Location,
    ProposedFeatures,
    TextDocumentSyncKind,
    TextDocuments,
    createConnection,
} from "vscode-languageserver/node";
import { TextDocument } from "vscode-languageserver-textdocument";
import { URI } from "vscode-uri";
import { AnalysisHost } from "../analysis/host";
import { ProjectIndex } from "../analysis/project";
import { Span } from "../luau/ast";
import { provideCodeActions } from "../features/codeActions";
import { provideCompletions } from "../features/completion";
import { FeatureContext, rangeOf } from "../features/context";
import { provideDefinition } from "../features/definition";
import { provideDiagnostics } from "../features/diagnostics";
import { provideHover } from "../features/hover";
import { provideInlayHints } from "../features/inlayHints";
import { OwlSettings, defaultSettings, mergeSettings } from "../features/settings";
import { provideSignatureHelp } from "../features/signatureHelp";
import { TypeRegistry } from "../types/registry";
import { WorkspaceFiles } from "./workspace";

const connection = createConnection(ProposedFeatures.all);
const documents = new TextDocuments(TextDocument);

const definitionsPath = path.join(__dirname, "..", "..", "definitions", "owlknit.d.luau");
const registry = TypeRegistry.fromDefinitions(readFileSync(definitionsPath, "utf8"), URI.file(definitionsPath).toString());
const project = new ProjectIndex();
const host = new AnalysisHost(project, registry);
const workspaceFiles = new WorkspaceFiles(project);

let settings: OwlSettings = defaultSettings;
let workspaceFolders: string[] = [];
let supportsConfiguration = false;
let supportsInlayHintRefresh = false;
let diagnosticsTimer: NodeJS.Timeout | undefined;
let statusTimer: NodeJS.Timeout | undefined;

connection.onInitialize((params: InitializeParams): InitializeResult => {
    const capabilities = params.capabilities;

    supportsConfiguration = capabilities.workspace?.configuration === true;
    supportsInlayHintRefresh = capabilities.workspace?.inlayHint?.refreshSupport === true;
    workspaceFolders = (params.workspaceFolders ?? []).map((folder) => URI.parse(folder.uri).fsPath);

    return {
        capabilities: {
            textDocumentSync: TextDocumentSyncKind.Incremental,
            completionProvider: { triggerCharacters: [".", ":", "\"", "'", "`"] },
            hoverProvider: true,
            signatureHelpProvider: { triggerCharacters: ["(", ","], retriggerCharacters: [","] },
            definitionProvider: true,
            inlayHintProvider: true,
            codeActionProvider: { codeActionKinds: [CodeActionKind.QuickFix] },
        },
        serverInfo: { name: "OwlKnit Language Server" },
    };
});

connection.onInitialized(async () => {
    if (supportsConfiguration) {
        await connection.client.register(DidChangeConfigurationNotification.type, undefined);
    }

    await reloadSettings();
    await workspaceFiles.scan(workspaceFolders, settings.ignoreGlobs);

    scheduleDiagnostics();
    scheduleStatus();
});

connection.onDidChangeConfiguration(async () => {
    await reloadSettings();
    scheduleDiagnostics();

    if (supportsInlayHintRefresh) {
        await connection.languages.inlayHint.refresh();
    }
});

documents.onDidOpen((event) => {
    workspaceFiles.open(event.document.uri, event.document.getText());
    scheduleDiagnostics();
    scheduleStatus();
});

documents.onDidChangeContent((event) => {
    workspaceFiles.change(event.document.uri, event.document.getText());
    scheduleDiagnostics();
    scheduleStatus();
});

documents.onDidClose(async (event) => {
    connection.sendDiagnostics({ uri: event.document.uri, diagnostics: [] });
    await workspaceFiles.close(event.document.uri);
    scheduleStatus();
});

connection.onDidChangeWatchedFiles(async (params) => {
    for (const change of params.changes) {
        if (change.type === FileChangeType.Deleted) {
            workspaceFiles.fileDeleted(change.uri);
        } else {
            await workspaceFiles.fileChanged(change.uri);
        }
    }

    scheduleDiagnostics();
    scheduleStatus();
});

connection.onCompletion((params) => {
    const context = contextFor(params.textDocument.uri);
    return context ? provideCompletions(context, context.document.offsetAt(params.position)) : [];
});

connection.onHover((params) => {
    const context = contextFor(params.textDocument.uri);
    return context ? provideHover(context, context.document.offsetAt(params.position)) : undefined;
});

connection.onSignatureHelp((params) => {
    const context = contextFor(params.textDocument.uri);
    return context ? provideSignatureHelp(context, context.document.offsetAt(params.position)) : undefined;
});

connection.onDefinition((params) => {
    const context = contextFor(params.textDocument.uri);
    return context ? provideDefinition(context, context.document.offsetAt(params.position), locationOf) : undefined;
});

connection.languages.inlayHint.on((params) => {
    const context = contextFor(params.textDocument.uri);

    if (!context) {
        return [];
    }

    const range = {
        start: context.document.offsetAt(params.range.start),
        end: context.document.offsetAt(params.range.end),
    };

    return provideInlayHints(context, range);
});

connection.onCodeAction((params) => provideCodeActions(params.textDocument.uri, params.context.diagnostics));

connection.onRequest("owlknit/modules", () => {
    const entries = [
        ...project.modules().map((module) => ({ kind: module.kind, name: module.name, uri: module.uri, span: module.nameSpan })),
        ...project.components().map((component) => ({ kind: "Component", name: component.tag, uri: component.uri, span: component.tagSpan })),
    ];

    return entries.map((entry) => ({ ...entry, location: locationOf(entry.uri, entry.span) }));
});

function contextFor(uri: string): FeatureContext | undefined {
    const document = documents.get(uri);

    if (!document) {
        return undefined;
    }

    workspaceFiles.change(uri, document.getText());

    const analysis = host.analysisOf(uri);
    return analysis ? { analysis, document, settings } : undefined;
}

function locationOf(uri: string, span: Span): Location | undefined {
    const openDocument = documents.get(uri);
    const file = project.get(uri);
    const document = openDocument ?? (file ? TextDocument.create(uri, "luau", 0, file.text) : undefined);

    return document ? Location.create(uri, rangeOf(document, span)) : undefined;
}

async function reloadSettings(): Promise<void> {
    if (!supportsConfiguration) {
        return;
    }

    const value = await connection.workspace.getConfiguration("owlknit");
    settings = mergeSettings(value);
}

function scheduleDiagnostics(): void {
    if (diagnosticsTimer) {
        clearTimeout(diagnosticsTimer);
    }

    diagnosticsTimer = setTimeout(publishDiagnostics, 300);
}

function publishDiagnostics(): void {
    for (const document of documents.all()) {
        const context = contextFor(document.uri);

        if (!context) {
            continue;
        }

        try {
            connection.sendDiagnostics({ uri: document.uri, diagnostics: provideDiagnostics(context) });
        } catch (error) {
            connection.console.error(`OwlKnit could not check ${document.uri}: ${String(error)}`);
        }
    }
}

function scheduleStatus(): void {
    if (statusTimer) {
        clearTimeout(statusTimer);
    }

    statusTimer = setTimeout(() => {
        connection.sendNotification("owlknit/status", {
            services: project.modules("Service").length,
            controllers: project.modules("Controller").length,
            components: project.components().length,
            files: project.fileCount,
        });
    }, 500);
}

documents.listen(connection);
connection.listen();