/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { TypeRegistry } from "../types/registry";
import { DocumentAnalysis } from "./document";
import { ModuleTypes } from "./moduleTypes";
import { ProjectIndex } from "./project";

export class AnalysisHost {
    private analyses = new Map<string, DocumentAnalysis>();
    private currentModuleTypes: ModuleTypes;
    private cachedRevision: number;

    constructor(readonly project: ProjectIndex, readonly registry: TypeRegistry) {
        this.cachedRevision = project.revision;
        this.currentModuleTypes = new ModuleTypes(this);
    }

    get moduleTypes(): ModuleTypes {
        this.refresh();
        return this.currentModuleTypes;
    }

    analysisOf(uri: string): DocumentAnalysis | undefined {
        this.refresh();

        const cached = this.analyses.get(uri);

        if (cached) {
            return cached;
        }

        const file = this.project.get(uri);

        if (!file) {
            return undefined;
        }

        const analysis = new DocumentAnalysis(file, this);
        this.analyses.set(uri, analysis);

        return analysis;
    }

    private refresh(): void {
        if (this.cachedRevision === this.project.revision) {
            return;
        }

        this.analyses = new Map();
        this.currentModuleTypes = new ModuleTypes(this);
        this.cachedRevision = this.project.revision;
    }
}