/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Chunk } from "../luau/ast";
import { parse } from "../luau/parser";
import { Side } from "../types/types";
import { CustomHook, FileDeclarations, ModuleKind, OwlComponent, OwlModule, collectDeclarations } from "./declarations";

export interface ProjectFile {
    uri: string;
    path: string;
    text: string;
    chunk: Chunk;
    declarations: FileDeclarations;
}

export class ProjectIndex {
    private readonly files = new Map<string, ProjectFile>();
    private revisionNumber = 0;
    private cachedRevision = -1;
    private cachedModules: OwlModule[] = [];
    private cachedComponents: OwlComponent[] = [];
    private cachedHooks: CustomHook[] = [];

    get revision(): number {
        return this.revisionNumber;
    }

    get fileCount(): number {
        return this.files.size;
    }

    update(uri: string, path: string, text: string): ProjectFile {
        const existing = this.files.get(uri);

        if (existing && existing.text === text) {
            return existing;
        }

        const chunk = parse(text);
        const file: ProjectFile = { uri, path, text, chunk, declarations: collectDeclarations(chunk, uri) };

        this.files.set(uri, file);
        this.revisionNumber++;

        return file;
    }

    remove(uri: string): void {
        if (this.files.delete(uri)) {
            this.revisionNumber++;
        }
    }

    get(uri: string): ProjectFile | undefined {
        return this.files.get(uri);
    }

    modules(kind?: ModuleKind): OwlModule[] {
        this.refreshCaches();
        return kind ? this.cachedModules.filter((module) => module.kind === kind) : this.cachedModules;
    }

    components(): OwlComponent[] {
        this.refreshCaches();
        return this.cachedComponents;
    }

    hooks(): CustomHook[] {
        this.refreshCaches();
        return this.cachedHooks;
    }

    findModule(kind: ModuleKind, name: string): OwlModule | undefined {
        return this.modules(kind).find((module) => module.name === name);
    }

    findComponent(tag: string): OwlComponent | undefined {
        return this.components().find((component) => component.tag === tag);
    }

    findHook(name: string): CustomHook | undefined {
        return this.hooks().find((hook) => hook.name === name);
    }

    private refreshCaches(): void {
        if (this.cachedRevision === this.revisionNumber) {
            return;
        }

        const files = [...this.files.values()];

        this.cachedModules = files.flatMap((file) => file.declarations.modules);
        this.cachedComponents = files.flatMap((file) => file.declarations.components);
        this.cachedHooks = files.flatMap((file) => file.declarations.hooks);
        this.cachedRevision = this.revisionNumber;
    }
}

export function sideOfFile(path: string, declarations: FileDeclarations): Side | undefined {
    const normalized = path.replace(/\\/g, "/");

    if (declarations.modules.some((module) => module.kind === "Service")) {
        return "server";
    }

    if (declarations.modules.some((module) => module.kind === "Controller")) {
        return "client";
    }

    if (/\.server\.luau?$/i.test(normalized) || /\/(server|ServerScriptService|ServerStorage)\//i.test(normalized)) {
        return "server";
    }

    if (/\.client\.luau?$/i.test(normalized) || /\/(client|StarterPlayer|StarterPlayerScripts|StarterGui|StarterCharacterScripts)\//i.test(normalized)) {
        return "client";
    }

    const componentSides = new Set(declarations.components.map((component) => component.side));

    if (componentSides.size === 1 && componentSides.has("Server")) {
        return "server";
    }

    if (componentSides.size === 1 && componentSides.has("Client")) {
        return "client";
    }

    return undefined;
}