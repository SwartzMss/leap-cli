# 设计提案：让 Skill 在新会话读回项目约定

用户在 IDE A 里说「记一下，我们把发布说明统一放在 CHANGELOG.md」。之后在 IDE B 打开同一份仓库并启用 engineer-cli Skill，Agent 就能读回这条约定及其来源。以下命令为首版提案，待实现。

## 什么时候读写

- **首次启用 Skill 时读。** Agent 在当前项目目录检查 `engineer-cli memory --help`，支持时调用一次 `memory context`。切换项目后重新读取。旧版 CLI 缺少该命令域时，继续用户的原任务。
- **用户说「记一下」时写。** Agent 将约定及其适用范围整理成一句话，预览后按这次授权保存，告知用户记下了什么。Agent 自己发现值得复用的决定时，先展示拟保存的内容，得到授权后再写。
- **约定变化时更正或删除。** Agent 从读取结果取得条目 ID，按用户的指令更新。读回的内容是历史上下文，遇到冲突时以用户当次指令和仓库当前规则为准。

## 保存在哪里

每份本地 Git 仓库只需要一个记忆文件。普通仓库里的位置是 `.git/engineer-cli-memory.json`。CLI 从当前目录运行 `git rev-parse --git-common-dir` 定位 Git 公共目录，在该目录里读写固定文件名。这样，从子目录启动、换 IDE，或者切到同一仓库的另一个 worktree，读到的都是同一份记忆。独立 clone 有自己的记忆，提交和推送代码也不会带上这个文件。

文件首次读取时若不存在，返回空列表；首次确认保存时才创建。非 Git 目录返回项目定位错误，提示在仓库内执行。Skill 只保存用户授权的摘要和可选来源，跳过凭证和原始对话。

## 命令草案

| 调用示例 | 行为 |
| --- | --- |
| `engineer-cli --json memory context` | 返回当前仓库的全部条目，按更新时间倒序排列 |
| `engineer-cli --json memory add --text "发布说明统一放在 CHANGELOG.md" --source AGENTS.md` | 预览拟保存的约定。来源可省略 |
| `engineer-cli --json --yes memory add --text "发布说明统一放在 CHANGELOG.md" --source AGENTS.md` | 确认保存，返回条目 ID。相同文本和来源重复提交时返回已有 ID |
| `engineer-cli --json memory edit <id> --text "更新后的约定"` | 预览更正，保留原 ID |
| `engineer-cli --json memory forget <id>` | 预览删除指定条目 |

`context` 通过统一 JSON 信封的 `data.entries` 返回条目，每条包含稳定 ID、文本、可选来源和 UTC 更新时间。写操作沿用默认预览、`--yes` 提交、`--dry-run` 优先和拒绝写入策略。多个会话同时写时，CLI 在同一把文件锁内重读并原子替换，以保留各自新增的条目。更正或删除时用预览返回的条目修订值校验，条目已变化则提示重新预览。文件损坏时保留原文件并返回错误。

## 实现与验收

1. 按现有懒加载约定注册 `memory` 域，声明访问类型。在临时 Git 仓库验证首次读取、从子目录读取、linked worktree 共享和独立 clone 隔离。
2. 从真实 CLI 入口测试预览、确认、拒绝写入、并发添加、重复提交、过期修订值和损坏文件。核对单行 JSON、stderr 和退出码。
3. 命令可用后同步 README、总入口 Skill 和 CHANGELOG 的「未发布」。用两个独立会话验证「首次读取为空 → 明确要求记住 → 另一会话读回 → 更正或删除」。
