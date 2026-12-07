/*
 * OwlKnit for Visual Studio Code
 * Made by AvadaKedavra6
 * https://github.com/AvadaKedavra6/OwlKnit
 */

export type TemplateKind = "service" | "controller" | "component" | "spec" | "serverEntry" | "clientEntry";

export interface Template {
    title: string;
    placeholder: string;
    suffix: string | undefined;
    asksForName: boolean;
    fileName: (name: string, extension: string) => string;
    body: (name: string, packagePath: string) => string;
}

function header(packagePath: string): string {
    return [
        `local ReplicatedStorage = game:GetService("ReplicatedStorage")`,
        "",
        `local Owl = require(ReplicatedStorage.${packagePath})`,
        "",
    ].join("\n");
}

export const templates: Record<TemplateKind, Template> = {
    service: {
        title: "New OwlKnit Service",
        placeholder: "CoinService",
        suffix: "Service",
        asksForName: true,
        fileName: (name, extension) => `${name}${extension}`,
        body: (name, packagePath) => `${header(packagePath)}
local ${name} = Owl.CreateService({
\tName = "${name}",
\tDependencies = {},
\tClient = {},
})

function ${name}:OwlInit()
end

function ${name}:OwlStart()
end

return ${name}
`,
    },

    controller: {
        title: "New OwlKnit Controller",
        placeholder: "HUDController",
        suffix: "Controller",
        asksForName: true,
        fileName: (name, extension) => `${name}${extension}`,
        body: (name, packagePath) => `${header(packagePath)}
local ${name} = Owl.CreateController({
\tName = "${name}",
\tDependencies = {},
})

function ${name}:OwlInit()
end

function ${name}:OwlStart()
end

return ${name}
`,
    },

    component: {
        title: "New OwlKnit Component",
        placeholder: "Door",
        suffix: undefined,
        asksForName: true,
        fileName: (name, extension) => `${name}${extension}`,
        body: (name, packagePath) => `${header(packagePath)}
local ${name} = Owl.Util.Component.new({
\tTag = "${name}",
\tType = "Server",
\tAncestors = { workspace },
})

function ${name}:OwlConstruct()
end

function ${name}:OwlStart()
end

function ${name}:OwlDestroy()
end

return ${name}
`,
    },

    spec: {
        title: "New Owl.Test Spec",
        placeholder: "Coin",
        suffix: undefined,
        asksForName: true,
        fileName: (name, extension) => `${name}.spec${extension}`,
        body: (name) => `return function(Test)
\tlocal describe, it, expect = Test.describe, Test.it, Test.expect

\tdescribe("${name}", function()
\t\tit("works", function()
\t\t\texpect(true).toBe(true)
\t\tend)
\tend)
end
`,
    },

    serverEntry: {
        title: "New Server Entry Script",
        placeholder: "Main",
        suffix: undefined,
        asksForName: false,
        fileName: (_name, extension) => `Main.server${extension}`,
        body: (_name, packagePath) => `${header(packagePath)}
Owl.AddServices(script.Parent.Services)

Owl.Start({
\tGlobalMiddleware = {
\t\tInbound = { Owl.Util.RateLimiter.perPlayer(30, 1, "Global") },
\t},
}):andThen(function()
\tprint("Server ready")
end):catch(warn)
`,
    },

    clientEntry: {
        title: "New Client Entry Script",
        placeholder: "Main",
        suffix: undefined,
        asksForName: false,
        fileName: (_name, extension) => `Main.client${extension}`,
        body: (_name, packagePath) => `${header(packagePath)}
Owl.AddControllers(script.Parent.Controllers)

Owl.Start():andThen(function()
\tprint("Client ready")
end):catch(warn)
`,
    },
};