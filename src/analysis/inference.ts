/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import {
    CallExpression,
    Expression,
    FunctionExpression,
    IndexExpression,
    MemberExpression,
    TableExpression,
    TableField,
    TypeNode,
    walk,
} from "../luau/ast";
import { convertType } from "../types/convert";
import { formatType } from "../types/format";
import {
    FunctionParameter,
    FunctionType,
    LuauType,
    Property,
    TableType,
    addProperty,
    booleanType,
    createTable,
    emptyDocumentation,
    isUnknown,
    named,
    nilType,
    numberType,
    stringType,
    unknownType,
    visibleParameters,
} from "../types/types";
import { ModuleMethod, OwlComponent, OwlModule } from "./declarations";
import { DocumentAnalysis } from "./document";
import { Variable } from "./scopes";

export interface MemberResolution {
    property: Property;
    objectType: LuauType;
    displayName: string;
    calledAsMethod: boolean;
}

export interface CalleeInfo {
    type: FunctionType;
    resolution: MemberResolution | undefined;
    displayName: string;
    calledAsMethod: boolean;
    parameters: FunctionParameter[];
}

export interface MethodOwner {
    method: ModuleMethod;
    module: OwlModule | undefined;
    component: OwlComponent | undefined;
}

const globalTypes: Record<string, LuauType> = {
    game: named("DataModel"),
    workspace: named("Workspace"),
    script: named("LuaSourceContainer"),
};

export class Inference {
    private readonly types = new Map<Expression, LuauType>();
    private readonly inProgress = new Set<Expression>();

    constructor(private readonly analysis: DocumentAnalysis) {}

    typeOf(expression: Expression): LuauType {
        const cached = this.types.get(expression);

        if (cached) {
            return cached;
        }

        if (this.inProgress.has(expression)) {
            return unknownType;
        }

        this.inProgress.add(expression);

        const type = this.computeType(expression);

        this.inProgress.delete(expression);
        this.types.set(expression, type);

        return type;
    }

    variableType(variable: Variable): LuauType {
        switch (variable.kind) {
            case "local": {
                if (variable.binding.type) {
                    return this.convert(variable.binding.type);
                }

                const values = variable.statement.values;
                const value = values[variable.index];

                if (value) {
                    return this.typeOf(value);
                }

                const last = values[values.length - 1];

                if (last?.kind === "Call") {
                    const callee = this.calleeOf(last);
                    const position = variable.index - (values.length - 1);

                    return callee?.type.returns[position] ?? callee?.type.returnsVariadic ?? unknownType;
                }

                return nilType;
            }

            case "parameter":
                if (variable.parameter.type) {
                    return this.convert(variable.parameter.type);
                }

                return this.contextualParameterType(variable.function, variable.index) ?? unknownType;

            case "function":
                return this.functionTypeOf(variable.function);

            case "loop":
                return variable.binding.type ? this.convert(variable.binding.type) : unknownType;

            case "self":
                return this.selfTypeOf(variable.owner);
        }
    }

    memberOf(expression: MemberExpression | IndexExpression): MemberResolution | undefined {
        const name = expression.kind === "Member" ? expression.property.name : stringKey(expression);

        if (!name) {
            return undefined;
        }

        const objectType = this.typeOf(expression.object);
        const registry = this.analysis.registry;
        const property = registry.property(objectType, name) ?? this.indexerProperty(objectType, name);

        if (!property) {
            return undefined;
        }

        const indexer = expression.kind === "Member" ? expression.indexer : ".";

        return {
            property,
            objectType,
            displayName: `${this.displayNameOf(expression.object, objectType)}${indexer}${name}`,
            calledAsMethod: indexer === ":",
        };
    }

    calleeOf(call: CallExpression): CalleeInfo | undefined {
        const callee = call.callee;
        const calledAsMethod = callee.kind === "Member" && callee.indexer === ":";
        const resolution = callee.kind === "Member" || callee.kind === "Index" ? this.memberOf(callee) : undefined;
        const calleeType = resolution ? resolution.property.type : this.typeOf(callee);
        const type = this.analysis.registry.functionOf(calleeType);

        if (!type) {
            return undefined;
        }

        return {
            type,
            resolution,
            displayName: resolution?.displayName ?? compactText(this.analysis.textOf(callee)),
            calledAsMethod,
            parameters: visibleParameters(type, calledAsMethod),
        };
    }

    expectedTypeOf(expression: Expression): LuauType | undefined {
        const parent = this.analysis.parentOf(expression);
        const registry = this.analysis.registry;

        if (!parent) {
            return undefined;
        }

        switch (parent.kind) {
            case "Call": {
                const index = parent.arguments.indexOf(expression);

                if (index < 0) {
                    return undefined;
                }

                const callee = this.calleeOf(parent);

                if (!callee) {
                    return undefined;
                }

                return callee.parameters[index]?.type ?? callee.type.variadic;
            }

            case "NamedField": {
                if (parent.value !== expression) {
                    return undefined;
                }

                const tableType = this.expectedTypeOfField(parent);
                return tableType ? registry.property(tableType, parent.key.name)?.type ?? registry.indexerValue(tableType) : undefined;
            }

            case "KeyedField": {
                if (parent.value !== expression || parent.key.kind !== "String") {
                    return undefined;
                }

                const tableType = this.expectedTypeOfField(parent);
                return tableType ? registry.property(tableType, parent.key.value)?.type ?? registry.indexerValue(tableType) : undefined;
            }

            case "PositionalField": {
                const tableType = this.expectedTypeOfField(parent);
                return tableType ? registry.elementOf(tableType) : undefined;
            }

            case "Local": {
                const index = parent.values.indexOf(expression);
                const annotation = parent.bindings[index]?.type;

                return annotation ? this.convert(annotation) : undefined;
            }

            case "Parenthesized":
                return this.expectedTypeOf(parent);

            default:
                return undefined;
        }
    }

    functionTypeOf(fn: FunctionExpression, selfType?: LuauType): FunctionType {
        const parameters: FunctionParameter[] = [];

        if (selfType) {
            parameters.push({ name: "self", type: selfType });
        }

        fn.parameters.forEach((parameter, index) => {
            const type = parameter.type ? this.convert(parameter.type) : this.contextualParameterType(fn, index) ?? unknownType;
            parameters.push({ name: parameter.name.name, type });
        });

        const returns = fn.returnType
            ? fn.returnType.types.map((type) => this.convert(type))
            : this.inferredReturns(fn);

        return {
            kind: "function",
            parameters,
            variadic: fn.variadic ? unknownType : undefined,
            returns,
            returnsVariadic: fn.returnType?.variadic ? this.convert(fn.returnType.variadic) : undefined,
        };
    }

    contextualParameterType(fn: FunctionExpression, index: number): LuauType | undefined {
        const owner = this.methodOwnerOf(fn);

        if (owner) {
            return this.hookParameterType(owner, index);
        }

        const expected = this.expectedTypeOf(fn);
        const contextual = expected ? this.analysis.registry.functionOf(expected) : undefined;
        const parameter = contextual?.parameters[index];

        if (!parameter) {
            return contextual?.variadic;
        }

        return this.substituteEnclosingModule(parameter.type, fn.start);
    }

    methodOwnerOf(fn: FunctionExpression): MethodOwner | undefined {
        for (const module of this.analysis.declarations.modules) {
            const method = module.methods.find((candidate) => candidate.function === fn);

            if (method) {
                return { method, module, component: undefined };
            }
        }

        for (const component of this.analysis.declarations.components) {
            const method = component.methods.find((candidate) => candidate.function === fn);

            if (method) {
                return { method, module: undefined, component };
            }
        }

        return undefined;
    }

    hookProperties(module: OwlModule | undefined, component: OwlComponent | undefined): Property[] {
        const aliasName = component ? "ComponentHooks" : module?.kind === "Controller" ? "ControllerHooks" : "ServiceHooks";
        const alias = this.analysis.registry.alias(aliasName);

        return alias ? this.analysis.registry.properties(alias.type) : [];
    }

    hookType(owner: Pick<MethodOwner, "module" | "component">, name: string): Property | undefined {
        return this.hookProperties(owner.module, owner.component).find((property) => property.name === name);
    }

    enclosingModule(offset: number): OwlModule | undefined {
        return this.analysis.declarations.modules.find((module) => module.call.start <= offset && offset <= module.call.end);
    }

    private computeType(expression: Expression): LuauType {
        switch (expression.kind) {
            case "Name": {
                const variable = this.analysis.scopes.lookup(expression.name, expression.start);

                if (variable) {
                    return this.variableType(variable);
                }

                return globalTypes[expression.name] ?? unknownType;
            }

            case "Member":
            case "Index": {
                const resolution = this.memberOf(expression);

                if (resolution) {
                    return resolution.property.type;
                }

                return expression.kind === "Index" ? this.analysis.registry.elementOf(this.typeOf(expression.object)) ?? unknownType : unknownType;
            }

            case "Call":
                return this.callResultType(expression);

            case "String":
                return stringType;

            case "Number":
                return numberType;

            case "Boolean":
                return booleanType;

            case "Nil":
                return nilType;

            case "Function":
                return this.functionTypeOf(expression);

            case "Parenthesized":
                return this.typeOf(expression.expression);

            case "Cast":
                return this.convert(expression.type);

            case "Table":
                return this.tableTypeOf(expression);

            case "IfExpression":
                return expression.parts[1] ? this.typeOf(expression.parts[1]) : unknownType;

            case "Binary":
                return this.binaryType(expression.operator, expression.left, expression.right);

            case "Unary":
                return expression.operator === "not" ? booleanType : numberType;

            default:
                return unknownType;
        }
    }

    private binaryType(operator: string, left: Expression, right: Expression): LuauType {
        switch (operator) {
            case "or": {
                const leftType = this.typeOf(left);
                const isMissing = isUnknown(leftType) || (leftType.kind === "primitive" && leftType.name === "nil");

                return isMissing ? this.typeOf(right) : withoutNil(leftType);
            }

            case "and":
                return this.typeOf(right);

            case "..":
                return stringType;

            case "==":
            case "~=":
            case "<":
            case ">":
            case "<=":
            case ">=":
                return booleanType;

            default:
                return numberType;
        }
    }

    private callResultType(call: CallExpression): LuauType {
        const callee = call.callee;

        if (callee.kind === "Name" && callee.name === "require") {
            const argument = call.arguments[0];
            return argument && /OwlKnit/.test(this.analysis.textOf(argument)) ? named("Owl") : unknownType;
        }

        const info = this.calleeOf(call);

        if (!info) {
            return unknownType;
        }

        const moduleTypes = this.analysis.host.moduleTypes;
        const project = this.analysis.project;
        const firstArgument = call.arguments[0];
        const nameArgument = firstArgument?.kind === "String" ? firstArgument.value : undefined;

        switch (info.resolution?.property.documentation.intrinsic) {
            case "CreateService":
            case "CreateController": {
                const module = this.analysis.declarations.modules.find((candidate) => candidate.call === call);

                if (module) {
                    return moduleTypes.selfType(module);
                }

                break;
            }

            case "GetService": {
                const module = nameArgument ? project.findModule("Service", nameArgument) : undefined;

                if (module) {
                    return this.wantsClientView(info) ? moduleTypes.clientProxyType(module) : moduleTypes.selfType(module);
                }

                break;
            }

            case "GetController": {
                const module = nameArgument ? project.findModule("Controller", nameArgument) : undefined;

                if (module) {
                    return moduleTypes.selfType(module);
                }

                break;
            }

            case "CreateComponent": {
                const component = this.analysis.declarations.components.find((candidate) => candidate.call === call);

                if (component) {
                    return moduleTypes.componentClassType(component);
                }

                break;
            }
        }

        if (info.resolution && info.calledAsMethod && info.resolution.property.name === "Get") {
            const component = moduleTypes.componentOf(info.resolution.objectType);

            if (component) {
                return moduleTypes.componentInstanceType(component);
            }
        }

        return info.type.returns[0] ?? info.type.returnsVariadic ?? nilType;
    }

    private wantsClientView(info: CalleeInfo): boolean {
        const objectType = info.resolution?.objectType;
        const owner = objectType ? this.analysis.host.moduleTypes.moduleOf(objectType) : undefined;

        if (owner) {
            return owner.kind === "Controller";
        }

        return this.analysis.side === "client";
    }

    private selfTypeOf(owner: Expression): LuauType {
        const ownerType = this.typeOf(owner);
        const moduleTypes = this.analysis.host.moduleTypes;
        const component = moduleTypes.componentOf(ownerType);

        return component ? moduleTypes.componentInstanceType(component) : ownerType;
    }

    private hookParameterType(owner: MethodOwner, index: number): LuauType | undefined {
        const hook = this.hookType(owner, owner.method.name);
        const hookFunction = hook ? this.analysis.registry.functionOf(hook.type) : undefined;

        if (!hookFunction) {
            return undefined;
        }

        const offset = owner.method.isMethod ? 1 : 0;
        return hookFunction.parameters[index + offset]?.type;
    }

    private substituteEnclosingModule(type: LuauType, offset: number): LuauType {
        if (type.kind !== "named" || (type.name !== "Service" && type.name !== "Controller")) {
            return type;
        }

        const module = this.enclosingModule(offset);
        return module ? this.analysis.host.moduleTypes.selfType(module) : type;
    }

    private inferredReturns(fn: FunctionExpression): LuauType[] {
        let found: Expression | undefined;

        walk(fn.body, (node) => {
            if (found || node.kind === "Function") {
                return false;
            }

            if (node.kind === "Return" && node.values.length > 0) {
                found = node.values[0];
                return false;
            }

            return undefined;
        });

        if (!found) {
            return [];
        }

        const type = this.typeOf(found);
        return isUnknown(type) ? [] : [type];
    }

    private tableTypeOf(table: TableExpression): TableType {
        const type = createTable();

        for (const field of table.fields) {
            if (field.kind === "NamedField") {
                addProperty(type, field.key.name, this.typeOf(field.value), undefined, { uri: this.analysis.uri, span: field.key });
            }
        }

        return type;
    }

    private indexerProperty(objectType: LuauType, name: string): Property | undefined {
        const value = this.analysis.registry.indexerValue(objectType);

        if (!value || isUnknown(value)) {
            return undefined;
        }

        return { name, type: value, documentation: emptyDocumentation(), location: undefined };
    }

    private displayNameOf(object: Expression, objectType: LuauType): string {
        const text = compactText(this.analysis.textOf(object));

        if (/^[A-Za-z_][\w.]*$/.test(text) && text.length <= 40) {
            return text;
        }

        return formatType(objectType);
    }

    private expectedTypeOfField(field: TableField): LuauType | undefined {
        const table = this.analysis.parentOf(field);
        return table?.kind === "Table" ? this.expectedTypeOf(table) : undefined;
    }

    private convert(node: TypeNode): LuauType {
        return convertType(node, { chunk: this.analysis.chunk, uri: this.analysis.uri });
    }
}

function stringKey(expression: IndexExpression): string | undefined {
    return expression.index.kind === "String" ? expression.index.value : undefined;
}

function compactText(text: string): string {
    return text.replace(/\s+/g, "");
}

function withoutNil(type: LuauType): LuauType {
    return type.kind === "optional" ? type.type : type;
}