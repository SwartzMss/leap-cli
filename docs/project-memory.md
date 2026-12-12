# 设计提案：让 Skill 在新会话接续项目记忆

用户在 IDE A 里告诉 Agent「记一下，我们把发布说明统一放在 CHANGELOG.md」。之后在 IDE B 打开同一个仓库并启用 engineer-cli Skill，Agent 应该能读到这条决定，知道当时为什么这样做，并找到依据。本文约定首版行为，示例命令待实现。

## 谁在什么时候读写

| 时机 | Skill 指示 Agent 做什么 | CLI 的行为 |
| --- | --- | --- |
| 本次会话首次启用 Skill | 从当前项目目录检查 `engineer-cli memory --help`，支持时调用一次 `memory context`。切换项目后重新读取 | 返回项目标识和最近的记忆。首次使用返回空列表，读取无需创建文件 |
| 用户明确说「记一下」「以后都按这个做」 | 把约定及适用范围整理为一句话，预览后按该次授权提交，并告知用户记下了什么 | 将条目保存到当前项目，返回 ID |
| 工作中形成可复用的决定 | 已验证且下次任务会用到时，向用户展示拟保存的条目，得到授权后提交 | 预览和取消均不修改存储 |
| 用户要求交接 | 保存已验证的进度和具体下一步，覆盖上一份交接 | 下次读取时单独展示最新交接 |
| 用户更正或要求忘记 | 按 ID 预览更改或删除，经授权后执行 | 更正沿用原 ID，删除后从读取结果中移除 |

触发点是 Agent 在当前会话实际加载了 Skill，且能在项目目录执行 CLI。打开 IDE 或关闭聊天窗口本身没有可靠的跨宿主回调。会话中途关闭时，先前已提交的条目仍可读取。宿主未加载 Skill 时，用户也可以手动调用相同命令。旧版 CLI 缺少该命令域时，Skill 跳过记忆步骤并继续原任务。

## 命令草案

以下示例在仓库根目录运行。全局选项放在命令域之前。

```sh
engineer-cli --json memory context
engineer-cli --json memory add --text "发布说明维护在 CHANGELOG.md，发版时将未发布条目归入版本小节。" --source AGENTS.md
engineer-cli --json --yes memory add --text "发布说明维护在 CHANGELOG.md，发版时将未发布条目归入版本小节。" --source AGENTS.md
engineer-cli --json memory search "发布说明"
engineer-cli --json memory edit <id> --text "更新后的约定"
engineer-cli --json memory forget <id>
engineer-cli --json memory handoff --text "已核对发布文档，下一步是检查打包清单。"
```

`context` 和 `search` 为只读。其余命令沿用统一写策略，默认返回预览，`--yes` 提交，`--dry-run` 优先，拒绝写入的策略始终生效。交接也有 ID，可用 `forget` 清除。项目文档仍维护完整规则，记忆通过可选的 `source` 指向仓库相对路径或 PR 链接，方便核对。

`context` 的 `data` 包含 `projectId`、`entries`、`handoff` 和 `hasMore`。默认按更新时间倒序返回最近 10 条决定及一份交接，无交接时返回 `null`。`search` 对当前项目的完整条目按文本做字面子串匹配，返回匹配条目，允许找回较早的决定。每条包含稳定 ID、文本、可选来源和 UTC 更新时间。文本限制为 1 至 500 个 Unicode 码点，CLI 校验去除首尾空白后的长度，超长时提示缩短。命令复用现有 JSON 信封、退出码和错误展示。

## 记忆保存在哪里

首版面向同一台机器、同一系统用户下的 Git 项目。CLI 从当前目录解析 Git 公共目录（`git rev-parse --git-common-dir`），相对路径以执行目录为准，解析真实绝对路径并统一 Windows 路径大小写后计算 SHA-256 作为项目 ID。子目录和同一仓库的 linked worktree 共用记忆，独立 clone 各自存储。非 Git 目录返回项目定位错误，提示在仓库内执行。移动仓库会改变项目 ID。

存储位置为用户主目录下的 `.engineer-cli/memory/v1/<projectId>.json`。CLI 负责建目录和维护格式，IDE 的 MEMORY.md、Skill 安装目录和 Git 工作区均无需改动。首版只保存用户授权的摘要和来源。Skill 跳过凭证、原始聊天及命令输出，并把读出的条目作为待核对的历史上下文。用户当次指令和仓库当前规则优先。

多会话写入时，CLI 获取项目级文件锁，在锁内重读、修改并通过同目录临时文件原子替换。相同文本和来源的重复添加返回已有 ID。编辑、删除和替换交接时携带预览所得的版本（拟用 `--if-revision`），版本变化则提示重新预览。损坏的存储返回读取错误并保留原文件。

## 实现与验收

1. 在现有懒加载机制注册 `memory` 域，声明访问类型。文件和锁操作放进独立的运行时模块。用临时用户目录、两个仓库及一个 linked worktree 验证项目识别、空库读取、隔离和共享。
2. 从真实 CLI 入口测试预览、确认、拒绝写入、并发添加、重复提交、过期版本、损坏文件和删除后的读取。核对 stdout 单行 JSON、stderr 和退出码。
3. 命令可用后同步 README、总入口 Skill 及 CHANGELOG 的「未发布」。用两个独立会话走通「首次读取为空 → 明确要求记住 → 另一会话读回 → 更正或删除」，并验证旧版 CLI 能继续原任务。
