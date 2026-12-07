/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

export interface OwlSettings {
    packagePath: string;
    completion: {
        autoImport: boolean;
    };
    inlayHints: {
        parameterNames: "none" | "literals" | "all";
        variableTypes: boolean;
        parameterTypes: boolean;
    };
    diagnostics: {
        enabled: boolean;
        unvalidatedRemotes: boolean;
    };
    ignoreGlobs: string[];
}

export const defaultSettings: OwlSettings = {
    packagePath: "OwlKnit",
    completion: {
        autoImport: true,
    },
    inlayHints: {
        parameterNames: "literals",
        variableTypes: true,
        parameterTypes: true,
    },
    diagnostics: {
        enabled: true,
        unvalidatedRemotes: true,
    },
    ignoreGlobs: ["Packages", "DevPackages", "ServerPackages", "node_modules", ".git"],
};

export function mergeSettings(value: Partial<OwlSettings> | undefined): OwlSettings {
    return {
        packagePath: value?.packagePath ?? defaultSettings.packagePath,
        completion: { ...defaultSettings.completion, ...value?.completion },
        inlayHints: { ...defaultSettings.inlayHints, ...value?.inlayHints },
        diagnostics: { ...defaultSettings.diagnostics, ...value?.diagnostics },
        ignoreGlobs: value?.ignoreGlobs ?? defaultSettings.ignoreGlobs,
    };
}