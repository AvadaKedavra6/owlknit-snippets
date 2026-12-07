/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { parse } from "../luau/parser";
import { convertType } from "./convert";
import { documentationBefore } from "./documentation";
import { formatType } from "./format";
import { substitute } from "./generics";
import { ArrayType, Documentation, FunctionType, LuauType, Property, SourceLocation, TableType, unknownType } from "./types";

export interface TypeAlias {
    name: string;
    generics: string[];
    type: LuauType;
    documentation: Documentation;
    location: SourceLocation | undefined;
}

export interface StringExpectation {
    literals: string[];
    names: string[];
    acceptsAnyString: boolean;
}

export const dynamicNameTypes = new Set(["ServiceName", "ControllerName", "ComponentTag", "HookName", "SchemaType"]);

export class TypeRegistry {
    private readonly aliases = new Map<string, TypeAlias>();
    private readonly instances = new Map<string, LuauType>();

    static fromDefinitions(source: string, uri?: string): TypeRegistry {
        const registry = new TypeRegistry();
        const chunk = parse(source);

        for (const statement of chunk.block.statements) {
            if (statement.kind !== "TypeAlias") {
                continue;
            }

            registry.aliases.set(statement.name.name, {
                name: statement.name.name,
                generics: statement.generics,
                type: convertType(statement.type, { chunk, uri }),
                documentation: documentationBefore(chunk, statement.start),
                location: uri ? { uri, span: statement.name } : undefined,
            });
        }

        return registry;
    }

    alias(name: string): TypeAlias | undefined {
        return this.aliases.get(name);
    }

    resolve(type: LuauType, depth = 0): LuauType {
        if (type.kind !== "named" || type.prefix !== undefined || depth > 16) {
            return type;
        }

        const alias = this.aliases.get(type.name);

        if (!alias) {
            return type;
        }

        return this.resolve(this.instantiate(alias, type.arguments), depth + 1);
    }

    private instantiate(alias: TypeAlias, args: LuauType[]): LuauType {
        if (alias.generics.length === 0) {
            return alias.type;
        }

        const key = `${alias.name}<${args.map((argument) => formatType(argument)).join(", ")}>`;
        const cached = this.instances.get(key);

        if (cached) {
            return cached;
        }

        const bindings = new Map(alias.generics.map((name, index) => [name, args[index] ?? unknownType]));
        const instance = substitute(alias.type, bindings);

        this.instances.set(key, instance);

        return instance;
    }

    tables(type: LuauType, depth = 0): TableType[] {
        const resolved = this.resolve(type);

        if (depth > 8) {
            return [];
        }

        switch (resolved.kind) {
            case "table":
                return [resolved];
            case "optional":
                return this.tables(resolved.type, depth + 1);
            case "union":
            case "intersection":
                return resolved.types.flatMap((member) => this.tables(member, depth + 1));
            default:
                return [];
        }
    }

    properties(type: LuauType): Property[] {
        const seen = new Map<string, Property>();

        for (const table of this.tables(type)) {
            for (const property of table.properties.values()) {
                if (!seen.has(property.name)) {
                    seen.set(property.name, property);
                }
            }
        }

        return [...seen.values()];
    }

    property(type: LuauType, name: string): Property | undefined {
        for (const table of this.tables(type)) {
            const property = table.properties.get(name);

            if (property) {
                return property;
            }
        }

        return undefined;
    }

    indexerValue(type: LuauType): LuauType | undefined {
        for (const table of this.tables(type)) {
            if (table.indexer) {
                return table.indexer.value;
            }
        }

        return undefined;
    }

    hasIndexer(type: LuauType): boolean {
        return this.tables(type).some((table) => table.indexer !== undefined);
    }

    functionOf(type: LuauType, depth = 0): FunctionType | undefined {
        const resolved = this.resolve(type);

        if (depth > 8) {
            return undefined;
        }

        switch (resolved.kind) {
            case "function":
                return resolved;
            case "optional":
                return this.functionOf(resolved.type, depth + 1);
            case "union":
            case "intersection":
                for (const member of resolved.types) {
                    const found = this.functionOf(member, depth + 1);

                    if (found) {
                        return found;
                    }
                }

                return undefined;
            default:
                return undefined;
        }
    }

    elementOf(type: LuauType, depth = 0): LuauType | undefined {
        const resolved = this.resolve(type);

        if (depth > 8) {
            return undefined;
        }

        switch (resolved.kind) {
            case "array":
                return resolved.element;
            case "table":
                return resolved.indexer?.value;
            case "optional":
                return this.elementOf(resolved.type, depth + 1);
            case "union":
                for (const member of resolved.types) {
                    const found = this.elementOf(member, depth + 1);

                    if (found) {
                        return found;
                    }
                }

                return undefined;
            default:
                return undefined;
        }
    }

    arrays(type: LuauType): ArrayType[] {
        const resolved = this.resolve(type);

        switch (resolved.kind) {
            case "array":
                return [resolved];
            case "optional":
                return this.arrays(resolved.type);
            case "union":
                return resolved.types.flatMap((member) => this.arrays(member));
            default:
                return [];
        }
    }

    stringExpectation(type: LuauType): StringExpectation {
        const expectation: StringExpectation = { literals: [], names: [], acceptsAnyString: false };
        this.collectStrings(type, expectation, 0);

        return expectation;
    }

    private collectStrings(type: LuauType, expectation: StringExpectation, depth: number): void {
        if (depth > 8) {
            return;
        }

        switch (type.kind) {
            case "named":
                if (type.prefix === undefined && dynamicNameTypes.has(type.name)) {
                    expectation.names.push(type.name);
                    return;
                }

                if (this.aliases.has(type.name) && type.prefix === undefined) {
                    this.collectStrings(this.resolve(type), expectation, depth + 1);
                }

                return;
            case "literal":
                if (typeof type.value === "string") {
                    expectation.literals.push(type.value);
                }

                return;
            case "primitive":
                if (type.name === "string" || type.name === "any" || type.name === "unknown") {
                    expectation.acceptsAnyString = true;
                }

                return;
            case "optional":
                this.collectStrings(type.type, expectation, depth + 1);
                return;
            case "union":
            case "intersection":
                for (const member of type.types) {
                    this.collectStrings(member, expectation, depth + 1);
                }

                return;
            default:
                return;
        }
    }
}