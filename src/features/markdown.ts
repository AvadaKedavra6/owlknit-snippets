/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { OwlComponent, OwlModule } from "../analysis/declarations";
import { formatFunctionSignature, formatTableDefinition, formatType } from "../types/format";
import { TypeRegistry } from "../types/registry";
import { Documentation, LuauType, Property, visibleParameters } from "../types/types";

export const docsUrl = "https://owlknit-docs.vercel.app";

export function apiUrl(slug?: string): string {
    return slug ? `${docsUrl}/api/${slug}` : `${docsUrl}/api`;
}

export function codeBlock(code: string): string {
    return "```luau\n" + code + "\n```";
}

export function signatureOf(displayName: string, property: Property, calledAsMethod: boolean): string {
    if (property.type.kind === "function") {
        return formatFunctionSignature(displayName, property.type, calledAsMethod);
    }

    return `${displayName}: ${formatType(property.type)}`;
}

export function documentationMarkdown(documentation: Documentation, parameterNames: string[] = []): string {
    const sections: string[] = [];

    if (documentation.deprecated) {
        sections.push("**Deprecated.** Check the docs for the replacement.");
    }

    if (documentation.summary) {
        sections.push(documentation.summary);
    }

    const parameterLines = parameterNames
        .filter((name) => documentation.parameters.has(name))
        .map((name) => `- \`${name}\` ${documentation.parameters.get(name)}`);

    if (parameterLines.length > 0) {
        sections.push(parameterLines.join("\n"));
    }

    if (documentation.fires) {
        sections.push(`Fires with \`${documentation.fires}\``);
    }

    const footer: string[] = [];

    if (documentation.side) {
        footer.push(documentation.side === "server" ? "Server only" : "Client only");
    }

    if (documentation.docs) {
        footer.push(`[OwlKnit docs](${apiUrl(documentation.docs)})`);
    }

    if (footer.length > 0) {
        sections.push(footer.join(" · "));
    }

    return sections.join("\n\n");
}

export function propertyMarkdown(displayName: string, property: Property, calledAsMethod: boolean, registry: TypeRegistry): string {
    const sections = [codeBlock(signatureOf(displayName, property, calledAsMethod))];
    const parameters = property.type.kind === "function" ? visibleParameters(property.type, calledAsMethod) : [];
    const documentation = documentationMarkdown(property.documentation, parameters.map((parameter) => parameter.name ?? ""));

    if (documentation) {
        sections.push(documentation);
    }

    const expanded = parameters.length > 0 ? parameters.map((parameter) => parameter.type) : [property.type];
    const expansions = typeExpansions(registry, expanded);

    if (expansions) {
        sections.push(expansions);
    }

    return sections.join("\n\n---\n\n");
}

export function typeExpansions(registry: TypeRegistry, types: LuauType[]): string {
    const definitions: string[] = [];
    const seen = new Set<string>();

    const visit = (type: LuauType): void => {
        switch (type.kind) {
            case "named": {
                const alias = registry.alias(type.name);

                if (!alias || seen.has(type.name) || !isOptionTable(alias.name, alias.type)) {
                    return;
                }

                seen.add(type.name);

                const table = registry.tables(alias.type)[0];

                if (table) {
                    definitions.push(formatTableDefinition(alias.name, table));
                }

                return;
            }

            case "optional":
                visit(type.type);
                return;

            case "union":
                type.types.forEach(visit);
                return;

            default:
                return;
        }
    };

    types.forEach(visit);

    return definitions.length > 0 ? codeBlock(definitions.join("\n\n")) : "";
}

export function moduleSummary(module: OwlModule): string {
    const lines = [codeBlock(`${module.kind.toLowerCase()} ${module.name}`)];

    if (module.documentation.summary) {
        lines.push(module.documentation.summary);
    }

    if (module.clientMembers.length > 0) {
        const members = module.clientMembers.map((member) => {
            const warning = member.kind === "Function" && !member.validated ? " (not validated)" : "";
            return `- \`${member.name}\` ${member.kind.toLowerCase()}${warning}`;
        });

        lines.push(`**Client**\n${members.join("\n")}`);
    }

    const methods = module.methods.filter((method) => !method.name.startsWith("Owl"));

    if (methods.length > 0) {
        lines.push(`**Methods**\n${methods.map((method) => `- \`${method.name}\``).join("\n")}`);
    }

    if (module.dependencies.length > 0) {
        lines.push(`**Dependencies** ${module.dependencies.map((dependency) => `\`${dependency.name}\``).join(", ")}`);
    }

    return lines.join("\n\n");
}

export function componentSummary(component: OwlComponent): string {
    const lines = [codeBlock(`component "${component.tag}"`)];

    if (component.side) {
        lines.push(`Runs on the ${component.side === "Shared" ? "server and the client" : component.side.toLowerCase()}.`);
    }

    if (component.documentation.summary) {
        lines.push(component.documentation.summary);
    }

    return lines.join("\n\n");
}

function isOptionTable(name: string, type: LuauType): boolean {
    return type.kind === "table" && /(Config|Options|Params|Hooks|Extension)$/.test(name);
}