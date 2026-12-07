/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Hover, MarkupKind } from "vscode-languageserver";
import { DocumentAnalysis } from "../analysis/document";
import { Identifier, MemberExpression, Node, StringExpression } from "../luau/ast";
import { formatType } from "../types/format";
import { LuauType, isUnknown } from "../types/types";
import { FeatureContext, rangeOf } from "./context";
import { codeBlock, componentSummary, documentationMarkdown, moduleSummary, propertyMarkdown } from "./markdown";

export function provideHover(context: FeatureContext, offset: number): Hover | undefined {
    const { analysis } = context;
    const path = analysis.pathAt(offset);
    const node = path[path.length - 1];
    const parent = path[path.length - 2];

    if (!node) {
        return undefined;
    }

    const markdown = hoverMarkdown(analysis, node, parent);

    if (!markdown) {
        return undefined;
    }

    return {
        contents: { kind: MarkupKind.Markdown, value: markdown },
        range: rangeOf(context.document, node),
    };
}

function hoverMarkdown(analysis: DocumentAnalysis, node: Node, parent: Node | undefined): string | undefined {
    if (node.kind === "Identifier" && parent?.kind === "Member") {
        const grandParent = analysis.parentOf(parent);

        if (grandParent?.kind === "FunctionDeclaration" && grandParent.target === parent) {
            return methodDeclarationMarkdown(analysis, parent);
        }

        const resolution = analysis.inference.memberOf(parent);
        return resolution ? propertyMarkdown(resolution.displayName, resolution.property, resolution.calledAsMethod, analysis.registry) : undefined;
    }

    if (node.kind === "Identifier" && parent?.kind === "NamedField") {
        return tableKeyMarkdown(analysis, parent.key, parent);
    }

    if (node.kind === "Identifier" && (parent?.kind === "Binding" || parent?.kind === "Parameter")) {
        const variable = analysis.scopes.declaredBy(node);
        return variable ? variableMarkdown(analysis, node.name, analysis.inference.variableType(variable)) : undefined;
    }

    if (node.kind === "Name") {
        return variableMarkdown(analysis, node.name, analysis.inference.typeOf(node));
    }

    if (node.kind === "String") {
        return stringMarkdown(analysis, node);
    }

    return undefined;
}

function variableMarkdown(analysis: DocumentAnalysis, name: string, type: LuauType): string | undefined {
    if (isUnknown(type) || type.kind === "primitive") {
        return undefined;
    }

    const sections = [codeBlock(`local ${name}: ${formatType(type)}`)];
    const origin = analysis.host.moduleTypes.originOf(type);

    if (origin?.module) {
        if (origin.view === "client") {
            sections.push(`Client view of ${origin.module.name}. Its functions return a Promise.`);
        }

        sections.push(moduleSummary(origin.module));
    } else if (origin?.component) {
        sections.push(componentSummary(origin.component));
    } else if (type.kind === "named") {
        const alias = analysis.registry.alias(type.name);

        if (alias?.documentation.summary) {
            sections.push(documentationMarkdown(alias.documentation));
        }
    }

    return sections.join("\n\n---\n\n");
}

function tableKeyMarkdown(analysis: DocumentAnalysis, key: Identifier, field: Node): string | undefined {
    const table = analysis.parentOf(field);

    if (table?.kind !== "Table") {
        return undefined;
    }

    const expected = analysis.inference.expectedTypeOf(table);
    const property = expected ? analysis.registry.property(expected, key.name) : undefined;

    if (!property) {
        return undefined;
    }

    const documentation = documentationMarkdown(property.documentation);
    const sections = [codeBlock(`${key.name}: ${formatType(property.type)}`)];

    if (documentation) {
        sections.push(documentation);
    }

    return sections.join("\n\n");
}

function methodDeclarationMarkdown(analysis: DocumentAnalysis, target: MemberExpression): string | undefined {
    const ownerType = analysis.inference.typeOf(target.object);
    const origin = analysis.host.moduleTypes.originOf(ownerType);
    const ownerName = analysis.textOf(target.object);

    if (origin) {
        const hook = analysis.inference.hookProperties(origin.module, origin.component).find((property) => property.name === target.property.name);

        if (hook) {
            return propertyMarkdown(`${ownerName}:${hook.name}`, hook, true, analysis.registry);
        }

        const customHook = analysis.project.findHook(target.property.name);

        if (customHook) {
            return [codeBlock(`function ${ownerName}:${customHook.name}(...)`), customHook.description || "Custom hook."].join("\n\n");
        }
    }

    const property = analysis.registry.property(ownerType, target.property.name);
    return property ? propertyMarkdown(`${ownerName}${target.indexer}${property.name}`, property, target.indexer === ":", analysis.registry) : undefined;
}

function stringMarkdown(analysis: DocumentAnalysis, literal: StringExpression): string | undefined {
    const expected = analysis.inference.expectedTypeOf(literal);

    if (!expected) {
        return undefined;
    }

    const project = analysis.project;
    const names = analysis.registry.stringExpectation(expected).names;

    if (names.includes("ServiceName")) {
        const module = project.findModule("Service", literal.value);
        return module ? moduleSummary(module) : undefined;
    }

    if (names.includes("ControllerName")) {
        const module = project.findModule("Controller", literal.value);
        return module ? moduleSummary(module) : undefined;
    }

    if (names.includes("ComponentTag")) {
        const component = project.findComponent(literal.value);
        return component ? componentSummary(component) : undefined;
    }

    if (names.includes("HookName")) {
        const hook = project.findHook(literal.value);
        return hook ? [codeBlock(`hook ${hook.name}`), hook.description].filter(Boolean).join("\n\n") : undefined;
    }

    return undefined;
}