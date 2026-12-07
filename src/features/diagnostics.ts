/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { Diagnostic, DiagnosticSeverity, DiagnosticTag, TextEdit } from "vscode-languageserver";
import { ModuleMethod, OwlComponent, OwlModule } from "../analysis/declarations";
import { DocumentAnalysis } from "../analysis/document";
import { candidatesFor, isValidSchema, schemaPrimitives } from "../analysis/names";
import { closestMatch, joinList } from "../analysis/strings";
import { CallExpression, Expression, MemberExpression, Span, StringExpression, TableExpression, walk } from "../luau/ast";
import { formatType } from "../types/format";
import { LuauType, Property, isRequired } from "../types/types";
import { FeatureContext, rangeOf } from "./context";

export interface QuickFix {
    title: string;
    edits: TextEdit[];
}

export interface DiagnosticData {
    fixes: QuickFix[];
}

const source = "OwlKnit";

const ownerLabels = {
    ServiceHooks: "Service",
    ControllerHooks: "Controller",
    ComponentHooks: "Component",
};

export function provideDiagnostics(context: FeatureContext): Diagnostic[] {
    if (!context.settings.diagnostics.enabled) {
        return [];
    }

    const checker = new Checker(context);
    checker.run();

    return checker.diagnostics;
}

class Checker {
    readonly diagnostics: Diagnostic[] = [];
    private readonly analysis: DocumentAnalysis;

    constructor(private readonly context: FeatureContext) {
        this.analysis = context.analysis;
    }

    run(): void {
        const declarations = this.analysis.declarations;

        for (const module of declarations.modules) {
            this.checkHooks(module.methods, module, undefined);

            if (module.kind === "Service" && this.context.settings.diagnostics.unvalidatedRemotes) {
                this.checkUnvalidatedRemotes(module);
            }
        }

        for (const component of declarations.components) {
            this.checkHooks(component.methods, undefined, component);
        }

        this.checkExpressions();
        this.checkMissingReturn();
        this.checkDoubleStart();
    }

    private report(span: Span, severity: DiagnosticSeverity, code: string, message: string, fixes: QuickFix[] = [], tags?: DiagnosticTag[]): void {
        const data: DiagnosticData = { fixes };

        this.diagnostics.push({
            range: rangeOf(this.context.document, span),
            severity,
            code,
            source,
            message,
            tags,
            data,
        });
    }

    private replaceFix(span: Span, replacement: string): QuickFix {
        return {
            title: `Change to '${replacement}'`,
            edits: [TextEdit.replace(rangeOf(this.context.document, span), replacement)],
        };
    }

    private checkHooks(methods: ModuleMethod[], module: OwlModule | undefined, component: OwlComponent | undefined): void {
        const inference = this.analysis.inference;
        const ownHooks = inference.hookProperties(module, component).map((hook) => hook.name);
        const customHooks = this.analysis.project.hooks().map((hook) => hook.name);
        const ownerKind = component ? "Component" : module?.kind ?? "Service";

        for (const method of methods) {
            const name = method.name;

            if (!/^owl/i.test(name) || ownHooks.includes(name) || customHooks.includes(name)) {
                continue;
            }

            const otherOwner = this.ownerOfHook(name);

            if (otherOwner && otherOwner !== ownerKind) {
                this.report(method.nameSpan, DiagnosticSeverity.Warning, "wrong-side-hook", `${name} is a ${otherOwner} hook. It never runs in a ${ownerKind}.`);
                continue;
            }

            const suggestion = closestMatch(name, [...ownHooks, ...customHooks]);

            if (suggestion) {
                this.report(
                    method.nameSpan,
                    DiagnosticSeverity.Warning,
                    "unknown-hook",
                    `'${name}' is not a hook, so OwlKnit never calls it. Did you mean '${suggestion}'?`,
                    [this.replaceFix(method.nameSpan, suggestion)],
                );
            }
        }
    }

    private ownerOfHook(name: string): string | undefined {
        const registry = this.analysis.registry;

        for (const [aliasName, label] of Object.entries(ownerLabels)) {
            const alias = registry.alias(aliasName);

            if (alias && registry.property(alias.type, name)) {
                return label;
            }
        }

        return undefined;
    }

    private checkUnvalidatedRemotes(module: OwlModule): void {
        for (const member of module.clientMembers) {
            if (member.kind !== "Function" || member.validated) {
                continue;
            }

            const fixes: QuickFix[] = [];
            const value = member.value;

            if (value?.kind === "Function" && module.clientTable?.fields.some((field) => field.kind === "NamedField" && field.value === value)) {
                const document = this.context.document;

                fixes.push({
                    title: "Wrap in Owl.Remote with Args",
                    edits: [
                        TextEdit.insert(document.positionAt(value.start), "Owl.Remote("),
                        TextEdit.insert(document.positionAt(value.end), ", { Args = {} })"),
                    ],
                });
            }

            this.report(
                member.key,
                DiagnosticSeverity.Information,
                "unvalidated-remote",
                `${member.name} accepts anything a client sends. Wrap it in Owl.Remote with Args to validate the arguments.`,
                fixes,
            );
        }
    }

    private checkExpressions(): void {
        walk(this.analysis.chunk.block, (node, parent) => {
            switch (node.kind) {
                case "Call":
                    this.checkArguments(node);
                    break;

                case "Member":
                    if (parent?.kind !== "FunctionDeclaration") {
                        this.checkMember(node);
                    }

                    break;

                case "String":
                    this.checkString(node);
                    break;

                case "Number":
                case "Boolean":
                    this.checkLiteral(node, node.kind === "Number" ? "number" : "boolean");
                    break;

                case "Table":
                    this.checkTable(node);
                    break;
            }
        });
    }

    private checkMember(node: MemberExpression): void {
        const resolution = this.analysis.inference.memberOf(node);

        if (!resolution) {
            return;
        }

        const documentation = resolution.property.documentation;
        const fileSide = this.analysis.side;

        if (documentation.deprecated) {
            this.report(node.property, DiagnosticSeverity.Hint, "deprecated", `${resolution.displayName} is deprecated.`, [], [DiagnosticTag.Deprecated]);
        }

        if (documentation.side && fileSide && documentation.side !== fileSide) {
            this.report(node.property, DiagnosticSeverity.Warning, "wrong-side", `${resolution.displayName} only works on the ${documentation.side}, but this file runs on the ${fileSide}.`);
        }
    }

    private checkArguments(call: CallExpression): void {
        const callee = this.analysis.inference.calleeOf(call);

        if (!callee?.resolution || !this.isFromDefinitions(callee.resolution.property)) {
            return;
        }

        const given = call.arguments.filter((argument) => argument.kind !== "Error");
        const last = given[given.length - 1];
        const spreads = last !== undefined && (last.kind === "Call" || last.kind === "Vararg");
        const required = requiredCount(callee.parameters.map((parameter) => parameter.type));
        const maximum = callee.type.variadic ? Infinity : callee.parameters.length;
        const name = callee.displayName;

        if (given.length < required && !spreads && call.argumentsEnd !== undefined) {
            const expected = `${required} argument${required === 1 ? "" : "s"}`;

            this.report(
                { start: call.argumentsStart, end: call.argumentsEnd + 1 },
                DiagnosticSeverity.Error,
                "missing-argument",
                `${name} expects ${expected}, but got ${given.length === 0 ? "none" : given.length}.`,
            );
        } else if (given.length > maximum) {
            this.report(
                { start: given[maximum].start, end: last.end },
                DiagnosticSeverity.Warning,
                "extra-argument",
                `${name} takes ${maximum} argument${maximum === 1 ? "" : "s"}, so the extra ones are ignored.`,
            );
        }
    }

    private checkString(literal: StringExpression): void {
        const expected = this.analysis.inference.expectedTypeOf(literal);

        if (!expected) {
            return;
        }

        const registry = this.analysis.registry;
        const expectation = registry.stringExpectation(expected);
        const value = literal.value;
        const span = { start: literal.contentStart, end: literal.contentEnd };

        if (expectation.acceptsAnyString || expectation.literals.includes(value)) {
            return;
        }

        for (const typeName of expectation.names) {
            if (typeName === "SchemaType") {
                if (isValidSchema(value)) {
                    return;
                }

                const suggestion = closestMatch(value.replace(/\?$/, ""), schemaPrimitives, 2);
                const optionalMark = value.endsWith("?") ? "?" : "";

                this.report(
                    span,
                    DiagnosticSeverity.Warning,
                    "unknown-schema",
                    suggestion ? `'${value}' is not a known type. Did you mean '${suggestion}${optionalMark}'?` : `'${value}' is not a known type.`,
                    suggestion ? [this.replaceFix(span, suggestion + optionalMark)] : [],
                );

                return;
            }

            const candidates = candidatesFor(typeName, this.analysis.project).map((candidate) => candidate.name);

            if (candidates.length === 0 || candidates.includes(value)) {
                return;
            }

            const label = { ServiceName: "Service", ControllerName: "Controller", ComponentTag: "Component", HookName: "hook" }[typeName] ?? "name";
            const suggestion = closestMatch(value, candidates);

            this.report(
                span,
                DiagnosticSeverity.Warning,
                "unknown-name",
                suggestion ? `There is no ${label} named '${value}'. Did you mean '${suggestion}'?` : `There is no ${label} named '${value}' in this workspace.`,
                suggestion ? [this.replaceFix(span, suggestion)] : [],
            );

            return;
        }

        if (expectation.literals.length > 0) {
            const suggestion = closestMatch(value, expectation.literals);
            const choices = joinList(expectation.literals.map((choice) => `"${choice}"`), "or");

            this.report(
                span,
                DiagnosticSeverity.Error,
                "invalid-value",
                `"${value}" is not a valid value. Use ${choices}.`,
                suggestion ? [this.replaceFix(span, suggestion)] : [],
            );

            return;
        }

        this.checkLiteral(literal, "string");
    }

    private checkLiteral(node: Expression, kind: string): void {
        const expected = this.analysis.inference.expectedTypeOf(node);

        if (!expected) {
            return;
        }

        const allowed = this.primitiveKinds(expected);

        if (!allowed || allowed.has(kind) || allowed.has("any") || allowed.has("unknown")) {
            return;
        }

        this.report(node, DiagnosticSeverity.Error, "type-mismatch", `Type '${kind}' could not be converted into '${formatType(expected)}'.`);
    }

    private primitiveKinds(type: LuauType, depth = 0): Set<string> | undefined {
        const resolved = this.analysis.registry.resolve(type);

        if (depth > 8) {
            return undefined;
        }

        switch (resolved.kind) {
            case "primitive":
                return new Set([resolved.name]);

            case "literal":
                return new Set([typeof resolved.value === "string" ? "string" : "boolean"]);

            case "optional":
                return this.primitiveKinds(resolved.type, depth + 1);

            case "union": {
                const kinds = new Set<string>();

                for (const member of resolved.types) {
                    const memberKinds = this.primitiveKinds(member, depth + 1);

                    if (!memberKinds) {
                        return undefined;
                    }

                    memberKinds.forEach((kind) => kinds.add(kind));
                }

                return kinds;
            }

            case "table":
            case "array":
                return new Set(["table"]);

            case "function":
                return new Set(["function"]);

            default:
                return undefined;
        }
    }

    private checkTable(table: TableExpression): void {
        const expected = this.analysis.inference.expectedTypeOf(table);

        if (!expected) {
            return;
        }

        const registry = this.analysis.registry;
        const tables = registry.tables(expected);

        if (tables.length === 0) {
            return;
        }

        const properties = registry.properties(expected);
        const known = properties.map((property) => property.name);
        const present = new Set<string>();

        if (!registry.hasIndexer(expected)) {
            for (const field of table.fields) {
                if (field.kind !== "NamedField") {
                    continue;
                }

                present.add(field.key.name);

                if (known.includes(field.key.name)) {
                    continue;
                }

                const suggestion = closestMatch(field.key.name, known);

                this.report(
                    field.key,
                    DiagnosticSeverity.Warning,
                    "unknown-option",
                    suggestion ? `Unknown option '${field.key.name}'. Did you mean '${suggestion}'?` : `Unknown option '${field.key.name}'. OwlKnit ignores it.`,
                    suggestion ? [this.replaceFix(field.key, suggestion)] : [],
                );
            }
        } else {
            for (const field of table.fields) {
                if (field.kind === "NamedField") {
                    present.add(field.key.name);
                }
            }
        }

        if (!table.closed || tables.length > 1) {
            return;
        }

        const missing = properties.filter((property) => isRequired(property.type) && !present.has(property.name));

        if (missing.length > 0) {
            const names = joinList(missing.map((property) => `'${property.name}'`), "and");

            this.report(
                { start: table.start, end: table.start + 1 },
                DiagnosticSeverity.Error,
                "missing-option",
                `Missing required option${missing.length > 1 ? "s" : ""} ${names}.`,
            );
        }
    }

    private checkMissingReturn(): void {
        const { declarations, file } = this.analysis;
        const owners = [...declarations.modules, ...declarations.components];

        if (owners.length !== 1 || declarations.returnsSomething || /\.(server|client)\.luau?$/i.test(file.path)) {
            return;
        }

        const variable = owners[0].variable;

        if (!variable) {
            return;
        }

        const end = this.analysis.source.length;
        const document = this.context.document;
        const needsLineBreak = !this.analysis.source.endsWith("\n");

        this.report(
            owners[0].call.callee,
            DiagnosticSeverity.Error,
            "missing-return",
            `This ModuleScript never returns ${variable}, so require() gives nothing. Add 'return ${variable}' at the end.`,
            [
                {
                    title: `Add 'return ${variable}'`,
                    edits: [TextEdit.insert(document.positionAt(end), `${needsLineBreak ? "\n" : ""}\nreturn ${variable}\n`)],
                },
            ],
        );
    }

    private checkDoubleStart(): void {
        for (const call of this.analysis.declarations.startCalls.slice(1)) {
            this.report(call.callee, DiagnosticSeverity.Warning, "double-start", "Owl.Start() is already called in this file. Calling it twice errors.");
        }
    }

    private isFromDefinitions(property: Property): boolean {
        return property.location === undefined || this.analysis.project.get(property.location.uri) === undefined;
    }
}

function requiredCount(types: LuauType[]): number {
    let count = 0;

    types.forEach((type, index) => {
        if (isRequired(type)) {
            count = index + 1;
        }
    });

    return count;
}