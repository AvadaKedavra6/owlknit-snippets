/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

import { ProjectIndex } from "./project";

export interface NameCandidate {
    name: string;
    detail: string;
}

export const schemaPrimitives = ["any", "number", "integer", "string", "boolean", "table", "function", "thread", "buffer", "userdata", "nil"];

export const schemaDataTypes = [
    "Instance", "Vector2", "Vector3", "CFrame", "Color3", "BrickColor", "UDim", "UDim2", "Rect", "Region3",
    "Ray", "Enum", "EnumItem", "TweenInfo", "NumberRange", "NumberSequence", "ColorSequence", "DateTime", "Font",
];

export const schemaInstances = ["Player", "BasePart", "Part", "Model", "Humanoid", "Tool", "Folder", "Attachment", "GuiObject"];

export function candidatesFor(typeName: string, project: ProjectIndex): NameCandidate[] {
    switch (typeName) {
        case "ServiceName":
            return project.modules("Service").map((module) => ({ name: module.name, detail: "Service" }));

        case "ControllerName":
            return project.modules("Controller").map((module) => ({ name: module.name, detail: "Controller" }));

        case "ComponentTag":
            return project.components().map((component) => ({ name: component.tag, detail: "Component" }));

        case "HookName":
            return project.hooks().map((hook) => ({ name: hook.name, detail: hook.description || "Custom hook" }));

        case "SchemaType":
            return [
                ...schemaPrimitives.map((name) => ({ name, detail: "Primitive" })),
                ...schemaDataTypes.map((name) => ({ name, detail: "Roblox type" })),
                ...schemaInstances.map((name) => ({ name, detail: "Instance class" })),
            ];

        default:
            return [];
    }
}

export function isValidSchema(value: string): boolean {
    const base = value.replace(/\?$/, "");
    return /^[A-Z]/.test(base) || schemaPrimitives.includes(base);
}