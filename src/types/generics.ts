/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { LuauType, Property, TableType } from "./types";

export type GenericBindings = Map<string, LuauType>;

export function substitute(type: LuauType, bindings: GenericBindings): LuauType {
    switch (type.kind) {
        case "named": {
            if (type.prefix === undefined && type.arguments.length === 0 && bindings.has(type.name)) {
                return bindings.get(type.name) as LuauType;
            }

            if (type.arguments.length === 0) {
                return type;
            }

            return { ...type, arguments: type.arguments.map((argument) => substitute(argument, bindings)) };
        }

        case "table": {
            const table: TableType = { kind: "table", name: type.name, properties: new Map(), indexer: undefined };

            for (const property of type.properties.values()) {
                const copy: Property = { ...property, type: substitute(property.type, bindings) };
                table.properties.set(property.name, copy);
            }

            if (type.indexer) {
                table.indexer = { key: substitute(type.indexer.key, bindings), value: substitute(type.indexer.value, bindings) };
            }

            return table;
        }

        case "array":
            return { kind: "array", element: substitute(type.element, bindings) };

        case "function":
            return {
                kind: "function",
                parameters: type.parameters.map((parameter) => ({ name: parameter.name, type: substitute(parameter.type, bindings) })),
                variadic: type.variadic ? substitute(type.variadic, bindings) : undefined,
                returns: type.returns.map((returned) => substitute(returned, bindings)),
                returnsVariadic: type.returnsVariadic ? substitute(type.returnsVariadic, bindings) : undefined,
            };

        case "union":
        case "intersection":
            return { kind: type.kind, types: type.types.map((member) => substitute(member, bindings)) };

        case "optional":
            return { kind: "optional", type: substitute(type.type, bindings) };

        default:
            return type;
    }
}