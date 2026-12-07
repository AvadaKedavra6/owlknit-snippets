/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Location } from "vscode-languageserver";
import { DocumentAnalysis } from "../analysis/document";
import { Span, StringExpression } from "../luau/ast";
import { SourceLocation } from "../types/types";
import { FeatureContext } from "./context";

export type DocumentResolver = (uri: string, span: Span) => Location | undefined;

export function provideDefinition(context: FeatureContext, offset: number, resolve: DocumentResolver): Location | undefined {
    const { analysis } = context;
    const path = analysis.pathAt(offset);
    const node = path[path.length - 1];
    const parent = path[path.length - 2];

    let target: SourceLocation | undefined;

    if (node?.kind === "String") {
        target = stringTarget(analysis, node);
    } else if (node?.kind === "Identifier" && parent?.kind === "Member") {
        target = analysis.inference.memberOf(parent)?.property.location;
    }

    if (!target || !analysis.project.get(target.uri)) {
        return undefined;
    }

    return resolve(target.uri, target.span);
}

function stringTarget(analysis: DocumentAnalysis, literal: StringExpression): SourceLocation | undefined {
    const expected = analysis.inference.expectedTypeOf(literal);

    if (!expected) {
        return undefined;
    }

    const names = analysis.registry.stringExpectation(expected).names;
    const project = analysis.project;
    const value = literal.value;

    if (names.includes("ServiceName") || names.includes("ControllerName")) {
        const module = project.findModule(names.includes("ServiceName") ? "Service" : "Controller", value);
        return module ? { uri: module.uri, span: module.nameSpan } : undefined;
    }

    if (names.includes("ComponentTag")) {
        const component = project.findComponent(value);
        return component ? { uri: component.uri, span: component.tagSpan } : undefined;
    }

    if (names.includes("HookName")) {
        const hook = project.findHook(value);
        return hook ? { uri: hook.uri, span: hook.nameSpan } : undefined;
    }

    return undefined;
}