# Shadowrocket 配置

[main.conf](main.conf) 基于 [Johnshall 的 lazy_group.conf](https://johnshall.github.io/Shadowrocket-ADBlock-Rules-Forever/lazy_group.conf)（文件标注 2026-12-01），精简了策略组和注释，并调整了 DNS 设置。

先选择可用的首页节点，导入并启用 main.conf，将全局路由设为「配置」，确认 30 个远程规则集加载成功。无需为 DNS 防泄漏安装 HTTPS 解密证书。

远程规则集通过 [gh-proxy.com](https://gh-proxy.com) 镜像下载。若镜像不可用，可将 main.conf 中的 `https://gh-proxy.com/https://raw.githubusercontent.com/` 批量替换为 `https://raw.githubusercontent.com/`，恢复直连源站。

## 分流行为

- 16 个策略组中，香港、台湾、日本、新加坡和美国按名称匹配节点。英文匹配忽略大小写，每 600 秒测速，切换容差为 50 毫秒。
- Lan.list 优先直连。SteamCN.list 命中的下载地址直连，包括共享域名 steamcontent.com。其他 Steam 请求由「游戏平台」决定。
- 哔哩哔哩直连，TikTok 默认走首页代理。AI 组按上游 AI.list 匹配，部分国内 AI 也可能走代理。
- 通用规则先匹配 Global，再匹配 China。GEOIP 仅检查已有 IP，不为判断归属额外解析域名。直接访问大陆 IP 仍可直连，未被域名规则收录的国内网站可能走首页代理。

## DNS 设置

- 主 DNS 使用 Cloudflare DoH，备用使用 Google DoH，两者均通过首页默认代理节点转发。请保持该节点可用。
- 直连域名和代理节点自身域名使用阿里 DoH。移除 Apple 和 iCloud 强制使用系统 DNS 的例外，禁用系统 DNS 回退。
- 尝试接管隧道内的普通 53 端口查询。非 A/AAAA 查询及虚拟 IP 处理沿用 Shadowrocket 默认设置。

## 验证

在连接日志中检查 Steam 下载和商店是否分别命中 DIRECT 和「游戏平台」。检查地区组是否包含预期节点，组为空时可改选 PROXY。

分别在 Wi-Fi 和蜂窝网络下打开代理站点、直连站点，检查 Shadowrocket 日志中的实际策略和 DNS 请求。用 [DNS Leak Test](https://www.dnsleaktest.com/) 检测代理路径时，先确认随机测试域名也走代理。测试主 DNS 不可达时，检查备用查询是否仍通过代理。

在可控网络上检查 IPv4 和 IPv6 出口是否有测试域名的明文 53 端口请求。上游保留了隧道排除路由，应用自带加密 DNS 和隧道外请求也可能绕开这些设置。单次网页检测无法证明所有请求都没有泄漏。

直接用上游文件覆盖本地版本会覆盖分组和 DNS 设置。
