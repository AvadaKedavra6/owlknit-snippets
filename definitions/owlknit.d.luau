--[[
    OwlKnit for Visual Studio Code
    Type definitions of the OwlKnit 1.2.1 API
    Made by AvadaKedavra6
    https://github.com/AvadaKedavra6/OwlKnit
]]

export type ServiceName = string
export type ControllerName = string
export type ComponentTag = string
export type HookName = string
export type SchemaType = string
export type Schema = SchemaType | Checker | { [string]: Schema }
export type FrameworkState = "Idle" | "Starting" | "Started" | "Failed"
export type Service = ServiceBase
export type Controller = ControllerBase

--- The framework itself. Usually `local Owl = require(ReplicatedStorage.OwlKnit)`.
--- @docs owl-create-service
export type Owl = {
    --- Registers a Service and gives you back your table with Owl's helpers on it. Do it before `Owl.Start()`.
    --- @param config Name, Dependencies, Client, Middleware, plus any field you want on the Service.
    --- @server
    --- @docs owl-create-service
    --- @intrinsic CreateService
    CreateService: (config: ServiceConfig) -> Service,

    --- Registers a Controller and gives you back your table with Owl's helpers on it. Do it before `Owl.Start()`.
    --- @param config Name, Dependencies, plus any field you want on the Controller.
    --- @client
    --- @docs owl-create-controller
    --- @intrinsic CreateController
    CreateController: (config: ControllerConfig) -> Controller,

    --- On the server you get the Service itself. On the client you get a proxy that only has its `Client` members, and functions return Promises. Typos error with a suggestion.
    --- @param name The Name you gave the Service.
    --- @docs owl-get-service
    --- @intrinsic GetService
    GetService: (name: ServiceName) -> Service,

    --- Gets one of your Controllers. Client only.
    --- @param name The Name you gave the Controller.
    --- @client
    --- @docs owl-get-controller
    --- @intrinsic GetController
    GetController: (name: ControllerName) -> Controller,

    --- Requires every Service module in a folder. Call it before `Owl.Start()`.
    --- @param folder Folder holding your Services.
    --- @param options Deep, Entrypoint and Filter.
    --- @server
    --- @docs owl-add-services
    AddServices: (folder: Instance, options: LoadOptions?) -> { any },

    --- Requires every Controller module in a folder. Call it before `Owl.Start()`.
    --- @param folder Folder holding your Controllers.
    --- @param options Deep, Entrypoint and Filter.
    --- @client
    --- @docs owl-add-controllers
    AddControllers: (folder: Instance, options: LoadOptions?) -> { any },

    --- Requires every Component module in a folder. The classes start watching on their own.
    --- @param folder Folder holding your Components.
    --- @param options Deep, Entrypoint and Filter.
    --- @docs owl-add-components
    AddComponents: (folder: Instance, options: LoadOptions?) -> { any },

    --- Boots everything: sorts modules, runs each OwlInit in order, then each OwlStart in its own thread, then hooks and Components. Once per side.
    --- @param config Settings, merged into `Owl.Config`.
    --- @docs owl-start
    Start: (config: StartConfig?) -> Promise,

    --- Resolves once Owl has started, or right away if it already did.
    --- @docs owl-on-start
    OnStart: () -> Promise,

    --- True once `Owl.Start()` is done.
    --- @docs owl-is-started
    IsStarted: () -> boolean,

    --- Returns `"Idle"`, `"Starting"`, `"Started"` or `"Failed"`.
    --- @docs owl-get-state
    GetState: () -> FrameworkState,

    --- Calls every OwlDestroy in reverse order and resets Owl so you can start it again.
    --- @docs owl-destroy
    Destroy: () -> (),

    --- Wraps a client function with its protections. Inside, `self` is the Service and `plr` is whoever called it.
    --- @param fn Your function. Returning several values is fine.
    --- @param options Args, Returns, RateLimit, Inbound and Outbound.
    --- @server
    --- @docs owl-remote
    Remote: (fn: (self: Service, plr: Player, ...any) -> ...any, options: RemoteOptions?) -> RemoteMarker,

    --- Puts a Signal in a Client table. Both sides can fire it.
    --- @param options Unreliable, Args, RateLimit, Inbound and Outbound.
    --- @server
    --- @docs owl-create-signal
    CreateSignal: (options: SignalOptions?) -> ServerSignal,

    --- Puts a replicated value in a Client table.
    --- @param initialValue What players see until you change it.
    --- @param options Inbound and Outbound middleware.
    --- @server
    --- @docs owl-create-property
    CreateProperty: <T>(initialValue: T, options: MiddlewareConfig?) -> ServerProperty<T>,

    --- Builds an error you throw with `error(...)` in a client function. The client's Promise rejects with the same code, message and data.
    --- @param code Short id the client can check, like "NotEnoughCoins".
    --- @param message Something readable for the player.
    --- @param data Anything extra to send along.
    --- @docs owl-client-error
    ClientError: (code: string, message: string?, data: any) -> ClientError,

    --- Tells you if a value is one of Owl's error objects.
    --- @param value Usually what your catch got.
    --- @docs owl-is-client-error
    IsClientError: (value: any) -> boolean,

    --- Built in error codes. `Rejected` means the call was refused before your function ran, `Internal` means your function threw a normal error.
    --- @docs owl-errors
    Errors: { Internal: "Internal", Rejected: "Rejected" },

    --- Spawns a player yourself when `Players.CharacterAutoLoads` is off, then fires OwlOnSpawnReady.
    --- @param plr Player to spawn.
    --- @param char A custom character model if you have one.
    --- @param options ResetGui is on by default.
    --- @server
    --- @docs owl-spawn-plr
    SpawnPlr: (plr: Player, char: Model?, options: SpawnOptions?) -> (),

    --- True once OwlOnPlayerReady ran for that player. On the client `plr` defaults to you.
    --- @param plr Can be left out on the client.
    --- @docs owl-is-player-ready
    IsPlayerReady: (plr: Player?) -> boolean,

    --- Resolves when the player is ready and rejects if they leave first. On the client `plr` defaults to you.
    --- @param plr Can be left out on the client.
    --- @docs owl-wait-for-player-ready
    WaitForPlayerReady: (plr: Player?) -> Promise,

    --- Holds OwlOnPlayerReady back until this Promise resolves. Call it early, in OwlOnPlayerAdded.
    --- @param plr A player that isn't ready yet.
    --- @param work The Promise to wait for.
    --- @server
    --- @docs owl-add-player-work
    AddPlayerWork: (plr: Player, work: Promise) -> (),

    --- Session info for the player, with a GUID that changes every visit. On the client `plr` defaults to you.
    --- @param plr Can be left out on the client.
    --- @docs owl-get-session-info
    GetSessionInfo: (plr: Player?) -> SessionInfo?,

    --- Same as `GetSessionInfo(plr).Token`.
    --- @param plr Can be left out on the client.
    --- @docs owl-get-plr-token
    GetPlrToken: (plr: Player?) -> string?,

    --- Finds who owns a session token. Nil if nobody does.
    --- @param token A session token.
    --- @docs owl-get-plr-by-token
    GetPlrByToken: (token: string) -> Player?,

    --- Client only. Resolves with your own replicated OwlData profile.
    --- @param token Only needed if you set a custom Replicate.Token.
    --- @client
    --- @docs owl-wait-for-profile
    WaitForProfile: (token: string?) -> Promise<Replica>,

    --- Version of the framework, `"1.2.1"` right now.
    --- @docs owl-version
    Version: string,

    --- The config Owl is running with. It's frozen once Owl started.
    Config: StartConfig,

    --- All the libraries that ship with OwlKnit.
    Util: Util,

    --- Your own hooks: Define, On, Fire and FireAndWait.
    --- @docs hooks-define
    Hooks: Hooks,

    --- The Python style hints added under errors.
    --- @docs hints-add
    Hints: Hints,

    --- The test runner that comes with Owl.
    --- @docs test-run-folder
    Test: Test,

    --- Lets you look at the framework's state while the game runs.
    --- @docs reflection-services
    Reflection: Reflection,

    --- Startup times, memory and counts.
    --- @docs metrics-summary
    Metrics: Metrics,
}

--- All the libraries that ship with OwlKnit.
export type Util = {
    --- OwlData, player profiles on ProfileStore or DataStore2. Server only.
    --- @server
    --- @docs data-load
    Data: OwlData,

    --- OwlReplica, server tables replicated to clients.
    --- @docs replica-new
    Replica: OwlReplica,

    --- Code attached to tagged instances.
    --- @docs component-new
    Component: OwlComponent,

    --- Jobs that share a frame budget. Call its functions with `:`.
    --- @docs scheduler-add
    Scheduler: Scheduler,

    --- Feature flags kept in sync between servers.
    --- @docs flags-is-enabled
    Flags: OwlFlag,

    --- OwlAction, input maps for the client.
    --- @client
    --- @docs action-create-map
    Action: OwlAction,

    --- Schemas to validate values.
    --- @docs tc-validate
    TypeChecker: TypeChecker,

    --- Token bucket rate limits, with penalties if you want them.
    --- @docs rl-per-player
    RateLimiter: RateLimiter,

    --- Network traffic per remote and per player.
    --- @docs profiler-print
    Profiler: Profiler,

    --- Keeps listener removers together.
    --- @docs listener-group
    ListenerGroup: ListenerGroupLibrary,

    --- evaera's Promise library.
    Promise: PromiseLibrary,

    --- Sleitnick's Signal.
    Signal: SignalLibrary,

    --- Sleitnick's Trove, for cleanup.
    Trove: TroveLibrary,

    --- Sleitnick's Timer.
    Timer: Library,

    --- Sleitnick's Option.
    Option: Library,

    --- Sleitnick's TableUtil.
    TableUtil: Library,

    --- Sleitnick's EnumList.
    EnumList: Library,

    --- Sleitnick's Symbol.
    Symbol: Library,

    --- Sleitnick's Streamable.
    Streamable: Library,

    --- Sleitnick's Component library, handy if you come from Knit.
    KnitComponent: Library,

    --- Sleitnick's Input library, client side.
    Input: Library,

    --- Makes a logger with a prefix, like `Owl.Util.Logger("Shop"):Warn(...)`.
    --- @param name Prefix shown in the output.
    Logger: (name: string) -> Logger,

    --- Every live Component object for this tag.
    --- @param tag The CollectionService tag.
    GetComponents: (tag: ComponentTag) -> { ComponentInstance },
}

--- What Owl adds to every Service.
--- @docs service-base
export type ServiceBase = {
    --- Name of the Service.
    Name: string,

    --- Once started, this holds the live remote objects.
    Client: table,

    --- Gets cleaned when the Service is destroyed.
    Trove: Trove,

    --- Same thing as `Owl.GetService(name)`.
    --- @param name Name of another Service.
    --- @intrinsic GetService
    GetService: (self: ServiceBase, name: ServiceName) -> Service,

    --- A Signal that stays on the server, cleaned with the Trove.
    CreateLocalSignal: (self: ServiceBase) -> Signal,

    --- Runs OwlDestroy and then cleans the Trove.
    Destroy: (self: ServiceBase) -> (),
}

--- What Owl adds to every Controller.
--- @docs controller-base
export type ControllerBase = {
    --- Name of the Controller.
    Name: string,

    --- Gets cleaned when the Controller is destroyed.
    Trove: Trove,

    --- Same thing as `Owl.GetController(name)`.
    --- @param name Name of another Controller.
    --- @intrinsic GetController
    GetController: (self: ControllerBase, name: ControllerName) -> Controller,

    --- Same thing as `Owl.GetService(name)`.
    --- @param name Name of a Service.
    --- @intrinsic GetService
    GetService: (self: ControllerBase, name: ServiceName) -> ServiceProxy,

    --- A Signal that stays on the client, cleaned with the Trove.
    CreateLocalSignal: (self: ControllerBase) -> Signal,

    --- Runs OwlDestroy and then cleans the Trove.
    Destroy: (self: ControllerBase) -> (),
}

--- A Signal seen from the server, as `self.Client.X` once started.
--- @docs server-signal
export type ServerSignal = {
    --- Sends to one player.
    --- @param plr Who gets it.
    --- @param ... What you send.
    Fire: (self: ServerSignal, plr: Player, ...any) -> (),

    --- Sends to everyone.
    --- @param ... What you send.
    FireAll: (self: ServerSignal, ...any) -> (),

    --- Sends to everyone but one player.
    --- @param plr Who gets skipped.
    --- @param ... What you send.
    FireExcept: (self: ServerSignal, plr: Player, ...any) -> (),

    --- Sends to a list of players.
    --- @param players Who gets it.
    --- @param ... What you send.
    FireFor: (self: ServerSignal, players: { Player }, ...any) -> (),

    --- Sends to every player your predicate accepts.
    --- @param predicate Return true for the players who should get it.
    --- @param ... What you send.
    FireFilter: (self: ServerSignal, predicate: (plr: Player, ...any) -> boolean, ...any) -> (),

    --- Listens to what clients fire. The sender always comes first.
    --- @param fn Called with the player, then what they sent.
    Connect: (self: ServerSignal, fn: (plr: Player, ...any) -> ()) -> Connection,
}

--- A Property seen from the server, as `self.Client.X` once started.
--- @docs server-property
export type ServerProperty<T> = {
    --- Sets the value for everyone and drops per player values.
    --- @param value The new value.
    Set: (self: ServerProperty<T>, value: T) -> (),

    --- Sets the shared value but leaves per player values alone.
    --- @param value The new value.
    SetTop: (self: ServerProperty<T>, value: T) -> (),

    --- Gives one player their own value.
    --- @param plr The player.
    --- @param value What they'll see.
    SetFor: (self: ServerProperty<T>, plr: Player, value: T) -> (),

    --- Gives a list of players their own value.
    --- @param players The players.
    --- @param value What they'll see.
    SetForList: (self: ServerProperty<T>, players: { Player }, value: T) -> (),

    --- Gives every player your predicate accepts their own value.
    --- @param predicate Return true for the players to change.
    --- @param value What they'll see.
    SetFilter: (self: ServerProperty<T>, predicate: (plr: Player) -> boolean, value: T) -> (),

    --- Drops a player's own value so they see the shared one again.
    --- @param plr The player.
    ClearFor: (self: ServerProperty<T>, plr: Player) -> (),

    --- Same as ClearFor for a list of players.
    --- @param players The players.
    ClearForList: (self: ServerProperty<T>, players: { Player }) -> (),

    --- Same as ClearFor for every player your predicate accepts.
    --- @param predicate Return true for the players to clear.
    ClearFilter: (self: ServerProperty<T>, predicate: (plr: Player) -> boolean) -> (),

    --- The shared value.
    Get: (self: ServerProperty<T>) -> T,

    --- What this player sees right now.
    --- @param plr The player.
    GetFor: (self: ServerProperty<T>, plr: Player) -> T,
}

--- A Signal seen from the client.
--- @docs client-signal
export type ClientSignal = {
    --- Listens to what the server fires from now on.
    --- @param fn Gets whatever the server sent.
    Connect: (self: ClientSignal, fn: (...any) -> ()) -> Connection,

    --- Sends to the server.
    --- @param ... Checked against the Signal's Args on the server.
    Fire: (self: ClientSignal, ...any) -> (),
}

--- A Property seen from the client.
--- @docs client-property
export type ClientProperty<T> = {
    --- Current value.
    Get: (self: ClientProperty<T>) -> T,

    --- Calls you right away with the current value, then on every change. Great for UI.
    --- @param fn Gets the value each time.
    Observe: (self: ClientProperty<T>, fn: (value: T) -> ()) -> Connection,

    --- True once the first value arrived.
    IsReady: (self: ClientProperty<T>) -> boolean,

    --- Resolves when the first value arrives.
    OnReady: (self: ClientProperty<T>) -> Promise,

    --- Fires every time the value changes.
    --- @fires (value: T)
    Changed: Signal,
}

--- evaera's Promise. Client functions, `Owl.Start()` and lots of other things return one.
export type Promise<T> = {
    --- Runs when the Promise resolves.
    --- @param onResolved Gets the resolved values.
    --- @param onRejected Gets the error if it rejects.
    andThen: (self: Promise<T>, onResolved: (value: T, ...any) -> ...any, onRejected: ((err: any) -> ...any)?) -> Promise,

    --- Runs when the Promise rejects. Put one at the end of every chain.
    --- @param onRejected Gets the error, a ClientError for client functions.
    catch: (self: Promise<T>, onRejected: (err: any) -> ...any) -> Promise<T>,

    --- Runs whatever happens.
    --- @param fn Your cleanup.
    finally: (self: Promise<T>, fn: (status: string) -> ()) -> Promise<T>,

    --- Yields, then gives you `ok` followed by the values.
    await: (self: Promise<T>) -> (boolean, T),

    --- Yields and returns the values, or throws the error.
    expect: (self: Promise<T>) -> T,

    --- Rejects if it takes longer than `seconds`.
    --- @param seconds How long to wait.
    --- @param rejectionValue Error used on timeout.
    timeout: (self: Promise<T>, seconds: number, rejectionValue: any) -> Promise<T>,

    --- Cancels the Promise.
    cancel: (self: Promise<T>) -> (),

    --- Runs something on the side and passes the values through untouched.
    --- @param fn Gets the values.
    tap: (self: Promise<T>, fn: (value: T, ...any) -> ()) -> Promise<T>,
}

--- A plain Signal.
export type Signal = {
    --- Listens to the Signal.
    --- @param fn Called on every fire.
    Connect: (self: Signal, fn: (...any) -> ()) -> Connection,

    --- Listens to the next fire only.
    --- @param fn Called once.
    Once: (self: Signal, fn: (...any) -> ()) -> Connection,

    --- Yields until it fires.
    Wait: (self: Signal) -> ...any,

    --- Fires it.
    --- @param ... Passed to the listeners.
    Fire: (self: Signal, ...any) -> (),

    --- Drops every listener.
    DisconnectAll: (self: Signal) -> (),

    --- Destroys the Signal.
    Destroy: (self: Signal) -> (),
}

--- Keeps track of things to clean up.
export type Trove = {
    --- Tracks an Instance, connection, function or anything with a Destroy method, and returns it.
    --- @param object What to clean later.
    --- @param cleanupMethod Method to call instead of the default one.
    Add: <T>(self: Trove, object: T, cleanupMethod: string?) -> T,

    --- Connects to a signal and tracks the connection.
    --- @param signal The signal.
    --- @param fn Your listener.
    Connect: (self: Trove, signal: RBXScriptSignal | Signal, fn: (...any) -> ()) -> Connection,

    --- Clones an Instance and tracks the clone.
    --- @param instance What to clone.
    Clone: (self: Trove, instance: Instance) -> Instance,

    --- Makes a child Trove that gets cleaned along with this one.
    Extend: (self: Trove) -> Trove,

    --- Cleans everything now. You can keep using the Trove after.
    Clean: (self: Trove) -> (),

    --- Cleans everything.
    Destroy: (self: Trove) -> (),
}

--- evaera's Promise library.
export type PromiseLibrary = {
    --- Makes a new Promise.
    --- @param executor Gets resolve, reject and onCancel.
    new: (executor: (resolve: (...any) -> (), reject: (...any) -> (), onCancel: (() -> ()) -> ()) -> ()) -> Promise,

    --- A Promise that's already resolved.
    --- @param ... Values it resolves with.
    resolve: (...any) -> Promise,

    --- A Promise that's already rejected.
    --- @param ... The error.
    reject: (...any) -> Promise,

    --- Resolves once all of them resolve, rejects as soon as one rejects.
    --- @param promises The Promises to wait for.
    all: (promises: { Promise }) -> Promise,

    --- Resolves once all of them are done, whether they resolved or not.
    --- @param promises The Promises to wait for.
    allSettled: (promises: { Promise }) -> Promise,

    --- Resolves after `seconds`.
    --- @param seconds How long to wait.
    delay: (seconds: number) -> Promise,

    --- Resolves the next time the event fires.
    --- @param event The event to wait on.
    --- @param predicate Return true to accept a fire.
    fromEvent: (event: RBXScriptSignal | Signal, predicate: ((...any) -> boolean)?) -> Promise,

    --- True if the value is a Promise.
    --- @param value What to check.
    is: (value: any) -> boolean,
}

--- Sleitnick's Signal.
export type SignalLibrary = {
    --- Makes a new Signal.
    new: () -> Signal,
}

--- Sleitnick's Trove.
export type TroveLibrary = {
    --- Makes a new Trove.
    new: () -> Trove,
}

--- Player profiles on ProfileStore or DataStore2. Server only.
--- @docs data-load
export type OwlData = {
    --- Loads a player's profile. It counts as player work, fires OwlOnProfileLoaded and kicks on failure if KickOnLoadFail is on.
    --- @param plr Whose profile.
    --- @param options StoreName, Template, Migrations, Replicate and Key.
    --- @server
    --- @docs data-load
    Load: (plr: Player, options: ProfileLoadOptions) -> Promise<Profile>,

    --- The loaded profile, or nil if it isn't loaded.
    --- @param plr Whose profile.
    --- @server
    --- @docs data-get
    Get: (plr: Player) -> Profile?,

    --- Waits until the profile is loaded.
    --- @param plr Whose profile.
    --- @param timeout Seconds before giving up.
    --- @server
    --- @docs data-await
    Await: (plr: Player, timeout: number?) -> Promise<Profile>,

    --- Saves and releases a profile right now. Owl already does it when they leave.
    --- @param plr Whose profile.
    --- @server
    --- @docs data-release-saveall
    Release: (plr: Player) -> Promise,

    --- Saves every loaded profile.
    --- @server
    --- @docs data-release-saveall
    SaveAll: () -> Promise,

    --- A profile finished loading.
    --- @fires (plr: Player, profile: Profile)
    --- @docs data-signals
    ProfileLoaded: Signal,

    --- A profile got released or lost.
    --- @fires (plr: Player, profile: Profile)
    --- @docs data-signals
    ProfileReleased: Signal,

    --- A profile failed to load.
    --- @fires (plr: Player, err: string)
    --- @docs data-signals
    LoadFailed: Signal,

    --- A save failed.
    --- @fires (plr: Player, err: string)
    --- @docs data-signals
    SaveFailed: Signal,
}

--- A loaded OwlData profile. Paths can be `"A.B"` or `{ "A", "B" }`.
--- @docs profile
export type Profile = {
    --- Who owns it.
    Player: Player,

    --- The live data. Read it as much as you want but write through the methods.
    Data: { [string]: any },

    --- True on the very first load for this store.
    IsNew: boolean,

    --- Name of the DataStore.
    StoreName: string,

    --- Key it's saved under.
    Key: string,

    --- `os.clock()` when it loaded.
    LoadedAt: number,

    --- Reads a value.
    --- @param path Where the value is.
    --- @docs profile-read
    Get: (self: Profile, path: string | { string | number }) -> any,

    --- Deep copy of all the data.
    --- @docs profile-read
    GetAll: (self: Profile) -> { [string]: any },

    --- Sets a value and creates missing tables on the way. Observers get notified and it replicates.
    --- @param path Where to write.
    --- @param value The new value.
    --- @docs profile-set
    Set: (self: Profile, path: string | { string | number }, value: any) -> (),

    --- Sets the value to whatever `fn(old)` returns.
    --- @param path Where to write.
    --- @param fn Gets the old value, returns the new one.
    --- @docs profile-update
    Update: (self: Profile, path: string | { string | number }, fn: (old: any) -> any) -> (),

    --- Adds `amount` and returns the new value.
    --- @param path Where the number is.
    --- @param amount 1 if you leave it out.
    --- @docs profile-increment
    Increment: (self: Profile, path: string | { string | number }, amount: number?) -> number,

    --- Subtracts `amount` and returns the new value.
    --- @param path Where the number is.
    --- @param amount 1 if you leave it out.
    --- @docs profile-increment
    Decrement: (self: Profile, path: string | { string | number }, amount: number?) -> number,

    --- Pushes to the end of an array and returns its new length.
    --- @param path Where the array is.
    --- @param value What to add.
    --- @docs profile-arrays
    Append: (self: Profile, path: string | { string | number }, value: any) -> number,

    --- Removes the item at `index` and returns it.
    --- @param path Where the array is.
    --- @param index Which item.
    --- @docs profile-arrays
    RemoveAt: (self: Profile, path: string | { string | number }, index: number) -> any,

    --- Removes the first item equal to `value`.
    --- @param path Where the array is.
    --- @param value What to remove.
    --- @docs profile-arrays
    RemoveValue: (self: Profile, path: string | { string | number }, value: any) -> boolean,

    --- Old name of RemoveValue.
    --- @param path Where the array is.
    --- @param value What to remove.
    --- @deprecated
    --- @docs profile-arrays
    Remove: (self: Profile, path: string | { string | number }, value: any) -> boolean,

    --- Puts a value back to the template, or everything if you give no path.
    --- @param path Leave it out to reset everything.
    --- @docs profile-reset
    Reset: (self: Profile, path: (string | { string | number })?) -> (),

    --- Calls `fn` with the current value, then on every change, even deep inside a table. Use `"*"` to watch everything.
    --- @param path What to watch.
    --- @param fn Gets the new value, the old one and the path that changed.
    --- @docs profile-observe
    Observe: (self: Profile, path: string | { string | number } | "*", fn: (new: any, old: any, changedPath: string) -> ()) -> () -> (),

    --- Saves now.
    --- @docs profile-save
    Save: (self: Profile) -> Promise,

    --- Saves and ends the session.
    --- @docs profile-save
    Release: (self: Profile) -> Promise,

    --- False once it's released.
    --- @docs profile-save
    IsLoaded: (self: Profile) -> boolean,

    --- True once it's released.
    --- @docs profile-save
    IsReleased: (self: Profile) -> boolean,

    --- The replica used to replicate it.
    --- @docs profile-save
    GetReplica: (self: Profile) -> Replica?,

    --- Fires on every change.
    --- @fires (path: string, new: any, old: any)
    Changed: Signal,

    --- A save went through.
    --- @fires ()
    Saved: Signal,

    --- A save failed. Owl tries again later.
    --- @fires (err: string)
    SaveFailed: Signal,

    --- The profile got released.
    --- @fires ()
    Released: Signal,
}

--- Server tables replicated to clients, all on one ordered channel.
--- @docs replica-new
export type OwlReplica = {
    --- Makes a replica on the server. Nobody gets it until you call Replicate, ReplicateFor or ReplicateForList.
    --- @param params Token, Data, Tags, Parent and Actions.
    --- @server
    --- @docs replica-new
    New: (params: ReplicaParams) -> Replica,

    --- Client side. Calls `fn` for every replica with this token, including the ones you already have.
    --- @param token Token to listen for.
    --- @param fn Called once per replica.
    --- @client
    --- @docs replica-of-class-created
    ReplicaOfClassCreated: (token: string, fn: (replica: Replica) -> ()) -> () -> (),

    --- Finds a replica by its id.
    --- @param id The replica id.
    --- @docs replica-client-queries
    GetReplicaById: (id: number) -> Replica?,

    --- Every replica, or only the ones with this token.
    --- @param token Leave it out to get all of them.
    --- @docs replica-client-queries
    GetReplicas: (token: string?) -> { Replica },

    --- Asks the server for the data. Owl already calls it for you.
    --- @client
    --- @docs replica-client-queries
    RequestData: () -> (),
}

--- A replica, server or client side.
--- @docs replica-members
export type Replica = {
    --- Its unique id.
    Id: number,

    --- Its token.
    Token: string,

    --- The data. Read only on the client.
    Data: table,

    --- Its tags.
    Tags: table,

    --- Parent replica, if any.
    Parent: Replica?,

    --- Its child replicas.
    Children: { Replica },

    --- Named actions, the same ones `:Write(name, ...)` runs.
    Actions: { [string]: (...any) -> () },

    --- Sends it to every player, now and later.
    --- @server
    --- @docs replica-replication
    Replicate: (self: Replica) -> (),

    --- Sends it to one more player.
    --- @param plr Who gets it.
    --- @server
    --- @docs replica-replication
    ReplicateFor: (self: Replica, plr: Player) -> (),

    --- Sends it to a few more players.
    --- @param players Who gets it.
    --- @server
    --- @docs replica-replication
    ReplicateForList: (self: Replica, players: { Player }) -> (),

    --- Stops sending it to one player.
    --- @param plr Who stops getting it.
    --- @server
    --- @docs replica-replication
    DestroyFor: (self: Replica, plr: Player) -> (),

    --- True if this player gets it.
    --- @param plr The player.
    --- @server
    --- @docs replica-replication
    IsReplicatedFor: (self: Replica, plr: Player) -> boolean,

    --- Sets a value and replicates it, creating missing tables.
    --- @param path Where to write.
    --- @param value The new value.
    --- @server
    --- @docs replica-set-value
    SetValue: (self: Replica, path: string | { string | number }, value: any) -> (),

    --- Sets several keys of the same table.
    --- @param path Where the table is.
    --- @param values Keys and values to set.
    --- @server
    --- @docs replica-set-values
    SetValues: (self: Replica, path: string | { string | number }, values: { [string]: any }) -> (),

    --- Inserts in an array and returns the index.
    --- @param path Where the array is.
    --- @param value What to insert.
    --- @param index Where to put it, the end if left out.
    --- @server
    --- @docs replica-arrays
    ArrayInsert: (self: Replica, path: string | { string | number }, value: any, index: number?) -> number,

    --- Replaces an item of an array.
    --- @param path Where the array is.
    --- @param index Which item.
    --- @param value The new item.
    --- @server
    --- @docs replica-arrays
    ArraySet: (self: Replica, path: string | { string | number }, index: number, value: any) -> (),

    --- Removes an item from an array and returns it.
    --- @param path Where the array is.
    --- @param index Which item.
    --- @server
    --- @docs replica-arrays
    ArrayRemove: (self: Replica, path: string | { string | number }, index: number) -> any,

    --- Runs a named action and tells the ListenToWrite listeners on clients.
    --- @param action One of the Actions keys.
    --- @param ... Passed to the action.
    --- @server
    --- @docs replica-write
    Write: (self: Replica, action: string, ...any) -> (),

    --- Fires when the value at `path` or anything inside it changes.
    --- @param path What to watch.
    --- @param fn Gets the new value, the old one and the path that changed.
    --- @docs replica-listen-change
    ListenToChange: (self: Replica, path: string | { string | number }, fn: (new: any, old: any, changedPath: { string | number }) -> ()) -> () -> (),

    --- Fires when something gets inserted.
    --- @param path Where the array is.
    --- @param fn Gets the index and the value.
    --- @docs replica-listen-arrays
    ListenToArrayInsert: (self: Replica, path: string | { string | number }, fn: (index: number, value: any) -> ()) -> () -> (),

    --- Fires when an item gets replaced.
    --- @param path Where the array is.
    --- @param fn Gets the index and the value.
    --- @docs replica-listen-arrays
    ListenToArraySet: (self: Replica, path: string | { string | number }, fn: (index: number, value: any) -> ()) -> () -> (),

    --- Fires when an item gets removed.
    --- @param path Where the array is.
    --- @param fn Gets the index and the old value.
    --- @docs replica-listen-arrays
    ListenToArrayRemove: (self: Replica, path: string | { string | number }, fn: (index: number, oldValue: any) -> ()) -> () -> (),

    --- Fires when an action runs.
    --- @param action The action to listen for.
    --- @param fn Gets the action's arguments.
    --- @docs replica-listen-write
    ListenToWrite: (self: Replica, action: string, fn: (...any) -> ()) -> () -> (),

    --- Called once per frame with all the changes of that frame.
    --- @param fn Gets the data and the list of changes.
    --- @param comparator Return true to keep a change.
    --- @docs replica-listen-full
    ListenToFullChange: (self: Replica, fn: (data: any, changes: { ChangeRecord }) -> (), comparator: ((old: any, new: any) -> boolean)?) -> () -> (),

    --- Calls `fn` when the replica gets destroyed.
    --- @param fn Your callback.
    --- @docs replica-members
    OnDestroy: (self: Replica, fn: () -> ()) -> () -> (),

    --- Something cleaned when the replica is destroyed, a function or anything with Destroy.
    --- @param task What to clean.
    --- @docs replica-members
    AddCleanupTask: (self: Replica, task: (() -> ()) | { Destroy: (any) -> () }) -> (),

    --- Value at a path.
    --- @param path Leave it out to get everything.
    --- @docs replica-members
    GetData: (self: Replica, path: (string | { string | number })?) -> any,

    --- True once destroyed.
    --- @docs replica-members
    IsDestroyed: (self: Replica) -> boolean,

    --- Destroys it and its children everywhere.
    --- @server
    --- @docs replica-destroy
    Destroy: (self: Replica) -> (),
}

--- Keeps listener removers together.
export type ListenerGroupLibrary = {
    --- Makes an empty group.
    --- @docs listener-group
    new: () -> ListenerGroup,
}

--- A bunch of listener removers.
--- @docs listener-group
export type ListenerGroup = {
    --- Keeps a remover and returns it.
    --- @param remover What a ListenTo function gave you.
    Add: (self: ListenerGroup, remover: () -> ()) -> () -> (),

    --- Calls every remover.
    DisconnectAll: (self: ListenerGroup) -> (),

    --- Calls every remover and empties the group.
    Destroy: (self: ListenerGroup) -> (),
}

--- Code attached to tagged instances.
--- @docs component-new
export type OwlComponent = {
    --- Makes a Component class. It starts watching by itself when Owl starts.
    --- @param config Tag, Type and the other options.
    --- @docs component-new
    --- @intrinsic CreateComponent
    new: (config: ComponentConfig) -> ComponentClass,

    --- Makes an Extension you can share between classes.
    --- @param extension Name and Hooks.
    --- @docs component-create-extension
    CreateExtension: (extension: ComponentExtension) -> ComponentExtension,

    --- One object, found by class or by tag.
    --- @param instance The tagged instance.
    --- @param classOrTag The class, or its tag.
    --- @docs component-static
    Get: (instance: Instance, classOrTag: ComponentClass | ComponentTag) -> ComponentInstance?,

    --- Every object of every class using this tag.
    --- @param tag The tag.
    --- @docs component-static
    GetAllByTag: (tag: ComponentTag) -> { ComponentInstance },

    --- Every object of one class.
    --- @param class The class.
    --- @docs component-static
    GetAllOfType: (class: ComponentClass) -> { ComponentInstance },

    --- Every object attached to this instance.
    --- @param instance The instance.
    --- @docs component-static
    GetFromInstance: (instance: Instance) -> { ComponentInstance },

    --- Every class using this tag.
    --- @param tag The tag.
    --- @docs component-static
    GetClassesByTag: (tag: ComponentTag) -> { ComponentClass },

    --- Tag of an object.
    --- @param component The object.
    --- @docs component-static
    TagOf: (component: ComponentInstance) -> string?,

    --- Starts watching a class. Automatic unless you set AutoWatch = false.
    --- @param class The class.
    --- @docs component-watch-stop
    Watch: (class: ComponentClass) -> (),

    --- Destroys every object of a class and stops watching. Works even if your class has its own Stop.
    --- @param class The class.
    --- @docs component-watch-stop
    Stop: (class: ComponentClass) -> (),

    --- Gets rid of a class for good.
    --- @param class The class.
    --- @docs component-watch-stop
    Destroy: (class: ComponentClass) -> (),

    --- True if the class is watching its tag.
    --- @param class The class.
    --- @docs component-watch-stop
    IsWatching: (class: ComponentClass) -> boolean,

    --- Watches every class that isn't watching yet. Owl does it at startup.
    WatchAll: () -> number,
}

--- A Component class.
--- @docs component-get
export type ComponentClass = {
    --- Object for an instance, or nil.
    --- @param instance A tagged instance.
    --- @docs component-get
    Get: (self: ComponentClass, instance: Instance) -> ComponentInstance?,

    --- Every live object of the class.
    --- @docs component-get-all
    GetAll: (self: ComponentClass) -> { ComponentInstance },

    --- Resolves when the object exists and rejects after `timeout`.
    --- @param instance A tagged instance.
    --- @param timeout Seconds before giving up.
    --- @docs component-wait-for
    WaitFor: (self: ComponentClass, instance: Instance, timeout: number?) -> Promise<ComponentInstance>,

    --- Starts watching the tag.
    --- @docs component-watch-stop
    Watch: (self: ComponentClass) -> (),

    --- Destroys every object and stops watching.
    --- @docs component-watch-stop
    Stop: (self: ComponentClass) -> (),

    --- Gets rid of the class for good.
    --- @docs component-watch-stop
    Destroy: (self: ComponentClass) -> (),

    --- True if the tag is being watched.
    --- @docs component-watch-stop
    IsWatching: (self: ComponentClass) -> boolean,

    --- Its tag.
    GetTag: (self: ComponentClass) -> string,

    --- An object got constructed and started.
    --- @fires (instance: Instance, component: ComponentInstance)
    --- @docs component-signals
    Added: Signal,

    --- An object got destroyed.
    --- @fires (instance: Instance, component: ComponentInstance)
    --- @docs component-signals
    Removed: Signal,
}

--- What `self` is inside a Component.
--- @docs component-instance
export type ComponentInstance = {
    --- The tagged instance.
    Instance: Instance,

    --- Cleaned when this object is destroyed.
    Trove: Trove,

    --- Another Component on the same instance.
    --- @param classOrTag The class, or its tag.
    GetComponent: (self: ComponentInstance, classOrTag: ComponentClass | ComponentTag) -> ComponentInstance?,

    --- Turns false while it's being destroyed. Use it to stop your loops.
    IsActive: (self: ComponentInstance) -> boolean,

    --- Its tag.
    GetTag: (self: ComponentInstance) -> string,

    --- Removes this object only.
    Destroy: (self: ComponentInstance) -> (),
}

--- Jobs that share a frame budget. Call its functions with `:`.
--- @docs scheduler-add
export type Scheduler = {
    --- Runs a job once, or over and over with Interval.
    --- @param fn Gets `dt`, the time since its last run. Return true to stop a repeating job.
    --- @param options Delay, Interval, Repeat, Priority, BudgetCost and Args. Extra arguments are passed after `dt`.
    --- @docs scheduler-add
    Add: (self: Scheduler, fn: (dt: number, ...any) -> boolean?, options: TaskOptions?) -> TaskHandle,

    --- Runs a job every `interval` seconds.
    --- @param interval Seconds between runs.
    --- @param fn Gets `dt`, the time since its last run. Return true to stop it.
    --- @param options Delay, Repeat, Priority, BudgetCost and Args.
    --- @docs scheduler-every
    Every: (self: Scheduler, interval: number, fn: (dt: number, ...any) -> boolean?, options: TaskOptions?) -> TaskHandle,

    --- Keeps running until `fn` returns true.
    --- @param fn Return true when you're done.
    --- @param options Delay, Interval, Priority, BudgetCost and Args.
    --- @docs scheduler-others
    Until: (self: Scheduler, fn: (dt: number, ...any) -> boolean, options: TaskOptions?) -> TaskHandle,

    --- Runs once on the next frame, outside the budget.
    --- @param fn Gets `dt`.
    --- @param options Delay, Priority and Args.
    --- @docs scheduler-others
    NextFrame: (self: Scheduler, fn: (dt: number, ...any) -> boolean?, options: TaskOptions?) -> TaskHandle,

    --- Runs once after the main jobs of the frame.
    --- @param fn Gets `dt`.
    --- @param options Delay, Priority and Args.
    --- @docs scheduler-others
    Defer: (self: Scheduler, fn: (dt: number, ...any) -> boolean?, options: TaskOptions?) -> TaskHandle,

    --- Runs on every RenderStepped. Client only.
    --- @param fn Gets `dt`. Return true to stop it.
    --- @param options Delay, Priority and Args.
    --- @client
    --- @docs scheduler-others
    OnRender: (self: Scheduler, fn: (dt: number, ...any) -> boolean?, options: TaskOptions?) -> TaskHandle,

    --- How many milliseconds jobs get per frame. 2 by default.
    --- @param ms Milliseconds per frame.
    --- @docs scheduler-budget
    SetBudget: (self: Scheduler, ms: number) -> (),

    --- Current frame budget in milliseconds.
    --- @docs scheduler-budget
    GetBudget: (self: Scheduler) -> number,

    --- BudgetMs, LastFrameMs, AverageFrameMs, queue sizes and so on.
    --- @docs scheduler-budget
    GetStats: (self: Scheduler) -> SchedulerStats,
}

--- Lets you control a scheduled job.
--- @docs task-handle
export type TaskHandle = {
    --- Stops it for good.
    Cancel: (self: TaskHandle) -> (),

    --- Same as Cancel.
    Destroy: (self: TaskHandle) -> (),

    --- Skips its runs until you resume it.
    Pause: (self: TaskHandle) -> (),

    --- Starts it again. The next `dt` doesn't count the paused time.
    Resume: (self: TaskHandle) -> (),

    --- False once it's cancelled or finished.
    IsRunning: (self: TaskHandle) -> boolean,

    --- True while paused.
    IsPaused: (self: TaskHandle) -> boolean,

    --- How many times it ran.
    GetRunCount: (self: TaskHandle) -> number,
}

--- Feature flags kept in sync between servers. Start Owl with `Flags = true`.
--- @docs flags-is-enabled
export type OwlFlag = {
    --- On the server it fully checks the flag for a player, and without a player it's only true when the flag is on for everyone. On the client you get your Public result or the Shared value.
    --- @param name Name of the flag.
    --- @param plrOrUserId Server only.
    --- @param default Returned when the flag doesn't exist.
    --- @docs flags-is-enabled
    IsEnabled: (name: string, plrOrUserId: (Player | number)?, default: boolean?) -> boolean,

    --- Changes a flag, or creates it. Only the keys you pass change.
    --- @param name Letters, digits, _ - and . (1 to 50 of them).
    --- @param config The keys to change.
    --- @server
    --- @docs flags-set
    SetFlag: (name: string, config: FlagConfig) -> FlagState,

    --- Creates a flag. Errors if it already exists.
    --- @param name Name of the flag.
    --- @param config Its settings.
    --- @server
    --- @docs flags-set
    CreateFlag: (name: string, config: FlagConfig?) -> FlagState,

    --- `true` whitelists the user, `false` blacklists them and `nil` clears both.
    --- @param name Name of the flag.
    --- @param userId The user.
    --- @param value true, false or nil.
    --- @server
    --- @docs flags-set-user
    SetUser: (name: string, userId: number | string, value: boolean?) -> (),

    --- Deletes a flag on every server.
    --- @param name Name of the flag.
    --- @server
    --- @docs flags-delete
    DeleteFlag: (name: string) -> (),

    --- Copy of a flag's state.
    --- @param name Name of the flag.
    --- @server
    --- @docs flags-read
    GetFlag: (name: string) -> FlagState?,

    --- Copy of every flag.
    --- @server
    --- @docs flags-read
    GetAll: () -> { [string]: FlagState },

    --- The user's bucket, from 0 to 9999. They're in the rollout when bucket < RolloutPercent * 100.
    --- @param name Name of the flag.
    --- @param userId The user.
    --- @docs flags-read
    GetBucket: (name: string, userId: number | string) -> number,

    --- Resolves once flags are loaded on the server or received on the client.
    --- @docs flags-ready-changed
    WaitForReady: () -> Promise,

    --- Loads the flags and starts syncing. `Owl.Start({ Flags = true })` does it for you.
    --- @server
    --- @docs flags-bootstrap
    Bootstrap: () -> (),

    --- Stops syncing and clears every flag.
    --- @docs flags-bootstrap
    Destroy: () -> (),

    --- Fires with (name, FlagState?) on the server and (name, enabled) on the client.
    --- @fires (name: string, stateOrEnabled: any)
    --- @docs flags-ready-changed
    Changed: Signal,
}

--- Input maps built on ContextActionService. Client only.
--- @docs action-create-map
export type OwlAction = {
    --- Makes a named map. Nothing gets bound until you Enable it.
    --- @param config Name, Actions and the other options.
    --- @client
    --- @docs action-create-map
    CreateActionMap: (config: ActionMapConfig) -> ActionMap,

    --- Finds a map by its name.
    --- @param name Name of the map.
    --- @client
    --- @docs action-module
    GetActionMap: (name: string) -> ActionMap?,

    --- Every map that's enabled.
    --- @client
    --- @docs action-module
    GetActive: () -> { ActionMap },

    --- Disables every map.
    --- @client
    --- @docs action-module
    DisableAll: () -> (),

    --- Makes an Extension with Enabling, Enabled, Disabling and Disabled hooks.
    --- @param extension Name and Hooks.
    --- @client
    --- @docs action-module
    CreateExtension: (extension: { Name: string, Hooks: table }) -> ActionExtension,
}

--- A group of actions.
--- @docs action-bind
export type ActionMap = {
    --- Name of the map.
    Name: string,

    --- Adds a callback. `cancelled` is true if the input got cancelled, or the map got disabled while it was held.
    --- @param action An action of this map.
    --- @param fn Gets the state, the input and cancelled.
    --- @docs action-bind
    Bind: (self: ActionMap, action: string, fn: (state: "Begin" | "Change" | "End", input: InputObject?, cancelled: boolean?) -> ()) -> () -> (),

    --- Removes one callback, or all of them if you don't pass one.
    --- @param action The action.
    --- @param fn The callback to remove.
    --- @docs action-bind
    Unbind: (self: ActionMap, action: string, fn: ActionCallback?) -> (),

    --- Binds every action.
    --- @docs action-enable
    Enable: (self: ActionMap) -> (),

    --- Unbinds everything and ends held actions with cancelled = true.
    --- @docs action-enable
    Disable: (self: ActionMap) -> (),

    --- True while enabled.
    --- @docs action-enable
    IsEnabled: (self: ActionMap) -> boolean,

    --- True if an input of this action is held.
    --- @param action The action.
    --- @docs action-get-state
    GetState: (self: ActionMap, action: string) -> boolean,

    --- Same as GetState.
    --- @param action The action.
    --- @docs action-get-state
    IsHeld: (self: ActionMap, action: string) -> boolean,

    --- Swaps the inputs of an action.
    --- @param action The action.
    --- @param ... The new inputs.
    --- @docs action-rebind
    Rebind: (self: ActionMap, action: string, ...Enum.KeyCode | Enum.UserInputType) -> (),

    --- Inputs the action uses right now.
    --- @param action The action.
    --- @docs action-rebind
    GetBindings: (self: ActionMap, action: string) -> { Input },

    --- Adds or changes a touch button. Pass nil to remove it.
    --- @param action The action.
    --- @param options Title, Image, Position and Description.
    --- @docs action-rebind
    SetTouchButton: (self: ActionMap, action: string, options: TouchButtonOptions?) -> (),

    --- Disables the map and removes it.
    Destroy: (self: ActionMap) -> (),

    --- Fires on every state change.
    --- @fires (action: string, state: string, input: InputObject?, cancelled: boolean)
    StateChanged: Signal,
}

--- Schemas to validate values: type strings, tables or builders.
--- @docs tc-validate
export type TypeChecker = {
    --- Checks one value against a schema.
    --- @param value What to check.
    --- @param schema What it should look like.
    --- @docs tc-validate
    validate: (value: any, schema: Schema) -> (boolean, string?),

    --- Turns a schema into a fast check function, once.
    --- @param schema The schema.
    --- @docs tc-compile
    compile: (schema: Schema) -> (value: any) -> (boolean, string?),

    --- A Checker object with `:Validate(value)`.
    --- @param schema The schema.
    --- @docs tc-checker
    checker: (schema: Schema) -> Checker,

    --- Middleware that checks a remote's arguments and refuses extra ones.
    --- @param ... One schema per argument.
    --- @docs tc-args
    args: (...Schema) -> Middleware,

    --- Like args, but extra arguments are fine.
    --- @param ... One schema per argument.
    --- @docs tc-args
    argsAllowExtra: (...Schema) -> Middleware,

    --- Middleware that checks return values.
    --- @param ... One schema per value.
    --- @docs tc-returns
    returns: (...Schema) -> Middleware,

    --- The table version of args.
    --- @param schemas One schema per argument.
    --- @param options Label and AllowExtra.
    --- @docs tc-args
    compileArgs: (schemas: { Schema }, options: { Label: string?, AllowExtra: boolean? }?) -> Middleware,

    --- The table version of returns.
    --- @param schemas One schema per value.
    --- @param options Label and AllowExtra.
    --- @docs tc-returns
    compileReturns: (schemas: { Schema }, options: { Label: string?, AllowExtra: boolean? }?) -> Middleware,

    --- Middleware that only checks payload limits.
    --- @param options Label shown in warnings.
    --- @docs tc-payload
    payload: (options: { Label: string? }?) -> Middleware,

    --- A finite number, with bounds if you want.
    --- @param options Min, Max, Integer and AllowInfinite.
    --- @docs tc-builders-number
    number: (options: { Min: number?, Max: number?, Integer: boolean?, AllowInfinite: boolean? }?) -> Checker,

    --- A whole number, with bounds if you want.
    --- @param options Min and Max.
    --- @docs tc-builders-number
    integer: (options: { Min: number?, Max: number? }?) -> Checker,

    --- A string with a length range and a pattern.
    --- @param options MinLength, MaxLength and Pattern.
    --- @docs tc-builders-string
    string: (options: { MinLength: number?, MaxLength: number?, Pattern: string? }?) -> Checker,

    --- Has to be one of these values.
    --- @param ... The values allowed.
    --- @docs tc-builders-values
    literal: (...any) -> Checker,

    --- Has to be one of the values in the list.
    --- @param values The values allowed.
    --- @docs tc-builders-values
    enum: (values: { any }) -> Checker,

    --- Any item of a Roblox Enum.
    --- @param enum The Enum.
    --- @docs tc-builders-values
    enumItem: (enum: Enum) -> Checker,

    --- A strict array.
    --- @param item Schema of each item.
    --- @param options MinLength and MaxLength.
    --- @docs tc-builders-tables
    array: (item: Schema, options: { MinLength: number?, MaxLength: number? }?) -> Checker,

    --- A table where keys and values are checked.
    --- @param key Schema of the keys.
    --- @param value Schema of the values.
    --- @param options MaxKeys.
    --- @docs tc-builders-tables
    map: (key: Schema, value: Schema, options: { MaxKeys: number? }?) -> Checker,

    --- A table with these fields. Extra keys are fine.
    --- @param fields Schema of each field.
    --- @param options Exact refuses extra keys.
    --- @docs tc-builders-tables
    shape: (fields: { [string]: Schema }, options: { Exact: boolean? }?) -> Checker,

    --- A table with these fields and nothing else.
    --- @param fields Schema of each field.
    --- @docs tc-builders-tables
    exact: (fields: { [string]: Schema }) -> Checker,

    --- The schema, or nil.
    --- @param schema The schema.
    --- @docs tc-builders-misc
    optional: (schema: Schema) -> Checker,

    --- Has to match one of the schemas.
    --- @param ... The schemas.
    --- @docs tc-builders-misc
    union: (...Schema) -> Checker,

    --- An Instance, checked with IsA and DescendantOf.
    --- @param className Class it should be.
    --- @param options DescendantOf.
    --- @docs tc-builders-misc
    instance: (className: string?, options: { DescendantOf: Instance? }?) -> Checker,

    --- Your own check.
    --- @param fn Return true to accept, or false and a reason.
    --- @param description Shown in error messages.
    --- @docs tc-builders-misc
    custom: (fn: (value: any) -> (boolean, string?), description: string?) -> Checker,

    --- Payload limits: 10000, 65536, 512 and 8.
    --- @docs tc-limits
    Limits: { StringMaxLength: number, BufferMaxLength: number, TableMaxKeys: number, TableMaxDepth: number },

    --- Seconds between two warnings for the same remote.
    WarnCooldown: number,

    --- Fires when a check refuses a call.
    --- @fires (plr: Player, label: string, reason: string, direction: string)
    --- @docs tc-invalid
    Invalid: Signal,
}

--- Token bucket rate limits, with optional warn, kick and ban penalties.
--- @docs rl-per-player
export type RateLimiter = {
    --- One bucket per player.
    --- @param maxCalls Calls allowed per window.
    --- @param window Seconds, 1 by default.
    --- @param label Name used in warnings.
    --- @param penalty What happens to spammers.
    --- @server
    --- @docs rl-per-player
    perPlayer: (maxCalls: number, window: number?, label: string?, penalty: PenaltyConfig?) -> Middleware,

    --- A single bucket shared by everyone, no penalties.
    --- @param maxCalls Calls allowed per window.
    --- @param window Seconds, 1 by default.
    --- @param label Name used in warnings.
    --- @server
    --- @docs rl-global
    global: (maxCalls: number, window: number?, label: string?) -> Middleware,

    --- Per player with penalties: warn at 2, kick at 5, 60 second ban at 10.
    --- @param maxCalls Calls allowed per window.
    --- @param window Seconds, 1 by default.
    --- @param label Name used in warnings.
    --- @server
    --- @docs rl-strict
    strict: (maxCalls: number, window: number?, label: string?) -> Middleware,

    --- For when you want full control.
    --- @param options maxCalls, window, global, warnCooldown, label and penalty.
    --- @server
    --- @docs rl-new
    new: (options: RateLimiterOptions) -> Middleware,

    --- Kicks and bans for `duration` seconds.
    --- @param plr Who to ban.
    --- @param duration Seconds.
    --- @param message Kick message.
    --- @param options Label and UseBanApi.
    --- @server
    --- @docs rl-ban
    Ban: (plr: Player, duration: number, message: string?, options: { Label: string?, UseBanApi: boolean? }?) -> (),

    --- Lifts a ban.
    --- @param userId The user.
    --- @server
    --- @docs rl-ban
    Unban: (userId: number) -> (),

    --- True if the user is banned.
    --- @param userId The user.
    --- @server
    --- @docs rl-ban
    IsBanned: (userId: number) -> boolean,

    --- Fires when a call gets refused.
    --- @fires (plr: Player, label: string, violations: number)
    --- @docs rl-signals
    Limited: Signal,

    --- Fires on a warn, kick or ban.
    --- @fires (plr: Player, label: string, action: string)
    --- @docs rl-signals
    Penalized: Signal,
}

--- Your own hooks. Every Service, Controller or Component with a method of that name gets called.
--- @docs hooks-define
export type Hooks = {
    --- Declares a custom hook. The name has to look like OwlOnSomething.
    --- @param name "Owl" then an uppercase letter.
    --- @param description Say what arguments it gets.
    --- @docs hooks-define
    Define: (name: string, description: string?) -> (),

    --- Calls every handler, each in its own thread, and returns how many got called.
    --- @param name A hook you defined.
    --- @param ... Passed to the handlers.
    --- @docs hooks-fire
    Fire: (name: HookName, ...any) -> number,

    --- Like Fire, but waits for every handler, up to WaitTimeout.
    --- @param name A hook you defined.
    --- @param ... Passed to the handlers.
    --- @docs hooks-fire-and-wait
    FireAndWait: (name: HookName, ...any) -> number,

    --- Listens from any script. Returns a remover.
    --- @param name A hook you defined.
    --- @param fn Your listener.
    --- @docs hooks-on
    On: (name: HookName, fn: (...any) -> ()) -> () -> (),

    --- True if the hook exists.
    --- @param name Name of the hook.
    --- @docs hooks-introspection
    IsDefined: (name: HookName) -> boolean,

    --- Every custom hook with its description.
    --- @docs hooks-introspection
    GetDefined: () -> { [string]: string },

    --- Labels of everything a Fire would call.
    --- @param name Name of the hook.
    --- @docs hooks-introspection
    GetListeners: (name: HookName) -> { string },

    --- How long FireAndWait waits at most, 10 seconds by default.
    WaitTimeout: number,
}

--- The test runner that comes with Owl, Studio only by default.
--- @docs test-run-folder
export type Test = {
    --- Runs every *.spec module in the folders.
    --- @param folders Where your specs are.
    --- @param options Filter, Timeout, ShowPassed, Silent and AllowLive.
    --- @docs test-run-folder
    RunFolder: (folders: Instance | { Instance }, options: RunOptions?) -> TestReport,

    --- RunFolder, but it returns a Promise.
    --- @param folders Where your specs are.
    --- @param options Same as RunFolder.
    --- @docs test-run-folder
    RunAsync: (folders: (Instance | { Instance })?, options: RunOptions?) -> Promise,

    --- Runs the tests you declared directly with describe and it.
    --- @param options Same as RunFolder.
    Run: (options: RunOptions?) -> TestReport,

    --- Forgets the declared tests.
    Clear: () -> (),

    --- Groups tests together.
    --- @param name Name of the group.
    --- @param fn Declare your tests in here.
    --- @docs test-spec
    describe: (name: string, fn: () -> ()) -> (),

    --- A single test.
    --- @param name Name of the test.
    --- @param fn The test itself.
    --- @param timeout Seconds, 5 by default.
    --- @docs test-spec
    it: (name: string, fn: () -> (), timeout: number?) -> (),

    --- Same as it.
    --- @param name Name of the test.
    --- @param fn The test itself.
    --- @param timeout Seconds, 5 by default.
    --- @docs test-spec
    test: (name: string, fn: () -> (), timeout: number?) -> (),

    --- Runs once before the tests of the describe.
    --- @param fn Your setup.
    beforeAll: (fn: () -> ()) -> (),

    --- Runs once after the tests of the describe.
    --- @param fn Your teardown.
    afterAll: (fn: () -> ()) -> (),

    --- Runs before each test of the describe.
    --- @param fn Your setup.
    beforeEach: (fn: () -> ()) -> (),

    --- Runs after each test of the describe.
    --- @param fn Your teardown.
    afterEach: (fn: () -> ()) -> (),

    --- Runs after the current test, even if it failed.
    --- @param fn Your cleanup.
    onCleanup: (fn: () -> ()) -> (),

    --- Starts an assertion like toBe, toEqual or toThrow. Add .never to flip it.
    --- @param value What you're testing.
    --- @docs test-expect
    expect: (value: any) -> Expectation,

    --- A mock that keeps its calls in .Calls.
    --- @param impl What it does when called.
    --- @docs test-mocks
    fn: (impl: ((...any) -> ...any)?) -> Mock,

    --- Swaps table[key] for a mock during this test.
    --- @param table Where the function lives.
    --- @param key Its key.
    --- @param impl What the mock does.
    --- @docs test-mocks
    spyOn: (table: table, key: any, impl: ((...any) -> ...any)?) -> Mock,

    --- Makes Owl.GetService(name) return `fake` during this test.
    --- @param name Name of the Service.
    --- @param fake What to return instead.
    --- @docs test-mocks
    mockService: (name: ServiceName, fake: any) -> (),

    --- Makes Owl.GetController(name) return `fake` during this test.
    --- @param name Name of the Controller.
    --- @param fake What to return instead.
    --- @docs test-mocks
    mockController: (name: ControllerName, fake: any) -> (),

    --- Shortcut for Owl.GetService.
    --- @param name Name of the Service.
    --- @docs test-helpers
    --- @intrinsic GetService
    service: (name: ServiceName) -> Service,

    --- A fake player table with Name, UserId, attributes and a mocked Kick.
    --- @param props Fields to override.
    --- @docs test-helpers
    fakePlayer: (props: table?) -> FakePlayer,

    --- Waits until predicate() is true and fails after the timeout.
    --- @param predicate Return true when you're good.
    --- @param timeout Seconds.
    --- @param message Shown if it times out.
    --- @docs test-helpers
    waitFor: (predicate: () -> boolean, timeout: number?, message: string?) -> (),
}

--- Matchers. Call them with `.`, like `expect(x).toBe(1)`.
--- @docs test-expect
export type Expectation = {
    --- Flips the next matcher.
    never: Expectation,

    --- Passes if value == expected.
    --- @param expected What it should be.
    --- @docs test-expect
    toBe: (expected: any) -> Expectation,

    --- Passes if both are deeply equal.
    --- @param expected What it should be.
    --- @docs test-expect
    toEqual: (expected: any) -> Expectation,

    --- Passes if the value is nil.
    --- @docs test-expect
    toBeNil: () -> Expectation,

    --- Passes if the value is truthy.
    --- @docs test-expect
    toBeTruthy: () -> Expectation,

    --- Passes if the value is nil or false.
    --- @docs test-expect
    toBeFalsy: () -> Expectation,

    --- Checks the typeof, or IsA for Instances.
    --- @param typeName Type or class name.
    --- @docs test-expect
    toBeA: (typeName: string) -> Expectation,

    --- Passes if two numbers are almost equal.
    --- @param expected What it should be.
    --- @param epsilon How close is close enough.
    --- @docs test-expect
    toBeCloseTo: (expected: number, epsilon: number?) -> Expectation,

    --- Passes if value > n.
    --- @param n The bound.
    --- @docs test-expect
    toBeGreaterThan: (n: number) -> Expectation,

    --- Passes if value >= n.
    --- @param n The bound.
    --- @docs test-expect
    toBeGreaterThanOrEqual: (n: number) -> Expectation,

    --- Passes if value < n.
    --- @param n The bound.
    --- @docs test-expect
    toBeLessThan: (n: number) -> Expectation,

    --- Passes if value <= n.
    --- @param n The bound.
    --- @docs test-expect
    toBeLessThanOrEqual: (n: number) -> Expectation,

    --- Passes if the table or string contains it.
    --- @param item What should be inside.
    --- @docs test-expect
    toContain: (item: any) -> Expectation,

    --- Passes if #value == n.
    --- @param n The length.
    --- @docs test-expect
    toHaveLength: (n: number) -> Expectation,

    --- Passes if the string matches a Lua pattern.
    --- @param pattern The pattern.
    --- @docs test-expect
    toMatch: (pattern: string) -> Expectation,

    --- Passes if the function errors, with this text in the message if you give one.
    --- @param text Text the error should contain.
    --- @docs test-expect
    toThrow: (text: string?) -> Expectation,

    --- Passes if the Promise resolves.
    --- @param timeout Seconds.
    --- @docs test-expect
    toResolve: (timeout: number?) -> Expectation,

    --- Passes if the Promise rejects.
    --- @param timeout Seconds.
    --- @docs test-expect
    toReject: (timeout: number?) -> Expectation,

    --- Passes if the mock got called.
    --- @docs test-expect
    toHaveBeenCalled: () -> Expectation,

    --- Passes if the mock got called n times.
    --- @param n How many times.
    --- @docs test-expect
    toHaveBeenCalledTimes: (n: number) -> Expectation,

    --- Passes if the mock got called with these arguments.
    --- @param ... The arguments.
    --- @docs test-expect
    toHaveBeenCalledWith: (...any) -> Expectation,
}

--- Network traffic per remote and per player. Start Owl with `Profiler = true`.
--- @docs profiler-print
export type Profiler = {
    --- Prints the remotes, the slowest handlers and the top senders.
    --- @param sortBy Bytes by default.
    --- @param limit Max rows, 20 by default.
    --- @docs profiler-print
    Print: (sortBy: ("Bytes" | "Calls" | "Time" | "Name")?, limit: number?) -> (),

    --- Prints traffic per player.
    --- @param limit Max rows.
    --- @docs profiler-print-players
    PrintPlayers: (limit: number?) -> (),

    --- Prints every `interval` seconds.
    --- @param interval Seconds, 10 by default.
    --- @param sortBy How to sort.
    --- @param limit Max rows.
    --- @docs profiler-print-players
    StartPrinting: (interval: number?, sortBy: ("Bytes" | "Calls" | "Time" | "Name")?, limit: number?) -> (),

    --- Stops what StartPrinting started.
    --- @docs profiler-print-players
    StopPrinting: () -> (),

    --- One row per remote.
    --- @param sortBy How to sort.
    --- @docs profiler-reports
    GetReport: (sortBy: ("Bytes" | "Calls" | "Time" | "Name")?) -> { ReportRow },

    --- One row per player.
    --- @param sortBy How to sort.
    --- @docs profiler-reports
    GetPlayerReport: (sortBy: ("Calls" | "Bytes")?) -> { PlayerRow },

    --- Elapsed, InBytes, OutBytes, InCalls, OutCalls and Remotes.
    --- @docs profiler-reports
    GetTotals: () -> Totals,

    --- Starts recording again.
    --- @docs profiler-control
    Enable: () -> (),

    --- Pauses recording.
    --- @docs profiler-control
    Disable: () -> (),

    --- Clears every number.
    --- @docs profiler-control
    Reset: () -> (),

    --- True if Profiler = true was set at startup.
    --- @docs profiler-control
    IsInstalled: () -> boolean,

    --- True while recording.
    --- @docs profiler-control
    IsRecording: () -> boolean,

    --- Client side, Studio only. Prints the client report in the server output.
    --- @param limit Max rows.
    --- @client
    --- @docs profiler-send
    SendToServer: (limit: number?) -> (),

    --- Adds your own traffic to the report.
    --- @param label Name of the remote.
    --- @param kind Signal, Function and so on.
    --- @param direction "In" or "Out".
    --- @param bytes Size.
    --- @param plr Who sent it.
    --- @docs profiler-record
    Record: (label: string, kind: string, direction: "In" | "Out", bytes: number, plr: Player?) -> (),

    --- Roughly how big these values are on the network.
    --- @param ... The values.
    --- @docs profiler-record
    EstimateSize: (...any) -> number,
}

--- The Python style hints under errors.
--- @docs hints-add
export type Hints = {
    --- Adds a rule. You can reuse captures as %1, %2 and so on.
    --- @param pattern A Lua pattern.
    --- @param hint The hint text.
    --- @param options Plain and Contexts.
    --- @docs hints-add
    Add: (pattern: string, hint: string, options: HintOptions?) -> (),

    --- The hint for an error, or nil.
    --- @param message The error.
    --- @param context Where it happened.
    --- @docs hints-find
    Find: (message: string, context: string?) -> string?,

    --- The message with its hint line added.
    --- @param message The error.
    --- @param context Where it happened.
    --- @docs hints-find
    Format: (message: string, context: string?) -> string,

    --- Removes your own rules.
    --- @docs hints-find
    ClearCustom: () -> (),
}

--- Lets you look at the framework's state while the game runs.
--- @docs reflection-services
export type Reflection = {
    --- Names of every Service.
    --- @server
    --- @docs reflection-services
    GetServices: () -> { string },

    --- State, times, hooks, remotes, memory and error of a Service.
    --- @param name Name of the Service.
    --- @server
    --- @docs reflection-services
    GetServiceInfo: (name: string) -> ServiceInfo?,

    --- Names of every Controller.
    --- @client
    --- @docs reflection-controllers
    GetControllers: () -> { string },

    --- State, times, hooks, memory and error of a Controller.
    --- @param name Name of the Controller.
    --- @client
    --- @docs reflection-controllers
    GetControllerInfo: (name: string) -> ControllerInfo?,

    --- Every Component tag.
    --- @docs reflection-others
    GetComponents: () -> { string },

    --- Every ActionMap name.
    --- @client
    --- @docs reflection-others
    GetActions: () -> { string },

    --- Every Signal, as Service.Name.
    --- @server
    --- @docs reflection-others
    GetSignals: () -> { string },

    --- Every Property, as Service.Name.
    --- @server
    --- @docs reflection-others
    GetProperties: () -> { string },
}

--- Startup times, memory and counts.
--- @docs metrics-summary
export type Metrics = {
    --- Counts and averages.
    --- @docs metrics-summary
    GetSummary: () -> MetricsSummary,

    --- Metrics for one Service.
    --- @param name Name of the Service.
    --- @server
    --- @docs metrics-items
    GetServiceMetrics: (name: string) -> ServiceMetrics?,

    --- Metrics for one Controller.
    --- @param name Name of the Controller.
    --- @client
    --- @docs metrics-items
    GetControllerMetrics: (name: string) -> ControllerMetrics?,
}

--- @docs start-config
export type StartConfig = {
    --- Prints the [INFO] logs. Off by default.
    Verbose: boolean?,

    --- How many seconds the whole OwlInit phase can take. 0 turns it off. 30 by default.
    InitTimeout: number?,

    --- Warns when an OwlStart still runs after this many seconds. Off by default.
    StartTimeout: number?,

    --- How long a player can stay not ready before Owl warns and calls OwlOnPlayerReadyTimeout. 60 by default.
    ReadyTimeout: number?,

    --- Middleware for every remote of every Service.
    GlobalMiddleware: MiddlewareConfig?,

    --- Refuses NaN and oversized payloads on every remote. On by default.
    SafePayloads: boolean?,

    --- OwlData settings.
    Data: DataConfig?,

    --- Loads OwlFlag during startup. Off by default.
    Flags: boolean?,

    --- Records network traffic. Off by default.
    Profiler: boolean?,

    --- Readable remote names in Studio. Off by default.
    DebugRemoteNames: boolean?,

    --- Prints warnings meant for you. On by default in Studio.
    DevWarnings: boolean?,

    --- Warns about misspelled hooks. On by default.
    WarnUnknownHooks: boolean?,

    --- Runs your Owl.Test specs after startup.
    Tests: TestConfig?,
}

--- @docs data-config
export type DataConfig = {
    --- ProfileStore by default.
    Backend: ("ProfileStore" | "DataStore2")?,

    --- Saves changed profiles on a timer. On by default.
    AutoSave: boolean?,

    --- Seconds between two auto saves. 60 by default.
    SaveInterval: number?,

    --- Kicks a player whose profile failed to load. On by default.
    KickOnLoadFail: boolean?,

    --- What they see when that happens.
    KickMessage: string?,
}

export type MiddlewareConfig = {
    --- Runs on every incoming call.
    Inbound: { Middleware }?,

    --- Runs on every value going out.
    Outbound: { Middleware }?,
}

--- @docs test-config
export type TestConfig = {
    --- Where your .spec modules are.
    Folder: (Instance | { Instance })?,

    --- Only runs tests whose name contains this.
    Filter: string?,

    --- Seconds per test. 5 by default.
    Timeout: number?,

    --- Set it to false to keep the config without running anything.
    RunOnStart: boolean?,
}

--- @docs service-config
export type ServiceConfig = {
    --- Has to be unique. It's what Owl.GetService and the logs use.
    Name: string,

    --- Services whose OwlInit has to run before this one.
    Dependencies: { ServiceName | Service }?,

    --- What clients can reach: Owl.CreateProperty, Owl.CreateSignal and Owl.Remote.
    Client: { [string]: any }?,

    --- Middleware for every remote of this Service.
    Middleware: MiddlewareConfig?,

    --- Shows up in Reflection.
    Version: string?,

    [string]: any,
}

--- @docs controller-config
export type ControllerConfig = {
    --- Has to be unique. It's what Owl.GetController uses.
    Name: string,

    --- Controllers whose OwlInit has to run before this one.
    Dependencies: { ControllerName | Controller }?,

    --- Shows up in Reflection.
    Version: string?,

    [string]: any,
}

--- @docs remote-options
export type RemoteOptions = {
    --- One schema per argument. Wrong types and extra arguments get refused, and {} means no arguments at all.
    Args: { Schema }?,

    --- One schema per return value.
    Returns: { Schema }?,

    --- A number means max calls per second per player.
    RateLimit: (number | RateLimiterOptions)?,

    --- Extra middleware just for this remote.
    Inbound: { Middleware }?,

    --- Extra middleware on what it returns.
    Outbound: { Middleware }?,
}

--- @docs signal-options
export type SignalOptions = {
    --- Uses an UnreliableRemoteEvent. Off by default.
    Unreliable: boolean?,

    --- Types of what clients fire. Bad fires get dropped.
    Args: { Schema }?,

    --- Max client fires per second per player.
    RateLimit: (number | RateLimiterOptions)?,

    --- Middleware for what clients fire.
    Inbound: { Middleware }?,

    --- Middleware for what the server fires.
    Outbound: { Middleware }?,
}

--- @docs owl-spawn-plr
export type SpawnOptions = {
    --- Copies StarterGui again. On by default.
    ResetGui: boolean?,

    --- Copies StarterPack again. Off by default.
    ResetBackpack: boolean?,
}

--- @docs component-config
export type ComponentConfig = {
    --- The CollectionService tag to watch.
    Tag: string,

    --- Which side it runs on.
    Type: "Server" | "Client" | "Shared",

    --- Only instances inside these count. Checked again when they move.
    Ancestors: { Instance }?,

    --- Children, or paths, that have to exist first.
    Requires: { string | { string }}?,

    --- How long to wait for Requires, in seconds. 10 by default.
    RequireTimeout: number?,

    --- Extensions to plug in.
    Extensions: { ComponentExtension }?,

    --- On by default.
    AutoWatch: boolean?,
}

--- @docs component-extension
export type ComponentExtension = {
    --- Shows up in warnings.
    Name: string,

    --- The hooks it runs.
    Hooks: ComponentExtensionHooks,
}

--- @docs component-extension
export type ComponentExtensionHooks = {
    --- Return false to skip that instance.
    ShouldConstruct: ((component: ComponentInstance) -> boolean)?,

    --- Before OwlConstruct.
    Constructing: ((component: ComponentInstance) -> ())?,

    --- After OwlConstruct.
    Constructed: ((component: ComponentInstance) -> ())?,

    --- Before OwlStart.
    Starting: ((component: ComponentInstance) -> ())?,

    --- Once OwlStart got launched.
    Started: ((component: ComponentInstance) -> ())?,

    --- Before OwlDestroy.
    Stopping: ((component: ComponentInstance) -> ())?,

    --- After OwlDestroy.
    Stopped: ((component: ComponentInstance) -> ())?,
}

--- @docs profile-load-options
export type ProfileLoadOptions = {
    --- Name of the DataStore.
    StoreName: string,

    --- Default values. Missing keys get filled in when it loads.
    Template: { [string]: any },

    --- Upgrades that run once each, in order and atomically.
    Migrations: { [number]: (data: any) -> () }?,

    --- Sends the data to the player who owns it.
    Replicate: (boolean | ReplicateOptions)?,

    --- Your own save key. ProfileStore only.
    Key: (string | (plr: Player) -> string)?,
}

export type ReplicateOptions = {
    --- Only sends these top level keys.
    Keys: { string }?,

    --- Your own replica token.
    Token: string?,
}

--- @docs replica-params
export type ReplicaParams = {
    --- What kind of replica it is. Clients find replicas by token.
    Token: string,

    --- The data, used as is.
    Data: table,

    --- Read only info sent when it's created.
    Tags: { [string]: any }?,

    --- Makes it a child that follows its parent around.
    Parent: Replica?,

    --- Named server functions for Write.
    Actions: { [string]: (replica: Replica, ...any) -> () }?,
}

--- @docs action-map-config
export type ActionMapConfig = {
    --- Has to be unique.
    Name: string,

    --- KeyCode, UserInputType or PlayerActions for each action.
    Actions: { [string]: Input | { Input }},

    --- ContextActionService priority.
    Priority: number?,

    --- Touch buttons for the actions you list.
    TouchButtons: { [string]: TouchButtonOptions }?,

    --- Gives every action a default touch button. Off by default.
    CreateTouchButtons: boolean?,

    --- Extensions to plug in.
    Extensions: { ActionExtension }?,
}

--- @docs flag-config
export type FlagConfig = {
    --- Who can read it. Private by default.
    Scope: ("Private" | "Public" | "Shared")?,

    --- Off by default.
    Enabled: boolean?,

    --- From 0 to 100. 100 by default.
    RolloutPercent: number?,

    --- UserIds that always have it.
    Whitelist: { number | string }?,

    --- UserIds that never have it.
    Blacklist: { number | string }?,
}

--- @docs rate-limiter-options
export type RateLimiterOptions = {
    --- Calls allowed per window.
    maxCalls: number,

    --- Seconds. 1 by default.
    window: number?,

    --- One bucket for everyone instead of one per player.
    global: boolean?,

    --- Seconds between two warnings. 5 by default.
    warnCooldown: number?,

    --- Name used in warnings.
    label: string?,

    --- What happens to spammers.
    penalty: PenaltyConfig?,
}

--- @docs penalty-config
export type PenaltyConfig = {
    --- Turns penalties on.
    enabled: boolean,

    --- 3 by default.
    warnThreshold: number?,

    --- 10 by default.
    kickThreshold: number?,

    --- 20 by default.
    banThreshold: number?,

    --- In seconds. 300 by default.
    banDuration: number?,

    --- Violations forgiven per second. 0.1 by default.
    decay: number?,

    --- What kicked players see.
    kickMessage: string?,

    --- What banned players see.
    banMessage: string?,

    --- Also bans through Players:BanAsync.
    useBanApi: boolean?,
}

export type RunOptions = {
    --- Only runs tests whose name contains this.
    Filter: string?,

    --- Seconds per test. 5 by default.
    Timeout: number?,

    --- Lists the tests that passed too.
    ShowPassed: boolean?,

    --- Doesn't print the panel.
    Silent: boolean?,

    --- Lets it run outside of Studio.
    AllowLive: boolean?,
}

export type HintOptions = {
    --- Treats the pattern as plain text.
    Plain: boolean?,

    --- Require, OwlInit, OwlStart, OwlDestroy, Hook, Remote, Component or Middleware.
    Contexts: { string }?,
}

--- @docs load-options
export type LoadOptions = {
    --- Also loads ModuleScripts in sub folders and modules nested inside other modules. Off by default.
    Deep: boolean?,

    --- Only loads the child with this name in each sub folder.
    Entrypoint: string?,

    --- Return false to skip a module.
    Filter: ((module: ModuleScript) -> boolean)?,
}

--- @docs task-options
export type TaskOptions = {
    --- Seconds before the first run. 0 by default.
    Delay: number?,

    --- Seconds between runs. Leave it out to run once.
    Interval: number?,

    --- Max number of runs.
    Repeat: number?,

    --- Lower runs first. 0 by default.
    Priority: number?,

    --- How many ms you expect it to take. Measured for you otherwise.
    BudgetCost: number?,

    --- Passed after `dt`.
    Args: { any }?,
}

export type ServiceHooks = {
    --- Startup phase 3. Modules go one at a time, dependencies first. Grab other modules and set up your data here, and don't yield.
    --- @docs hook-owl-init
    OwlInit: (self: Service) -> (),

    --- Startup phase 4. Each module gets its own thread and nobody waits for it. Connect events and start your loops here.
    --- @docs hook-owl-start
    OwlStart: (self: Service) -> (),

    --- Called by `Owl.Destroy()`, in reverse init order. `self.Trove` gets cleaned right after.
    --- @docs hook-owl-destroy
    OwlDestroy: (self: Service) -> (),

    --- A player joined. Also runs for players who were already there when Owl started.
    --- @docs hook-player-added
    OwlOnPlayerAdded: (self: Service, plr: Player) -> (),

    --- Their client is listening and their player work, like loading the profile, is done. Safest moment to Fire, SetFor and read their data.
    --- @docs hook-player-ready
    OwlOnPlayerReady: (self: Service, plr: Player) -> (),

    --- A player is leaving. Their session and profile can still be read.
    --- @docs hook-player-removing
    OwlOnPlayerRemoving: (self: Service, plr: Player) -> (),

    --- The player still isn't ready after ReadyTimeout seconds. Usually their client never started Owl or some player work got stuck, so it's a good place to kick them.
    --- @param seconds How long Owl waited.
    --- @docs hook-player-ready-timeout
    OwlOnPlayerReadyTimeout: (self: Service, plr: Player, seconds: number) -> (),

    --- A character spawned.
    --- @docs hook-character-added-server
    OwlOnCharacterAdded: (self: Service, plr: Player, char: Model) -> (),

    --- A character is being removed.
    --- @docs hook-character-removing-server
    OwlOnCharacterRemoving: (self: Service, plr: Player, char: Model) -> (),

    --- A spawn is done. With Owl.SpawnPlr, that's after the GUI and backpack got refreshed.
    --- @docs hook-spawn-ready
    OwlOnSpawnReady: (self: Service, plr: Player, char: Model) -> (),

    --- The player's OwlData profile finished loading. Runs before OwlOnPlayerReady.
    --- @docs hook-profile-loaded
    OwlOnProfileLoaded: (self: Service, plr: Player, profile: Profile) -> (),
}

export type ControllerHooks = {
    --- Startup phase 3. Modules go one at a time, dependencies first. Grab other modules and set up your data here, and don't yield.
    --- @docs hook-owl-init
    OwlInit: (self: Controller) -> (),

    --- Startup phase 4. Each module gets its own thread and nobody waits for it. Connect events and start your loops here.
    --- @docs hook-owl-start
    OwlStart: (self: Controller) -> (),

    --- Called by `Owl.Destroy()`, in reverse init order. `self.Trove` gets cleaned right after.
    --- @docs hook-owl-destroy
    OwlDestroy: (self: Controller) -> (),

    --- Your own character spawned.
    --- @docs hook-character-added-server
    OwlOnCharacterAdded: (self: Controller, char: Model) -> (),

    --- Your own character is being removed.
    --- @docs hook-character-removing-server
    OwlOnCharacterRemoving: (self: Controller, char: Model) -> (),

    --- PlayerGui exists, so this is where you build your UI.
    --- @docs hook-local-player-ready
    OwlOnLocalPlayerReady: (self: Controller, plr: Player) -> (),

    --- Someone's character has its Humanoid and HumanoidRootPart.
    --- @docs hook-player-character-ready
    OwlOnPlayerCharacterReady: (self: Controller, plr: Player, char: Model) -> (),

    --- Another player left.
    --- @docs hook-player-left
    OwlOnPlayerLeft: (self: Controller, plr: Player) -> (),
}

export type ComponentHooks = {
    --- The instance has the tag, sits inside Ancestors and has every Requires child. Set up your fields here.
    --- @docs component-new
    OwlConstruct: (self: ComponentInstance) -> (),

    --- Runs right after OwlConstruct in its own thread. If it errors, only this instance gets destroyed.
    --- @docs component-new
    OwlStart: (self: ComponentInstance) -> (),

    --- The tag got removed, the instance got destroyed or it left Ancestors. `self.Trove` gets cleaned right after.
    --- @docs component-new
    OwlDestroy: (self: ComponentInstance) -> (),
}