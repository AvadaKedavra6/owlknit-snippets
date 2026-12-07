/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Chunk, Node, childrenOf } from "../luau/ast";
import { TypeRegistry } from "../types/registry";
import { Side } from "../types/types";
import { FileDeclarations } from "./declarations";
import { AnalysisHost } from "./host";
import { Inference } from "./inference";
import { ProjectFile, ProjectIndex, sideOfFile } from "./project";
import { ScopeTree } from "./scopes";

export class DocumentAnalysis {
    readonly chunk: Chunk;
    readonly declarations: FileDeclarations;
    readonly scopes: ScopeTree;
    readonly side: Side | undefined;
    readonly inference: Inference;

    private readonly parents = new Map<Node, Node>();

    constructor(readonly file: ProjectFile, readonly host: AnalysisHost) {
        this.chunk = file.chunk;
        this.declarations = file.declarations;
        this.scopes = new ScopeTree(file.chunk);
        this.side = sideOfFile(file.path, file.declarations);
        this.indexParents(file.chunk.block);
        this.inference = new Inference(this);
    }

    get uri(): string {
        return this.file.uri;
    }

    get source(): string {
        return this.chunk.source;
    }

    get project(): ProjectIndex {
        return this.host.project;
    }

    get registry(): TypeRegistry {
        return this.host.registry;
    }

    parentOf(node: Node): Node | undefined {
        return this.parents.get(node);
    }

    textOf(node: { start: number; end: number }): string {
        return this.source.slice(node.start, node.end);
    }

    pathAt(offset: number): Node[] {
        const path: Node[] = [this.chunk.block];
        let current: Node = this.chunk.block;

        while (true) {
            const child: Node | undefined = childrenOf(current).find((candidate) => candidate.start <= offset && offset <= candidate.end);

            if (!child) {
                return path;
            }

            path.push(child);
            current = child;
        }
    }

    private indexParents(node: Node): void {
        for (const child of childrenOf(node)) {
            this.parents.set(child, node);
            this.indexParents(child);
        }
    }
}