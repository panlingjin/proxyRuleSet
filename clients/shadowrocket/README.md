# Shadowrocket 配置

[main.conf](main.conf) 基于 [Johnshall 的 lazy_group.conf](https://johnshall.github.io/Shadowrocket-ADBlock-Rules-Forever/lazy_group.conf)（文件标注 2026-12-01），精简了策略组和注释，并调整了 DNS 设置。

先选择可用的首页节点，导入并启用 main.conf，将全局路由设为「配置」，确认 30 个远程规则集加载成功。无需为 DNS 防泄漏安装 HTTPS 解密证书。

## 分流行为

保留 16 个策略组，其中香港、台湾、日本、新加坡和美国支持自动测速。哔哩哔哩直连，TikTok 默认走首页代理。Facebook、Amazon 和 Max 不再使用专用规则集，按其余规则匹配。大陆 IP 兜底直连，其他未匹配流量走 PROXY。AI 组按上游 AI.list 匹配，部分国内 AI 也可能走代理。

## DNS 设置

- 主 DNS 使用 Cloudflare DoH，备用使用 Google DoH，两者均通过首页默认代理节点转发。请保持该节点可用。
- 直连域名和代理节点自身域名使用阿里 DoH。移除 Apple 和 iCloud 强制使用系统 DNS 的例外，禁用系统 DNS 回退。
- 尝试接管隧道内的普通 53 端口查询。非 A/AAAA 查询及虚拟 IP 处理沿用 Shadowrocket 默认设置。

## 验证

分别在 Wi-Fi 和蜂窝网络下打开代理站点、直连站点，检查 Shadowrocket 日志中的实际策略和 DNS 请求。用 [DNS Leak Test](https://www.dnsleaktest.com/) 检测代理路径时，先确认随机测试域名也走代理。测试主 DNS 不可达时，检查备用查询是否仍通过代理。

在可控网络上检查 IPv4 和 IPv6 出口是否有测试域名的明文 53 端口请求。上游保留了隧道排除路由，应用自带加密 DNS 和隧道外请求也可能绕开这些设置。单次网页检测无法证明所有请求都没有泄漏。

直接用上游文件覆盖本地版本会覆盖分组和 DNS 设置。
