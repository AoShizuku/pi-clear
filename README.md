# pi-clear

给 pi 加回 `/clear`：开一个新会话（内建 `/new` 的别名）。

上游在 **v0.29.0（2025-12-25）** 把这个命令从 `/clear` 改名成了 `/new`
（"Renamed `/clear` to `/new`"，hook 事件名也从 `before_clear`/`clear` 改成了
`before_new`/`new`）。这个插件把旧名字还回来，两个命令并存。

## 用法

```
/clear
```

行为与内建 `/new` 完全一致：结束当前会话、开一个新会话、清掉屏幕上的旧对话。

## 实现

不是自己模拟会话切换，而是直接用 pi 的一等 API `ctx.newSession()`——
交互模式把它绑到了和内建 `/new` **完全相同**的 `runtimeHost.newSession()`
（`modes/interactive/interactive-mode.ts` 里 `commandContextActions.newSession`），
所以事件、会话替换、上下文清理的行为都不需要自己维护。

| 行为 | 说明 |
| --- | --- |
| `session_before_switch` | 照常触发，其他扩展的二次确认照样拦得住 |
| `session_shutdown` / `session_start` | 照常触发（reason 均为 `new`） |
| 屏幕上的旧对话 | 照常被清掉（和 `/new` 一样） |
| 会话名 | 照常不继承（新会话没有名字） |

## 说明

- **只在交互模式可用**：print / json / rpc 模式下 pi 没有绑定会话替换能力，
  `ctx.newSession()` 是空操作，所以这些模式下会提示「只在交互模式可用」而不是假装成功。
- **通知走新上下文**：会话替换之后旧的 `ctx` 就失效了（再访问会抛 stale 错误），
  所以「New session started」这条提示是在 `withSession` 回调里用新 `ctx` 发出的。
- **被取消时**：如果别的扩展在 `session_before_switch` 里取消了切换，
  `/clear` 会提示「New session cancelled」并且什么都不做。
- 本插件没有内部状态，因此不需要处理 `session_start` / `session_shutdown` 的清理逻辑。

## 安装

安装：

```bash
pi install npm:@aoshizuku/pi-clear                # 从 npm 安装
pi install git:github.com/AoShizuku/pi-clear     # 或从 GitHub 安装
```

本地路径安装（clone 之后）：

```bash
pi install ./pi-clear
```

只试一次：

```bash
pi -e ./pi-clear/src/index.ts
```

安装后启动 pi 即生效（`/clear` 会出现在 `/` 自动补全菜单里）。

## 开发

```bash
npm install
npm run typecheck
npm test
```

要求 pi `1.5.2` 及以上（按该版本的类型编写，已在 v1.5.2 上验证通过）。

---

本插件属于 Shizuku 系列 pi 插件（[pi-shizuku](https://github.com/AoShizuku/pi-shizuku)）：共用的左栏、设计语言与跨插件约定见总仓库。贡献方式见 [CONTRIBUTING.md](CONTRIBUTING.md)。
