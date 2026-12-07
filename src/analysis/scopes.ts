/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import {
    Binding,
    Chunk,
    Expression,
    FunctionExpression,
    Identifier,
    LocalStatement,
    Node,
    Parameter,
    childrenOf,
} from "../luau/ast";
import { firstTokenFrom } from "../luau/tokens";

export type Variable =
    | { kind: "local"; name: string; identifier: Identifier; declaredAt: number; binding: Binding; statement: LocalStatement; index: number }
    | { kind: "parameter"; name: string; identifier: Identifier; declaredAt: number; parameter: Parameter; function: FunctionExpression; index: number }
    | { kind: "function"; name: string; identifier: Identifier; declaredAt: number; function: FunctionExpression }
    | { kind: "loop"; name: string; identifier: Identifier; declaredAt: number; binding: Binding }
    | { kind: "self"; name: string; identifier: Identifier; declaredAt: number; owner: Expression; function: FunctionExpression };

interface Scope {
    start: number;
    end: number;
    parent: Scope | undefined;
    children: Scope[];
    variables: Variable[];
}

export class ScopeTree {
    private readonly root: Scope;
    private readonly methodOwners = new Map<FunctionExpression, Expression>();
    private readonly declarations = new Map<Identifier, Variable>();

    constructor(private readonly chunk: Chunk) {
        this.root = { start: 0, end: chunk.source.length, parent: undefined, children: [], variables: [] };
        this.visit(chunk.block, this.root);
    }

    lookup(name: string, offset: number): Variable | undefined {
        let scope: Scope | undefined = this.innermostScope(offset);

        while (scope) {
            for (let index = scope.variables.length - 1; index >= 0; index--) {
                const variable = scope.variables[index];

                if (variable.name === name && variable.declaredAt <= offset) {
                    return variable;
                }
            }

            scope = scope.parent;
        }

        return undefined;
    }

    visibleVariables(offset: number): Variable[] {
        const visible = new Map<string, Variable>();
        let scope: Scope | undefined = this.innermostScope(offset);

        while (scope) {
            for (const variable of scope.variables) {
                if (variable.declaredAt <= offset && !visible.has(variable.name)) {
                    visible.set(variable.name, variable);
                }
            }

            scope = scope.parent;
        }

        return [...visible.values()];
    }

    declaredBy(identifier: Identifier): Variable | undefined {
        return this.declarations.get(identifier);
    }

    private innermostScope(offset: number): Scope {
        let scope = this.root;

        while (true) {
            const child = scope.children.find((candidate) => candidate.start <= offset && offset <= candidate.end);

            if (!child) {
                return scope;
            }

            scope = child;
        }
    }

    private createScope(parent: Scope, start: number, end: number): Scope {
        const scope: Scope = { start, end: this.extendToNextToken(end), parent, children: [], variables: [] };
        parent.children.push(scope);

        return scope;
    }

    private extendToNextToken(end: number): number {
        const next = this.chunk.tokens[firstTokenFrom(this.chunk.tokens, end)];
        return next.kind === "eof" ? this.chunk.source.length : Math.max(end, next.start);
    }

    private declare(scope: Scope, variable: Variable): void {
        scope.variables.push(variable);
        this.declarations.set(variable.identifier, variable);
    }

    private visit(node: Node, scope: Scope): void {
        switch (node.kind) {
            case "Block": {
                const blockScope = this.createScope(scope, node.start, node.end);

                for (const statement of node.statements) {
                    this.visit(statement, blockScope);
                }

                return;
            }

            case "Local":
                for (const value of node.values) {
                    this.visit(value, scope);
                }

                node.bindings.forEach((binding, index) => {
                    this.declare(scope, {
                        kind: "local",
                        name: binding.name.name,
                        identifier: binding.name,
                        declaredAt: node.end,
                        binding,
                        statement: node,
                        index,
                    });
                });

                return;

            case "LocalFunction":
                this.declare(scope, {
                    kind: "function",
                    name: node.name.name,
                    identifier: node.name,
                    declaredAt: node.name.start,
                    function: node.function,
                });

                this.visit(node.function, scope);
                return;

            case "FunctionDeclaration":
                if (node.target.kind === "Member" && node.target.indexer === ":") {
                    this.methodOwners.set(node.function, node.target.object);
                }

                this.visit(node.function, scope);
                return;

            case "Function": {
                const functionScope = this.createScope(scope, node.start, node.end);
                const owner = this.methodOwners.get(node);

                if (owner) {
                    this.declare(functionScope, {
                        kind: "self",
                        name: "self",
                        identifier: { kind: "Identifier", name: "self", start: node.start, end: node.start },
                        declaredAt: node.start,
                        owner,
                        function: node,
                    });
                }

                node.parameters.forEach((parameter, index) => {
                    this.declare(functionScope, {
                        kind: "parameter",
                        name: parameter.name.name,
                        identifier: parameter.name,
                        declaredAt: node.start,
                        parameter,
                        function: node,
                        index,
                    });
                });

                this.visit(node.body, functionScope);
                return;
            }

            case "NumericFor":
            case "GenericFor": {
                const iterators = node.kind === "NumericFor" ? node.range : node.iterators;
                const variables = node.kind === "NumericFor" ? [node.variable] : node.variables;

                for (const iterator of iterators) {
                    this.visit(iterator, scope);
                }

                const loopScope = this.createScope(scope, node.body.start, node.body.end);

                for (const binding of variables) {
                    this.declare(loopScope, {
                        kind: "loop",
                        name: binding.name.name,
                        identifier: binding.name,
                        declaredAt: node.body.start,
                        binding,
                    });
                }

                this.visit(node.body, loopScope);
                return;
            }

            default:
                for (const child of childrenOf(node)) {
                    this.visit(child, scope);
                }
        }
    }
}