# 用 xream 和 Sub-Store 生成 sing-box 配置

已在 Debian 使用 xream 的用户可以直接跳到 [iPhone 独立输出](#iphone-独立输出)，沿用现有参数。

| 输出文件 | 脚本执行顺序 |
| --- | --- |
| Debian（`sing-box-config`） | xream `template.js` → 节点 DNS 注入 |
| iPhone（`sing-box-ios`） | xream `template.js` → 节点 DNS 注入 → iOS 适配 |

两个普通文件共用 [config.json](config.json) 模板，分别使用自己的输出链接。使用远程来源时可以共用同一模板地址，使用本地内容时需同步更新两份副本。

## 1. 保存订阅

在 Sub-Store 中保存机场订阅，确认可以预览节点。多个机场先创建组合订阅。下文假设内部名称（name）为 `airport`，替换为实际保存的名称。

模板包含香港、新加坡、日本、台湾、美国分组，按节点名称匹配地区；节点名称应能匹配下文的地区规则。多个来源出现重名时，先通过订阅重命名操作加上机场前缀等标识；脚本不自动改名。

## 2. 新建普通文件

进入“文件” → 新建：

| 项目 | 值 |
| --- | --- |
| 文件类型 | 普通文件（不是 mihomo 配置） |
| 文件名称 | `sing-box-config` |
| 来源 | 本地内容 |
| 内容 | 复制 `config.json` 的完整内容 |

“本地内容”保存在 Sub-Store 中，不是让服务读取电脑上的文件路径。也可以选择远程来源：

```text
https://gh-proxy.com/https://raw.githubusercontent.com/panlingjin/proxyRuleSet/main/clients/sing-box/config.json
```

本地提交不会自动出现在远程；使用远程模板或脚本前，先确认对应文件已推送。

## 3. 使用 xream 填充分组

添加一次远程脚本操作，地址为 [xream template.js](https://raw.githubusercontent.com/xream/scripts/main/surge/modules/sub-store-scripts/sing-box/template.js)。

```text
https://raw.githubusercontent.com/xream/scripts/main/surge/modules/sub-store-scripts/sing-box/template.js
```

已有配置保留自己的参数。新建时可以把下面的 JSON 粘贴到该操作的参数编辑器，将 `airport` 改为实际名称。单订阅用 `subscription`，组合订阅用 `collection`。

```json
{
  "name": "airport",
  "type": "subscription",
  "outbound": "🕳^(手动切换|GLOBAL)$🕳^香港(自动|手动)$🏷ℹ️港|HK|Hong Kong|🇭🇰🕳^新加坡(自动|手动)$🏷ℹ️新加坡|狮城|SG|Singapore|🇸🇬🕳^日本自动$🏷ℹ️日本|JP|Japan|🇯🇵🕳^台湾自动$🏷ℹ️台湾|台灣|TW|Taiwan|🇹🇼🕳^美国自动$🏷ℹ️美国|美國|(?:^|[^a-z])USA?(?![a-z])|United States|🇺🇸"
}
```

每条规则用 `🕳` 指定分组名称正则，`🏷` 指定节点名称正则，`ℹ️` 表示忽略大小写。省略节点正则会追加全部节点和端点。示例覆盖模板中的九个空分组，未按倍率筛选。根据实际节点命名调整正则，避免同一个分组被重复匹配。

xream 只对匹配到且仍为空的组补入 `COMPATIBLE`（直连）。未匹配到的空组会保持为空。即使生成成功，也要确认需要代理的分组有真实节点。当前上游脚本可能将订阅内容写入日志，请勿公开原始日志。

## 4. 设置节点 DNS

### 单独注入私有 DoH 路径

在 xream 之后添加本地脚本 [sub-store-inject-dns-node.js](sub-store-inject-dns-node.js)，在该操作的参数编辑器中填写以下内容，或按下一节选择公共解析器。

```json
{
  "node_dns": "dns_node",
  "dns_node_path": "/dns-query/你的私有key"
}
```

填写完整路径，不包含 `https://`、服务器地址或端口。已有的百分号编码及查询参数按原值保留。不要把该参数填到生成脚本中，也不要把真实 key 写进仓库、模板、脚本源码或公开参数示例；模板中的路径可留空。

默认模式（省略 `node_dns` 或设为 `dns_node`）只修改已有 `tag: "dns_node"`、`type: "https"` 的 DNS 服务器的 `path`。该模式下未填写路径、路径仍为 `/dns-query/xxx`、输入无效或 `dns_node` 缺失、重复、类型不符时，报错并保留本操作的原输入；脚本不记录参数或配置日志。

私有参数保存在自己的 Sub-Store 中，生成的完整配置及预览仍包含真实路径，因此输出链接、配置文件和 Sub-Store 备份也需保密。这个脚本不加密生成配置，也不提供三台 DoH 的自动切换。

### 快速切换节点 DNS

只改 DNS 注入操作的 `node_dns`，保存并重新拉取完整配置，校验后让 sing-box 重新加载。每次都以原模板生成，勿将已移除 `dns_node` 的输出作为模板。

| node_dns | 节点解析上游 |
|---|---|
| `dns_node`（默认） | 私有 DoH，需要 `dns_node_path` |
| `dns_resolver` | 223.5.5.5（UDP） |
| `dns_direct` | Debian 使用 192.168.6.20（AdGuard Home），iPhone 使用阿里 DoH |

后两种模式可以只填 `{"node_dns":"dns_resolver"}` 或 `{"node_dns":"dns_direct"}`。也可以保留原路径方便切回，脚本会从输出中移除私有 DNS 服务器。默认节点解析器、显式引用 `dns_node` 的节点和 `nodecon.uk` 规则同步切换，其他分流保持不变。切换前确认替代上游可以解析节点域名。

## 5. 预览、下载和部署

保存并预览文件输出，确认真实节点已注入、分组非空、原成员顺序保留，没有 `{all}` 或 `filter`，且私有模式下 `dns_node.path` 已替换为真实路径，其他模式下已移除 `dns_node` 服务器。若某个地区组只有 `COMPATIBLE`，表示该组未匹配到符合条件的节点并回退直连；需要地区出口时，应调整订阅节点名称或脚本筛选规则。

复制该文件的输出/分享链接，而不是仅输出节点的订阅链接。普通文件接口形式是 `/api/file/sing-box-config`，完整 URL 和访问前缀以 Sub-Store 复制出的链接为准。

在 Debian 上使用 1.14.3 内核检查生成后的完整配置：

```bash
curl --fail --location --output /tmp/sing-box-generated.json '粘贴Sub-Store文件链接'
sing-box check -c /tmp/sing-box-generated.json
```

检查通过后，按现有部署流程备份、替换运行配置并重载服务。使用本仓库的 `scripts/update-sing-box.sh` 时，`DOWNLOAD_URL` 指向文件输出链接；其他路径及服务参数按目标机设置。生成脚本不会自动替换 Debian 上的文件或重载服务。

## iPhone 独立输出

1. 复制当前 Debian 普通文件为 `sing-box-ios`，原文件和下载链接保持不变。沿用 [xream template.js](https://raw.githubusercontent.com/xream/scripts/main/surge/modules/sub-store-scripts/sing-box/template.js) 及现有参数（包括 `outbound`）、后处理和节点 DNS 设置。
2. 在副本中将 [sub-store-ios.js](sub-store-ios.js) 作为最后一个本地脚本，参数留空。如果使用仓库模板且 `dns_node.path` 仍为空，先按[节点 DNS 说明](#单独注入私有-doh-路径)添加 `sub-store-inject-dns-node.js`。已有有效路径或已切换解析器时无需重复注入。
3. 预览确认仅有 `tun-in` 入站、节点分组非空、两个面板已移除。在 iPhone 的 sing-box 1.14.x 客户端中添加远程配置，使用副本的输出链接。链接包含敏感凭据，请勿公开。
4. 分别用 Wi-Fi 和蜂窝网络测试国内直连与代理访问。私有 DoH 需在外网可达，否则可按上文在 DNS 注入操作中设置 `{"node_dns":"dns_resolver"}`，前提是它能解析节点域名。

副本在所有网络下都将 `dns_direct` 改为阿里 DoH，包括家庭 Wi-Fi。如果节点 DNS 选择了 `node_dns: "dns_direct"`，节点也会使用阿里 DoH。DNS 缓存容量为 4096，自动测速间隔为 10 分钟。

脚本移除 Linux 旁路和 mixed 入站对应的解析规则，保留后续私有 IP 和国内 IP 直连规则。国内 IP 流量也会经过嗅探和协议过滤。原拒绝规则继续拦截 QUIC 和端口 853，取消 STUN 拦截以兼顾音视频通话。

## 本地测试

在仓库根目录使用 Node.js 22 或更新版本执行：

```bash
node --test tests/*.test.cjs
```

测试通过模拟 Sub-Store 文件脚本上下文检查 DNS 注入和 iOS 适配，使用模拟的 xream 输出，不联网获取真实订阅，也不运行 sing-box；实际 Sub-Store 预览和目标 Debian 内核检查仍需执行。

## 参考

- [Sub-Store 文件脚本](https://sub-store-org.github.io/doc/file/scripts)
- [Sub-Store 脚本 API](https://sub-store-org.github.io/doc/script/api)
- [Sub-Store 脚本参数](https://sub-store-org.github.io/doc/script/usage)
