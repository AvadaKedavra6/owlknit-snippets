/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { promises as fs } from "fs";
import * as path from "path";
import { URI } from "vscode-uri";
import { ProjectIndex } from "../analysis/project";

const luauExtensions = new Set([".lua", ".luau"]);
const maximumFiles = 5000;
const maximumFileSize = 1024 * 1024;

export class WorkspaceFiles {
    private readonly openUris = new Set<string>();

    constructor(private readonly project: ProjectIndex) {}

    async scan(folders: string[], ignoredNames: string[]): Promise<number> {
        const ignored = new Set(ignoredNames);
        const files: string[] = [];

        for (const folder of folders) {
            await collectFiles(folder, ignored, files);
        }

        await Promise.all(files.map((file) => this.loadFromDisk(URI.file(file).toString())));

        return files.length;
    }

    open(uri: string, text: string): void {
        this.openUris.add(uri);
        this.project.update(uri, pathOf(uri), text);
    }

    change(uri: string, text: string): void {
        this.project.update(uri, pathOf(uri), text);
    }

    async close(uri: string): Promise<void> {
        this.openUris.delete(uri);
        await this.loadFromDisk(uri);
    }

    isOpen(uri: string): boolean {
        return this.openUris.has(uri);
    }

    async fileChanged(uri: string): Promise<void> {
        if (!this.openUris.has(uri) && isLuauFile(pathOf(uri))) {
            await this.loadFromDisk(uri);
        }
    }

    fileDeleted(uri: string): void {
        if (!this.openUris.has(uri)) {
            this.project.remove(uri);
        }
    }

    private async loadFromDisk(uri: string): Promise<void> {
        const filePath = pathOf(uri);

        try {
            const stats = await fs.stat(filePath);

            if (stats.size > maximumFileSize) {
                return;
            }

            const text = await fs.readFile(filePath, "utf8");

            if (!this.openUris.has(uri)) {
                this.project.update(uri, filePath, text);
            }
        } catch {
            this.project.remove(uri);
        }
    }
}

export function pathOf(uri: string): string {
    const parsed = URI.parse(uri);
    return parsed.scheme === "file" ? parsed.fsPath : parsed.path;
}

function isLuauFile(filePath: string): boolean {
    return luauExtensions.has(path.extname(filePath).toLowerCase());
}

async function collectFiles(folder: string, ignored: Set<string>, files: string[]): Promise<void> {
    if (files.length >= maximumFiles) {
        return;
    }

    let entries;

    try {
        entries = await fs.readdir(folder, { withFileTypes: true });
    } catch {
        return;
    }

    for (const entry of entries) {
        if (ignored.has(entry.name) || entry.name.startsWith(".")) {
            continue;
        }

        const fullPath = path.join(folder, entry.name);

        if (entry.isDirectory()) {
            await collectFiles(fullPath, ignored, files);
        } else if (entry.isFile() && isLuauFile(entry.name) && files.length < maximumFiles) {
            files.push(fullPath);
        }
    }
}