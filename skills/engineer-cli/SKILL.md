---
name: engineer-cli
description: "engineer-cli 通用工具入口。用于发现 CLI 命令、查看本机运行状态、预览或安装 npm 更新，以及管理 TRAE 中的 engineer-cli Skill。"
metadata:
  requires:
    bins:
      - engineer-cli
---

# engineer-cli 基础使用

## 定位

`engineer-cli` 为开发者和 AI Agent 提供本机状态查询、npm 更新和 TRAE Skill 管理。

## 适用场景

- 用户询问 engineer-cli 是什么、如何使用或如何发现命令。
- 用户需要查看 CLI、命令域或具体子命令的帮助。
- 用户需要查看运行环境、检查 npm 更新，或管理 TRAE 中的 `engineer-cli` Skill。
- 用户需要理解 CLI 的全局参数、JSON 输出和通用错误处理方式。

## 命令发现

不要根据记忆猜测命令、参数或选项。先通过 CLI 帮助确认当前安装版本实际提供的能力：

```bash
# 查看全部命令域和全局选项
engineer-cli --help

# 查看指定命令域
engineer-cli <domain> --help

# 查看具体子命令
engineer-cli <domain> <command> --help
```

当前已知命令域包括：

- `system`：本机运行环境与 CLI 状态。用 `engineer-cli --json system update` 预览 npm 包全局安装的 CLI 更新，从 `data.currentVersion`、`data.latestVersion` 和 `data.changelogUrl` 读取当前版本、最新版本和变更记录链接。获得授权后用 `engineer-cli --yes system update` 安装新版。源码链接安装通过更新源码并重新构建来升级。
- `skills`：列出随包 Skill、检查安装状态，以及预览或执行 install、update 和 uninstall。

## 通用调用约定

- 人类阅读优先使用默认文本输出。
- Agent 和脚本优先使用单行 JSON 输出。
- 全局参数放在第一个命令域之前。

示例：

```bash
engineer-cli system status
engineer-cli --json system status
```

JSON 模式使用统一结果结构。

- `status`：`success` 表示执行成功，`preview` 表示待确认的写操作预览，`error` 表示失败。
- `data`：`success` 时包含执行结果，`preview` 时包含预览数据。
- `error`：`error` 时包含稳定错误码、错误摘要和修复提示。
- `context`：请求 ID、命令和输出模式等上下文。

根据 `status` 区分执行结果和待确认的预览。失败时优先依据 `error.code`、`error.hint` 和 `error.authCommand` 判断下一步。

## 执行约定

- 执行前用命令的 `--help` 核对参数。
- 安装更新或修改 Skill 前先查看 `preview`。只有用户明确授权后才使用 `--yes`，`--dry-run` 始终优先。
- 安装 Skill 时按用户需要选择 TRAE 全局作用域，或使用 `--scope project --workspace <path>` 指定项目。
