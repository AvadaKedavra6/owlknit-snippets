/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { FunctionExpression } from "../luau/ast";
import {
    Documentation,
    FunctionType,
    LuauType,
    TableType,
    addLazyProperty,
    addProperty,
    createTable,
    emptyDocumentation,
    literal,
    named,
    unknownType,
} from "../types/types";
import { ClientMember, ModuleField, ModuleMethod, OwlComponent, OwlModule } from "./declarations";
import { AnalysisHost } from "./host";

export type ModuleView = "self" | "client";

export interface ModuleOrigin {
    kind: "Service" | "Controller" | "Component";
    view: ModuleView;
    module: OwlModule | undefined;
    component: OwlComponent | undefined;
}

export class ModuleTypes {
    private readonly selfTypes = new Map<OwlModule, TableType>();
    private readonly clientTypes = new Map<OwlModule, TableType>();
    private readonly classTypes = new Map<OwlComponent, TableType>();
    private readonly instanceTypes = new Map<OwlComponent, TableType>();
    private readonly origins = new Map<TableType, ModuleOrigin>();

    constructor(private readonly host: AnalysisHost) {}

    selfType(module: OwlModule): TableType {
        const cached = this.selfTypes.get(module);

        if (cached) {
            return cached;
        }

        const table = createTable(module.name);
        this.selfTypes.set(module, table);
        this.origins.set(table, { kind: module.kind, view: "self", module, component: undefined });

        this.copyProperties(table, module.kind === "Service" ? "ServiceBase" : "ControllerBase");
        addProperty(table, "Name", literal(module.name), emptyDocumentation(`The name of this ${module.kind}.`), { uri: module.uri, span: module.nameSpan });

        if (module.kind === "Service") {
            addProperty(table, "Client", this.serverClientTable(module), emptyDocumentation("What clients can reach. Signals and Properties are ready after `OwlInit`."));
        }

        this.addFields(table, module.uri, module.fields);
        this.addMethods(table, module.uri, module.methods);

        return table;
    }

    clientProxyType(module: OwlModule): TableType {
        const cached = this.clientTypes.get(module);

        if (cached) {
            return cached;
        }

        const table = createTable(module.name);
        this.clientTypes.set(module, table);
        this.origins.set(table, { kind: module.kind, view: "client", module, component: undefined });

        for (const member of module.clientMembers) {
            addLazyProperty(table, member.name, () => this.clientMemberType(module, member), this.memberDocumentation(member), { uri: module.uri, span: member.key });
        }

        return table;
    }

    componentClassType(component: OwlComponent): TableType {
        const cached = this.classTypes.get(component);

        if (cached) {
            return cached;
        }

        const table = createTable(component.variable ?? component.tag);
        this.classTypes.set(component, table);
        this.origins.set(table, { kind: "Component", view: "self", module: undefined, component });

        this.copyProperties(table, "ComponentClass");
        this.addMethods(table, component.uri, component.methods);

        return table;
    }

    componentInstanceType(component: OwlComponent): TableType {
        const cached = this.instanceTypes.get(component);

        if (cached) {
            return cached;
        }

        const table = createTable(component.variable ?? component.tag);
        this.instanceTypes.set(component, table);
        this.origins.set(table, { kind: "Component", view: "self", module: undefined, component });

        this.copyProperties(table, "ComponentInstance");
        this.addFields(table, component.uri, component.fields);
        this.addMethods(table, component.uri, component.methods);

        return table;
    }

    originOf(type: LuauType): ModuleOrigin | undefined {
        return type.kind === "table" ? this.origins.get(type) : undefined;
    }

    moduleOf(type: LuauType): OwlModule | undefined {
        return this.originOf(type)?.module;
    }

    componentOf(type: LuauType): OwlComponent | undefined {
        const component = this.originOf(type)?.component;

        if (!component) {
            return undefined;
        }

        return this.classTypes.get(component) === type ? component : undefined;
    }

    private copyProperties(table: TableType, aliasName: string): void {
        const registry = this.host.registry;
        const alias = registry.alias(aliasName);

        if (!alias) {
            return;
        }

        for (const property of registry.properties(alias.type)) {
            table.properties.set(property.name, property);
        }
    }

    private addFields(table: TableType, uri: string, fields: ModuleField[]): void {
        for (const field of fields) {
            const resolveType = () => this.host.analysisOf(uri)?.inference.typeOf(field.value) ?? unknownType;
            addLazyProperty(table, field.name, resolveType, emptyDocumentation(), { uri, span: field.nameSpan });
        }
    }

    private addMethods(table: TableType, uri: string, methods: ModuleMethod[]): void {
        for (const method of methods) {
            const resolveType = () => this.functionType(uri, method.function, method.isMethod ? table : undefined);
            addLazyProperty(table, method.name, resolveType, method.documentation, { uri, span: method.nameSpan });
        }
    }

    private serverClientTable(module: OwlModule): TableType {
        const table = createTable(`${module.name}.Client`);

        for (const member of module.clientMembers) {
            const resolveType = (): LuauType => {
                if (member.kind === "Signal") {
                    return named("ServerSignal");
                }

                if (member.kind === "Property") {
                    return this.propertyType("ServerProperty", module, member);
                }

                return member.function ? this.functionType(module.uri, member.function, undefined) : named("function");
            };

            addLazyProperty(table, member.name, resolveType, this.memberDocumentation(member), { uri: module.uri, span: member.key });
        }

        return table;
    }

    private clientMemberType(module: OwlModule, member: ClientMember): LuauType {
        if (member.kind === "Signal") {
            return named("ClientSignal");
        }

        if (member.kind === "Property") {
            return this.propertyType("ClientProperty", module, member);
        }

        const remote = member.function ? this.functionType(module.uri, member.function, undefined) : undefined;
        const skipped = member.function?.parameters[0]?.name.name === "self" ? 2 : 1;
        const parameters = remote ? remote.parameters.slice(skipped) : [];

        return {
            kind: "function",
            parameters: [{ name: "self", type: this.clientProxyType(module) }, ...parameters],
            variadic: remote?.variadic,
            returns: [{ kind: "named", prefix: undefined, name: "Promise", arguments: remote?.returns.slice(0, 1) ?? [] }],
            returnsVariadic: undefined,
        };
    }

    private propertyType(name: string, module: OwlModule, member: ClientMember): LuauType {
        const value = member.value;
        const initial = value?.kind === "Call" ? value.arguments[0] : undefined;
        const inference = this.host.analysisOf(module.uri)?.inference;
        const initialType = initial && inference ? inference.typeOf(initial) : undefined;

        return { kind: "named", prefix: undefined, name, arguments: initialType && initialType.kind === "primitive" ? [initialType] : [] };
    }

    private memberDocumentation(member: ClientMember): Documentation {
        const labels: Record<string, string> = {
            Signal: "A client Signal.",
            Property: "A replicated Property.",
            Function: member.validated ? "A client function validated by `Owl.Remote`." : "A client function.",
        };

        return emptyDocumentation(labels[member.kind]);
    }

    private functionType(uri: string, fn: FunctionExpression, selfType: LuauType | undefined): FunctionType {
        const inference = this.host.analysisOf(uri)?.inference;

        if (!inference) {
            return { kind: "function", parameters: [], variadic: undefined, returns: [], returnsVariadic: undefined };
        }

        return inference.functionTypeOf(fn, selfType);
    }
}