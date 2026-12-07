<p align="center">
  <img src="media/icon.png" width="96" alt="OwlKnit">
</p>

<h1 align="center">OwlKnit for VS Code</h1>

<p align="center">
  Language support for the <a href="https://github.com/AvadaKedavra6/OwlKnit">OwlKnit</a> Roblox framework.<br>
  Typed completions, hovers, signature help, inlay hints, checks and quick fixes.
</p>

---

OwlKnit for VS Code runs a small language server that reads your Services, Controllers and Components while you type. It knows the whole OwlKnit 1.2.1 API as Luau types, so it can tell you what `Owl.CreateService` expects, what `Owl.GetService("CoinService")` gives back on the client and which hooks a Controller can use.

It works next to [Luau Language Server](https://marketplace.visualstudio.com/items?itemName=JohnnyMorganz.luau-lsp) and only adds what is specific to OwlKnit.

## Features

### Typed completions

- Every member of `Owl`, `Owl.Util` and the libraries, with their signature and return type
- Your own modules: `self.` in a Service, `CoinService:` on the client (functions return a Promise), `self.Client.CoinsChanged:`
- Option keys inside config tables with their type, required ones first
- Values inside strings: `Type = "Server"`, `Backend = "ProfileStore"`, Service and Controller names, Component tags, custom hooks and `Args` schemas
- Hooks after `function MyService:` with typed parameters for the right side
- `Owl` itself: type `Owl` in a new file and the `require` line is added for you

### Hovers that show the shapes

Hover a function to see its Luau signature, its parameters, the side it runs on and a link to its API page. When a parameter is a config table, its full type is shown too:

```luau
function Owl.CreateService(config: ServiceConfig): Service

type ServiceConfig = {
    Name: string,
    Dependencies: { ServiceName | Service }?,
    Client: { [string]: any }?,
    Middleware: MiddlewareConfig?,
    Version: string?,
    [string]: any,
}
```

Hovers also work on option keys, hook declarations, locals and Service names inside strings.

### Signature help

Type `(` or `,` and the current argument is highlighted with its type and description. It keeps working while you fill a config table.

### Inlay hints

- Parameter names before literal arguments: `Scheduler:Every(interval: 1, ...)`
- Types of locals: `local CoinService: CoinService = Owl.GetService("CoinService")`
- Types of hook and callback parameters: `function CoinService:OwlOnPlayerAdded(plr: Player)`

### Checks and quick fixes

| Check | Quick fix |
| --- | --- |
| Misspelled hook like `OwlOnPlayerAded` | Rename to the right hook |
| Server hook in a Controller or the reverse | |
| Unknown Service, Controller, Component or hook name | Replace with the closest name |
| Unknown option in a config table | Replace with the closest key |
| Missing required option like `Name`, `Tag` or `StoreName` | |
| Wrong value like `Type = "Sever"` | Replace with the closest value |
| Misspelled schema in `Args` like `"nubmer"` | Replace with the right type |
| Wrong literal type like a number where a string is expected | |
| Missing or extra arguments to an OwlKnit function | |
| Server only API used on the client or the reverse | |
| Deprecated API | |
| Client function without `Owl.Remote` validation | Wrap it in `Owl.Remote(fn, { Args = {} })` |
| ModuleScript that never returns its module | Add the `return` line |
| `Owl.Start()` called twice | |

### Go to definition

`Ctrl + click` a Service name in `Owl.GetService("CoinService")`, a Component tag, a custom hook or a member like `CoinService:GetCoins` to jump to its declaration.

### Templates and snippets

Right click a folder in the explorer, then **OwlKnit**, to create a Service, a Controller, a Component, a test spec or an entry script. Every snippet starts with `owl`: `owlservice`, `owlremote`, `owldataload`...

Click the OwlKnit item in the status bar to jump to any Service, Controller or Component of the workspace.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `owlknit.packagePath` | `OwlKnit` | Where OwlKnit lives under ReplicatedStorage. Use `Packages.OwlKnit` with Wally. |
| `owlknit.fileExtension` | `.luau` | Extension of the files created by the templates. |
| `owlknit.completion.autoImport` | `true` | Suggests `Owl` and adds its `require` line. |
| `owlknit.inlayHints.parameterNames` | `literals` | `none`, `literals` or `all`. |
| `owlknit.inlayHints.variableTypes` | `true` | Types of locals assigned from OwlKnit. |
| `owlknit.inlayHints.parameterTypes` | `true` | Types of hook and callback parameters. |
| `owlknit.diagnostics.enabled` | `true` | Shows the OwlKnit checks. |
| `owlknit.diagnostics.unvalidatedRemotes` | `true` | Hints on client functions without `Owl.Remote`. |
| `owlknit.ignoreGlobs` | `Packages`, `DevPackages`... | Folder names skipped when indexing. |

## How it works

The extension starts a language server written in TypeScript. It parses every `.lua` and `.luau` file of the workspace with its own error tolerant Luau parser, finds your OwlKnit modules and infers types from them. The OwlKnit API comes from [`definitions/owlknit.d.luau`](definitions/owlknit.d.luau), a Luau type definition file with the documentation of every function. If you contribute to OwlKnit, updating that file is enough to update completions, hovers and checks.

## Installation
 
1. Grab the latest `owlknit-x.x.x.vsix` from the [Releases page](https://github.com/AvadaKedavra6/owlknit-snippets/releases).
2. In VS Code, open the Extensions view (`Ctrl + Shift + X`), click the `...` at the top right and pick **Install from VSIX...**
3. Select the file you downloaded, then reload the window if VS Code asks you to.
 
You can also do it from a terminal:
 
```bash
code --install-extension owlknit-1.0.0.vsix
```
 
It works the same way in Cursor, VSCodium and Windsurf. To update, install the new `.vsix` over the old one.
 
If your project uses Wally, set `owlknit.packagePath` to `Packages.OwlKnit` in your settings.

## Links

- [Documentation](https://owlknit-docs.vercel.app/docs/introduction)
- [API reference](https://owlknit-docs.vercel.app/api)
- [OwlKnit on GitHub](https://github.com/AvadaKedavra6/OwlKnit)
- [Wally package](https://wally.run/package/avadakedavra6/owlknit)

## License

MIT, made by AvadaKedavra6/Dev_Abrahel.