---
name: macos
description: Practical macOS native engineering playbook, system API pitfalls, and performance/stability guidelines for Swift, SwiftUI, AppKit, LaunchServices, CGEventTap, Accessibility, and floating NSPanel apps. Use when designing, building, debugging, or optimizing macOS desktop apps, menu bar utilities, launchers, or system automation tools (especially startup latency, slow first hotkey open, filesystem scanning, window/focus behavior, or Swift 6 concurrency).
tags: [macos, swift, swiftui, appkit, performance, engineering]
---

# macOS Engineering Playbook (`macos`)

沉淀原生 macOS（Swift / SwiftUI / AppKit）开发中的高频工程规范、系统 API 避坑指南与实测有效的性能排查方法。本技能作为持续演进的知识入口，按专题拆分为 `references/*.md` 按需加载。

## 适用范围与优先级

- 仅应用与当前任务相关的条目，不要为了套用规范而引入额外抽象或无关改动。
- 用户的明确要求与仓库内 `AGENTS.md` / OpenSpec 规范始终优先于本技能默认规则。

## 专题索引（按需阅读）

处理具体问题前，先加载对应专题参考文档：

- **性能与首次呼出优化** → `references/performance.md`
  - 触发场景：启动慢、首次快捷键呼出卡顿、目录/应用/系统设置扫描耗时高、拼音或文本索引初始化抖动、常驻悬浮面板（`NSPanel`）首帧慢、主线程阻塞排查。

> **持续演进约定**：后续沉淀出新的高频专题（如窗口与焦点 `windowing.md`、权限与事件拦截 `permissions.md`、Swift 6 并发与进程生命周期 `concurrency.md`、打包签名 `packaging.md`）时，在 `references/` 新增对应文档并在上方索引登记；保持 `SKILL.md` 精简，只放高信号总纲与路由。

## 核心工程基线（常驻原则）

1. **先量化测量，再动手优化**
   - 性能问题禁止拍脑袋猜测，必须先拆段计时（区分首次冷态与 OS 页面缓存热态，留意 `swift run` Debug `-Onone` 与 Release 的差异）。
   - 优化前后在相同负载下复测，并确认本地化显示名、排序顺序、焦点流转等外部行为完全一致。
2. **主线程（`@MainActor`）与热路径零阻塞**
   - 禁止在 `@MainActor` 或 `CGEventTap` 回调内同步执行目录遍历、LaunchServices/UTI 查询、`Bundle(url:)` 批量解析、Accessibility IPC 或冷态 ICU/模型初始化。
   - 耗时扫描与索引构建一律放到后台队列并做单飞合并（single-flight），UI 首帧坚持非阻塞快照 + 后台完成后就地刷新。
3. **警惕高层 Cocoa API 隐藏的 XPC / IPC 成本**
   - 批量读取上百个 `.app` / `.appex` / `.prefPane` 时，优先直读 `Info.plist` 并发解析，避免逐个构造 `Bundle(url:)` 或在 `contentsOfDirectory` 中无条件请求 `.isPackageKey`。
4. **尊重 macOS 窗口、激活策略与焦点边界**
   - 菜单栏常驻工具（`.accessory`）离屏预热面板时，必须等待 `activationPolicy` 升级完成后再执行，且严禁在预热阶段 `orderFront`、`activate` 或提前挂 `delegate` 抢焦点。
   - 无边框 SwiftUI `NSPanel` 设置 `NSHostingView.sizingOptions = []`，隐藏走 `orderOut(nil)` 保持常驻复用。
5. **Swift 6 并发与无头环境兼容**
   - 同步状态锁用 `NSLock.withLock`，异步/进程生命周期用 `actor`；`DispatchQueue.concurrentPerform` 内只捕获不可变 `let` 与线程安全采集器。
   - 共享底层库中访问 `NSApp` 必须判空，确保 headless CLI 与单元测试不崩溃。

## 标准工作流

1. **定位与拆段**：明确症状属于启动期、首次交互还是稳态交互，按 `references/performance.md` 的四段模型或对应专题定位根因。
2. **对照专题清单实施最小修复**：优先用标准库与原生 API 消除根因，避免为一次性场景引入重型框架。
3. **验证与沉淀**：
   - 验证 `swift build` 零警告及相关测试通过；
   - 对比优化前后的实测耗时与功能等价性；
   - 若踩到新的通用 macOS 系统坑，直接补充到对应 `references/*.md` 中。
