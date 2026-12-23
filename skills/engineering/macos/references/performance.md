# macOS Performance & Cold-Open Playbook

面向原生 macOS 桌面应用（Launcher、菜单栏工具、常驻悬浮面板、系统自动化工具）的启动与首次呼出性能优化规范。每条规则均来自真机实测与踩坑复盘。

---

## 1. 四段式排查范式（先量化拆解、区分冷热态）

遇到“启动后首次按快捷键/首次打开面板慢”时，禁止盲猜，直接按以下四段打点计时：

1. **系统 I/O 与元数据扫描**：目录遍历、文件属性、Bundle / 扩展解析、LaunchServices XPC。
2. **索引与语言表初始化**：分词、全文/拼音预处理（`CFStringTransform` 首次加载 ICU 表约 **50+ ms**）、规则编译。
3. **首次视图树与布局**：首次创建 `NSPanel` backing store、`NSHostingView`、SwiftUI `AttributeGraph`、材质背景（`.ultraThickMaterial`）与首次 `layoutSubtreeIfNeeded()`（常见 **150~200 ms**）。
4. **同步视觉资源加载**：视图 `body` 内同步调用 `NSWorkspace.shared.icon(forFile:)`、`NSImage(contentsOfFile:)`。

**测量铁律**：
- 必须区分 **冷态（首次读盘/首次进进程）** 与 **OS 文件缓存热态**，两次连跑的第二次数据很容易掩盖真正的冷启动瓶颈。
- 用 `swift run` 本地开发时运行的是 **Debug（`-Onone`）** 构建，密集循环和大量结构体构建往往比 Release 慢 5~15 倍；定位开发体验卡顿时，基准脚本也必须用 `-Onone` 复现。
- 优化目标：**①②④ 全部移出主线程同步路径，③ 在启动后空闲期离屏预热**，将首次呼出主线程阻塞稳定压到 **< 10 ms**。

---

## 2. 目录遍历避开默认 `.isPackageKey`

**问题**：
调用 `FileManager.contentsOfDirectory(at:includingPropertiesForKeys:options:)` 时，如果把 `.isPackageKey` 放进预取 keys，Foundation/CoreServices 会对目录下**每一个普通文件和普通子目录**触发 LaunchServices / UTI 查询。一旦目标目录（如 `/Applications` 或用户目录）里存在包含数百上千个散文件的子目录，遍历耗时会被放大几十倍（实测遍历 48 个目录：带 `.isPackageKey` **586 ms** → 去掉后 **14 ms**，提速 **41×**）。

**规范**：
- `contentsOfDirectory` 仅预取内核可直接返回的轻属性（如 `[.isDirectoryKey]`）。
- `.app` 等已知扩展名直接按 `pathExtension` 判断跳过递归，不再查属性。
- 只有当条目是目录、且**具有非空扩展名（排除 `.localized`）**时，才按需单独查询 `.isPackageKey`。

```swift
guard let contents = try? fm.contentsOfDirectory(
    at: url,
    includingPropertiesForKeys: [.isDirectoryKey],
    options: [.skipsHiddenFiles]
) else { return }

for itemURL in contents {
    let ext = itemURL.pathExtension.lowercased()
    if ext == "app" {
        appURLs.append(itemURL)
        continue
    }
    if depth < maxDepth {
        let vals = try? itemURL.resourceValues(forKeys: [.isDirectoryKey])
        if vals?.isDirectory == true {
            // Only query LaunchServices UTI when a folder actually carries a bundle/package extension.
            if !ext.isEmpty && ext != "localized" {
                let pkg = try? itemURL.resourceValues(forKeys: [.isPackageKey])
                if pkg?.isPackage == true { continue }
            }
            scanFolder(itemURL, depth: depth + 1)
        }
    }
}
```

---

## 3. 批量读取 Bundle 元数据：直读 `Info.plist` + 并发替代 `Bundle(url:)`

**问题**：
扫描数百个 `.app`、`/System/Library/ExtensionKit/Extensions/*.appex` 或 `.prefPane` 时，逐个执行 `Bundle(url:)` + `bundle.infoDictionary` 会初始化 `CFBundle` 并触发本地化与系统缓存开销，比直接读 plist 慢 **10~15 倍**（实测 288 个 `.appex` 冷态 **2,153 ms** → 直读 plist 并发 **36 ms**；189 个 `.app` 冷态 **2,611 ms** → **58~320 ms**）。

**规范**：
- 仅需 `CFBundleIdentifier`、`CFBundleDisplayName`、`CFBundleName` 或扩展属性（如 `EXAppExtensionAttributes`）时，直接用 `NSDictionary(contentsOfFile:)` 读取 `Contents/Info.plist`（`.app` 额外兜底根目录 `Info.plist`，兼容 Apple Silicon 上的 iOS/iPadOS 包装应用）。
- **本地化显示名**：优先使用 `URL.resourceValues(forKeys: [.localizedNameKey]).localizedName`（与 `FileManager.displayName(atPath:)` 结果一致且更适合并发），**不要**手动读 `InfoPlist.loctable` 替代系统应用显示名——手动解析不仅慢，还可能和 macOS 当前系统显示语言规则不一致。
- **并发与确定性**：先轻量遍历收集 `URL` 列表，再用 `DispatchQueue.concurrentPerform` 并发解析；采集结果记录原始遍历 `index`，并发完成后按 `index` 排序再执行路径/Bundle ID 去重，确保搜索目录优先级 100% 确定且满足 Swift 6 `Sendable` 校验。

```swift
final class Collector<T: Sendable>: @unchecked Sendable {
    private let lock = NSLock()
    private var items: [(Int, T)] = []
    func append(_ index: Int, _ value: T) { lock.withLock { items.append((index, value)) } }
    func ordered() -> [T] {
        lock.withLock { items }.sorted { $0.0 < $1.0 }.map(\.1)
    }
}
```

---

## 4. 异步数据源与索引：单飞合并 + 非阻塞首屏（SWR）

**常见反模式**：
- 后台 `.utility` 队列正在做初始扫描，用户在启动后 1 秒内按下快捷键；
- 同步接口看到 `items.isEmpty`，于是直接在 `@MainActor` **再跑一遍完整扫描**，不仅冻住主线程，还和后台线程争抢同一批 I/O。
- 首次打开面板明明是空查询（只展示推荐项/常用命令），却在主线程把全量数百条数据都做了一遍分词与拼音预处理，同步触发首次 `CFStringTransform(.toLatin)`（进程内首次加载 ICU 表约 **54 ms**）。

**规范**：
1. **单飞合并（Single-Flight Coalescing）**：
   - 使用 `.userInitiated` 串行 `scanQueue` + 显式 `isLoaded: Bool`（区分“未加载”和“已加载但结果为空”）+ 单调递增 `revision: UInt64`。
   - 完整同步接口（供 CLI / MCP / 测试调用）在 `!isLoaded` 时通过 `scanQueue.sync` 等待正在执行的同一次扫描，绝不重复发起第二遍扫描。
2. **非阻塞 GUI 快照（SWR）**：
   - UI 首屏调用非阻塞 `cached*()` 立即返回已就绪数据（< 2 ms），同时确保后台预热已启动。
   - 后台完成扫描或索引构建后递增 `revision` 并触发 `onChange`，UI 在 `@MainActor` 就地刷新且保留用户当前选中项与输入内容。
3. **空查询与 ICU 预热解耦**：
   - 空查询路径不要在主线程同步构建全量检索索引（如 `PreparedText`）。
   - 启动完成后在后台队列执行 `prewarmAsync()`，把全量数据源聚合、ICU 拼音表首次加载与检索索引一次性预热完毕；若 CLI 属于短命一次性进程（不调用 `engine.start()`），则保持按需懒加载以免拖慢 CLI。
4. **避免回调与缓存签名打架**：
   - 索引缓存签名包含所有上游数据源的 `revision`；上游 `onChange` 仅触发 `prewarmAsync()` 而不粗暴清空有效签名，避免刚建好的新版本缓存被乱序回调误清。

---

## 5. 常驻悬浮面板的离屏预热（`NSPanel` + `NSHostingView` + 图标）

**问题**：
即使数据查询已降到 `< 1 ms`，首次呼出才构造 `NSPanel`、`NSHostingView`、首帧 SwiftUI 布局与首屏文件图标仍会在主线程产生 **~200 ms** 体感延迟。

**规范**：
- 在 `NSApp` 启动完成并完成激活策略切换（如 `.accessory`，避开 `.prohibited` 阶段）后，在 `@MainActor` 异步执行一次幂等的 `prewarm()`：
  1. 复用与 `show()` 相同的面板构建入口，创建 `NSPanel(defer: false)` 与 `NSHostingView`（borderless 面板设 `sizingOptions = []`）。
  2. 拉取初始非阻塞数据，在 `@MainActor` 预热首屏可见条目的图标缓存（`NSWorkspace.shared.icon(forFile:)` / `NSImage(contentsOfFile:)`）。
  3. 调用 `panel.contentView?.layoutSubtreeIfNeeded()` 提前完成首帧布局与材质准备。
- **严禁事项**：预热期间绝不调用 `orderFront*`、`makeKeyAndOrderFront`、`NSApp.activate`，也不提前绑定会触发焦点回调的 `panel.delegate`（留到真正 `show()` 时再设），确保零闪屏、零抢焦点。
- **热态呼出零无效重绘**：`ObservableObject` 重置状态或更新列表时，先判等再写 `@Published`（如 `if sections != nextSections { sections = nextSections }`），跳过预热后数据未变时的无效 SwiftUI diff。

---

## 6. 启动关键路径坚持幂等写盘

**问题**：
在全局快捷键拦截（`CGEventTap`）或主界面就绪前，如果启动代码每次都无条件对内置脚本、类型定义或默认资源执行 `Data.write(to:options: .atomic)`，每个文件都会创建临时文件、落盘并 rename，几十个文件即可吃掉 **100+ ms** 启动关键路径（实测 27 个内置文件：每次重写 **104 ms** → 跳过未变文件 **2 ms**）。

**规范**：
- 启动期同步镜像/生成文件前，先对比现有文件内容（或版本号 + mtime），内容一致直接跳过写入。
- 仅在真正变更或首次初始化时执行 `.atomic` 写盘。

---

## 7. 快速自查 Checklist

- [ ] 是否已经用计时数据区分了冷态 / OS 缓存热态，并拆出了 I/O、索引、首帧布局、图标四段耗时？
- [ ] `contentsOfDirectory` 是否去掉了默认的 `.isPackageKey`？
- [ ] 批量扫描 `.app` / `.appex` / `.prefPane` 是否避开了 `Bundle(url:)` 并做了并发 + 确定性排序？
- [ ] 后台扫描队列是否避免了 `.utility` 饥饿，且同步读取是否做了 single-flight 防重？
- [ ] 首次呼出是否做到非阻塞首屏 + 后台就地刷新，且空查询不在主线程触发 ICU/全量分词？
- [ ] 常驻悬浮面板是否在启动后离屏完成 `NSPanel` / `NSHostingView` / 首屏图标预热，且不闪屏不抢焦点？
- [ ] 启动关键路径（热键/主窗口就绪前）的文件镜像是否具备幂等跳过逻辑？
